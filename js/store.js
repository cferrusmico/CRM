/* The only module that reads and writes CRM records.
   Screens call these functions and keep using the in-memory lists.
   After sign-in, the lists are loaded from the signed-in workspace in Supabase.
   The old pah-crm-v1 browser copy is left untouched and is not read. */

let workspaceId = "";
let state = { companies: [], opportunities: [], tasks: [] };
let onChange = null;
let syncing = Promise.resolve();

const EMAIL_VALUE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const WEB_VALUE = /^(https?:\/\/|www\.)\S+$/i;

function looksLikePhone(value) {
  const digits = value.replace(/\D/g, "");
  return digits.length >= 8 && digits.length <= 15 && /^\+?[\d][\d\s()./-]*$/.test(value);
}

function valueField(value) {
  if (EMAIL_VALUE.test(value)) return "email";
  if (WEB_VALUE.test(value)) return "website";
  if (looksLikePhone(value)) return "phone";
  return "";
}

function assignField(company, field, value) {
  if (field === "type") {
    const match = CRM.TYPES.find((item) => item.toLowerCase() === value.toLowerCase());
    if (match && (!company.type || company.type === "Other")) {
      company.type = match;
      return true;
    }
    return false;
  }
  if (!text(company[field])) {
    company[field] = value;
    return true;
  }
  return false;
}

/* Move "Email address: …" lines, and a line that is only an email, link, or phone, into empty columns. */
function liftCompanyFields(company) {
  const lines = String(company.notes ?? "").split(/\r?\n/);
  const kept = [];
  lines.forEach((line) => {
    const trimmed = line.trim();
    if (!trimmed) {
      kept.push(line);
      return;
    }
    const labeled = trimmed.match(/^([^:]+):\s*(.+)$/);
    const label = labeled ? labeled[1].trim() : "";
    const value = labeled ? labeled[2].trim() : trimmed;
    const field = (label && CRM.companyField(label)) || valueField(value);
    if (field && assignField(company, field, value)) return;
    kept.push(line);
  });
  company.notes = kept.join("\n").trim();
}

function text(value) {
  return String(value ?? "").trim();
}

function copyList(list) {
  return list.map((item) => ({ ...item }));
}

function capture() {
  return {
    companies: state.companies.map((item) => ({ ...item })),
    opportunities: state.opportunities.map((item) => ({ ...item })),
    tasks: state.tasks.map((item) => ({ ...item }))
  };
}

function sameCapture(snapshot) {
  return JSON.stringify(snapshot) === JSON.stringify(capture());
}

function reportError(message) {
  const node = document.getElementById("sync-error");
  if (!node) return;
  if (!message) {
    node.hidden = true;
    node.textContent = "";
    return;
  }
  node.hidden = false;
  node.textContent = message;
}

function columnOrder(stage, exceptId) {
  return state.opportunities
    .filter((item) => item.stage === stage && item.id !== exceptId)
    .sort((a, b) => a.position - b.position);
}

function renumber(list) {
  list.forEach((item, index) => {
    item.position = index;
  });
}

function placeOpportunity(id, stage, index) {
  if (!CRM.STAGES.includes(stage)) return;
  const opportunity = state.opportunities.find((item) => item.id === id);
  if (!opportunity) return;
  const sourceStage = opportunity.stage;
  const destination = columnOrder(stage, id);
  const slot = Math.max(0, Math.min(index, destination.length));
  opportunity.stage = stage;
  destination.splice(slot, 0, opportunity);
  renumber(destination);
  if (sourceStage !== stage) renumber(columnOrder(sourceStage));
  persist();
}

function companyFromInput(input) {
  const company = {
    id: input.id,
    name: text(input.name),
    contactName: text(input.contactName),
    email: text(input.email),
    phone: text(input.phone),
    country: text(input.country),
    city: text(input.city),
    type: CRM.TYPES.includes(input.type) ? input.type : "Other",
    website: text(input.website),
    notes: text(input.notes)
  };
  liftCompanyFields(company);
  return company;
}

