/* Task list, completion toggle, and the open, done, and overdue filter. */

CRM.views = CRM.views || {};

let taskFilter = "open";

function companyChoices() {
  const companies = CRM.store.listCompanies().sort((a, b) => a.name.localeCompare(b.name));
  const options = companies.map((company) => `
    <option value="${CRM.escape(company.id)}">${CRM.escape(company.name)}</option>
  `).join("");
  return `<option value="">Select a company</option>${options}`;
}

function visibleTasks() {
  return CRM.store.listTasks()
    .filter((task) => {
      if (taskFilter === "done") return task.completed;
      if (taskFilter === "overdue") return CRM.isOverdue(task);
      return !task.completed;
    })
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate));
}

CRM.views.tasks = {
  render(root) {
    const tasks = visibleTasks();
    const rows = tasks.length
      ? tasks.map((task) => {
        const company = CRM.store.getCompany(task.companyId);
        const late = CRM.isOverdue(task) ? "is-late" : "";
        const done = task.completed ? "is-done" : "";
        return `
          <tr data-id="${CRM.escape(task.id)}">
            <td class="check">
              <input type="checkbox" data-toggle aria-label="Mark complete"${task.completed ? " checked" : ""}>
            </td>
            <td class="${done}">${CRM.display(task.description)}</td>
            <td>${CRM.escape(company ? company.name : "Unknown company")}</td>
            <td class="nowrap ${late}">${CRM.displayDate(task.dueDate)}</td>
            <td>
              <button type="button" class="table-btn danger" data-delete>Delete</button>
            </td>
          </tr>
        `;
      }).join("")
      : `<tr><td class="empty" colspan="5">No tasks in this filter.</td></tr>`;

    root.innerHTML = `
      <header class="page-header">
        <div>
          <h1>Tasks</h1>
          <p class="lede">Open tasks still need doing. Overdue tasks are open and past their due date. Upcoming on the dashboard means due within 7 days.</p>
        </div>
        <button type="button" class="primary" data-add>Add task</button>
      </header>
      <div class="toolbar">
        <select data-filter aria-label="Filter tasks">
          <option value="open">Open</option>
          <option value="overdue">Overdue</option>
          <option value="done">Done</option>
        </select>
      </div>
      <div class="table-wrap">
        <table class="tasks-table">
          <thead>
            <tr>
              <th>Done</th>
              <th>Description</th>
              <th>Company</th>
              <th>Due date</th>
              <th></th>
            </tr>
          </thead>
          <tbody>${rows}</tbody>
        </table>
      </div>
      <dialog aria-labelledby="task-dialog-title">
        <form class="dialog-form">
          <h2 id="task-dialog-title">Add task</h2>
          <div class="form-grid">
            <label class="span-2">Description
              <input name="description" required>
            </label>
            <label>Company
              <select name="companyId" required>${companyChoices()}</select>
            </label>
            <label>Due date
              <input name="dueDate" type="date" required value="${CRM.shiftDate(1)}">
            </label>
          </div>
          <div class="form-actions">
            <button type="button" class="ghost" data-cancel>Cancel</button>
            <button type="submit" class="primary">Save</button>
          </div>
        </form>
      </dialog>
    `;

    root.querySelector("[data-filter]").value = taskFilter;
    root.querySelector("[data-filter]").addEventListener("change", (event) => {
      taskFilter = event.target.value;
      CRM.views.tasks.render(root);
    });
    root.querySelector("[data-add]").addEventListener("click", () => {
      if (!CRM.store.listCompanies().length) {
        window.alert("Add a company before you create a task.");
        return;
      }
      root.querySelector("dialog").showModal();
    });
    root.querySelector("[data-cancel]").addEventListener("click", () => {
      root.querySelector("dialog").close();
    });
    root.querySelector("tbody").addEventListener("click", (event) => {
      const row = event.target.closest("tr");
      if (!row || !row.dataset.id) return;
      if (event.target.matches("[data-toggle]")) {
        CRM.store.toggleTask(row.dataset.id);
        return;
      }
      if (event.target.closest("[data-delete]")) {
        if (!window.confirm("Delete this task?")) return;
        CRM.store.deleteTask(row.dataset.id);
      }
    });
    root.querySelector("form").addEventListener("submit", (event) => {
      event.preventDefault();
      const data = Object.fromEntries(new FormData(event.currentTarget));
      CRM.store.saveTask({
        description: data.description,
        companyId: data.companyId,
        dueDate: data.dueDate,
        completed: false
      });
    });
  }
};
