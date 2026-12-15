/* Sidebar navigation. Shows one screen and redraws it when records change. */

const VIEW_TITLES = {
  dashboard: "Dashboard",
  companies: "Clients",
  pipeline: "Pipeline",
  calendar: "Calendar",
  import: "Import"
};

let currentView = "dashboard";

CRM.show = function (name) {
  if (!CRM.views[name]) return;
  currentView = name;
  document.querySelectorAll(".nav-btn").forEach((button) => {
    const active = button.dataset.view === name;
    button.classList.toggle("is-active", active);
    if (active) button.setAttribute("aria-current", "page");
    else button.removeAttribute("aria-current");
  });
  document.title = `${VIEW_TITLES[name]} · CRM`;
  CRM.views[name].render(document.getElementById("view"));
};

document.querySelectorAll(".nav-btn").forEach((button) => {
  button.addEventListener("click", () => CRM.show(button.dataset.view));
});

document.querySelector("[data-restore]").addEventListener("click", () => {
  const ok = window.confirm("Replace your changes with the sample clients, opportunities, and tasks?");
  if (!ok) return;
  CRM.store.restoreSample();
});

CRM.store.subscribe(() => CRM.show(currentView));
CRM.show("dashboard");
