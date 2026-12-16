/* Supabase Auth and the signed-in profile. The CRM stays hidden until a session exists. */

const TITLES = {
  missing: "Setup",
  signin: "Sign in",
  signup: "Create account",
  forgot: "Reset password",
  notice: "Check your email",
  recovery: "New password",
  pending: "Workspace",
  failed: "Workspace"
};

let recovery = false;
let holdNotice = false;
let activeUserId = "";
let generation = 0;

function redirectTo() {
  return window.location.origin + window.location.pathname;
}

function readConfig() {
  const config = window.CRM_CONFIG;
  if (!config || typeof config !== "object") return null;
  const url = String(config.url || "").trim().replace(/\/$/, "");
  const anonKey = String(config.anonKey || "").trim();
  if (!url || !anonKey) return null;
  if (url.includes("YOUR_PROJECT") || anonKey.includes("YOUR_PUBLISHABLE")) return null;
  if (!/^https?:\/\//.test(url)) return null;
  return { url, anonKey };
}

function linkError() {
  const hash = new URLSearchParams(window.location.hash.replace(/^#/, ""));
  const query = new URLSearchParams(window.location.search);
  const message = hash.get("error_description") || query.get("error_description") || "";
  if (hash.get("type") === "recovery" || query.get("type") === "recovery") recovery = true;
  if (message && !hash.get("access_token") && !query.get("code")) {
    window.history.replaceState({}, "", redirectTo());
  }
  return message.replace(/\+/g, " ");
}

function gate() {
  return document.getElementById("gate");
}

function showGate() {
  document.getElementById("shell").hidden = true;
  gate().hidden = false;
}

function showScreen(mode, extras) {
  showGate();
  document.title = `${TITLES[mode] || "Sign in"} · CRM`;
  CRM.authView.render(gate(), mode, extras);
}

function paintAccount() {
  const account = CRM.account;
  if (!account) return;
  const name = document.querySelector("[data-account-name]");
  const email = document.querySelector("[data-account-email]");
  const workspace = document.querySelector("[data-account-workspace]");
  if (name) name.textContent = account.fullName || "Account";
  if (email) email.textContent = account.email;
  if (workspace) workspace.textContent = account.workspaceName;
}

function explain(error) {
  const message = error && error.message ? error.message : "Something went wrong. Try again.";
  return new Error(message);
}

async function loadAccount(session) {
  const userId = session.user.id;
  const { data: membership, error } = await CRM.supabase
    .from("workspace_members")
    .select("workspace_id, role")
    .eq("user_id", userId)
    .order("workspace_id")
    .limit(1)
    .maybeSingle();
  if (error) throw error;
  if (!membership) return false;

  const { data: profile, error: profileError } = await CRM.supabase
    .from("profiles")
    .select("full_name, email")
    .eq("id", userId)
    .maybeSingle();
  if (profileError) throw profileError;

  const { data: workspace, error: workspaceError } = await CRM.supabase
    .from("workspaces")
    .select("name")
    .eq("id", membership.workspace_id)
    .maybeSingle();
  if (workspaceError) throw workspaceError;

  CRM.account = {
    userId,
    email: session.user.email || (profile && profile.email) || "",
    fullName: (profile && profile.full_name) || "",
    workspaceId: membership.workspace_id,
    workspaceName: (workspace && workspace.name) || "",
    role: membership.role
  };
  CRM.store.setWorkspace(membership.workspace_id);
  return true;
}

async function enterApp(session) {
  const ticket = ++generation;
  try {
    const ready = await loadAccount(session);
    if (ticket !== generation) return;
    if (!ready) {
      activeUserId = "";
      showScreen("pending", {
        message: "Confirm your email, then sign in. If you already confirmed it, wait a moment and try again."
      });
      return;
    }
    await CRM.store.load();
    if (ticket !== generation) return;
    activeUserId = session.user.id;
    document.getElementById("shell").hidden = false;
    gate().hidden = true;
    paintAccount();
    CRM.show("dashboard");
  } catch (error) {
    if (ticket !== generation) return;
    activeUserId = "";
    showScreen("failed", { message: explain(error).message });
  }
}

function onAuth(event, session) {
  if (event === "PASSWORD_RECOVERY") recovery = true;
  if (recovery && event !== "SIGNED_OUT") {
    if (session) showScreen("recovery");
    return;
  }
  if (!session) {
    if (holdNotice) return;
    activeUserId = "";
    recovery = false;
    CRM.store.clear();
    CRM.account = null;
    showScreen("signin", openingError ? { error: openingError } : null);
    openingError = "";
    return;
  }
  if (session.user.id === activeUserId && document.getElementById("shell").hidden === false) return;
  holdNotice = false;
  enterApp(session);
}

let openingError = "";

CRM.auth = {
  start() {
    openingError = linkError();
    const config = readConfig();
    if (!config || typeof supabase === "undefined" || !supabase.createClient) {
      showScreen("missing");
      return;
    }
    CRM.supabase = supabase.createClient(config.url, config.anonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true
      }
    });
    CRM.supabase.auth.onAuthStateChange((event, session) => {
      setTimeout(() => onAuth(event, session), 0);
    });
  },

  show(mode) {
    holdNotice = false;
    showScreen(mode);
  },

  async retry() {
    try {
      const { data, error } = await CRM.supabase.auth.getSession();
      if (error) throw error;
      onAuth("SIGNED_IN", data.session);
    } catch (error) {
      showScreen("failed", { message: explain(error).message });
    }
  },

  async signIn(email, password) {
    holdNotice = false;
    const { error } = await CRM.supabase.auth.signInWithPassword({ email, password });
    if (error) throw explain(error);
  },

  async signUp(input) {
    holdNotice = true;
    const { data, error } = await CRM.supabase.auth.signUp({
      email: input.email,
      password: input.password,
      options: {
        data: {
          full_name: input.fullName,
          company_name: input.companyName
        },
        emailRedirectTo: redirectTo()
      }
    });
    if (error) {
      holdNotice = false;
      throw explain(error);
    }
    if (data.session) {
      holdNotice = false;
      return;
    }
    showScreen("notice", {
      message: "Check your email and open the confirmation link. Then sign in. Your workspace is created when the email is confirmed."
    });
  },

  async sendReset(email) {
    holdNotice = true;
    const { error } = await CRM.supabase.auth.resetPasswordForEmail(email, {
      redirectTo: redirectTo()
    });
    if (error) {
      holdNotice = false;
      throw explain(error);
    }
    showScreen("notice", {
      message: "Check your email for a link to choose a new password."
    });
  },

  async updatePassword(password) {
    const { error } = await CRM.supabase.auth.updateUser({ password });
    if (error) throw explain(error);
    recovery = false;
    window.history.replaceState({}, "", redirectTo());
    const { data, error: sessionError } = await CRM.supabase.auth.getSession();
    if (sessionError) throw explain(sessionError);
    await enterApp(data.session);
  },

  async signOut() {
    holdNotice = false;
    recovery = false;
    activeUserId = "";
    generation += 1;
    CRM.store.clear();
    CRM.account = null;
    showScreen("signin");
    if (CRM.supabase) await CRM.supabase.auth.signOut();
  },

  async updateAccount(input) {
    const account = CRM.account;
    if (!account) throw new Error("Sign in again before changing the account.");
    const workspaceName = String(input.workspaceName || "").trim();
    if (account.role === "owner" && !workspaceName) {
      throw new Error("The workspace needs a name.");
    }

    const { data: profile, error } = await CRM.supabase
      .from("profiles")
      .update({ full_name: String(input.fullName || "").trim() })
      .eq("id", account.userId)
      .select("full_name")
      .maybeSingle();
    if (error) throw explain(error);
    if (!profile) throw new Error("The name could not be saved.");
    account.fullName = profile.full_name;

    if (account.role === "owner") {
      const { data: workspace, error: workspaceError } = await CRM.supabase
        .from("workspaces")
        .update({ name: workspaceName })
        .eq("id", account.workspaceId)
        .select("name")
        .maybeSingle();
      if (workspaceError) throw explain(workspaceError);
      if (!workspace) throw new Error("The workspace name could not be saved.");
      account.workspaceName = workspace.name;
    }
    paintAccount();
  },

  paintAccount
};
