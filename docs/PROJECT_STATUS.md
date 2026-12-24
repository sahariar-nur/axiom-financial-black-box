# Project Status

> **Historical snapshot notice — superseded 2026-12-24.** The checkpoint text in this file is preserved for chronology. Current status is maintained in [`MASTER_PROJECT_AUDIT.md`](MASTER_PROJECT_AUDIT.md), whose authoritative matrix supersedes older statements in this record.

## Current status pointer — 2026-12-24

The current classification is: website, protected APIs and the public synthetic demo are **VERIFIED LIVE**; Auth0 owner-session access, hosted migrations and the isolated Railway Postgres database are **VERIFIED LIVE** within their tested scopes; the hosted commitment verifier is **VERIFIED LIVE** for one synthetic record; the outbox remains queued and no new anchor is claimed. Phase 3 remains **PARTIALLY IMPLEMENTED**, production-security acceptance remains deferred, and the public demo is read-only.

**Historical checkpoint (2026-12-22):** The original phase, test-count and “Phase 3 INCOMPLETE” status is preserved below. See the current status pointer above and the master audit for the 2026-12-24 classification.

**Auth0 correction, 2026-12-22:** The latest user-provided PostgreSQL terminal result reports migrations 0001–0009 and the real PostgreSQL matrix passed; PostgreSQL was not rerun during the Auth0 task. The user signed in to the Auth0 dashboard, and its existing default app was saved as the AXIOM Regular Web Application with the approved local callback/logout/origin values. App grants were limited to Authorization Code and Refresh Token; `openid profile email offline_access` is the application's existing request scope and no API audience was added. Protected client-secret storage, live website login/callback, internal subject mapping, workspace-role resolution, and authenticated browser acceptance remain pending. Earlier status statements below are preserved as historical snapshots and are superseded only where this correction says so. Phase 3 remains **INCOMPLETE**.

**Recorded user approval:** “The user has explicitly approved the revised Phase 1 architecture CONDITIONALLY. This is an authorization to proceed with Phase 2, subject to the mandatory conditions below.”

## Permanent scope

D-012 remains approved and permanent: responsive browser-based website/web platform for desktop, tablet, and mobile browsers. No Android, iOS, native, React Native, Flutter, APK, or mobile application deliverable is in scope.

## Phase 1 deliverables

- [MVP specification](MVP_SPEC.md): roles, required user journeys, Testnet anchoring, independent verification, isolated what-if simulation, payment boundary, and acceptance criteria.
- [Initial data model](DATA_MODEL.md): tenant-scoped entities, amount semantics, append-only records, commitments, outbox, receipts, and unresolved retention/integrity decisions.
- [Architecture evaluation](ARCHITECTURE.md): website frontend/backend, database, authentication, private evidence storage, hosting/deployment, security, and proposed event-only Soroban Testnet integration.
- [Threat model](THREAT_MODEL.md), [Security Checklist](SECURITY_CHECKLIST.md), and [Trust and Compliance](TRUST_AND_COMPLIANCE.md): threats, proposed mitigations, and all 14 trust requirements.
- [Website Design System](DESIGN_SYSTEM.md): implemented Steel Grey tokens plus the approved white canvas, typography, spacing, responsive layout, light-silver glass hierarchy, controls, state examples, and accessibility foundations.
- [Decision register](DECISIONS.md): Proposed/Approved/Rejected/Deferred classifications; no technology or external provider is silently approved.
- D-013's historical Soroban deferral is preserved and superseded by user-approved requirement D-020. The architecture direction is conditionally approved; implementation details and providers remain Proposed/Deferred.

## Phase 2 work completed to date

- Added `/` landing-page foundation, `/dashboard` empty-state workspace shell, and `/design-system` component reference; these are static frontend previews only.
- Added reusable components and documented palette, typography, spacing, glass surfaces, breakpoints, controls, preview states, and accessibility foundations in `DESIGN_SYSTEM.md`.
- Reworked the presentation into a bright silver environment: reflective floating navigation, a dimensional silver provenance illustration, restrained translucent reading panels, a light workspace shell, and a coherent design-system reference. The six Steel Grey colors remain; white is a neutral canvas. No new dependency or product capability was added.
- Replaced the static circular hero illustration with the animated signature orbit and added an IntersectionObserver-based landing scroll reveal/navigation material controller. CSS transforms animate the orbit; observer state pauses it offscreen and reduced motion removes nonessential movement.
- Pinned the compatible Next.js/React/TypeScript/ESLint toolchain; no external service or paid provider was selected.
- Current final checks and motion-engine limitations are recorded in `TESTING_AND_VERIFICATION.md`. No automated test script is configured. A modeled glass-surface contrast spot-check found and corrected dim small text; rendered/composited contrast remains unverified until browser review. The earlier npm advisory scan found 0 vulnerabilities; this is not a security audit.
- Source review confirms landing, dashboard, design-system routes; responsive navigation, shared UI components, Steel Grey tokens, restrained glass styling, focus-visible styles, skip links, and reduced-motion CSS are present. This is static source review, not browser evidence.
- Desktop/tablet/mobile reflow, horizontal overflow, navigation operation, keyboard-only traversal, actual focus visibility, and rendered reduced-motion behavior remain unverified. The prior local-origin permission was declined, and no alternate browser or workaround was used. A manual review procedure and browser sizes are recorded in `TESTING_AND_VERIFICATION.md`.
- **Acceptance: OPEN / visual review deferred.** Source changes do not establish rendered appearance. The user explicitly authorized Phase 3 and directed that final Liquid Glass polish happen after website functionality/security work; no Phase 3 work is blocked on repeated redesign. The orbit, scrolled navigation, responsive rendering, contrast, keyboard/focus, reduced motion, and performance remain unverified pending final UI review. The four reference images are design inspiration only.

## Phase 0 observations still relevant

