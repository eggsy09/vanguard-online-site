# Vanguard Online

Public game information and player portal.

## Existing Vanguard account sign-in

The website portal uses Firebase Authentication against the existing Vanguard Firebase project. It does not register a separate website account. The public Firebase web configuration is fetched from `https://godot.vanguard-online.space/api/portal-config`; the browser then sends the signed-in user's Firebase ID token to the game's authenticated `/api/account/action` endpoint. Character rosters, inventory balances, reservations and request history come from the game server, not browser storage.

The web app requires the Firebase Email/Password provider and/or Google provider already used by the account. The website hostnames must be listed under Firebase Authentication authorized domains. Do not put service-account credentials or admin secrets in this repository.

## Withdrawal administration

The restricted `admin.html` page is a website-only interface. The game account server authorizes administrators by Firebase UID configured in the protected server environment variable `VO_PORTAL_ADMIN_UIDS`. A browser-supplied role or URL does not grant access.

The website submits these authenticated account actions:
- `player-portal-state`: own character roster, inventory and request history
- `player-portal-withdraw`: reserve Battleground Tokens and create a pending request
- `player-portal-cancel`: cancel a pending request and refund its reservation
- `portal-admin-queue`: retrieve the restricted admin queue
- `portal-admin-review`: approve, reject/refund, or mark a manually paid approved request as released

The server is authoritative for account identity, character ownership, token balances, reservations, duplicate-request protection, refunds and administrator authorization. The `released` decision records a payment reference after an administrator has already sent the payment manually; this page does not initiate a payment.

The server-side feature remains disabled for ordinary players by default. Restricted team testing uses `VO_WEBSITE_WITHDRAWALS_TEST_MODE=1` plus explicit player Firebase UIDs in `VO_WEBSITE_WITHDRAWAL_TEST_UIDS`; public access requires `VO_WEBSITE_WITHDRAWALS_ENABLED=1` only after the team-account checklist in the game repository passes. No Godot withdrawal UI is required.
