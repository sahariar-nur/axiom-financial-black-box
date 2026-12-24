> **Current-status pointer — 2026-12-24.** The production Regular Web Application is configured for the Railway origin and a live owner session was observed at `/auth/profile`. Historical setup blockers below remain historical; clean-session login/logout, MFA, recovery and full CSRF acceptance remain unverified.\n\n# AXIOM Auth0 Live Verification Checklist

> **Current-status pointer — 2026-12-24.** This file is an operational setup record with historical troubleshooting entries. Local Auth0/Admin browser verification is recorded in the V2 readiness evidence and the master audit. No production-hosted Auth0 application, callback, logout URL or secret is configured in this workspace.

Status: **provider app configured; callback troubleshooting found rejected client authentication; live website login remains incomplete**.

## Current Auth0 dashboard evidence

The user signed in to the Auth0 dashboard. The tenant has an AXIOM Regular Web Application, using the tenant's existing default application record. Its saved settings are:

- Domain: `dev-6ut4jws2ald42lxc.us.auth0.com`.
- Application type: Regular Web Application.
- Allowed callback: `http://localhost:3000/auth/callback`.
- Allowed logout URL: `http://localhost:3000/`.
- Allowed web origin: `http://localhost:3000`.
- Grant types: Authorization Code and Refresh Token enabled; Implicit, Client Credentials, Password, and other unused grant types disabled.
- Profile scopes: `profile` and `email`; OIDC adds `openid`. Refresh Token grant is enabled for the existing SDK `offline_access` scope. No API audience is configured.

The dashboard's client secret was not revealed, copied, or recorded by the assistant. No Auth0 values have yet been supplied to the local application runtime. The earlier readiness-only statements below are historical and are superseded only by this current provider-app configuration evidence; they remain correct for the period when they were written.

AXIOM is a responsive browser-based website. This checklist applies to the server-side Auth0 Next.js SDK integration only.

## Application type

Create a **Regular Web Application** in the Auth0 dashboard. The installed package is `@auth0/nextjs-auth0` v4.35.0 and the project uses the SDK v4 `src/proxy.ts` integration. Do not use a Single Page Application configuration and do not add browser-held client secrets.

## Required environment variables

Set these only in a local secret store or deployment secret manager. Never place real values in chat, Git, `.env.example`, browser code, or ordinary project documentation.

- `AUTH0_DOMAIN`: the tenant domain only, without credentials, port, query, fragment, or path. The application requires HTTPS.
- `AUTH0_CLIENT_ID`: the Regular Web Application client ID.
- `AUTH0_CLIENT_SECRET`: the Regular Web Application client secret.
- `AUTH0_SECRET`: exactly 64 hexadecimal characters used to encrypt the server session cookie.
- `APP_BASE_URL`: the exact origin of this AXIOM deployment. Development may use loopback HTTP; production must use HTTPS.

The existing placeholder names are in `.env.example`.

### Protected local Windows setup

Do not create `.env` files. The production Credential Manager helper is in `scripts/local-runtime.ps1` and stores the four Auth0 values under AXIOM-specific Windows Credential Manager targets. The setup command accepts only the public domain and client ID as arguments; it prompts for the client secret using a hidden secure prompt and generates a fresh 64-hex-character `AUTH0_SECRET` internally. It refuses to overwrite any existing AXIOM Auth0 Credential Manager target.

After opening PowerShell, run the following from any directory:

```powershell
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "D:\Project_AXIOM\scripts\local-runtime.ps1" -ConfigureAuth0 -Auth0Domain "dev-6ut4jws2ald42lxc.us.auth0.com" -Auth0ClientId "9sgKWkOuDCGWUKTl4DrxemuhQVjG8EfL"
```

At the hidden prompt, paste the client secret directly from the Auth0 dashboard. No characters should appear. Never paste it into chat, a text file, command arguments, or project files. The script reports only whether protected storage succeeded. Then start the website with:

```powershell
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "D:\Project_AXIOM\scripts\local-runtime.ps1" -Mode app -WithAuth0 -NpmScript dev
```

This loads the database application's existing protected credential and the Auth0 credentials into the website process environment for its lifetime, then clears the PowerShell environment on exit. Same-user processes can inspect their own process environment; this local mechanism is not a hardware-backed vault.

## Auth0 dashboard URLs

Use the exact origin selected in `APP_BASE_URL`; do not add wildcard or lookalike origins.