- Workspace was initially empty and not a Git repository; no code, dependencies, accounts, services, or infrastructure have been added.
- Node.js, npm, pnpm, Cargo, Git, Graphify were available at versions in `TESTING_AND_VERIFICATION.md`; Python was only a nonfunctional Windows Store alias.

## Approval and safety gates

- **Conditional architecture direction approved:** responsive browser-based Next.js/TypeScript website, same-origin web backend, PostgreSQL. This does not approve detailed runtime/library choices or providers.
- **Mandatory security conditions:** secure salted domain-separated deterministic commitments; live and independent proof verification with unknown states never shown as successful; crash-safe idempotent outbox recovery with no duplicate anchors or false success. Phase 7 implements the local commitment and durable outbox foundation; live chain verification and independent verification remain later acceptance gates.
- **Phase 2 scope:** design system and frontend website shell only. No invented backend behavior, real financial data, fake blockchain verification, or fabricated financial activity. Development-only samples must be labeled.
- **Visual review limitation:** local browser-origin permission was declined; browser viewport, keyboard, and reduced-motion rendering could not be inspected. User chose to mark visual review blocked. Contrast calculations and static accessibility/lint checks are recorded separately; do not mark Phase 2 fully accepted until browser review is supplied/permitted.
- Auth0 is the approved OIDC direction (D-037), but no Auth0 tenant/account/client or live provider connection exists. Database, private object storage, hosting/deployment, email, Git/CI, and paid-service providers remain unselected/deferred.
- Use synthetic/non-production financial data until legal/jurisdiction, retention/deletion, provider, access, backup/recovery, and security-operation decisions are approved.
- A real Soroban Testnet commitment anchor remains required for the hackathon MVP, but no contract, account, faucet use, transaction, or implementation has been created. Phase 2 approval does not authorize those external actions. The proposed design emits only an opaque 32-byte commitment; private records remain off-chain.
- Real-money payment execution, payment signing, Mainnet, and production deployment remain out of scope absent separate explicit approval. AXIOM distinguishes requested and authorized amounts; completed payments are not tracked.

## Current open decisions

Remaining implementation details and providers stay subject to the decision register. D-034 approves App Router; D-037 approves Auth0 as the OIDC direction only. A real Auth0 account/tenant and connection, identity lifecycle, region, retention, database/hosting vendors, budget, and recovery remain deferred. No Testnet account, faucet use, or transaction is selected or provisioned.

## Phase 3 foundation and security gap closure

- Added `pg` database access, URL validation, bounded server pool, advisory-locked/checksummed SQL migrations, and initial `users`, `workspaces`, and `memberships` schema. PostgreSQL 18.7 installation and real-server migration/grant/RLS checks are verified; detailed evidence is in `POSTGRES_REAL_SERVER_VERIFICATION.md`.
- Protected tables are owned by `axiom_owner`; `axiom_app` is NOLOGIN/NOSUPERUSER/NOBYPASSRLS and subject to forced RLS. Migrations 0001/0002 retain their verified read-only state. Migration 0003 adds only workspace-name column update and explicit audit-event insert columns under Admin RLS policies; its real-server verification is blocked and unverified.
- Added a PostgreSQL-backed identity resolver. Only the Auth0 SDK session's verified subject is used; an RLS identity policy reveals the matching active internal user row only when server transaction-local issuer/subject match. Workspace role is read from active PostgreSQL membership. Disabled/unmapped identities fail authentication; revoked membership, invalid workspace, and insufficient role are denied; database/provider errors fail closed as generic 503.
- Added protected routes: `/api/v1/me`, `/api/v1/workspaces/{workspaceId}/summary`, `/api/v1/workspaces/{workspaceId}/audit-preview`, and Admin-only `PATCH /api/v1/workspaces/{workspaceId}/settings`. The settings write checks same-origin and bounded JSON, changes only workspace name, and appends an audit event atomically. Database and server both enforce Admin-only write; Operator cannot use workspace administration, Auditor is read-only. No payment or financial execution route exists.
- Added HTTP handler tests for missing/invalid identity, absent membership, caller-selected foreign workspace, role denial, Auditor write denial, database failures, response minimization/no-store, CSRF Origin rejection, malformed/oversized bodies, and authorized response shape. These tests inject identities/repositories and are not live OIDC evidence.
- Added Auth0 SDK-generated encrypted cookie tests: missing/malformed/mismatched-key/expired cookie denial; active session decryption; configured expiry and cookie options; expiry cap through SDK session update; unsolicited callback without matching state denied. The fixed return path is `/dashboard`; installed SDK source also sanitizes per-request return targets. These tests are synthetic and local. No account/client or live sign-in/callback/logout/MFA/recovery flow exists.
- Windows PostgreSQL 18.7 service is Running/Automatic; `psql --version` is 18.7 and `pg_isready` accepts loopback connections on 127.0.0.1:5432. The real server matrix passed: fresh migrations, checksums, advisory locking, failed-migration rollback/recovery, runtime/app/PUBLIC privileges, default grants for future tables, forced RLS, membership and tenant isolation, context cleanup, concurrent migration idempotency, and synthetic artifact cleanup. PGlite remains separate evidence.
- Auth0 direction and its official Next.js SDK are approved under D-037. The Next.js proxy, strict configuration validation, SDK session settings, and provider-session-to-local-identity resolver are implemented. The resolver is backed by PostgreSQL; synthetic SDK/HTTP tests pass. No Auth0 account/client or provider credentials exist, so live login/session remains unverified. Provider data-processing, account-recovery and pricing review remains open; no account creation or data transmission is authorized.
- A repeatable no-echo real-server verifier is implemented at `scripts/verify-postgres.ts`. Its extended matrix checks migration 0003 owner/grants, active versus disabled identity lookup, exact column privileges, forced RLS, Admin update/audit append, Operator/Auditor write denial, cross-tenant write denial, migration checksums and prior lifecycle protections. Two attempts were aborted before connection because the terminal password prompt was unavailable; sanitized failures are recorded in `POSTGRES_REAL_SERVER_VERIFICATION.md`. These are not test failures of migration behavior, but they leave the checks unverified.
- No real data, paid account, external provider, deployment, blockchain transaction, or payment was used.