/* Create the company in this same save, or reuse one with the same name. */
function companyIdForOpportunity(input) {
  if (!input.newCompany) return input.companyId;
  const draft = companyFromInput({
    id: "",
    name: input.newCompany.name,
    contactName: input.newCompany.contactName,
    email: input.email,
    phone: input.phone,
    country: input.newCompany.country,
    city: input.newCompany.city,
    type: input.newCompany.type,
    website: input.website,
    notes: input.newCompany.notes
  });
  if (!draft.name) return "";
  const existing = state.companies.find((item) => item.name.toLowerCase() === draft.name.toLowerCase());
  if (existing) {
    existing.contactName = draft.contactName;
    existing.email = draft.email;
    existing.phone = draft.phone;
    existing.country = draft.country;
    existing.city = draft.city;
    existing.type = draft.type;
    existing.website = draft.website;
    existing.notes = draft.notes;
    return existing.id;
  }
  draft.id = crypto.randomUUID();
  state.companies.push(draft);
  return draft.id;
}

function minuteStamp(value) {
  const match = String(value || "").match(/^(\d{4}-\d{2}-\d{2})[T ](\d{2}:\d{2})/);
  return match ? `${match[1]}T${match[2]}` : "";
}

function companyFromRow(row) {
  return {
    id: row.id,
    name: row.name,
    contactName: row.contact_name,
    email: row.email,
    phone: row.phone,
    country: row.country,
    city: row.city,
    type: row.type,
    website: row.website,
    notes: row.notes
  };
}

function opportunityFromRow(row) {
  return {
    id: row.id,
    title: row.title,
    companyId: row.company_id,
    channel: row.channel,
    stage: row.stage,
    position: row.position
  };
}

function taskFromRow(row) {
  return {
    id: row.id,
    description: row.description,
    companyId: row.company_id || "",
    kind: row.kind,
    start: minuteStamp(row.starts_at),
    end: minuteStamp(row.ends_at),
    notes: row.notes,
    completed: Boolean(row.completed)
  };
}

function companyRow(company, wid) {
  return {
    id: company.id,
    workspace_id: wid,
    name: company.name,
    contact_name: company.contactName,
    email: company.email,
    phone: company.phone,
    country: company.country,
    city: company.city,
    type: company.type,
    website: company.website,
    notes: company.notes
  };
}

function opportunityRow(item, wid) {
  return {
    id: item.id,
    workspace_id: wid,
    title: item.title,
    company_id: item.companyId,
    channel: item.channel,
    stage: item.stage,
    position: item.position
  };
}

function taskRow(item, wid) {
  return {
    id: item.id,
    workspace_id: wid,
    description: item.description,
    company_id: item.companyId || null,
    kind: item.kind,
    starts_at: item.start,
    ends_at: item.end,
    notes: item.notes,
    completed: Boolean(item.completed)
  };
}

async function fetchRows(table, columns, wid) {
  const pageSize = 1000;
  const rows = [];
  let from = 0;
  while (true) {
    const { data, error } = await CRM.supabase
      .from(table)
      .select(columns)
      .eq("workspace_id", wid)
      .order("id")
      .range(from, from + pageSize - 1);
    if (error) throw error;
    const batch = data || [];
    rows.push(...batch);
    if (batch.length < pageSize) break;
    from += pageSize;
  }
  return rows;
}

async function writeChunks(table, rows) {
  const size = 200;
  for (let index = 0; index < rows.length; index += size) {
    const { error } = await CRM.supabase.from(table).upsert(rows.slice(index, index + size));
    if (error) throw error;
  }
}

async function deleteMissing(table, ids, wid) {
  const keep = new Set(ids);
  const existing = await fetchRows(table, "id", wid);
  const stale = existing.map((row) => row.id).filter((id) => !keep.has(id));
  const size = 100;
  for (let index = 0; index < stale.length; index += size) {
    const { error } = await CRM.supabase
      .from(table)
      .delete()
      .eq("workspace_id", wid)
      .in("id", stale.slice(index, index + size));
    if (error) throw error;
  }
}

async function writeSnapshot(wid, snapshot) {
  await writeChunks("companies", snapshot.companies.map((item) => companyRow(item, wid)));
  await writeChunks("opportunities", snapshot.opportunities.map((item) => opportunityRow(item, wid)));
  await writeChunks("tasks", snapshot.tasks.map((item) => taskRow(item, wid)));
  await deleteMissing("tasks", snapshot.tasks.map((item) => item.id), wid);
  await deleteMissing("opportunities", snapshot.opportunities.map((item) => item.id), wid);
  await deleteMissing("companies", snapshot.companies.map((item) => item.id), wid);
  reportError("");
}