- **Allowed Callback URLs:** `<APP_BASE_URL>/auth/callback`
- **Allowed Logout URLs:** `<APP_BASE_URL>/`
- **Allowed Web Origins:** `<APP_BASE_URL>`

The SDK v4 mounts `/auth/login`, `/auth/logout`, `/auth/callback`, `/auth/profile`, `/auth/access-token`, and `/auth/backchannel-logout` through the proxy. AXIOM currently uses a fixed `/dashboard` login return path and validates same-origin mutation requests in its application API.

## OIDC scopes and tokens

The installed SDK source currently defaults to:

`openid profile email offline_access`

AXIOM does not currently configure an audience or custom scope. `openid`, `profile`, and `email` support the identity session; `offline_access` permits refresh-token behavior and must be approved as part of the provider decision. If refresh tokens are not required, explicitly choosing the smaller scope `openid profile email` should be reviewed and tested as an authentication change before implementation. No API audience is configured in this phase.

## Session and cookie requirements

The local implementation configures:

- Rolling sessions enabled.
- 8-hour absolute session duration.
- 30-minute inactivity duration.
- SameSite `Lax` session and transaction cookies.
- Secure cookies in production.
- Production session name `__Host-axiom-session` with path `/`.
- Development session name `axiom-session-local`.
- Auth0 SDK encrypted session cookies; no localStorage bearer session is used.
- Server-side subject mapping to an active internal AXIOM user on every protected request.
- Server-side workspace membership and role lookup on every protected operation.

Changing `AUTH0_SECRET` invalidates existing local cookies; clear only the relevant local browser cookies after an approved rotation. Never copy session cookies or tokens into tickets, logs, chat, or source.

## Live verification procedure

With a user-approved test tenant and test identity only:

1. Confirm the Auth0 application is a Regular Web Application.
2. Add only the exact callback, logout, and web-origin values above.
3. Set the environment variables through a secure local mechanism.
4. Verify login redirects to the configured Auth0 issuer.
5. Verify a successful callback creates a session and maps the provider `sub` to the intended active AXIOM user.
6. Verify an unmapped, disabled, malformed, expired, or tampered session is denied.
7. Verify revoked workspace membership immediately loses access.
8. Verify Admin, Operator, and Auditor permissions against real sessions.
9. Verify logout clears the local session and the provider logout redirect stays on an allowed origin.
10. Verify callback state/nonce, issuer, audience, redirect, CSRF/origin, and session expiry behavior with captured sanitized evidence.

Do not mark any live check passed from local SDK tests alone.

## MFA and recovery review

Before real user data or production use, verify in the Auth0 tenant and document the evidence for:

- MFA enrollment and enforcement for Admin users.
- Recovery-factor policy and support ownership.
- Account-lockout and suspicious-login notifications.
- Session revocation behavior after password reset, MFA reset, or account disablement.
- Provider data region, retention, and contractual terms.
- Logout and refresh-token revocation behavior for the chosen scope.

These are provider-backed checks and remain **UNVERIFIED** until performed against an approved tenant.

## Current blockers

- Windows Credential Manager contains all four AXIOM Auth0 entries, and the protected runtime wrapper loads them into the server process without printing their values.
- A real Auth0 username/password login succeeded, but Auth0 recorded a failed authorization-code exchange with `Unauthorized` for the AXIOM client. The dashboard confirms this is the same Regular Web Application and tenant used by the website. Its client authentication method is **Client Secret (Post)**. The installed Next.js SDK uses `ClientSecretPost`, and `APP_BASE_URL` is `http://localhost:3000`, matching the exact allowed callback `http://localhost:3000/auth/callback`.
- A protected, non-printing credential-shape check found that the stored client-secret entry is exactly one character long and contains a control character. This is malformed input, not a valid Auth0 client secret. A token-endpoint diagnostic using a deliberately invalid synthetic authorization code returned HTTP 401 with OAuth error `access_denied` and description `Unauthorized`, confirming rejection before code validation. The previous guarded refresh wrote this malformed value because the prompt checked only for non-empty input. Its value was never displayed or logged. Do not reuse it or rotate the Auth0 secret as part of this correction.
- The exact latest Auth0 tenant event is a `feacft` Failed Exchange for AXIOM, description `Unauthorized`, at `2026-12-22T12:37:36.641Z`. The associated user login immediately before it succeeded. Auth0's log does not include a more specific token endpoint cause; the code field is masked.
- The callback state transaction was present far enough for the SDK to attempt token exchange. Full state/nonce acceptance is not established until a successful callback completes. No authenticated AXIOM session, protected API workflow, or logout has yet been verified.
- An Auth0 subject must map to an active AXIOM user and workspace membership. The application intentionally has no self-service identity/membership creation path. Do not fabricate a mapping; an Admin role grant requires a separately authorized, auditable provisioning path.
- MFA enforcement, recovery-factor policy, provider region/retention, and production security remain unverified.
- The Auth0 trial UI displayed an upgrade prompt. No plan was purchased or paid feature enabled.