## Explicit Phase 3 deferral and Phase 4 authorization — 2026-12-18

The user explicitly chose to defer these Phase 3 checks to a final comprehensive security review. This is a recorded deferral, not a pass, waiver, or change to security requirements:

1. Real PostgreSQL verification of migration 0003.
2. Live Auth0 OIDC integration.
3. Real session and callback behavior.
4. Full CSRF and session security verification.
5. Final review of protected HTTP APIs against real authentication.
6. Real PostgreSQL verification of Phase 4 migration 0004 and its agent/audit RLS/grants, to be included in the same final database review.

Phase 4 is authorized to use the existing implementation and local test environment while keeping the identity resolver, server authorization, least-privilege role, and RLS architecture intact. Migration 0003 remains **UNVERIFIED** on a real PostgreSQL server, and Phase 3 remains **INCOMPLETE** until deferred checks and acceptance work are completed. No real Auth0 connection was made.

## Phase 4 implementation — Agent Registration & Workspace Management

- Added migration `0004_agents_workspace_management.sql`: tenant-scoped agents, per-workspace case-insensitive unique names, bounded fields/statuses, workspace/member directory RLS, Admin registration/detail update, Operator active/paused status-only change, and append-only audit action/target fields. The transaction sets a verified role context only after PostgreSQL rechecks membership; RLS restricts member-directory reads to Admin/Auditor. The database rejects Operator detail edits and archiving; Auditor remains read-only.
- Added authenticated workspace directory, workspace summary/member listing, agent listing/detail/create/update APIs. Requests derive identity and role from the existing verified session and active membership resolver; same-origin bounded JSON is required for writes. Agent registration/update and audit writes share a database transaction.
- Added responsive website routes for workspace selection/management, member listing, agent list, registration, and detail/status operations using the existing Steel Grey presentation. Agent records explicitly describe registry entries; no AI connection is represented.
- Local automated suite: 58/58 pass including PGlite migration/RLS/tenant/role/uniqueness/audit/rollback/revocation/concurrent-duplicate checks and injected API authorization/input/lifecycle tests. These are local evidence only, not migration-0003/0004 real-PostgreSQL evidence or live Auth0 evidence.
- Review fix: archive is terminal at both database and API layers; the database rejects unarchive attempts, mapped to conflict. No-op agent/workspace updates no longer create misleading audit events.
- Phase 4 local implementation acceptance passed. Browser visual/accessibility review was not performed because the prior local-origin permission had been declined; no alternate browser or workaround was used. The user-deferred security checks, real-server 0003/0004 verification, and Phase 2 browser acceptance remain outstanding for final comprehensive review.

## Phase 5 implementation — Financial Decision Ledger Foundation

- Added migration 0005 for workspace-scoped spending policy identities and immutable version rows, exact minor-unit decision requests, private evidence reference rows, 24-hour idempotency records, and automatically appended decision events. Tables use forced RLS, tenant-aware foreign keys, and narrow runtime grants. Real PostgreSQL verification of migration 0005 remains unperformed.
- Added policy version management (Admin only); the current criteria cover maximum request amount, allowed currency codes, allowed action categories, and an optional human-review threshold. The deterministic evaluator stores the exact active version, result, reason codes, comparisons, evaluator version, and timestamp. Database triggers independently check the evaluation against the active version.
- Added authenticated Admin/Operator request submission and evaluation, Operator-only approval/rejection for human-review requests, and read-only Auditor access. Requests bind to server-resolved user/workspace and an active registered agent. No agent API credential/authentication exists; submitting identity is the verified workspace user.
- Added bounded flat metadata and opaque evidence references. URLs and file uploads are not accepted or fetched. Event details exclude request metadata/evidence. Request creation and automatic event append share a transaction; failed event append rolls back the request.
- Added decision list, submission, details, policy, evaluation, and authorization pages using existing management styles. No visual redesign or payment execution was added.
- Phase 5 local implementation checks: PGlite verifies all five migrations, role/RLS boundaries, active policy version pinning, immutable policy/request history, automatic event content, human decision role enforcement, event rollback, and append-only grants. Handler tests verify authorization and invalid/oversized/spoofed inputs. See `TESTING_AND_VERIFICATION.md` for final command results and known gaps.
- Phase 3 remains INCOMPLETE. Migrations 0003–0005 have not all been verified on real PostgreSQL; live Auth0/session/callback/CSRF/API review and Phase 2 browser visual/accessibility acceptance remain outstanding. Commitments, Stellar proof verification, and outbox recovery remain mandatory future work.

## Phase 6 implementation — Secure Agent Authentication & Policy Integrity

- Added migration `0006_agent_authentication_policy_integrity.sql` with workspace-scoped credential records, salted scrypt verifiers, bounded expiry, revocation, five-failure/five-minute lockout, human/agent submission attribution, agent-scoped RLS, credential audit actions, and database policy criteria/version validation. Migrations 0001–0005 remain unchanged.
- Added Admin-only credential list/issue/revoke/rotate APIs and responsive agent-detail controls. The one-time bearer token is returned only from issuance/rotation, never stored plaintext or written to logs/audit/history. `POST /api/v1/agent/decisions` resolves workspace and agent only from the verified bearer credential, rejects paused/archived/revoked/expired/locked credentials, and preserves existing request policy/idempotency rules.
- Local evidence is 76/76 tests, lint, typecheck, production build, dependency listing, and npm audit with zero known vulnerabilities. This evidence uses PGlite, unit tests, and injected handlers; it is not real PostgreSQL or live Auth0 evidence. Browser review remains blocked by the previously declined browser permission.
- Phase 6 is locally implementation-ready but not production-security accepted. Real PostgreSQL verification of migrations 0003–0006, live Auth0/session/callback/CSRF review, protected API review with real authentication, browser visual/accessibility acceptance, operational credential rate limiting/secret custody, and the three D-032 proof/outbox requirements remain outstanding.


