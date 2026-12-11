/* Kanban board. Drag a card to a slot in any column. The corner menu opens the deal. */

CRM.views = CRM.views || {};

let menuClick = null;

const NEW_COMPANY = "new";

function companyOptions(selectedId) {
  const companies = CRM.store.listCompanies().sort((a, b) => a.name.localeCompare(b.name));
  const options = companies.map((company) => `
    <option value="${CRM.escape(company.id)}"${company.id === selectedId ? " selected" : ""}>${CRM.escape(company.name)}</option>
  `).join("");
  const newSelected = selectedId === NEW_COMPANY ? " selected" : "";
  return `<option value="">Select a company</option><option value="${NEW_COMPANY}"${newSelected}>New company</option>${options}`;
}

function typeOptions(selected) {
  const current = selected || CRM.TYPES[0];
  return CRM.TYPES.map((name) => `
    <option value="${CRM.escape(name)}"${name === current ? " selected" : ""}>${CRM.escape(name)}</option>
  `).join("");
}

function companyOf(id) {
  return CRM.store.getCompany(id);
}

function emailLink(email) {
  const value = String(email || "").trim();
  if (!value) return "—";
  return `<a href="mailto:${CRM.escape(value)}">${CRM.escape(value)}</a>`;
}

function channelOptions(selected) {
  const blank = `<option value=""${!selected ? " selected" : ""}>Not set</option>`;
  const options = CRM.CHANNELS.map((name) => `
    <option value="${CRM.escape(name)}"${name === selected ? " selected" : ""}>${CRM.escape(name)}</option>
  `).join("");
  return blank + options;
}

function stageOptions(selected) {
  return CRM.STAGES.map((stage) => `
    <option value="${CRM.escape(stage)}"${stage === selected ? " selected" : ""}>${CRM.escape(stage)}</option>
  `).join("");
}

/* Index among the cards that stay on the board, ignoring the card being dragged. */
function dropIndex(column, clientY) {
  const cards = [...column.querySelectorAll(".card")].filter((card) => !card.classList.contains("is-dragging"));
  for (let index = 0; index < cards.length; index += 1) {
    const rect = cards[index].getBoundingClientRect();
    if (clientY < rect.top + rect.height / 2) return index;
  }
  return cards.length;
}

