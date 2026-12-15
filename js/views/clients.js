/* Company table, search, filters, and the add, edit, and delete form. */

CRM.views = CRM.views || {};

const TEXT_FIELDS = ["name", "contactName", "email", "phone", "country", "city", "website", "notes"];

let query = "";
const columnFilters = {
  name: "",
  contactName: "",
  email: "",
  phone: "",
  country: "",
  city: "",
  type: "",
  pipeline: "",
  website: "",
  notes: ""
};

function matches(company, inPipeline) {
  const haystack = [company.name, company.contactName, company.email, company.city]
    .join(" ")
    .toLowerCase();
  if (query.trim() && !haystack.includes(query.trim().toLowerCase())) return false;
  const missedText = TEXT_FIELDS.some((field) => {
    const filter = columnFilters[field].trim().toLowerCase();
    return filter && !String(company[field] ?? "").toLowerCase().includes(filter);
  });
  if (missedText) return false;
  if (columnFilters.type && company.type !== columnFilters.type) return false;
  if (columnFilters.pipeline === "in" && !inPipeline) return false;
  if (columnFilters.pipeline === "out" && inPipeline) return false;
  return true;
}

function fillRows(root) {
  const inPipeline = new Set(CRM.store.listOpportunities().map((item) => item.companyId));
  const all = CRM.store.listCompanies().sort((a, b) => a.name.localeCompare(b.name));
  const rows = all.filter((company) => matches(company, inPipeline.has(company.id)));
  const count = root.querySelector(".count");
  count.textContent = rows.length === all.length
    ? `${all.length} clients`
    : `${rows.length} of ${all.length} clients`;

  const tbody = root.querySelector("tbody");
  if (!rows.length) {
    tbody.innerHTML = `<tr><td class="empty" colspan="11">No clients match this search.</td></tr>`;
    return;
  }

  tbody.innerHTML = rows.map((company) => {
    const onPipeline = inPipeline.has(company.id);
    const pipelineCell = onPipeline
      ? `<span class="pill" data-pipeline="in">In pipeline</span>`
      : `<span class="pill" data-pipeline="out">Not in pipeline</span>`;
    const sendButton = onPipeline
      ? ""
      : `<button type="button" class="table-btn" data-action="pipeline">Add to pipeline</button>`;
    return `
    <tr data-id="${CRM.escape(company.id)}">
      <td data-field="name">${CRM.display(company.name)}</td>
      <td data-field="contactName">${CRM.display(company.contactName)}</td>
      <td data-field="email">${CRM.display(company.email)}</td>
      <td data-field="phone">${CRM.display(company.phone)}</td>
      <td data-field="country">${CRM.display(company.country)}</td>
      <td data-field="city">${CRM.display(company.city)}</td>
      <td data-field="type"><span class="pill" data-type="${CRM.escape(company.type)}">${CRM.display(company.type)}</span></td>
      <td class="nowrap">${pipelineCell}</td>
      <td data-field="website">${CRM.display(company.website)}</td>
      <td class="notes" data-field="notes">${CRM.display(company.notes)}</td>
      <td class="nowrap">
        ${sendButton}
        <button type="button" class="table-btn" data-action="edit">Edit</button>
        <button type="button" class="table-btn danger" data-action="delete">Delete</button>
      </td>
    </tr>
  `;
  }).join("");
}

function openForm(root, company) {
  const dialog = root.querySelector("dialog");
  const form = dialog.querySelector("form");
  form.reset();
  form.dataset.id = company ? company.id : "";
  dialog.querySelector("h2").textContent = company ? "Edit client" : "Add client";
  form.elements.name.value = company ? company.name : "";
  form.elements.contactName.value = company ? company.contactName : "";
  form.elements.email.value = company ? company.email : "";
  form.elements.phone.value = company ? company.phone : "";
  form.elements.country.value = company ? company.country : "";
  form.elements.city.value = company ? company.city : "";
  form.elements.type.value = company ? company.type : "Club";
  form.elements.website.value = company ? company.website : "";
  form.elements.notes.value = company ? company.notes : "";
  dialog.showModal();
}

function removeCompany(id) {
  const company = CRM.store.getCompany(id);
  if (!company) return;
  const usage = CRM.store.companyUsage(id);
  const related = usage.opportunities + usage.tasks;
  const message = related
    ? `Delete ${company.name}? This also deletes ${usage.opportunities} ${usage.opportunities === 1 ? "opportunity" : "opportunities"} and ${usage.tasks} ${usage.tasks === 1 ? "calendar entry" : "calendar entries"}.`
    : `Delete ${company.name}?`;
  if (!window.confirm(message)) return;
  CRM.store.deleteCompany(id);
}