## Phase 7 implementation — Cryptographic Proof Protocol & Crash-Safe Outbox

- Added migration `0007_commitments_crash_safe_outbox.sql` with immutable workspace-scoped decision commitments, private salts/canonical snapshots, forced RLS, durable outbox states, append-only attempt history, leases and transition guards.
- Added the versioned `axiom-decision-commitment-v1` protocol: RFC 8785-style JCS, SHA-256, explicit domain separator, fresh 32-byte CSPRNG salts, exact decision/policy/authorization/history snapshots, tamper detection, and server-only proof-bundle preparation.
- Added idempotent commitment creation, protected commitment/outbox APIs, responsive decision status UI, worker claiming, bounded backoff, lease-expiry recovery to `submission_unknown`, and reconciliation-required handling. No raw salt/private snapshot is returned by ordinary APIs.
- Local evidence is 89/89 tests, lint, typecheck, build, dependency listing and npm audit (0 known vulnerabilities). This is PGlite/unit/injected-handler evidence, not real PostgreSQL or live Stellar evidence.
- Phase 3 remains **INCOMPLETE**. Real PostgreSQL migrations 0003–0007, live Auth0/session/callback/CSRF, protected APIs with real authentication, browser visual/accessibility, live Stellar anchoring/verification, and independent proof-bundle verification remain deferred. No production security acceptance is claimed.


## Phase 8 implementation — Stellar Soroban Testnet integration (historical checkpoint)

The following bullets preserve the original Phase 8 checkpoint. Later dated entries record the authorized Wasm build and real PostgreSQL verification; current status is summarized at the top of this document.

- Added contracts/commitment-anchor using soroban-sdk 30.1.0. anchor(BytesN<32>, u32) is permissionless and append-only, rejects zero/unsupported/duplicate commitments, stores opaque metadata, and emits a deterministic AXIOM/anchor event. No upgrade, delete, or private-data entry point exists.
- Added migration 0008 with Testnet-only outbox network/contract fields, verification evidence, transition guards requiring exact evidence before confirmed, and append-only anchor audit actions.
- Added official @stellar/stellar-sdk 17.5.0 server integration. The explicit live flag, official Testnet endpoints, Testnet passphrase, contract ID, and matching server-side source key are required; keys are never exposed.
- The worker persists the deterministic transaction hash before sendTransaction, maps uncertainty to submission_unknown, and reconciles with getTransaction. Confirmation requires SUCCESS, matching hash, expected contract, exact event topics, protocol version, and exact commitment. Unavailable history remains unavailable/unknown.
- Added protected process/reconcile APIs and responsive status fields. Private salts and snapshots remain inaccessible.
- Local evidence: 93/93 application tests, lint, typecheck, build, 2/2 Rust tests, dependency listing, and npm audit (0 vulnerabilities). Optimized Wasm is blocked by missing wasm32v1-none. No deployment, account, faucet, live transaction, or chain confirmation occurred.
- Phase 3 remains INCOMPLETE; real PostgreSQL 0003 onward, Auth0/session/callback/CSRF, real-auth API review, browser acceptance, secret custody, monitoring, and Phase 9 verification remain outstanding.

## Phase 8 independent acceptance audit

See PHASE8_INDEPENDENT_ACCEPTANCE_AUDIT.md. Local checks reran with 93/93 JavaScript tests and 2/2 Rust tests. The audit found missing anchor audit appends on retry-limit and lease-recovery state changes; Wasm, real PostgreSQL, live Stellar, browser, and independent proof verification remain unverified.

## Phase 8 targeted remediation

The independent acceptance audit findings were remediated without live Stellar activity or Phase 9 work. Transactional anchor.failed and anchor.submission_unknown audit appends now accompany retry-limit and lease-recovery transitions. The Rust contract test inspects actual emitted event XDR. Direct mocked transport tests cover adapter success, failure, uncertainty, reconciliation, and persistence failure paths. The TTL review documents that verified ledger events are authoritative; persistent contract storage remains a duplicate-protection/lookup convenience and may require later restoration if archived.

Local evidence is now 100/100 JavaScript tests, lint, typecheck, build, and 2/2 Rust contract tests. Real PostgreSQL migrations 0003 onward, live Testnet evidence, browser acceptance, Auth0/session/CSRF, and independent proof-bundle verification remain unverified. Phase 3 remains INCOMPLETE.


## Wasm target installation and contract build verification

The explicitly authorized command rustup target add wasm32v1-none completed successfully on the existing stable-x86_64-pc-windows-msvc toolchain. Rust 1.100.1 and cargo 1.100.1 were unchanged. Installed targets now include wasm32v1-none, wasm32-unknown-unknown, and x86_64-pc-windows-msvc.

The authorized build command cargo build -p axiom-commitment-anchor --target wasm32v1-none --release was attempted. soroban-sdk 30.1.0 stopped the build with: soroban-sdk requires stellar-cli v30.0.0+ to build a contract. The Stellar CLI is not installed, no CLI was installed during this task, and no Wasm artifact was produced. No Stellar account, wallet, key, funding, deployment, or transaction activity occurred.


## Official Stellar CLI and Wasm artifact

The official Winget package Stellar.StellarCLI was verified before installation: version 30.1.0, publisher Stellar Development Foundation, GitHub release source, and installer SHA-256 d1ec7e6cdaad0aa55ae88cfbae5ab32e5164ab557993f9b180f2a0e162cacc3d. Installation completed with winget install --id Stellar.StellarCLI --exact --source winget.

The executable is C:\Program Files (x86)\Stellar CLI\stellar.exe and reports stellar 30.1.0. The existing stable Rust toolchain remains Rust 1.100.1. The workspace release profile now explicitly enables overflow-checks=true, as required by the official CLI; no contract architecture was changed.

