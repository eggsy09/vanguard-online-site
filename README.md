# Vanguard Online

Public game information and player portal.


## Withdrawal administration

The restricted `admin.html` page is a website-only interface. It does not grant access by URL: the signed-in Vanguard account must be explicitly authorized by the game account service (`adminAllowed === true`). The host application must provide the existing session bridge through `attachVanguardPortal(application)` and implement:

- `signIn()`, `signOut()`, and optional `restoreSession()`
- `accountAction({ action: "player-portal-state" })`, returning the signed-in account's characters and withdrawal history
- `isPortalAdmin()`, evaluated by the trusted host, not by a browser-supplied role
- `getAdminQueue()`, returning authorized withdrawal requests
- `reviewWithdrawal({ id, decision, releaseReference })`, accepting `approved`, `rejected`, or `released`

The game/account service remains authoritative for identity, balances, token reservation and restoration, duplicate-request protection, admin authorization, and immutable decision/payment records. Never trust a token balance, admin flag, or payment status supplied by the browser. The website only displays the data and submits authenticated actions.

The `released` decision means the administrator has already sent the payment manually and is recording its reference; this page does not initiate a payment. Do not enable public withdrawals until the account-service bridge and authorization have been implemented and tested with team accounts.
