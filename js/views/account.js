/* Account settings form for the corner card. */

CRM.views = CRM.views || {};

CRM.views.account = {
  render(root) {
    const account = CRM.account || { fullName: "", email: "", workspaceName: "", role: "" };
    const owner = account.role === "owner";
    root.innerHTML = `
      <form class="account-form">
        <label>Name
          <input name="fullName" autocomplete="name" value="${CRM.escape(account.fullName)}">
        </label>
        <label>Email
          <input name="email" type="email" value="${CRM.escape(account.email)}" readonly>
        </label>
        <label>Workspace
          <input name="workspaceName" autocomplete="organization" value="${CRM.escape(account.workspaceName)}"${owner ? "" : " readonly"}>
        </label>
        ${owner ? "" : `<p class="lede">Only the workspace owner can rename it.</p>`}
        <p class="form-error" hidden></p>
        <p class="import-status" hidden></p>
        <div class="form-actions">
          <button type="submit" class="primary">Save</button>
          <button type="button" class="sign-out" data-sign-out>Sign out</button>
        </div>
      </form>
    `;

    const form = root.querySelector("form");
    form.querySelector("[data-sign-out]").addEventListener("click", () => {
      CRM.auth.signOut();
    });
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const button = form.querySelector("[type=submit]");
      const errorNode = form.querySelector(".form-error");
      const savedNode = form.querySelector(".import-status");
      errorNode.hidden = true;
      savedNode.hidden = true;
      button.disabled = true;
      try {
        await CRM.auth.updateAccount({
          fullName: form.elements.fullName.value.trim(),
          workspaceName: form.elements.workspaceName.value.trim()
        });
        savedNode.textContent = "Saved.";
        savedNode.hidden = false;
      } catch (error) {
        errorNode.textContent = error.message;
        errorNode.hidden = false;
      } finally {
        button.disabled = false;
      }
    });
  }
};