The official command stellar contract build --package axiom-commitment-anchor --locked produced D:\Project_AXIOM\target\wasm32v1-none\release\axiom_commitment_anchor.wasm. The artifact is 6,943 bytes with SHA-256 1bd1f3111af69c664540c65e225542d668dd104d6d0017f2c3326fd3fa245dc5. CLI inspection reports two exported functions, anchor and get_anchor, plus Rust 1.100.1, soroban-sdk 30.1.0, and stellar-cli 30.1.0 build metadata. This is local compilation evidence only; no deployment or blockchain activity occurred.


## Real PostgreSQL verification preflight — 2026-12-19

The local PostgreSQL 18 service is running and accepting loopback connections, but this process had no authorized password or other credential source. A password-disabled `psql` attempt returned `fe_sendauth: no password supplied`. The required isolated database `axiom_phase3_8_verification` therefore could not be checked or created; no database or server configuration was changed. Real verification of migrations 0003–0008 and their security behavior remains BLOCKED/UNVERIFIED. Phase 3 remains INCOMPLETE.

## 2026-12-19 — Authorized credential attempt (blocked by terminal input)

The user authorized verification after restoring SCRAM authentication. PostgreSQL 18.7 continued to accept loopback connections. A visible Git CMD was opened with a hidden `Read-Host -AsSecureString` prompt, but the prompt completed with no password supplied and `psql` returned `fe_sendauth: no password supplied`. The isolated database `axiom_phase3_8_verification` was not checked or created, and no migration or security query ran. No existing database or authentication configuration was changed. Verification remains **BLOCKED/UNVERIFIED** until the password is entered directly in a user-controlled local terminal.

## 2026-12-19 — Authenticated verification stopped because target database exists

A visible hidden prompt was used successfully. Fresh TCP authentication to `127.0.0.1:5432` succeeded as `postgres` against PostgreSQL `18.7`, confirming `18.7|postgres|postgres`. The required existence query then found `axiom_phase3_8_verification` already present. Per the verification authorization, execution stopped immediately: migrations were not run, the existing database was not inspected, reset, reused, dropped, or modified, and no server authentication settings changed. Real migration/security verification remains **BLOCKED/UNVERIFIED** until the user explicitly provides a different approved isolated database or authorizes a separate safe procedure; the existing target must not be overwritten.

## 2026-12-19 — Real PostgreSQL 0001–0008 verification completed on isolated database

- Fresh TCP authentication to PostgreSQL 18.7 at `127.0.0.1:5432` succeeded as `postgres`.
- The previously existing `axiom_phase3_8_verification` database was not inspected or modified. The newly authorized database `axiom_phase3_8_verification_20261219_2227` was confirmed absent, created, and preserved.
- The actual migration runner applied migrations `0001` through `0008` in order. A second runner invocation was idempotent. The verifier confirmed each recorded migration checksum matched its source SQL; no checksum drift was observed.
- Real PostgreSQL checks passed for application-role least privilege, forced RLS with separated ownership, workspace and agent tenant isolation, missing tenant context denial, cross-workspace write denial, append-only audit/history protections, invalid policy criteria and version-gap rejection, decision evaluation persistence, confirmation evidence guards, outbox lease/state guards, anchor-attempt immutability, commitment immutability, invalid audit-action rejection, and transaction rollback/context cleanup.
- The verifier completed with `SECURITY_TESTS_OK`. These results are real PostgreSQL evidence for this isolated database, not PGlite or mocked evidence.
- Temporary password-wrapper and verifier files were deleted. No password was written to project files, logs, or documentation. No other database, authentication setting, Stellar account, wallet, transaction, or Phase 9 work was touched.
- Phase 3 remains **INCOMPLETE**. Live Auth0/session/callback and CSRF verification, browser acceptance, protected API testing with real authentication, live Stellar Testnet verification, independent proof-bundle verification, and production operational controls remain outstanding.

### Verification commands and exact results — 2026-12-19

- `npm test`: PASS — 100 tests, 100 passed, 0 failed.
- `npm run lint`: PASS after temporary verifier cleanup.
- `npm run typecheck`: PASS.
- `npm run build`: PASS (`next build` completed successfully).
- `npm ls --depth=0`: PASS.
- `npm audit`: PASS — 0 vulnerabilities.
- Real database wrapper: authenticated TCP PASS; migration first pass PASS; migration second pass PASS; security verifier `SECURITY_TESTS_OK`.

## 2026-12-19 — Phase 3 remaining acceptance audit

### Auth0 and identity status

- Inspected `src/server/auth/auth0-config.ts`, `auth0.ts`, `auth0-session-verifier.ts`, `request-authorization.ts`, `authorize.ts`, `src/proxy.ts`, the API runtime, and protected route handlers.
- Local controls verified: HTTPS Auth0 domain validation, production HTTPS base URL validation, constrained encrypted session cookies, production `__Host-` cookie naming, SameSite Lax, 8-hour absolute expiry, 30-minute inactivity expiry, SDK callback state rejection, fixed safe login return path, logout cookie clearing, verified subject-to-active-internal-user mapping, per-request membership/role lookup, server-side permission checks, generic failures, and same-origin mutation checks.
- Live Auth0 OIDC, provider issuer/audience/signature behavior against a real tenant, real callback exchange, provider logout/revocation, MFA/recovery, and real-session protected-API testing remain **UNVERIFIED**. No tenant, credentials, client secret, or external configuration was created or used.

### Confirmed defect and fix