async function reload(wid) {
  const [companies, opportunities, tasks] = await Promise.all([
    fetchRows("companies", "*", wid),
    fetchRows("opportunities", "*", wid),
    fetchRows("tasks", "*", wid)
  ]);
  if (workspaceId !== wid) return;
  state = {
    companies: companies.map(companyFromRow),
    opportunities: opportunities.map(opportunityFromRow),
    tasks: tasks.map(taskFromRow)
  };
}

function persist() {
  if (!workspaceId || !CRM.supabase) return;
  if (onChange) onChange();
  const snapshot = capture();
  const wid = workspaceId;
  const job = syncing.then(() => writeSnapshot(wid, snapshot));
  syncing = job.then(() => {}, () => {});
  job.catch(async (error) => {
    if (workspaceId !== wid || !sameCapture(snapshot)) return;
    reportError(`The last change could not be saved. ${error.message || "Try again."}`);
    try {
      await reload(wid);
    } catch (reloadError) {
      reportError(reloadError.message || "The workspace could not be reloaded.");
    }
    if (onChange && workspaceId === wid) onChange();
  });
}

function privateSample() {
  const seed = CRM.createSeed();
  const ids = new Map();
  seed.companies.forEach((company) => {
    const id = crypto.randomUUID();
    ids.set(company.id, id);
    company.id = id;
  });
  seed.opportunities.forEach((item) => {
    item.id = crypto.randomUUID();
    item.companyId = ids.get(item.companyId) || "";
  });
  seed.tasks.forEach((item) => {
    item.id = crypto.randomUUID();
    item.companyId = ids.get(item.companyId) || "";
  });
  return {
    companies: seed.companies,
    opportunities: seed.opportunities,
    tasks: seed.tasks
  };
}

