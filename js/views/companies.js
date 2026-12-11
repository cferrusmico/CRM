/* Company table, search, filters, and the add, edit, and delete form. */

CRM.views = CRM.views || {};

let query = "";
let country = "";
let type = "";

function countries() {
  const names = CRM.store.listCompanies().map((company) => company.country).filter(Boolean);
  return [...new Set(names)].sort((a, b) => a.localeCompare(b));
}

function matches(company) {
  const haystack = [company.name, company.contactName, company.email, company.city]
    .join(" ")
    .toLowerCase();
  if (query.trim() && !haystack.includes(query.trim().toLowerCase())) return false;
  if (country && company.country !== country) return false;
  if (type && company.type !== type) return false;
  return true;
}

function websiteCell(website) {
  const value = String(website || "").trim();
  if (!value) return "—";
  const href = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  return `<a href="${CRM.escape(href)}" target="_blank" rel="noreferrer">${CRM.escape(value)}</a>`;
}

function emailCell(email) {
  const value = String(email || "").trim();
  if (!value) return "—";
  return `<a href="mailto:${CRM.escape(value)}">${CRM.escape(value)}</a>`;
}

function fillRows(root) {
  const all = CRM.store.listCompanies().sort((a, b) => a.name.localeCompare(b.name));
  const rows = all.filter(matches);
  const count = root.querySelector(".count");
  count.textContent = rows.length === all.length
    ? `${all.length} companies`
    : `${rows.length} of ${all.length} companies`;

  const tbody = root.querySelector("tbody");
  if (!rows.length) {
    tbody.innerHTML = `<tr><td class="empty" colspan="10">No companies match this search.</td></tr>`;
    return;
  }

  tbody.innerHTML = rows.map((company) => `
    <tr data-id="${CRM.escape(company.id)}">
      <td>${CRM.display(company.name)}</td>
      <td>${CRM.display(company.contactName)}</td>
      <td class="nowrap">${emailCell(company.email)}</td>
      <td class="nowrap">${CRM.display(company.phone)}</td>
      <td>${CRM.display(company.country)}</td>
      <td>${CRM.display(company.city)}</td>
      <td><span class="pill" data-type="${CRM.escape(company.type)}">${CRM.display(company.type)}</span></td>
      <td class="nowrap">${websiteCell(company.website)}</td>
      <td class="notes">${CRM.display(company.notes)}</td>
      <td class="nowrap">
        <button type="button" class="table-btn" data-action="edit">Edit</button>
        <button type="button" class="table-btn danger" data-action="delete">Delete</button>
      </td>
    </tr>
  `).join("");
}

function openForm(root, company) {
  const dialog = root.querySelector("dialog");
  const form = dialog.querySelector("form");
  form.reset();
  form.dataset.id = company ? company.id : "";
  dialog.querySelector("h2").textContent = company ? "Edit company" : "Add company";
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
    ? `Delete ${company.name}? This also deletes ${usage.opportunities} ${usage.opportunities === 1 ? "opportunity" : "opportunities"} and ${usage.tasks} ${usage.tasks === 1 ? "task" : "tasks"}.`
    : `Delete ${company.name}?`;
  if (!window.confirm(message)) return;
  CRM.store.deleteCompany(id);
}

CRM.views.companies = {
  render(root) {
    const countryOptions = countries().map((name) => `
      <option value="${CRM.escape(name)}">${CRM.escape(name)}</option>
    `).join("");
    const typeOptions = CRM.TYPES.map((name) => `<option value="${name}">${name}</option>`).join("");

    root.innerHTML = `
      <header class="page-header">
        <div>
          <h1>Companies</h1>
          <p class="lede">Search the list, or add a company you are working with.</p>
        </div>
        <button type="button" class="primary" data-add>Add company</button>
      </header>
      <div class="toolbar">
        <input type="search" data-search placeholder="Search name, contact, email, or city" aria-label="Search companies">
        <select data-country aria-label="Filter by country">
          <option value="">All countries</option>
          ${countryOptions}
        </select>
        <select data-type aria-label="Filter by company type">
          <option value="">All types</option>
          ${typeOptions}
        </select>
      </div>
      <p class="count"></p>
      <div class="table-wrap">
        <table>
          <thead>
            <tr>
              <th>Company</th>
              <th>Contact</th>
              <th>Email</th>
              <th>Phone</th>
              <th>Country</th>
              <th>City</th>
              <th>Type</th>
              <th>Website</th>
              <th>Notes</th>
              <th></th>
            </tr>
          </thead>
          <tbody></tbody>
        </table>
      </div>
      <dialog aria-labelledby="company-dialog-title">
        <form class="dialog-form">
          <h2 id="company-dialog-title">Add company</h2>
          <div class="form-grid">
            <label class="span-2">Company name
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
            <label>Company type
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
    root.querySelector("[data-country]").value = country;
    root.querySelector("[data-type]").value = type;
    fillRows(root);

    root.querySelector("[data-search]").addEventListener("input", (event) => {
      query = event.target.value;
      fillRows(root);
    });
    root.querySelector("[data-country]").addEventListener("change", (event) => {
      country = event.target.value;
      fillRows(root);
    });
    root.querySelector("[data-type]").addEventListener("change", (event) => {
      type = event.target.value;
      fillRows(root);
    });
    root.querySelector("[data-add]").addEventListener("click", () => openForm(root, null));
    root.querySelector("[data-cancel]").addEventListener("click", () => root.querySelector("dialog").close());
    root.querySelector("tbody").addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      const id = button.closest("tr").dataset.id;
      if (button.dataset.action === "edit") openForm(root, CRM.store.getCompany(id));
      if (button.dataset.action === "delete") removeCompany(id);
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