CRM.views.pipeline = {
  render(root) {
    const opportunities = CRM.store.listOpportunities();
    const columns = CRM.STAGES.map((stage) => {
      const cards = opportunities
        .filter((item) => item.stage === stage)
        .sort((a, b) => a.position - b.position);
      const body = cards.length
        ? cards.map((card) => {
          const company = companyOf(card.companyId);
          const name = company ? company.name : "Unknown company";
          return `
            <article class="card" draggable="true" data-id="${CRM.escape(card.id)}">
              <div class="card-menu">
                <button type="button" class="card-more" data-more aria-expanded="false" aria-label="Card actions">⋯</button>
                <div class="card-menu-list" hidden>
                  <button type="button" data-edit>Edit</button>
                  <button type="button" data-delete-card>Delete</button>
                </div>
              </div>
              <h3>${CRM.display(card.title)}</h3>
              <p>${CRM.escape(name)}</p>
              <p>${emailLink(company && company.email)}</p>
              <p>${CRM.display(company && company.phone)}</p>
              <label class="channel">
                <span class="visually-hidden">How we contacted them</span>
                <select data-channel>${channelOptions(card.channel)}</select>
              </label>
            </article>
          `;
        }).join("")
        : `<p class="column-empty">No opportunities</p>`;
      return `
        <section class="column" data-stage="${CRM.escape(stage)}">
          <header>
            <h2>${CRM.escape(stage)}</h2>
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
          <p class="lede">Drag a deal to any position in a column. Change its stage inside Edit. Won and Lost leave the active pipeline.</p>
        </div>
        <button type="button" class="primary" data-add>Add opportunity</button>
      </header>
      <div class="board">${columns}</div>
      <dialog aria-labelledby="opportunity-dialog-title">
        <form class="dialog-form">
          <h2 id="opportunity-dialog-title">Add opportunity</h2>
          <input type="hidden" name="id">
          <div class="form-grid">
            <label class="span-2">Title
              <input name="title" required>
            </label>
            <label class="span-2">Company
              <select name="companyId" required>${companyOptions("")}</select>
            </label>
            <div class="form-grid span-2" data-new-company hidden>
              <label class="span-2">Company name
                <input name="companyName">
              </label>
              <label>Contact name
                <input name="contactName">
              </label>
              <label>Country
                <input name="country">
              </label>
              <label>City
                <input name="city">
              </label>
              <label>Company type
                <select name="companyType">${typeOptions("")}</select>
              </label>
              <label class="span-2">Notes
                <textarea name="notes"></textarea>
              </label>
            </div>
            <label class="span-2">Stage
              <select name="stage">${stageOptions("Lead")}</select>
            </label>
            <label class="span-2">Email
              <input name="email" type="email">
            </label>
            <label class="span-2">Phone number
              <input name="phone">
            </label>
            <label class="span-2">Link
              <input name="website">
            </label>
            <label class="span-2">How we contacted them
              <select name="channel">${channelOptions("")}</select>
            </label>
          </div>
          <div class="form-actions">
            <button type="button" class="danger-text" data-delete hidden>Delete</button>
            <button type="button" class="ghost" data-cancel>Cancel</button>
            <button type="submit" class="primary">Save</button>
          </div>
        </form>
      </dialog>
    `;

    const dialog = root.querySelector("dialog");
    const form = dialog.querySelector("form");

    const newCompanyFields = form.querySelector("[data-new-company]");

    function showNewCompany(isNew) {
      newCompanyFields.hidden = !isNew;
      form.elements.companyName.required = isNew;
    }

    function fillContact(companyId) {
      const company = companyOf(companyId);
      form.elements.email.value = company ? company.email : "";
      form.elements.phone.value = company ? company.phone : "";
      form.elements.website.value = company ? company.website : "";
    }

    function openDialog(opportunity) {
      const companyId = opportunity ? opportunity.companyId : "";
      form.elements.id.value = opportunity ? opportunity.id : "";
      form.elements.title.value = opportunity ? opportunity.title : "";
      form.elements.companyId.innerHTML = companyOptions(companyId);
      form.elements.companyName.value = "";
      form.elements.contactName.value = "";
      form.elements.country.value = "";
      form.elements.city.value = "";
      form.elements.companyType.innerHTML = typeOptions("");
      form.elements.notes.value = "";
      form.elements.stage.innerHTML = stageOptions(opportunity ? opportunity.stage : "Lead");
      form.elements.channel.innerHTML = channelOptions(opportunity ? opportunity.channel : "");
      showNewCompany(false);
      fillContact(companyId);
      dialog.querySelector("[data-delete]").hidden = !opportunity;
      dialog.querySelector("#opportunity-dialog-title").textContent = opportunity ? "Edit opportunity" : "Add opportunity";
      dialog.showModal();
    }

    root.querySelector("[data-add]").addEventListener("click", () => {
      openDialog(null);
    });
    root.querySelector("[data-cancel]").addEventListener("click", () => {
      dialog.close();
    });
    form.elements.companyId.addEventListener("change", () => {
      const companyId = form.elements.companyId.value;
      if (companyId === NEW_COMPANY) {
        showNewCompany(true);
        fillContact("");
        return;
      }
      showNewCompany(false);
      fillContact(companyId);
    });
    dialog.querySelector("[data-delete]").addEventListener("click", () => {
      const title = form.elements.title.value.trim() || "this opportunity";
      if (!window.confirm(`Delete ${title}?`)) return;
      CRM.store.deleteOpportunity(form.elements.id.value);
    });

    const board = root.querySelector(".board");

    function clearDropMarks() {
      board.querySelectorAll(".is-dragging, .is-drop-target, .is-insert-before, .is-insert-end").forEach((item) => {
        item.classList.remove("is-dragging", "is-drop-target", "is-insert-before", "is-insert-end");
      });
    }

    function showInsert(column, index) {
      board.querySelectorAll(".is-insert-before, .is-insert-end").forEach((item) => {
        item.classList.remove("is-insert-before", "is-insert-end");
      });
      const cards = [...column.querySelectorAll(".card")].filter((card) => !card.classList.contains("is-dragging"));
      if (index < cards.length) cards[index].classList.add("is-insert-before");
      else column.querySelector(".cards").classList.add("is-insert-end");
    }

    board.addEventListener("pointerdown", (event) => {
      board.dataset.dragFromControl = event.target.closest("button, select, a") ? "1" : "";
    });
    board.addEventListener("dragstart", (event) => {
      const card = event.target.closest(".card");
      if (!card || board.dataset.dragFromControl === "1") {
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
      showInsert(column, dropIndex(column, event.clientY));
    });
    board.addEventListener("dragleave", (event) => {
      const column = event.target.closest(".column");
      if (!column || column.contains(event.relatedTarget)) return;
      column.classList.remove("is-drop-target", "is-insert-end");
      column.querySelectorAll(".is-insert-before").forEach((item) => item.classList.remove("is-insert-before"));
    });
    board.addEventListener("drop", (event) => {
      const column = event.target.closest(".column");
      if (!column) return;
      event.preventDefault();
      const id = event.dataTransfer.getData("text/plain");
      const index = dropIndex(column, event.clientY);
      clearDropMarks();
      CRM.store.placeOpportunity(id, column.dataset.stage, index);
    });
    board.addEventListener("dragend", () => {
      board.dataset.dragFromControl = "";
      clearDropMarks();
    });
    board.addEventListener("change", (event) => {
      const select = event.target.closest("[data-channel]");
      if (!select) return;
      const card = select.closest(".card");
      CRM.store.setOpportunityChannel(card.dataset.id, select.value);
    });
    if (menuClick) root.removeEventListener("click", menuClick);
    menuClick = (event) => {
      const more = event.target.closest("[data-more]");
      if (more) {
        const list = more.nextElementSibling;
        const opening = list.hidden;
        root.querySelectorAll(".card-menu-list").forEach((item) => {
          item.hidden = true;
        });
        root.querySelectorAll("[data-more]").forEach((button) => {
          button.setAttribute("aria-expanded", "false");
        });
        list.hidden = !opening;
        more.setAttribute("aria-expanded", opening ? "true" : "false");
        return;
      }
      const action = event.target.closest("[data-edit], [data-delete-card]");
      root.querySelectorAll(".card-menu-list").forEach((item) => {
        item.hidden = true;
      });
      root.querySelectorAll("[data-more]").forEach((button) => {
        button.setAttribute("aria-expanded", "false");
      });
      if (!action) return;
      const card = action.closest(".card");
      if (action.hasAttribute("data-edit")) {
        const opportunity = CRM.store.listOpportunities().find((item) => item.id === card.dataset.id);
        if (opportunity) openDialog(opportunity);
        return;
      }
      const title = card.querySelector("h3").textContent;
      if (!window.confirm(`Delete ${title}?`)) return;
      CRM.store.deleteOpportunity(card.dataset.id);
    };
    root.addEventListener("click", menuClick);
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(event.currentTarget));
      const opportunity = {
        id: data.id,
        title: data.title,
        stage: data.stage,
        channel: data.channel,
        email: data.email,
        phone: data.phone,
        website: data.website
      };
      if (data.companyId === NEW_COMPANY) {
        opportunity.newCompany = {
          name: data.companyName,
          contactName: data.contactName,
          country: data.country,
          city: data.city,
          type: data.companyType,
          notes: data.notes
        };
      } else {
        opportunity.companyId = data.companyId;
      }
      CRM.store.saveOpportunity(opportunity);
    });
  }
};