CRM.views.companies = {
  render(root) {
    const typeOptions = CRM.TYPES.map((name) => `<option value="${name}">${name}</option>`).join("");
    const textFilter = (field, label) => `
      <th><input data-filter="${field}" aria-label="Filter ${label}"></th>
    `;

    root.innerHTML = `
      <header class="page-header">
        <div>
          <h1>Clients</h1>
          <p class="lede">Filter each column, or click a cell to change it. Add a client to the pipeline when you are ready to work the deal.</p>
        </div>
        <button type="button" class="primary" data-add>Add client</button>
      </header>
      <div class="toolbar">
        <input type="search" data-search placeholder="Search name, contact, email, or city" aria-label="Search clients">
      </div>
      <p class="count"></p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Client</th>
              <th>Contact</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Country</th>
              <th>City</th>
              <th>Type</th>
              <th>Pipeline</th>
              <th>Website</th>
              <th>Notes</th>
              <th></th>
            </tr>
            <tr class="column-filters">
              ${textFilter("name", "client")}
              ${textFilter("contactName", "contact")}
              ${textFilter("email", "email")}
              ${textFilter("phone", "phone")}
              ${textFilter("country", "country")}
              ${textFilter("city", "city")}
              <th>
                <select data-filter="type" aria-label="Filter type">
                  <option value="">All</option>
                  ${typeOptions}
                </select>
              </th>
              <th>
                <select data-filter="pipeline" aria-label="Filter pipeline">
                  <option value="">All</option>
                  <option value="in">In pipeline</option>
                  <option value="out">Not in pipeline</option>
                </select>
              </th>
              ${textFilter("website", "website")}
              ${textFilter("notes", "notes")}
              <th></th>
            </tr>
          </thead>
          <tbody></tbody>
        </table>
      </div>
      <dialog aria-labelledby="company-dialog-title">
        <form class="dialog-form">
          <h2 id="company-dialog-title">Add client</h2>
          <div class="form-grid">
            <label class="span-2">Client's name
              <input name="name" required>
            </label>
            <label>Contact name
              <input name="contactName">
            </label>
            <label>Email
              <input name="email" type="email">
            </label>
            <label>Phone
              <input name="phone" type="tel">
            </label>
            <label>Country
              <input name="country">
            </label>
            <label>City
              <input name="city">
            </label>
            <label>Client type
              <select name="type">${typeOptions}</select>
            </label>
            <label class="span-2">Website
              <input name="website" placeholder="https://">
            </label>
            <label class="span-2">Notes
              <textarea name="notes"></textarea>
            </label>
          </div>
          <div class="form-actions">
            <button type="button" class="ghost" data-cancel>Cancel</button>
            <button type="submit" class="primary">Save</button>
          </div>
        </form>
      </dialog>
    `;

    root.querySelector("[data-search]").value = query;
    root.querySelectorAll("[data-filter]").forEach((field) => {
      field.value = columnFilters[field.dataset.filter] || "";
      field.addEventListener("input", () => {
        columnFilters[field.dataset.filter] = field.value;
        fillRows(root);
      });
    });
    fillRows(root);

    root.querySelector("[data-search]").addEventListener("input", (event) => {
      query = event.target.value;
      fillRows(root);
    });
    root.querySelector("[data-add]").addEventListener("click", () => openForm(root, null));
    root.querySelector("[data-cancel]").addEventListener("click", () => root.querySelector("dialog").close());

    function beginEdit(cell) {
      if (cell.querySelector("input, select, textarea")) return;
      const field = cell.dataset.field;
      const company = CRM.store.getCompany(cell.closest("tr").dataset.id);
      if (!company) return;
      const starting = company[field] ?? "";
      const editor = field === "type"
        ? document.createElement("select")
        : field === "notes"
          ? document.createElement("textarea")
          : document.createElement("input");
      if (field === "type") {
        CRM.TYPES.forEach((name) => {
          const option = document.createElement("option");
          option.value = name;
          option.textContent = name;
          editor.append(option);
        });
        editor.value = CRM.TYPES.includes(starting) ? starting : CRM.TYPES[0];
      } else {
        editor.value = starting;
        if (field === "email") editor.type = "email";
      }
      cell.textContent = "";
      cell.append(editor);
      editor.focus();
      let closed = false;
      function finish(save) {
        if (closed) return;
        closed = true;
        const next = editor.value;
        if (!save || (field === "name" && !String(next).trim())) {
          fillRows(root);
          return;
        }
        CRM.store.saveCompany({ ...company, [field]: next });
      }
      editor.addEventListener("keydown", (event) => {
        if (event.key === "Escape") {
          event.preventDefault();
          finish(false);
        } else if (event.key === "Enter" && field !== "notes") {
          event.preventDefault();
          finish(true);
        }
      });
      editor.addEventListener("blur", () => finish(true));
    }

    root.querySelector("tbody").addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (button) {
        const id = button.closest("tr").dataset.id;
        if (button.dataset.action === "edit") openForm(root, CRM.store.getCompany(id));
        if (button.dataset.action === "delete") removeCompany(id);
        if (button.dataset.action === "pipeline") {
          const company = CRM.store.getCompany(id);
          if (!company) return;
          CRM.store.saveOpportunity({
            title: company.name,
            companyId: company.id,
            stage: "Lead",
            channel: ""
          });
        }
        return;
      }
      const cell = event.target.closest("td[data-field]");
      if (!cell || event.target.closest("input, select, textarea")) return;
      beginEdit(cell);
    });
    root.querySelector("form").addEventListener("submit", (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      const data = Object.fromEntries(new FormData(form));
      if (!String(data.name || "").trim()) return;
      CRM.store.saveCompany({
        id: form.dataset.id || undefined,
        name: data.name,
        contactName: data.contactName,
        email: data.email,
        phone: data.phone,
        country: data.country,
        city: data.city,
        type: data.type,
        website: data.website,
        notes: data.notes
      });
    });
  }
};
