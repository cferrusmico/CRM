/* Sidebar navigation. Shows one screen and redraws it when records change.
   The CRM shell stays hidden until auth.js has a signed-in workspace.
   Account settings opens in the top-right card and is not one of these screens. */

const VIEW_TITLES = {
  dashboard: "Dashboard",
  companies: "Clients",
  pipeline: "Pipeline",
  calendar: "Calendar",
  import: "Import"
};

let currentView = "dashboard";

CRM.show = function (name) {
  if (!VIEW_TITLES[name] || !CRM.views[name]) return;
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

const accountTrigger = document.querySelector(".account-trigger");
const accountPanel = document.getElementById("account-panel");

function setAccountOpen(open) {
  accountPanel.hidden = !open;
  accountTrigger.setAttribute("aria-expanded", open ? "true" : "false");
  if (open) CRM.views.account.render(accountPanel.querySelector("[data-account-form]"));
}

accountTrigger.addEventListener("click", (event) => {
  event.stopPropagation();
  setAccountOpen(accountPanel.hidden);
});

accountPanel.addEventListener("click", (event) => {
  event.stopPropagation();
});

document.addEventListener("click", () => {
  if (!accountPanel.hidden) setAccountOpen(false);
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !accountPanel.hidden) setAccountOpen(false);
});

CRM.store.subscribe(() => {
  if (document.getElementById("shell").hidden) return;
  CRM.show(currentView);
});

CRM.auth.start();
