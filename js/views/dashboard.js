/* Four figures calculated from the records in the store. */

CRM.views = CRM.views || {};

CRM.views.dashboard = {
  render(root) {
    const metrics = CRM.store.metrics();
    const cards = [
      ["Total clients", metrics.totalCompanies, "companies", "green"],
      ["Active opportunities", metrics.activeOpportunities, "pipeline", "blue"],
      ["Won opportunities", metrics.wonOpportunities, "pipeline", "purple"],
      ["Upcoming tasks", metrics.upcomingTasks, "calendar", "orange"]
    ];

    root.innerHTML = `
      <header class="page-header">
        <div>
          <h1>Dashboard</h1>
          <p class="lede">These figures come from the clients, opportunities, and tasks stored in this browser.</p>
        </div>
      </header>
      <section class="kpis">
        ${cards.map(([label, value, view, tone]) => `
          <button type="button" class="kpi" data-view="${view}" data-tone="${tone}">
            <span class="kpi-label">${label}</span>
            <strong class="kpi-value">${value}</strong>
          </button>
        `).join("")}
      </section>
    `;

    root.querySelectorAll(".kpi").forEach((button) => {
      button.addEventListener("click", () => CRM.show(button.dataset.view));
    });
  }
};