The website had no baseline response security headers. Added `src/server/security/security-headers.ts` and wired `next.config.ts` to emit `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, and a restrictive CSP on every route. Production additionally emits HSTS. Development CSP permits `unsafe-eval` only for Next/React development tooling; production CSP does not.

Added regression coverage for the header policy, Auth0 logout cookie clearing and safe redirect handling, and cross-origin rejection for every cookie-authenticated state-changing handler. No authorization, RLS, migration, or database behavior was weakened.

### Browser evidence

A local browser review was completed at the available `639x582` in-app viewport, which exercises the mobile/tablet CSS breakpoint. Home and design-system pages had no horizontal overflow; mobile navigation opened with labeled links; focus was visible on the skip link; the dashboard showed a generic unavailable state without internal details; and a fresh load emitted no browser console errors or warnings. CSS inspection confirmed desktop/tablet/mobile media queries, focus-visible rules, and reduced-motion rules. Explicit desktop-width and reduced-motion emulation were unavailable in this browser surface, so those remain limited to source inspection.

### Verification commands

- `npm test`: **PASS** — 104 tests, 104 passed, 0 failed.
- `npm run lint`: **PASS**.
- `npm run typecheck`: **PASS**.
- `npm run build`: **PASS**.
- `npm ls --depth=0`: **PASS**.
- `npm audit`: **PASS** — 0 vulnerabilities.
- Real PostgreSQL baseline remains preserved: migrations 0001–0008, checksums, idempotency, RLS, tenant isolation, least privilege, rollback, and state-constraint checks previously completed with `SECURITY_TESTS_OK` on `axiom_phase3_8_verification_20261219_2227`.

### Phase 3 decision

Phase 3 remains **INCOMPLETE**. The remaining gates are live Auth0/OIDC and real session/callback verification, full CSRF/session review against deployed authentication, protected API testing with real Auth0 sessions, complete desktop/tablet/mobile browser acceptance, and the mandatory project-wide proof-system and operational requirements. No Phase 9 work, Stellar activity, external account creation, or database changes were performed.

## 2026-12-19 — Live Auth0 readiness and browser acceptance preparation

- Added `docs/AUTH0_SETUP.md` with the exact installed SDK configuration checklist, required environment variable names, Regular Web Application type, callback/logout/origin URL patterns, effective SDK scopes, cookie/session requirements, MFA/recovery review, and sanitized live-verification procedure.
- No Auth0 tenant, application, external account, credentials, or provider setting was created or changed. Live Auth0 remains **UNVERIFIED**.
- The prior real PostgreSQL 18.7 verification of migrations 0001–0008 and `SECURITY_TESTS_OK` on `axiom_phase3_8_verification_20261219_2227` remains valid and unchanged.
- Browser evidence remains local-only: the permitted in-app browser provides a `639x582` viewport, exercising the mobile/tablet CSS breakpoint. Home and design-system pages had no horizontal overflow; navigation, labeled controls, skip-link focus, generic dashboard failure state, and development security headers were checked. Desktop-width and reduced-motion emulation are unavailable in this browser surface, so complete three-breakpoint browser acceptance remains **BLOCKED/UNVERIFIED**.
- Required next step is an approved Auth0 test tenant and secure local configuration, followed by provider-backed OIDC/session/CSRF/API tests and complete desktop, tablet, and mobile viewport review.

### Final readiness command note — 2026-12-19

The requested commands completed with `npm test` 104/104 passing, lint passing, typecheck passing, `npm ls --depth=0` passing, and `npm audit` reporting 0 vulnerabilities. A parallel invocation briefly exposed a `.next/dev/types` race between `typecheck` and `next build`; the build was rerun alone and completed successfully. No source defect was present.

## 2026-12-19 — Master project audit

See [`MASTER_PROJECT_AUDIT.md`](MASTER_PROJECT_AUDIT.md) for the read-only Phase 0–8 comparison of implementation, evidence, and roadmap. The current canonical distinction is: Phase 8 is locally implemented and its 6,943-byte Wasm artifact is verified, live Stellar acceptance remains outstanding, and the independent proof-bundle verifier is now implemented locally for offline cryptographic checks and awaits independent review. Phase 3 remains **INCOMPLETE**. Phase 9 remains incomplete because external and operational evidence is still outstanding.

## 2026-12-19 — Phase 9 capability clarification

The existing authorization, forced-RLS, transaction-local workspace context, role matrix, protected handler, audit, decision-ledger, commitment, and outbox boundaries are reusable for Phase 9 read-only replay and Security Center work. The prior refusal to implement those areas was an overbroad scope decision, not a missing capability. See [`PHASE_9_IMPLEMENTATION_PLAN.md`](PHASE_9_IMPLEMENTATION_PLAN.md). Phase 9 remains unimplemented.

## 2026-12-19 — Phase 9 Workstream A historical replay

Workstream A is implemented locally. The read-only replay service uses the recorded policy version, recorded evaluator version, request inputs, evidence-reference completeness, and ordered history events. It compares reconstructed outcome, reason codes, and limit comparisons with the stored evaluation. Missing policy or history data, malformed historical inputs, and unsupported evaluator versions return explicit non-success states. The protected replay route is `GET /api/v1/workspaces/{workspaceId}/decisions/{decisionId}/replay`, and the decision details page presents the result as historical replay.

Local evidence is 109/109 application tests, lint, typecheck, production build, dependency listing, and npm audit with zero vulnerabilities. A permitted local browser check at 639x582 rendered the public shell without horizontal overflow, reached the skip link by keyboard focus, and showed the protected dashboard's generic unavailable state without a session. The authenticated replay workflow and desktop/reduced-motion variants remain unverified. No new real PostgreSQL verification database was created or used. Workstreams B and C remain unimplemented. Phase 3 remains **INCOMPLETE**.

## 2026-12-19 — Phase 9 Workstream A independent review and remediation

The independent review found that the initial replay implementation checked for required event types but did not validate event details, actor attribution, authorization details, ordering, or duplicate events. This was a potential false-positive replay risk. The replay service now treats inconsistent append-only history as `incomplete_evidence`, validates the recorded policy-evaluation event against the pinned policy version, evaluator, outcome, reason codes, comparisons, and timestamp, and validates submission and authorization attribution against the decision record.

The remediation is locally verified with 112/112 application tests, lint, typecheck, production build, dependency listing, and npm audit with zero vulnerabilities. No migration, database object, Auth0 setting, Stellar operation, or native application was added. Existing real PostgreSQL evidence remains preserved and unchanged. Browser review remained unauthenticated and limited to fail-closed behavior and public layout checks.

Review recommendation: **WORKSTREAM A ACCEPTED — WITHIN VERIFIED SCOPE**. This recommendation covers the implementation and local security evidence only. Authenticated browser acceptance, live Auth0 verification, and production security acceptance remain outside the evidence obtained here.

## 2026-12-19 — Phase 9 Workstream B current policy simulation

Workstream B is implemented locally as a read-only current-policy simulation. The protected endpoint is `POST /api/v1/workspaces/{workspaceId}/decisions/simulate` and the website page is `/dashboard/workspaces/{workspaceId}/decisions/simulate`. It requires an authenticated workspace member with `ledger:read`, verifies an active registered agent context, reads the current active policy inside the existing workspace transaction, and returns the exact policy version and evaluator version used.

Simulation outcomes are explicitly hypothetical and non-binding. The path does not create decisions, authorization records, audit events, commitments, outbox jobs, anchors, or payments. Local verification is 117/117 tests with lint, typecheck, production build, dependency listing, and npm audit passing with zero vulnerabilities. Browser review reached the route at 1280x720 without horizontal overflow, but no authenticated session was available, so the form and result states remain browser-unverified. Workstream C remains unimplemented. Phase 3 remains **INCOMPLETE**.

Workstream B classification: **WORKSTREAM B IMPLEMENTED — READY FOR INDEPENDENT REVIEW**. This is a local implementation status and does not constitute production security acceptance or Phase 9 completion.

## 2026-12-23 — Auth0 session, first-admin bootstrap, and protected browser verification

The existing Auth0 session was verified against the running website and mapped to
one internal AXIOM user. The authorized first-administrator transaction committed
one Admin membership for **AXIOM Demo Workspace**; no additional users or
workspaces were created. The protected browser checks then showed:

- `GET /api/v1/workspaces`: the expected workspace with role `admin`.
- `/dashboard`: one workspace card with the `ADMIN` role.
- A foreign workspace summary request: generic `access_denied`.
- `/auth/logout`, followed by `GET /api/v1/workspaces`: `authentication_required`.

The directory repository was corrected to establish each persisted membership's
transaction-local workspace and role context before reading the RLS-protected
workspace row. FORCE RLS and tenant boundaries were not changed. A focused
regression test covers this context-before-read ordering. Local verification is
now **145/145 tests**, with lint, typecheck, and production build passing.

Auth0 and the protected Admin browser workflow are locally verified for this
session. Live Stellar anchoring, independent proof verification of a live bundle,
full responsive browser acceptance, and production-security acceptance remain
outstanding. Phase 3 and Phase 9 remain **INCOMPLETE**.

The follow-up session was reauthenticated and independently rechecked: `/auth/profile`
returned the verified Auth0 profile, `GET /api/v1/workspaces` returned the Admin
workspace, the dashboard displayed `ADMIN`, a foreign workspace returned
`access_denied`, and logout followed by the same protected API returned
`authentication_required`. The browser is intentionally logged out at the end
of this verification.

## 2026-12-19 — Workstream B independent security review

The independent review found no confirmed production defect in policy selection, authorization, tenant isolation, input validation, response privacy, or non-mutation routing. The simulation reads an active agent and active policy within `withWorkspaceTransaction`, uses the authenticated workspace principal, and calls only the pure policy evaluator. No write path, audit append, commitment, outbox, anchor, or payment method is reachable from the simulation handler.

The review strengthened local evidence with explicit missing-agent handling and a handler assertion that simulation invokes the simulation repository operation without invoking decision creation. Local verification remains 117/117 tests with lint, typecheck, production build, dependency listing, and npm audit passing. Authenticated browser result states and new real PostgreSQL row-count verification remain unverified.

Recommendation: **WORKSTREAM B ACCEPTED — WITHIN VERIFIED SCOPE**. This does not start Workstream C or complete Phase 9.
## 2026-12-21 — Phase 9 Workstream C Security Center

Workstream C is implemented locally as a read-only Security Center. The protected endpoint is `GET /api/v1/workspaces/{workspaceId}/security` and the website page is `/dashboard/workspaces/{workspaceId}/security`. It uses the existing `integrity:read` permission, server-resolved membership, transaction-local workspace context, forced RLS, and least-privilege read paths. It aggregates bounded audit preview data, commitment protocol metadata, and outbox state and persisted verification evidence without returning salts, private snapshots, credentials, or raw operational errors.

The status model has no overall security score. Unknown, unavailable, pending, failed, and inconsistent records remain non-success. A Stellar record is counted as confirmed evidence only when stored transaction hash, expected and verified contract, protocol version, commitment, verification timestamps, and verification result agree. This is persisted local evidence and does not perform a new live RPC check. Commitment presence is not reported as cryptographic verification. Operational limitations remain visible.

Local verification is 122/122 application tests, lint, typecheck, production build, dependency listing, and npm audit with zero vulnerabilities. No migration, grant, permission, Auth0 setting, Stellar operation, or native application was added. No real PostgreSQL verification was rerun because the database boundary did not change. Authenticated browser acceptance remains outstanding.

Workstream C classification: **WORKSTREAM C IMPLEMENTED — READY FOR INDEPENDENT REVIEW**. This is a local implementation status. Phase 9 is not complete and Phase 3 remains **INCOMPLETE**.
## 2026-12-21 — Workstream C independent review remediation

The independent review identified a read-side hardening gap in persisted anchor aggregation. A non-empty `last_verification_result` was sufficient for a confirmed row to count as evidence. The aggregate now requires the exact producer verification result, non-future confirmation and verification timestamps, and valid submitted-to-verified temporal ordering. Existing state, contract, transaction, protocol, commitment, and timestamp matching remain required.

The correction is within Workstream C scope and does not change the database schema or permissions. Workstream C remains **IMPLEMENTED — READY FOR INDEPENDENT REVIEW** pending completion of this review's final evidence record.
## 2026-12-21 — Workstream C review clarification

The Security Center now suppresses the expected contract reference when a workspace contains multiple distinct expected contracts. It shows a contract only when the aggregate contains one unambiguous value. This prevents a lexicographically selected contract from being mistaken for the current or confirmed contract.

## 2026-12-21 — Workstream C independent security review

The review traced the API through `authorizeWorkspaceRequest`, `integrity:read`, workspace-scoped repository reads, transaction-local context, and existing RLS boundaries. Two read-side accuracy issues were corrected: arbitrary non-empty verification text no longer counts as confirmed evidence, and ambiguous multiple expected contracts are suppressed rather than selecting one. Regression coverage now totals 122/122.

No cross-workspace, secret-leakage, hidden-mutation, or false-success defect remains within the reviewed local scope. The review did not perform real PostgreSQL, live Stellar, Auth0, or authenticated browser verification.

Recommendation: **WORKSTREAM C ACCEPTED — WITHIN VERIFIED SCOPE**. Phase 9 combined acceptance remains open pending combined review and deferred external evidence.
## 2026-12-21 — Phase 9 combined closure assessment

Workstreams A, B, and C are each independently accepted within verified local scope. Combined review found consistent server-side authorization, tenant isolation, historical-policy pinning, simulation separation, and read-only behavior across all three workstreams.

Phase 9 remains **INCOMPLETE**. The complete evidence-gap register is in [PHASE_9_CLOSURE_ASSESSMENT.md](PHASE_9_CLOSURE_ASSESSMENT.md). Outstanding gates include live Auth0 and session verification, authenticated browser acceptance, live Stellar Testnet verification, independent proof-bundle verification, and production operational controls. No Phase 10 implementation was started.

## 2026-12-23 — live anchor recovery outcome

Auth0, the protected Admin workspace, and the existing synthetic decision were verified in the browser. The one-time failed-outbox recovery completed with fresh unsigned Testnet preflight and authoritative `NOT_FOUND` reconciliation for the original hash. A controlled submission then reached Testnet but was rejected with `txTooLate`; the local/Testnet clock skew was measured and the adapter was corrected to derive time bounds from Testnet's latest ledger. The existing outbox is terminally failed at attempt 3, with no confirmed transaction or contract event. Phase 9 and the five-mission completion remain incomplete pending a separately approved recovery path and a successful authoritative anchor followed by independent proof verification.
## 2026-12-21 — Independent proof-bundle verifier

Added an offline independent verifier for the existing `axiom-proof-bundle-v1` format. It independently validates strict structure, duplicate fields, RFC 8785-compatible canonical bytes, protocol metadata, 32-byte salt encoding, domain-separated SHA-256, and constant-time commitment equality. It has no database or network access and does not import the production commitment verifier.

The current bundle format contains no authoritative Stellar transaction response or event payload. Successful offline verification therefore means cryptographic commitment integrity and structural consistency only. It does not verify live anchoring or truthfulness.

Local application verification is now 127/127 tests. Auth0, authenticated browser acceptance, live Stellar verification, and production security acceptance remain outstanding. Phase 9 remains **INCOMPLETE**.
## 2026-12-23 — queued Testnet anchor control

- Added the existing outbox worker trigger to the decision details page at `/dashboard/workspaces/{workspaceId}/decisions/{decisionId}` as **Submit queued synthetic anchor to Stellar Testnet**.
- The control is shown only for an existing queued commitment and non-Auditor workspace roles. It calls the existing same-origin `POST /api/v1/workspaces/{workspaceId}/outbox/process` route with a bounded worker identifier; it does not create a decision or outbox entry.
- Browser verification confirmed decision `[synthetic identifier omitted]` is synthetic, queued, Testnet, and attempts `0`. The control was displayed but not clicked; no transaction was submitted.
## 2026-12-23 — live anchor attempt outcome

The existing synthetic decision `[synthetic identifier omitted]` was processed once through the protected outbox workflow. Outbox `[synthetic identifier omitted]` recorded one `claimed` attempt and one `terminal_failure`, with transaction hash `b5c45c41444fab0986383d72213d948938bfd16a0e8a6af1dc1ae152a905c0e6`. The application recorded `Stellar RPC rejected the transaction.` Soroban Testnet `getTransaction` returned `NOT_FOUND` and Horizon returned 404; no successful transaction, contract event, or confirmed anchor exists. No retry or duplicate was submitted. Live anchoring and independent proof verification remain incomplete.
## 2026-12-23 — anchor failure hardening

The first live anchor failure could not be attributed to contract simulation: an unsigned read-only Testnet simulation with the exact commitment succeeded and returned the expected contract event and a 44,871-stroop minimum resource fee. The original RPC rejection code was not persisted, so the historical low-level cause remains unavailable. The adapter now signs with the explicit Testnet passphrase, verifies the secure-store signature against the Testnet transaction hash before submission, and preserves an allow-listed RPC result code in sanitized failure output. No live retry or resubmission was performed.

## 2026-12-23 — one-time failed-outbox recovery mechanism (not executed)

Implemented and independently reviewed a migration-gated recovery path for the existing failed synthetic outbox. It is Admin-only, exact-record bound, same-origin, confirmation-bound, row-lock serialized, and requires fresh unsigned Testnet preflight plus definitive absent-history reconciliation before the database transition. It preserves the original hash, attempt count, error, and history, and records explicit recovery audit evidence. Migration 0010 is prepared but not applied; the live outbox remains unchanged and Phase 9 remains **INCOMPLETE**.
