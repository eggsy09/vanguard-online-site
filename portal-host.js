// Vanguard website bridge: Firebase authenticates the existing account; the game server owns all player data.
(function () {
  "use strict";
  const apiConfigUrl = "https://godot.vanguard-online.space/api/portal-config";
  const pending = new Map();
  let auth = null;
  let app = null;
  let ready = false;

  async function accountAction(payload) {
    if (!auth || !auth.currentUser) throw new Error("Sign in with your existing Vanguard account first.");
    const token = await auth.currentUser.getIdToken();
    const response = await fetch(window.VanguardPortalConfig.apiBase + "/api/account/action", {
      method: "POST",
      cache: "no-store",
      headers: { "Content-Type": "application/json", "Authorization": "Bearer " + token },
      body: JSON.stringify(payload)
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(result.error || "The Vanguard account service is unavailable.");
    return result;
  }

  async function initialize() {
    try {
      const response = await fetch(apiConfigUrl, { cache: "no-store" });
      if (!response.ok) {
        throw new Error("Website sign-in is not configured on the Vanguard server (HTTP " + response.status + ").");
      }
      const config = await response.json();
      if (!response.ok || !config.apiKey || !config.projectId || !config.authDomain || !config.apiBase)
        throw new Error(config.error || "Website sign-in is not configured on the Vanguard server.");
      window.VanguardPortalConfig = Object.assign(window.VanguardPortalConfig || {}, config);
      app = window.firebase.initializeApp({
        apiKey: config.apiKey,
        authDomain: config.authDomain,
        projectId: config.projectId
      }, "vanguard-website-portal");
      auth = app.auth();
      await auth.setPersistence(window.firebase.auth.Auth.Persistence.SESSION);

      window.VanguardPortalHost = {
        signIn: async (email, password) => {
          if (!email || !password) throw new Error("Enter your Vanguard account email and password.");
          return auth.signInWithEmailAndPassword(String(email).trim(), String(password));
        },
        signInGoogle: async () => {
          const provider = new window.firebase.auth.GoogleAuthProvider();
          provider.setCustomParameters({ prompt: "select_account" });
          return auth.signInWithPopup(provider);
        },
        signOut: () => auth.signOut(),
        restoreSession: async () => {
          if (typeof auth.authStateReady === "function") await auth.authStateReady();
          return auth.currentUser;
        },
        accountAction,
        async getPortal() {
          return accountAction({ action: "player-portal-state" });
        },
        async requestWithdrawal({ characterId, tokens }) {
          const key = characterId + ":" + tokens;
          if (!pending.has(key)) pending.set(key, crypto.randomUUID());
          try {
            const result = await accountAction({
              action: "player-portal-withdraw", characterId, tokens, requestId: pending.get(key)
            });
            pending.delete(key);
            return result;
          } catch (error) {
            // Keep the same idempotency key if the browser retries an uncertain request.
            throw error;
          }
        },
        cancelWithdrawal: id => accountAction({ action: "player-portal-cancel", withdrawalId: id }),
        getAdminQueue: () => accountAction({ action: "portal-admin-queue" }),
        reviewWithdrawal: request => accountAction({
          action: "portal-admin-review", id: request.id, decision: request.decision,
          releaseReference: request.releaseReference || ""
        })
      };
      ready = true;
      window.dispatchEvent(new Event("vanguard-portal-host-ready"));
      auth.onAuthStateChanged(() => window.dispatchEvent(new Event("vanguard-portal-auth-changed")));
    } catch (error) {
      window.VanguardPortalHostError = error;
      window.dispatchEvent(new Event("vanguard-portal-host-error"));
    }
  }

  window.attachVanguardPortal = function (application) {
    // Kept as a compatibility hook for an embedded game host; the website now
    // authenticates directly with Firebase and calls the same authoritative API.
    if (application && typeof application.accountAction === "function") {
      window.VanguardPortalEmbeddedHost = application;
    }
    return window.VanguardPortalHost;
  };
  initialize();
})();
