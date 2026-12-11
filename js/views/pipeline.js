/* Kanban board. Drag a card to any column, or move it one stage with the buttons. */

CRM.views = CRM.views || {};

function companyOptions(selectedId) {
  const companies = CRM.store.listCompanies().sort((a, b) => a.name.localeCompare(b.name));
  const options = companies.map((company) => `
    <option value="${CRM.escape(company.id)}"${company.id === selectedId ? " selected" : ""}>${CRM.escape(company.name)}</option>
  `).join("");
  return `<option value="">Select a company</option>${options}`;
}

function companyName(id) {
  const company = CRM.store.getCompany(id);
  return company ? company.name : "Unknown company";
}

CRM.views.pipeline = {
  render(root) {
    const opportunities = CRM.store.listOpportunities();
    const columns = CRM.STAGES.map((stage) => {
      const cards = opportunities
        .filter((item) => item.stage === stage)
        .sort((a, b) => b.value - a.value);
      const body = cards.length
        ? cards.map((card) => {
          const index = CRM.STAGES.indexOf(stage);
          return `
            <article class="card" draggable="true" data-id="${CRM.escape(card.id)}">
              <h3>${CRM.display(card.title)}</h3>
              <p>${CRM.escape(companyName(card.companyId))}</p>
              <p class="card-value">${CRM.money(card.value)}</p>
              <div class="card-actions">
                <button type="button" class="ghost" data-move="-1"${index === 0 ? " disabled" : ""}>Previous</button>
                <button type="button" class="ghost" data-move="1"${index === CRM.STAGES.length - 1 ? " disabled" : ""}>Next</button>
              </div>
              <button type="button" class="card-delete" data-delete>Delete</button>
            </article>
          `;
        }).join("")
        : `<p class="column-empty">No opportunities</p>`;
      return `
        <section class="column" data-stage="${stage}">
          <header>
            <h2>${stage}</h2>
            <span class="column-count">${cards.length}</span>
          </header>
          <div class="cards">${body}</div>
        </section>
      `;
    }).join("");

    root.innerHTML = `
      <header class="page-header">
        <div>
          <h1>Pipeline</h1>
          <p class="lede">Drag a deal to any column, or move it one stage at a time. Won and Lost leave the active pipeline.</p>
        </div>
        <button type="button" class="primary" data-add>Add opportunity</button>
      </header>
      <div class="board">${columns}</div>
      <dialog aria-labelledby="opportunity-dialog-title">
        <form class="dialog-form">
          <h2 id="opportunity-dialog-title">Add opportunity</h2>
          <div class="form-grid">
            <label class="span-2">Title
              <input name="title" required>
            </label>
            <label class="span-2">Company
              <select name="companyId" required>${companyOptions("")}</select>
            </label>
            <label>Value (EUR)
              <input name="value" type="number" min="0" step="1" required>
            </label>
            <label>Stage
              <select name="stage">
                ${CRM.STAGES.map((stage) => `<option value="${stage}">${stage}</option>`).join("")}
              </select>
            </label>
          </div>
          <div class="form-actions">
            <button type="button" class="ghost" data-cancel>Cancel</button>
            <button type="submit" class="primary">Save</button>
          </div>
        </form>
      </dialog>
    `;

    root.querySelector("[data-add]").addEventListener("click", () => {
      if (!CRM.store.listCompanies().length) {
        window.alert("Add a company before you create an opportunity.");
        return;
      }
      root.querySelector("dialog").showModal();
    });
    root.querySelector("[data-cancel]").addEventListener("click", () => {
      root.querySelector("dialog").close();
    });
    const board = root.querySelector(".board");
    board.addEventListener("pointerdown", (event) => {
      board.dataset.dragFromButton = event.target.closest("button") ? "1" : "";
    });
    board.addEventListener("dragstart", (event) => {
      const card = event.target.closest(".card");
      if (!card || board.dataset.dragFromButton === "1") {
        event.preventDefault();
        return;
      }
      event.dataTransfer.setData("text/plain", card.dataset.id);
      event.dataTransfer.effectAllowed = "move";
      card.classList.add("is-dragging");
    });
    board.addEventListener("dragover", (event) => {
      const column = event.target.closest(".column");
      if (!column) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "move";
      board.querySelectorAll(".is-drop-target").forEach((item) => {
        if (item !== column) item.classList.remove("is-drop-target");
      });
      column.classList.add("is-drop-target");
    });
    board.addEventListener("dragleave", (event) => {
      const column = event.target.closest(".column");
      if (!column || column.contains(event.relatedTarget)) return;
      column.classList.remove("is-drop-target");
    });
    board.addEventListener("drop", (event) => {
      const column = event.target.closest(".column");
      if (!column) return;
      event.preventDefault();
      const id = event.dataTransfer.getData("text/plain");
      column.classList.remove("is-drop-target");
      CRM.store.setOpportunityStage(id, column.dataset.stage);
    });
    board.addEventListener("dragend", () => {
      board.dataset.dragFromButton = "";
      board.querySelectorAll(".is-dragging, .is-drop-target").forEach((item) => {
        item.classList.remove("is-dragging", "is-drop-target");
      });
    });
    board.addEventListener("click", (event) => {
      const card = event.target.closest(".card");
      if (!card) return;
      if (event.target.closest("[data-move]")) {
        CRM.store.moveOpportunity(card.dataset.id, Number(event.target.closest("[data-move]").dataset.move));
        return;
      }
      if (event.target.closest("[data-delete]")) {
        const title = card.querySelector("h3").textContent;
        if (!window.confirm(`Delete ${title}?`)) return;
        CRM.store.deleteOpportunity(card.dataset.id);
      }
    });
    root.querySelector("form").addEventListener("submit", (event) => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(event.currentTarget));
      CRM.store.saveOpportunity({
        title: data.title,
        companyId: data.companyId,
        value: data.value,
        stage: data.stage
      });
    });
  }
};
