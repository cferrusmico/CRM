/* The only module that reads and writes records.
   Screens call these functions. Today the records live in memory and localStorage.
   A later phase can call Supabase from here without rewriting the screens. */

const STORAGE_KEY = "pah-crm-v1";

const STAGE_MAP = {
  New: "Lead",
  Contacted: "Contact",
  Qualified: "B2B registration pending",
  Proposal: "B2B registration pending",
  Negotiation: "B2B registration pending"
};

function migrateOpportunities(opportunities) {
  const fromClub = opportunities
    .filter((item) => item.stage === "Working with club")
    .sort((a, b) => (Number(a.position) || 0) - (Number(b.position) || 0));
  if (fromClub.length) {
    const wonPositions = opportunities
      .filter((item) => item.stage === "Won")
      .map((item) => Number(item.position) || 0);
    let next = wonPositions.length ? Math.max(...wonPositions) + 1 : 0;
    fromClub.forEach((item) => {
      item.stage = "Won";
      item.position = next;
      next += 1;
    });
  }

  opportunities.forEach((item) => {
    if (Object.prototype.hasOwnProperty.call(item, "value")) {
      item._legacyValue = Number(item.value) || 0;
      delete item.value;
    }
    if (STAGE_MAP[item.stage]) item.stage = STAGE_MAP[item.stage];
    if (!CRM.STAGES.includes(item.stage)) item.stage = "Lead";
    if (!CRM.CHANNELS.includes(item.channel)) item.channel = "";
  });

  const needsPosition = opportunities.some((item) => typeof item.position !== "number" || Number.isNaN(item.position));
  if (needsPosition) {
    CRM.STAGES.forEach((stage) => {
      const column = opportunities
        .filter((item) => item.stage === stage)
        .sort((a, b) => {
          const aPlaced = typeof a.position === "number" && !Number.isNaN(a.position);
          const bPlaced = typeof b.position === "number" && !Number.isNaN(b.position);
          if (aPlaced && bPlaced) return a.position - b.position;
          if (aPlaced) return -1;
          if (bPlaced) return 1;
          return (b._legacyValue || 0) - (a._legacyValue || 0);
        });
      column.forEach((item, index) => {
        item.position = index;
      });
    });
  }

  opportunities.forEach((item) => {
    delete item._legacyValue;
  });
}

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

function migrateTasks(tasks) {
  tasks.forEach((item) => {
    if (!CRM.EVENT_TYPES.includes(item.kind)) item.kind = "Task";
    const date = String(item.dueDate || item.start || "").slice(0, 10);
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(item.start || "") && date) item.start = `${date}T09:00`;
    if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/.test(item.end || "") && date) item.end = `${date}T10:00`;
    if (typeof item.notes !== "string") item.notes = "";
    if (item.kind !== "Task") item.completed = false;
    else item.completed = Boolean(item.completed);
    delete item.dueDate;
  });
}

function readState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return CRM.createSeed();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.companies) || !Array.isArray(parsed.opportunities) || !Array.isArray(parsed.tasks)) {
      return CRM.createSeed();
    }
    migrateOpportunities(parsed.opportunities);
    if (!parsed.leadColumnCleared) {
      parsed.opportunities = parsed.opportunities.filter((item) => item.stage !== "Lead");
      parsed.leadColumnCleared = true;
    }
    parsed.companies.forEach(liftCompanyFields);
    migrateTasks(parsed.tasks);
    return parsed;
  } catch (error) {
    return CRM.createSeed();
  }
}

let state = readState();
let onChange = null;

function write() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function persist() {
  write();
  if (onChange) onChange();
}

write();

function text(value) {
  return String(value ?? "").trim();
}

function copyList(list) {
  return list.map((item) => ({ ...item }));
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

CRM.store = {
  subscribe(listener) {
    onChange = listener;
  },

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
    state = CRM.createSeed();
    persist();
  }
};
