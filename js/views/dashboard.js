/* Five figures calculated from the records in the store. */

CRM.views = CRM.views || {};

CRM.views.dashboard = {
  render(root) {
    const metrics = CRM.store.metrics();
    const cards = [
      ["Total companies", metrics.totalCompanies, "companies"],
      ["Active opportunities", metrics.activeOpportunities, "pipeline"],
      ["Pipeline value", CRM.money(metrics.pipelineValue), "pipeline"],
      ["Won opportunities", metrics.wonOpportunities, "pipeline"],
      ["Upcoming tasks", metrics.upcomingTasks, "tasks"]
    ];

    root.innerHTML = `
      <header class="page-header">
        <div>
          <h1>Dashboard</h1>
          <p class="lede">These figures come from the companies, opportunities, and tasks stored in this browser.</p>
        </div>
      </header>
      <section class="kpis">
        ${cards.map(([label, value, view]) => `
          <button type="button" class="kpi${label === "Pipeline value" ? " is-accent" : ""}" data-view="${view}">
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
