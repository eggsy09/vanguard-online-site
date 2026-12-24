// Connect this adapter to the host's existing Vanguard session and account API.
// It delegates sign-in and requests to the host's existing application.
window.attachVanguardPortal = function (application) {
  "use strict";
  const pending = new Map();
  window.VanguardPortalHost = {
    signIn: () => application.signIn(),
    signOut: () => application.signOut(),
    async getPortal() {
      const result = await application.accountAction({ action: "player-portal-state" });
      result.adminAllowed = application.isPortalAdmin?.() === true;
      return result;
    },
    async requestWithdrawal({ characterId, tokens }) {
      const key = characterId + ":" + tokens;
      if (!pending.has(key)) pending.set(key, crypto.randomUUID());
      const result = await application.accountAction({
        action: "player-portal-withdraw", characterId, tokens, requestId: pending.get(key)
      });
      pending.delete(key);
      return result;
    },
    cancelWithdrawal: id => application.accountAction({ action: "player-portal-cancel", withdrawalId: id })
  };
  if (application.restoreSession) window.VanguardPortalHost.restoreSession = () => application.restoreSession();
  if (application.getAdminQueue && application.reviewWithdrawal) {
    window.VanguardPortalHost.getAdminQueue = () => application.getAdminQueue();
    window.VanguardPortalHost.reviewWithdrawal = request => application.reviewWithdrawal(request);
  }
  window.dispatchEvent(new Event("vanguard-portal-host-ready"));
};