CRM.store = {
  setWorkspace(id) {
    workspaceId = id || "";
  },

  clear() {
    workspaceId = "";
    state = { companies: [], opportunities: [], tasks: [] };
    reportError("");
  },

  async load() {
    const wid = workspaceId;
    if (!wid || !CRM.supabase) throw new Error("Sign in before loading the workspace.");
    await reload(wid);
    reportError("");
    if (onChange) onChange();
  },

  subscribe(listener) {
    onChange = listener;
  },

  reportError,

  listCompanies() {
    return copyList(state.companies);
  },

  getCompany(id) {
    const company = state.companies.find((item) => item.id === id);
    return company ? { ...company } : null;
  },

  companyUsage(id) {
    return {
      opportunities: state.opportunities.filter((item) => item.companyId === id).length,
      tasks: state.tasks.filter((item) => item.companyId === id).length
    };
  },

  saveCompany(input) {
    const isNew = !input.id;
    const company = companyFromInput({ ...input, id: input.id || crypto.randomUUID() });
    if (!company.name) return;
    const index = state.companies.findIndex((item) => item.id === company.id);
    if (index >= 0) state.companies[index] = company;
    else if (isNew) state.companies.push(company);
    else return;
    persist();
  },

  deleteCompany(id) {
    state.companies = state.companies.filter((item) => item.id !== id);
    state.opportunities = state.opportunities.filter((item) => item.companyId !== id);
    state.tasks = state.tasks.filter((item) => item.companyId !== id);
    persist();
  },

  listOpportunities() {
    return copyList(state.opportunities);
  },

  saveOpportunity(input) {
    const isNew = !input.id;
    const title = text(input.title);
    const stage = CRM.STAGES.includes(input.stage) ? input.stage : "Lead";
    const channel = CRM.CHANNELS.includes(input.channel) ? input.channel : "";
    if (!title) return;
    const companyId = companyIdForOpportunity(input);
    if (!state.companies.some((item) => item.id === companyId)) return;
    if ("email" in input || "phone" in input || "website" in input) {
      const company = state.companies.find((item) => item.id === companyId);
      company.email = text(input.email);
      company.phone = text(input.phone);
      company.website = text(input.website);
    }
    if (isNew) {
      const opportunity = {
        id: crypto.randomUUID(),
        title,
        companyId,
        stage,
        channel,
        position: 0
      };
      state.opportunities.push(opportunity);
      placeOpportunity(opportunity.id, stage, 0);
      return;
    }
    const existing = state.opportunities.find((item) => item.id === input.id);
    if (!existing) return;
    existing.title = title;
    existing.companyId = companyId;
    existing.channel = channel;
    if (existing.stage !== stage) placeOpportunity(existing.id, stage, 0);
    else persist();
  },

  placeOpportunity,

  setOpportunityChannel(id, channel) {
    const opportunity = state.opportunities.find((item) => item.id === id);
    if (!opportunity) return;
    const next = CRM.CHANNELS.includes(channel) ? channel : "";
    if (opportunity.channel === next) return;
    opportunity.channel = next;
    persist();
  },

  moveOpportunity(id, direction) {
    if (direction !== -1 && direction !== 1) return;
    const opportunity = state.opportunities.find((item) => item.id === id);
    if (!opportunity) return;
    const next = CRM.STAGES.indexOf(opportunity.stage) + direction;
    if (next < 0 || next >= CRM.STAGES.length) return;
    placeOpportunity(id, CRM.STAGES[next], 0);
  },

  deleteOpportunity(id) {
    state.opportunities = state.opportunities.filter((item) => item.id !== id);
    persist();
  },

  importCompanies(entries) {
    let sent = 0;
    let skipped = 0;
    entries.forEach((entry) => {
      const name = text(entry.name);
      if (!name) {
        skipped += 1;
        return;
      }
      const existing = state.companies.some((item) => item.name.toLowerCase() === name.toLowerCase());
      if (existing) {
        skipped += 1;
        return;
      }
      const typeName = text(entry.type).toLowerCase();
      const type = CRM.TYPES.find((item) => item.toLowerCase() === typeName) || "Other";
      const company = {
        id: crypto.randomUUID(),
        name,
        contactName: text(entry.contactName),
        email: text(entry.email),
        phone: text(entry.phone),
        country: text(entry.country),
        city: text(entry.city),
        type,
        website: text(entry.website),
        notes: text(entry.notes)
      };
      liftCompanyFields(company);
      state.companies.push(company);
      sent += 1;
    });
    if (sent) persist();
    return { sent, skipped };
  },

  listTasks() {
    return copyList(state.tasks);
  },

  saveTask(input) {
    const isNew = !input.id;
    const kind = CRM.EVENT_TYPES.includes(input.kind) ? input.kind : "";
    const task = {
      id: input.id || crypto.randomUUID(),
      description: text(input.description),
      companyId: text(input.companyId),
      kind,
      start: text(input.start),
      end: text(input.end),
      notes: text(input.notes),
      completed: kind === "Task" && Boolean(input.completed)
    };
    const timed = /^\d{4}-\d{2}-\d{2}T([01]\d|2[0-3]):[0-5]\d$/;
    if (!task.description || !kind) return;
    if (!timed.test(task.start) || !timed.test(task.end)) return;
    if (task.start.slice(0, 10) !== task.end.slice(0, 10) || task.end <= task.start) return;
    if (task.companyId && !state.companies.some((item) => item.id === task.companyId)) return;
    const index = state.tasks.findIndex((item) => item.id === task.id);
    if (index >= 0) state.tasks[index] = task;
    else if (isNew) state.tasks.push(task);
    else return;
    persist();
  },

  toggleTask(id) {
    const task = state.tasks.find((item) => item.id === id);
    if (!task) return;
    task.completed = !task.completed;
    persist();
  },

  deleteTask(id) {
    state.tasks = state.tasks.filter((item) => item.id !== id);
    persist();
  },

  metrics() {
    const active = state.opportunities.filter((item) => CRM.isOpenStage(item.stage));
    return {
      totalCompanies: state.companies.length,
      activeOpportunities: active.length,
      wonOpportunities: state.opportunities.filter((item) => item.stage === "Won").length,
      upcomingTasks: state.tasks.filter(CRM.isUpcoming).length
    };
  },

  restoreSample() {
    if (!workspaceId) return;
    state = privateSample();
    persist();
  }
};
