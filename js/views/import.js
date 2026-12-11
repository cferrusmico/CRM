/* Import screen. A file becomes a table here. Send to Leads is the only write. */

CRM.views = CRM.views || {};

const FIELD_HEADERS = {
  contact: "contactName",
  "contact name": "contactName",
  person: "contactName",
  "contact person": "contactName",
  email: "email",
  "e-mail": "email",
  mail: "email",
  phone: "phone",
  tel: "phone",
  telephone: "phone",
  mobile: "phone",
  country: "country",
  city: "city",
  town: "city",
  website: "website",
  web: "website",
  url: "website",
  type: "type",
  "company type": "type"
};

let preview = null;
let nameColumn = 0;
let status = "";
let error = "";

function headerKey(header) {
  return String(header || "").trim().toLowerCase();
}

function leadEntries() {
  return preview.rows.filter((row) => row.checked).map((row) => {
    const entry = {
      name: row.cells[nameColumn] || "",
      contactName: "",
      email: "",
      phone: "",
      country: "",
      city: "",
      website: "",
      notes: "",
      type: ""
    };
    const notes = [];
    preview.headers.forEach((header, index) => {
      if (index === nameColumn) return;
      const value = row.cells[index] || "";
      if (!value) return;
      const field = FIELD_HEADERS[headerKey(header)];
      if (field === "type") {
        const match = CRM.TYPES.find((item) => item.toLowerCase() === value.toLowerCase());
        if (match) entry.type = match;
        else notes.push(`${header}: ${value}`);
        return;
      }
      if (field && !entry[field]) entry[field] = value;
      else notes.push(`${header}: ${value}`);
    });
    entry.notes = notes.join("\n");
    return entry;
  });
}

function resultMessage(result) {
  const sent = result.sent === 1 ? "Sent 1 lead." : `Sent ${result.sent} leads.`;
  const skipped = result.skipped === 1 ? "1 row was skipped." : `${result.skipped} rows were skipped.`;
  return `${sent} ${skipped}`;
}

CRM.views.import = {
  render(root) {
    const checkedCount = preview ? preview.rows.filter((row) => row.checked).length : 0;
    const nameOptions = preview
      ? preview.headers.map((header, index) => `
          <option value="${index}"${index === nameColumn ? " selected" : ""}>${CRM.escape(header)}</option>
        `).join("")
      : "";
    const table = preview
      ? `
        <div class="toolbar import-toolbar">
          <label>Company name column
            <select data-name>${nameOptions}</select>
          </label>
          <button type="button" class="primary" data-send${checkedCount ? "" : " disabled"}>Send to Leads</button>
        </div>
        <p class="count">${preview.rows.length} clients in ${CRM.escape(preview.fileName)}</p>
        <div class="table-wrap">
          <table class="import-table">
            <thead>
              <tr>
                <th><input type="checkbox" data-check-all${checkedCount === preview.rows.length ? " checked" : ""} aria-label="Select all rows"></th>
                ${preview.headers.map((header) => `<th>${CRM.escape(header)}</th>`).join("")}
              </tr>
            </thead>
            <tbody>
              ${preview.rows.map((row, index) => `
                <tr>
                  <td><input type="checkbox" data-row="${index}"${row.checked ? " checked" : ""} aria-label="Select row ${index + 1}"></td>
                  ${row.cells.map((cell) => `<td>${CRM.display(cell)}</td>`).join("")}
                </tr>
              `).join("")}
            </tbody>
          </table>
        </div>
      `
      : "";

    root.innerHTML = `
      <header class="page-header">
        <div>
          <h1>Import</h1>
          <p class="lede">Choose a CSV, Excel, or PDF file. Each row should be one client. Nothing is added to the pipeline until you send it to Leads. A PDF works only when the file contains real text in a table. A scanned page cannot be read.</p>
        </div>
        <button type="button" class="primary" data-import>Import file</button>
        <input type="file" data-file accept=".csv,.xlsx,.xls,.pdf,text/csv,application/pdf" hidden>
      </header>
      ${error ? `<p class="import-error">${CRM.escape(error)}</p>` : ""}
      ${status ? `<p class="import-status">${CRM.escape(status)}</p>` : ""}
      ${table}
    `;

    root.querySelector("[data-import]").addEventListener("click", () => {
      root.querySelector("[data-file]").click();
    });
    root.querySelector("[data-file]").addEventListener("change", (event) => {
      const file = event.target.files && event.target.files[0];
      event.target.value = "";
      if (!file) return;
      error = "";
      status = "";
      CRM.readImportFile(file).then((tableResult) => {
        preview = {
          fileName: file.name,
          headers: tableResult.headers,
          rows: tableResult.rows.map((cells) => ({ cells, checked: true }))
        };
        nameColumn = CRM.guessNameColumn(tableResult.headers);
        CRM.views.import.render(root);
      }).catch((reason) => {
        preview = null;
        error = reason && reason.message ? reason.message : "This file could not be read.";
        CRM.views.import.render(root);
      });
    });

    if (!preview) return;

    root.querySelector("[data-name]").addEventListener("change", (event) => {
      nameColumn = Number(event.target.value) || 0;
    });
    root.querySelector("[data-check-all]").addEventListener("change", (event) => {
      const checked = event.target.checked;
      preview.rows.forEach((row) => {
        row.checked = checked;
      });
      CRM.views.import.render(root);
    });
    root.querySelectorAll("[data-row]").forEach((box) => {
      box.addEventListener("change", () => {
        preview.rows[Number(box.dataset.row)].checked = box.checked;
        CRM.views.import.render(root);
      });
    });
    root.querySelector("[data-send]").addEventListener("click", () => {
      const result = CRM.store.importLeads(leadEntries());
      status = resultMessage(result);
      error = "";
      CRM.views.import.render(root);
    });
  }
};