### Current authenticated-session verification (2026-12-23)

- The protected Credential Manager entry now passes the production validator and an in-memory read-back comparison. A synthetic authorization-code probe returned HTTP 403 `invalid_grant` (`Invalid authorization code`), confirming that the Auth0 client credentials are accepted without exposing the secret.
- A fresh browser session reached `/auth/profile`, which returned the signed-in Auth0 profile and provider subject. This verifies callback completion and a valid encrypted AXIOM session cookie; the cookie itself remains HttpOnly and was not read or logged.
- The same browser session received HTTP 401 `{"error":"authentication_required"}` from `GET /api/v1/workspaces`.
- A read-only query under `axiom_owner` found zero rows in `axiom.users`, `axiom.workspaces`, and active `axiom.memberships`, including no internal identity mapping for the signed-in provider subject. The application correctly fails closed rather than creating a mapping automatically.
- Auth0 integration is therefore **blocked on explicit internal provisioning**: an authorized operator must create the matching `axiom.users` identity, an approved workspace, and an active membership/role through the existing least-privilege provisioning path. Do not fabricate or insert this mapping during login troubleshooting.

### Correct the stored client secret after verifying its source

The refresh mode below was updated after this evidence. It now rejects empty values, control characters, and surrounding whitespace before changing Credential Manager. Before using it, verify you are copying the current Client Secret for the AXIOM application shown above (use the app's Reveal/Copy control; do not copy a masked placeholder). The script first compares the protected tenant and client ID with the expected public identifiers. If either differs, it exits without changing anything. It then prompts with hidden input and replaces only the Windows Credential Manager client-secret entry. It does not rotate the provider secret, modify `AUTH0_SECRET`, or write a file:

```powershell
powershell.exe -NoLogo -NoProfile -ExecutionPolicy Bypass -File "D:\Project_AXIOM\scripts\local-runtime.ps1" -RefreshAuth0ClientSecret -Auth0Domain "dev-6ut4jws2ald42lxc.us.auth0.com" -Auth0ClientId "9sgKWkOuDCGWUKTl4DrxemuhQVjG8EfL"
```

The refresh uses a masked Windows Forms input dialog under Windows PowerShell 5.1 STA. Use the Auth0 page's Copy control, then the dialog's **Paste copied secret** button; this transfers the clipboard text locally and never writes it to console output. The dialog checks that pasted text is preserved exactly (including refusing input that exceeds the field limit) before submit. The script independently rejects whitespace/control characters before Credential Manager is written, then reads the protected value back and compares it in memory. If validation fails, the existing credential is left untouched. Do not paste the secret into chat, an ordinary command, or a file. After protected storage succeeds, validate client authentication with a new synthetic-code probe (expected result: `invalid_grant`, not `access_denied`) before restarting the website with the protected `-WithAuth0` wrapper. Then use a fresh browser login; authorization codes are single-use and a previous callback URL must not be retried.

The guarded refresh path and the production Credential Manager helper were parsed and exercised under Windows PowerShell 5.1 (`5.1.19041.6456`). Its synthetic self-test passed, including protected credential read/write/replacement, malformed encoding rejection, unavailable credential handling, and npm project-root/exit-code behavior. The project suite passed 144/144 tests; lint, typecheck, production build, dependency listing, and npm audit also passed during this troubleshooting pass. These checks do not replace a successful real Auth0 callback.
- An Auth0 subject must map to an active AXIOM user and workspace membership. The application intentionally has no self-service identity/membership creation path. Do not fabricate a mapping; an Admin role grant requires a separately authorized, auditable provisioning path.
- MFA enforcement, recovery-factor policy, provider region/retention, and production security remain unverified.
- The Auth0 trial UI displayed an upgrade prompt. No plan was purchased or paid feature enabled.
