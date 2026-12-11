/* The only module that reads and writes records.
   Screens call these functions. Today the records live in memory and localStorage.
   A later phase can call Supabase from here without rewriting the screens. */

const STORAGE_KEY = "pah-crm-v1";

function readState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return CRM.createSeed();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed.companies) || !Array.isArray(parsed.opportunities) || !Array.isArray(parsed.tasks)) {
      return CRM.createSeed();
    }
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

function companyFromInput(input) {
  return {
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
    const opportunity = {
      id: input.id || crypto.randomUUID(),
      title: text(input.title),
      companyId: input.companyId,
      value: Math.max(0, Math.round(Number(input.value) || 0)),
      stage: CRM.STAGES.includes(input.stage) ? input.stage : "New"
    };
    if (!opportunity.title) return;
    if (!state.companies.some((item) => item.id === opportunity.companyId)) return;
    const index = state.opportunities.findIndex((item) => item.id === opportunity.id);
    if (index >= 0) state.opportunities[index] = opportunity;
    else if (isNew) state.opportunities.push(opportunity);
    else return;
    persist();
  },

  setOpportunityStage(id, stage) {
    if (!CRM.STAGES.includes(stage)) return;
    const opportunity = state.opportunities.find((item) => item.id === id);
    if (!opportunity || opportunity.stage === stage) return;
    opportunity.stage = stage;
    persist();
  },

  moveOpportunity(id, direction) {
    if (direction !== -1 && direction !== 1) return;
    const opportunity = state.opportunities.find((item) => item.id === id);
    if (!opportunity) return;
    const next = CRM.STAGES.indexOf(opportunity.stage) + direction;
    if (next < 0 || next >= CRM.STAGES.length) return;
    CRM.store.setOpportunityStage(id, CRM.STAGES[next]);
  },

  deleteOpportunity(id) {
    state.opportunities = state.opportunities.filter((item) => item.id !== id);
    persist();
  },

  listTasks() {
    return copyList(state.tasks);
  },

  saveTask(input) {
    const isNew = !input.id;
    const task = {
      id: input.id || crypto.randomUUID(),
      description: text(input.description),
      companyId: input.companyId,
      dueDate: input.dueDate,
      completed: Boolean(input.completed)
    };
    if (!task.description) return;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(task.dueDate || "")) return;
    if (!state.companies.some((item) => item.id === task.companyId)) return;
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
      pipelineValue: active.reduce((sum, item) => sum + Number(item.value || 0), 0),
      wonOpportunities: state.opportunities.filter((item) => item.stage === "Won").length,
      upcomingTasks: state.tasks.filter(CRM.isUpcoming).length
    };
  },

  restoreSample() {
    state = CRM.createSeed();
    persist();
  }
};
