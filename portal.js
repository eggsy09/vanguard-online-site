(function () {
  "use strict";

  const byId = id => document.getElementById(id);
  const dialog = byId("portal-dialog");
  const content = byId("dialog-content");
  const message = byId("dialog-message");
  const config = window.VanguardPortalConfig || {};
  const number = value => Number(value).toLocaleString("en-US");
  const dollars = cents => (Number(cents) / 100).toLocaleString("en-US", { style: "currency", currency: "USD" });
  const host = () => window.VanguardPortalHost;
  let mode = "signed-out";
  let state = null;
  let publicRanking = null;

  function element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  function button(label, action, secondary) {
    const node = element("button", label, secondary ? "portal-secondary" : "portal-action");
    node.type = "button";
    node.addEventListener("click", action);
    return node;
  }

  function openDialog(title) {
    byId("dialog-title").textContent = title;
    content.replaceChildren();
    message.textContent = "";
    if (!dialog.open) dialog.showModal();
  }

  function say(text) { message.textContent = text; }

  function showError(error) {
    say(error && error.message ? error.message : "The request could not be completed.");
  }

  async function refreshHealth() {
    const badge = byId("online-status");
    const label = badge.querySelector("span");
    if (!config.healthUrl) {
      label.textContent = "Online count unavailable";
      return;
    }
    try {
      const response = await fetch(config.healthUrl, { cache: "no-store" });
      if (!response.ok) throw new Error("Status unavailable");
      const health = await response.json();
      const count = health.activeNativeCharacters ?? health.players;
      if (health.ok !== true || !Number.isSafeInteger(count) || count < 0) throw new Error("Invalid status");
      label.textContent = number(count) + " online";
      badge.classList.add("is-live");
      badge.title = "Current game sessions reported by the game server";
    } catch (_) {
      label.textContent = "Online count unavailable";
      badge.classList.remove("is-live");
      badge.title = "The game status endpoint could not be reached";
    }
  }

  async function refreshRanking() {
    if (!config.rankingUrl) return;
    try {
      const response = await fetch(config.rankingUrl, { cache: "no-store" });
      if (!response.ok) throw new Error("Ranking unavailable");
      const result = await response.json();
      if (!Array.isArray(result.ranking)) throw new Error("Invalid ranking");
      publicRanking = result.ranking;
      const updated = byId("ranking-updated");
      if (updated && result.updatedAt) updated.textContent = "Holdings last changed " + new Date(result.updatedAt).toLocaleString();
    } catch (_) {
      publicRanking = null;
      const updated = byId("ranking-updated");
      if (updated) updated.textContent = "Ranking update unavailable.";
    }
    if (mode === "signed-out") render();
  }

  function createDemo() {
    return {
      account: { characters: [
        { id: "demo-1", name: "Demo Ranger", level: 42, classId: "Ranger", tokens: 150000,
          inventory: [{ id: "battleground-token", count: 150000 }, { id: "health-potion", count: 24 }] },
        { id: "demo-2", name: "Demo Knight", level: 28, classId: "Knight", tokens: 23000,
          inventory: [{ id: "battleground-token", count: 23000 }] }
      ] },
      ranking: [
        { name: "Demo Ranger", tokens: 173000 },
        { name: "Sample Player A", tokens: 128500 },
        { name: "Sample Player B", tokens: 104200 }
      ],
      withdrawals: []
    };
  }

  function render() {
    document.querySelectorAll("[data-portal-connection]").forEach(node => { node.hidden = !!host(); });
    const modeLabel = byId("portal-mode");
    if (modeLabel) modeLabel.textContent = mode === "demo" ? "Demo account · no real payments" :
      mode === "live" ? "Signed in" : "Account access required";
    byId("account-open").textContent = mode === "signed-out" ? "Sign in" : "Account";
    const accountAction = byId("account-action");
    if (accountAction) accountAction.textContent = mode === "signed-out" ? "Sign in to account →" : "Manage account →";
    try {
      if (mode === "demo") sessionStorage.setItem("vanguard-portal-demo", JSON.stringify(state));
      else sessionStorage.removeItem("vanguard-portal-demo");
    } catch (_) {}
    const account = byId("account-content");
    const ranking = byId("ranking-body");
    if (account) account.replaceChildren();
    if (ranking) ranking.replaceChildren();
    if (!state) {
      if (account) account.append(element("p", "Sign in to see your characters, inventory, and withdrawal requests."));
      const inventory = byId("account-inventory");
      if (inventory) inventory.replaceChildren(element("p", "Inventory appears after sign-in."));
      if (ranking) renderRanking(ranking, publicRanking);
      return;
    }
    const characters = state.account?.characters || [];
    if (account && !characters.length) account.append(element("p", "No characters were returned for this account."));
    if (account) characters.forEach(character => {
      const block = element("div", undefined, "account-character");
      block.append(element("strong", character.name || "Character"));
      block.append(element("small", "Level " + (character.level ?? "—") + " · " + (character.classId || "Unknown class") +
        " · " + number(character.tokens || 0) + " tokens"));
      account.append(block);
    });
    if (ranking) renderRanking(ranking, state.ranking || []);
    const inventory = byId("account-inventory");
    if (inventory) {
      inventory.replaceChildren();
      characters.forEach(character => {
        const block = element("div", undefined, "account-character");
        block.append(element("strong", character.name));
        const items = (character.inventory || []).map(item => (item.name || item.id || "Item") + " × " + number(item.count || 1));
        block.append(element("small", items.length ? items.join(" · ") : "No inventory items listed."));
        inventory.append(block);
      });
    }
  }

  function renderRanking(ranking, entries) {
    ranking.replaceChildren();
    if (!entries) {
      const row = element("tr");
      const cell = element("td", "Ranking is currently unavailable.", "table-empty");
      cell.colSpan = 3;
      row.append(cell);
      ranking.append(row);
      return;
    }
    if (!entries.length) {
      const row = element("tr");
      const cell = element("td", "No token holdings to display.", "table-empty");
      cell.colSpan = 3;
      row.append(cell);
      ranking.append(row);
    }
    entries.slice(0, 100).forEach((entry, index) => {
      const row = element("tr");
      row.append(element("td", String(index + 1)), element("td", entry.name), element("td", number(entry.tokens)));
      ranking.append(row);
    });
  }

  async function refreshAccount() {
    if (mode === "live") state = await host().getPortal();
    render();
  }

  function signInDialog() {
    openDialog("Sign in to Vanguard");
    content.append(element("p", "Use the same email and password you use for your existing Vanguard account. Website sign-in does not create a separate game account."));
    if (!host() || typeof host().signIn !== "function") {
      content.append(element("p", window.VanguardPortalHostError?.message || "Account sign-in is not configured on the game server."));
      return;
    }
    const form = element("form");
    const emailLabel = element("label", "Email address");
    const email = element("input");
    email.type = "email"; email.autocomplete = "username"; email.required = true;
    emailLabel.append(email);
    const passwordLabel = element("label", "Password");
    const password = element("input");
    password.type = "password"; password.autocomplete = "current-password"; password.required = true;
    passwordLabel.append(password);
    const submit = element("button", "Sign in with email", "portal-action");
    submit.type = "submit";
    form.append(emailLabel, passwordLabel, submit);
    form.addEventListener("submit", async event => {
      event.preventDefault();
      submit.disabled = true;
      try {
        await host().signIn(email.value, password.value);
        state = await host().getPortal();
        mode = "live";
        render();
        accountDialog();
      } catch (error) { showError(error); }
      finally { submit.disabled = false; }
    });
    content.append(form);
    if (typeof host().signInGoogle === "function") {
      content.append(button("Continue with Google", async () => {
        try {
          await host().signInGoogle();
          state = await host().getPortal();
          mode = "live";
          render();
          accountDialog();
        } catch (error) { showError(error); }
      }, true));
    }
    if (config.allowDemo) content.append(button("Explore demo account", () => {
      mode = "demo";
      state = createDemo();
      render();
      accountDialog();
    }, true));
  }

  function accountDialog() {
    if (!state) return signInDialog();
    openDialog("Account information");
    if (mode === "demo") content.append(element("p", "This is sample data. No real account or payment is affected.", "demo-notice"));
    (state.account?.characters || []).forEach(character => {
      const block = element("div", undefined, "account-character");
      block.append(element("strong", character.name));
      block.append(element("small", "Level " + (character.level ?? "—") + " · " + (character.classId || "Unknown class")));
      const inventory = character.inventory || [];
      const items = inventory.map(item => (item.name || item.id || "Item") + " × " + number(item.count || 1));
      block.append(element("small", items.length ? items.join(" · ") : "No inventory items listed."));
      content.append(block);
    });
    const actions = element("div", undefined, "dialog-buttons");
    actions.append(button("Withdrawals", withdrawalDialog));
    actions.append(button("Sign out", async () => {
      try {
        if (mode === "live" && host().signOut) await host().signOut();
        mode = "signed-out";
        state = null;
        render();
        dialog.close();
      } catch (error) { showError(error); }
    }, true));
    content.append(actions);
    if (mode === "demo" || (state.adminAllowed === true && typeof host()?.getAdminQueue === "function"))
      content.append(button(mode === "demo" ? "Demo admin review" : "Admin review", adminDialog, true));
  }

  function demoRequest(characterId, tokens) {
    const character = state.account.characters.find(item => item.id === characterId);
    if (!character || character.tokens < tokens) throw new Error("This character does not have enough tokens.");
    character.tokens -= tokens;
    const stack = character.inventory.find(item => item.id === "battleground-token");
    if (stack) stack.count = character.tokens;
    state.withdrawals.unshift({ id: "demo-" + (state.withdrawals.length + 1), characterId,
      characterName: character.name, tokens, usdCents: tokens / 100, status: "pending", createdAt: Date.now() });
    updateDemoRanking();
  }

  function updateDemoRanking() {
    const total = state.account.characters.reduce((sum, character) => sum + character.tokens, 0);
    const own = state.ranking.find(entry => entry.name === "Demo Ranger");
    if (own) own.tokens = total;
    state.ranking.sort((a, b) => b.tokens - a.tokens || a.name.localeCompare(b.name));
  }

  function withdrawalDialog() {
    if (!state) return signInDialog();
    openDialog("Withdraw tokens");
    if (mode === "demo") content.append(element("p", "Demo only. Requests here do not move real tokens or money.", "demo-notice"));
    content.append(element("p", "Minimum $10.00 USD. Enter tokens in multiples of 100 for amounts in whole cents. Requested tokens are reserved until the admin approves or rejects the request. Payment is released manually."));
    if (mode === "live" && state.withdrawalsEnabled !== true) {
      content.append(element("p", "Website withdrawals are not open for this account yet. Team-account testing is still in progress."));
      return;
    }
    const form = element("form");
    const selectLabel = element("label", "Character");
    const select = element("select");
    select.id = "withdraw-character";
    selectLabel.htmlFor = select.id;
    (state.account?.characters || []).forEach(character => {
      const option = element("option", character.name + " · " + number(character.tokens || 0) + " tokens");
      option.value = character.id;
      select.append(option);
    });
    const amountLabel = element("label", "Number of tokens");
    const amount = element("input");
    amount.id = "withdraw-amount";
    amount.type = "number";
    amount.min = "100000";
    amount.step = "100";
    amount.value = "100000";
    amount.required = true;
    amountLabel.htmlFor = amount.id;
    const estimate = element("p", "Estimated value " + dollars(1000));
    amount.addEventListener("input", () => {
      const value = Number(amount.value);
      estimate.textContent = Number.isSafeInteger(value) && value >= 0 ?
        "Estimated value " + dollars(Math.floor(value / 100)) : "Enter a valid token amount.";
    });
    const submit = element("button", "Request withdrawal", "portal-action");
    submit.type = "submit";
    form.append(selectLabel, select, amountLabel, amount, estimate, submit);
    form.addEventListener("submit", async event => {
      event.preventDefault();
      const tokens = Number(amount.value);
      if (!Number.isSafeInteger(tokens) || tokens < 100000 || tokens % 100 !== 0) {
        say("Enter at least 100,000 tokens in multiples of 100.");
        return;
      }
      submit.disabled = true;
      try {
        if (mode === "demo") demoRequest(select.value, tokens);
        else await host().requestWithdrawal({ characterId: select.value, tokens });
        try {
          await refreshAccount();
          withdrawalDialog();
          say("Withdrawal requested. It is awaiting admin review.");
        } catch (_) {
          content.replaceChildren(element("p", "Your request was submitted. Reload your account to see its status."));
          say("Withdrawal requested.");
        }
      } catch (error) { showError(error); }
      finally { submit.disabled = false; }
    });
    content.append(form);
    const history = element("div");
    history.append(element("h3", "Request history"));
    if (!(state.withdrawals || []).length) history.append(element("p", "No withdrawal requests yet."));
    (state.withdrawals || []).forEach(request => {
      const row = element("div", undefined, "withdrawal-entry");
      row.append(element("div", (request.characterName || "Character") + " · " + dollars(request.usdCents) + " · " + request.status));
      if (request.status === "pending" && (mode === "demo" || typeof host()?.cancelWithdrawal === "function")) {
        row.append(button("Cancel request", async () => {
          try {
            if (mode === "demo") {
              const character = state.account.characters.find(item => item.id === request.characterId);
              character.tokens += request.tokens;
              const stack = character.inventory.find(item => item.id === "battleground-token");
              if (stack) stack.count = character.tokens;
              request.status = "cancelled";
              updateDemoRanking();
            } else await host().cancelWithdrawal(request.id);
            await refreshAccount();
            withdrawalDialog();
          } catch (error) { showError(error); }
        }, true));
      }
      history.append(row);
    });
    content.append(history);
  }

  async function adminDialog() {
    if (mode !== "demo" && !(state?.adminAllowed === true && typeof host()?.getAdminQueue === "function")) return;
    openDialog(mode === "demo" ? "Demo admin review" : "Admin review");
    if (mode === "demo")
      content.append(element("p", "Preview the manual review process. These actions affect sample data only.", "demo-notice"));
    let requests;
    try {
      requests = mode === "demo" ? state.withdrawals.filter(request => ["pending", "approved"].includes(request.status)) :
        await host().getAdminQueue();
    } catch (error) { showError(error); return; }
    if (!requests.length) content.append(element("p", "No requests awaiting review or release."));
    requests.forEach(request => {
      const row = element("div", undefined, "withdrawal-entry");
      row.append(element("div", request.characterName + " · " + dollars(request.usdCents) + " · " + request.status));
      const decide = async status => {
        if (mode === "live") {
          let reference;
          if (status === "released") {
            reference = window.prompt("Enter the reference for the payment you already released manually.");
            if (!reference?.trim()) return;
          }
          try {
            await host().reviewWithdrawal({ id: request.id, decision: status, releaseReference: reference });
            await refreshAccount();
            await adminDialog();
          } catch (error) { showError(error); }
          return;
        }
        if (status === "rejected") {
          const character = state.account.characters.find(item => item.id === request.characterId);
          character.tokens += request.tokens;
          const stack = character.inventory.find(item => item.id === "battleground-token");
          if (stack) stack.count = character.tokens;
          updateDemoRanking();
        }
        request.status = status;
        render();
        adminDialog();
      };
      if (request.status === "pending") row.append(button("Approve", () => decide("approved")));
      if (request.status === "approved") row.append(button("Mark manually released", () => decide("released")));
      row.append(button("Reject", () => decide("rejected"), true));
      content.append(row);
    });
    content.append(button("Back to account", accountDialog, true));
  }

  byId("dialog-close").addEventListener("click", () => dialog.close());
  byId("account-open").addEventListener("click", accountDialog);
  byId("account-action")?.addEventListener("click", accountDialog);
  byId("withdraw-open")?.addEventListener("click", withdrawalDialog);
  byId("withdraw-history")?.addEventListener("click", withdrawalDialog);
  try {
    const demo = config.allowDemo && sessionStorage.getItem("vanguard-portal-demo");
    if (demo) {
      const saved = JSON.parse(demo);
      if (Array.isArray(saved?.account?.characters) && Array.isArray(saved.ranking) && Array.isArray(saved.withdrawals)) {
        mode = "demo";
        state = saved;
      }
    }
  } catch (_) {}
  async function restoreLiveSession() {
    if (mode !== "signed-out" || typeof host()?.restoreSession !== "function") return;
    try {
      if (await host().restoreSession()) {
        state = await host().getPortal();
        mode = "live";
        render();
      }
    } catch (_) {}
  }
  window.addEventListener("vanguard-portal-host-ready", restoreLiveSession);
  window.addEventListener("vanguard-portal-host-ready", render);
  window.addEventListener("vanguard-portal-host-error", () => {
    const error = window.VanguardPortalHostError;
    document.querySelectorAll("[data-portal-connection]").forEach(node => {
      node.hidden = false;
      node.textContent = error?.message || "Website account access is unavailable. Please try again later.";
    });
    const modeLabel = byId("portal-mode");
    if (modeLabel) modeLabel.textContent = "Account service unavailable";
  });
  render();
  restoreLiveSession();
  refreshHealth();
  if (byId("ranking-body")) refreshRanking();
  if (Number(config.refreshMs) >= 30000) window.setInterval(() => {
    refreshHealth();
    if (byId("ranking-body")) refreshRanking();
  }, Number(config.refreshMs));
})();
