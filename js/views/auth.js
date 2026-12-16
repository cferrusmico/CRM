/* Sign-in, sign-up, password reset, and the setup message shown before the CRM. */

CRM.authView = {
  render(root, mode, extras) {
    const info = extras || {};
    const error = info.error ? `<p class="form-error">${CRM.escape(info.error)}</p>` : "";
    root.innerHTML = screen(mode, info, error);
    bind(root, mode);
  }
};

function errorLine(info) {
  if (!info.error) return `<p class="form-error" hidden></p>`;
  return `<p class="form-error">${CRM.escape(info.error)}</p>`;
}

function screen(mode, info, error) {
  if (mode === "missing") {
    return `
      <section class="auth-card">
        <h1>CRM</h1>
        <p class="lede">Add the Supabase project before anyone can sign in.</p>
        <p>Copy <strong>js/config.example.js</strong> to <strong>js/config.js</strong> and fill in the project URL and publishable key. The README lists the steps. The service-role key stays in the Supabase dashboard.</p>
      </section>
    `;
  }

  if (mode === "notice") {
    return `
      <section class="auth-card">
        <h1>CRM</h1>
        <p>${CRM.escape(info.message || "")}</p>
        <button type="button" class="primary" data-mode="signin">Back to sign in</button>
      </section>
    `;
  }

  if (mode === "pending" || mode === "failed") {
    return `
      <section class="auth-card">
        <h1>CRM</h1>
        <p>${CRM.escape(info.message || "The workspace is not ready yet.")}</p>
        ${error}
        <div class="auth-actions">
          <button type="button" class="primary" data-retry>Try again</button>
          <button type="button" class="ghost" data-sign-out>Sign out</button>
        </div>
      </section>
    `;
  }

  if (mode === "recovery") {
    return `
      <section class="auth-card">
        <h1>CRM</h1>
        <p class="lede">Choose a new password.</p>
        <form class="auth-form">
          <label>New password
            <input name="password" type="password" autocomplete="new-password" minlength="6" required>
          </label>
          <label>Confirm password
            <input name="confirm" type="password" autocomplete="new-password" minlength="6" required>
          </label>
          ${errorLine(info)}
          <button type="submit" class="primary" data-busy="Saving…">Save password</button>
        </form>
      </section>
    `;
  }

  if (mode === "signup") {
    return `
      <section class="auth-card">
        <h1>CRM</h1>
        <p class="lede">Create an account and a private workspace.</p>
        <form class="auth-form">
          <label>Full name
            <input name="fullName" autocomplete="name" required>
          </label>
          <label>Company name
            <input name="companyName" autocomplete="organization" required>
          </label>
          <label>Email
            <input name="email" type="email" autocomplete="email" required>
          </label>
          <label>Password
            <input name="password" type="password" autocomplete="new-password" minlength="6" required>
          </label>
          ${errorLine(info)}
          <button type="submit" class="primary" data-busy="Creating account…">Create account</button>
        </form>
        <p class="auth-links"><button type="button" data-mode="signin">Already have an account</button></p>
      </section>
    `;
  }

  if (mode === "forgot") {
    return `
      <section class="auth-card">
        <h1>CRM</h1>
        <p class="lede">We will email you a link to choose a new password.</p>
        <form class="auth-form">
          <label>Email
            <input name="email" type="email" autocomplete="email" required>
          </label>
          ${errorLine(info)}
          <button type="submit" class="primary" data-busy="Sending…">Send reset link</button>
        </form>
        <p class="auth-links"><button type="button" data-mode="signin">Back to sign in</button></p>
      </section>
    `;
  }

  return `
    <section class="auth-card">
      <h1>CRM</h1>
      <p class="lede">Sign in to your workspace.</p>
      <form class="auth-form">
        <label>Email
          <input name="email" type="email" autocomplete="username" required>
        </label>
        <label>Password
          <input name="password" type="password" autocomplete="current-password" required>
        </label>
        ${errorLine(info)}
        <button type="submit" class="primary" data-busy="Signing in…">Sign in</button>
      </form>
      <p class="auth-links">
        <button type="button" data-mode="signup">Create an account</button>
        <button type="button" data-mode="forgot">Forgot password</button>
      </p>
    </section>
  `;
}

function bind(root, mode) {
  root.querySelectorAll("[data-mode]").forEach((button) => {
    button.addEventListener("click", () => CRM.auth.show(button.dataset.mode));
  });

  const retry = root.querySelector("[data-retry]");
  if (retry) retry.addEventListener("click", () => CRM.auth.retry());

  const signOut = root.querySelector("[data-sign-out]");
  if (signOut) signOut.addEventListener("click", () => CRM.auth.signOut());

  const form = root.querySelector("form");
  if (!form) return;

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const button = form.querySelector("[type=submit]");
    button.disabled = true;
    const label = button.textContent;
    button.textContent = button.dataset.busy || label;
    try {
      await submit(mode, form);
    } catch (error) {
      button.disabled = false;
      button.textContent = label;
      const node = form.querySelector(".form-error");
      if (node) {
        node.hidden = false;
        node.textContent = error.message;
      }
    }
  });
}

async function submit(mode, form) {
  const value = (name) => String(form.elements[name].value || "").trim();
  if (mode === "signup") {
    await CRM.auth.signUp({
      fullName: value("fullName"),
      companyName: value("companyName"),
      email: value("email"),
      password: form.elements.password.value
    });
    return;
  }
  if (mode === "forgot") {
    await CRM.auth.sendReset(value("email"));
    return;
  }
  if (mode === "recovery") {
    const password = form.elements.password.value;
    if (password !== form.elements.confirm.value) {
      throw new Error("The passwords do not match.");
    }
    await CRM.auth.updatePassword(password);
    return;
  }
  await CRM.auth.signIn(value("email"), form.elements.password.value);
}
