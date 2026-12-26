(function () {
  "use strict";
  const byId = id => document.getElementById(id);
  const status = byId("admin-status");
  const queue = byId("admin-queue");
  const signIn = byId("admin-signin");
  const signOut = byId("admin-signout");
  const refresh = byId("admin-refresh");
  const authDialog = byId("admin-auth-dialog");
  const authForm = byId("admin-auth-form");
  const authMessage = byId("admin-auth-message");
  const authEmail = byId("admin-email");
  const authPassword = byId("admin-password");
  const googleSignIn = byId("admin-google");
  const host = () => window.VanguardPortalHost;
  let busy = false;

  function node(tag, value, className) {
    const item = document.createElement(tag);
    if (value !== undefined) item.textContent = value;
    if (className) item.className = className;
    return item;
  }
  function setMessage(value) { status.textContent = value; }
  function setAuthenticated(value) {
    signIn.hidden = value;
    signOut.hidden = !value;
    refresh.hidden = !value;
  }
  function money(cents) {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" }).format(Number(cents || 0) / 100);
  }
  function lock(value) {
    busy = value;
    queue.querySelectorAll("button").forEach(button => { button.disabled = value; });
    refresh.disabled = value;
  }
  async function loadQueue() {
    if (busy) return;
    if (!host() || typeof host().getAdminQueue !== "function") {
      setMessage("Admin service is not connected.");
      return;
    }
    lock(true);
    setMessage("Loading requests…");
    queue.replaceChildren(node("p", "Loading withdrawal requests…"));
    try {
      const requests = await host().getAdminQueue();
      if (!Array.isArray(requests)) throw new Error("The admin service returned an invalid queue.");
      queue.replaceChildren();
      if (!requests.length) queue.append(node("p", "There are no withdrawal requests."));
      requests.forEach(request => {
        const row = node("article", undefined, "account-character");
        const title = node("strong", (request.characterName || "Character") + " · " + money(request.usdCents));
        const details = node("small", "Account: " + (request.accountName || request.accountUid || request.accountId || "Unavailable") +
          " · Character: " + (request.characterId || "Unavailable") +
          " · Tokens: " + Number(request.tokens || 0).toLocaleString("en-US") +
          " · Status: " + (request.status || "unknown") +
          (request.createdAt ? " · Submitted: " + new Date(request.createdAt).toLocaleString() : ""));
        row.append(title, details);
        const actions = node("div", undefined, "dialog-buttons");
        if (request.status === "pending") {
          actions.append(actionButton("Approve", () => decide(request, "approved")));
          actions.append(actionButton("Reject", () => decide(request, "rejected"), true));
        } else if (request.status === "approved") {
          actions.append(actionButton("Mark paid manually", () => decide(request, "released")));
          actions.append(actionButton("Reject", () => decide(request, "rejected"), true));
        }
        if (actions.childElementCount) row.append(actions);
        queue.append(row);
      });
      setMessage(requests.length + " request(s) loaded.");
    } catch (error) {
      queue.replaceChildren(node("p", error.message || "Could not load the admin queue."));
      setMessage("Queue unavailable.");
    } finally { lock(false); }
  }
  function actionButton(label, action, secondary) {
    const button = node("button", label, secondary ? "portal-secondary" : "portal-action");
    button.type = "button";
    button.addEventListener("click", action);
    return button;
  }
  async function decide(request, decision) {
    if (busy || !host() || typeof host().reviewWithdrawal !== "function") return;
    let releaseReference;
    if (decision === "released") {
      releaseReference = window.prompt("Enter the reference for the payment already sent manually.");
      if (!releaseReference || !releaseReference.trim()) return;
    }
    const confirmation = decision === "rejected" ? "Reject this request? The game account service must return the reserved tokens." :
      decision === "approved" ? "Approve this withdrawal request?" : "Confirm that this payment has already been sent manually?";
    if (!window.confirm(confirmation)) return;
    lock(true);
    try {
      await host().reviewWithdrawal({ id: request.id, decision, releaseReference });
      lock(false);
      setMessage(decision === "released" ? "Payment marked as paid." : "Request " + decision + ".");
      await loadQueue();
    } catch (error) {
      setMessage(error.message || "The decision could not be saved.");
      lock(false);
    }
  }
  async function establishSession() {
    if (!host()) { setMessage(window.VanguardPortalHostError?.message || "Waiting for Vanguard account connection…"); return; }
    setAuthenticated(false);
    if (typeof host().restoreSession === "function") {
      try {
        await host().restoreSession();
        if (typeof host().getPortal === "function") {
          const account = await host().getPortal();
          if (account.adminAllowed === true) {
            setAuthenticated(true);
            await loadQueue();
            return;
          }
          await host().signOut?.();
        }
      } catch (_) {}
    }
    setMessage("Sign in with a Vanguard account authorized for withdrawal administration.");
  }
  signIn.addEventListener("click", () => {
    if (!host()) { setMessage(window.VanguardPortalHostError?.message || "Vanguard account sign-in is unavailable."); return; }
    authMessage.textContent = "";
    authDialog.showModal();
  });
  authForm.addEventListener("submit", async event => {
    event.preventDefault();
    const submit = authForm.querySelector('button[type="submit"]');
    submit.disabled = true;
    try {
      await host().signIn(authEmail.value, authPassword.value);
      const account = await host().getPortal();
      if (account.adminAllowed !== true) {
        await host().signOut();
        throw new Error("This Vanguard account is not authorized to administer withdrawals.");
      }
      authDialog.close();
      authPassword.value = "";
      setAuthenticated(true);
      await loadQueue();
    } catch (error) { authMessage.textContent = error.message || "Sign-in failed."; }
    finally { submit.disabled = false; }
  });
  googleSignIn.addEventListener("click", async () => {
    googleSignIn.disabled = true;
    try {
      await host().signInGoogle();
      const account = await host().getPortal();
      if (account.adminAllowed !== true) {
        await host().signOut();
        throw new Error("This Google account is not authorized to administer withdrawals.");
      }
      authDialog.close();
      setAuthenticated(true);
      await loadQueue();
    } catch (error) { authMessage.textContent = error.message || "Google sign-in failed."; }
    finally { googleSignIn.disabled = false; }
  });
  byId("admin-auth-close").addEventListener("click", () => authDialog.close());

  signOut.addEventListener("click", async () => {
    try { await host()?.signOut?.(); } catch (_) {}
    setAuthenticated(false);
    queue.replaceChildren(node("p", "Admin access is required to view withdrawal requests."));
    setMessage("Signed out.");
  });
  refresh.addEventListener("click", loadQueue);
  window.addEventListener("vanguard-portal-host-ready", establishSession);
  window.addEventListener("vanguard-portal-host-error", () => {
    setAuthenticated(false);
    setMessage(window.VanguardPortalHostError?.message || "The Vanguard account service is unavailable.");
  });
  establishSession();
})();
