# Changelog

## 2026-12-24 — public synthetic demo and deployment reconciliation

- Added the isolated read-only `/demo` website and `/api/demo` route. It reads only the configured synthetic workspace, labels every record synthetic, uses the actual commitment verifier, and exposes no mutation method.
- Deployed commit `c3e532b` to Railway project `humble-nourishment` with isolated Postgres migrations and the existing encrypted Auth0 variables. The active deployment is `5dfe9b89-0181-4b2b-a8fb-2683f1b6370c`.
- Verified the public HTTPS demo, hosted synthetic decisions, one `verified` commitment, queued outbox state, and HTTP 403 for an unauthenticated normal decision write. No new Stellar anchor or signing key is claimed.
- Reconciled current deployment and judge-readiness documentation; dated records below remain historical.
## Historical 2026-12-24 — Railway/Auth0 closeout checkpoint (superseded)

- Added explicit Railway Docker/pre-deploy configuration and pushed commits `e89a194`, `36fb77c`, `9b4d6a2` and trigger `1a116cd` to `main`.
- Created/inspected Railway web and isolated Postgres services at `https://axiom-financial-black-box-production.up.railway.app/`; the public landing page is reachable.
- Saved Auth0 production callback, logout and web-origin values for that domain and verified the live `/auth/profile` session endpoint in Chrome. Secrets remain outside GitHub and reports.
- At that checkpoint Railway still served deployment `50fc4c41-6e90-42a1-8251-411b7b843959` from commit `36fb77c`; this was superseded by the live `c3e532b` deployment recorded above.
- No hosted migrations, synthetic judge workspace, standalone worker, public demo acceptance or DoraHacks Demo URL update was claimed at that historical checkpoint.

## 2026-12-23 — one-time outbox recovery mechanism (not executed)

- Added a migration-gated, exact-record Admin-only recovery path for the existing failed synthetic anchor.
- Recovery requires exact target IDs/hash and confirmation, fresh unsigned Testnet preflight, and authoritative reconciliation showing the original hash is absent before queueing.
- Added row-lock serialization, recovery audit/attempt evidence, and regression tests for authorization, duplicate/concurrent attempts, uncertain outcomes, and no-submit preflight behavior.
- No live outbox state, decision, commitment, transaction, or database migration was changed.

## 2026-12-22 — Auth0 Regular Web Application setup

- Configured the tenant's existing default app as the AXIOM Regular Web Application; saved only the approved local callback, logout URL, and web origin.
- Restricted grants to Authorization Code and Refresh Token; disabled unused Implicit and Client Credentials grants. No API audience was added.
- Extended `scripts/local-runtime.ps1` to store Auth0 values in Windows Credential Manager using a hidden client-secret prompt, generate the local session secret in process, and provide a protected website launch mode.
- Added PowerShell 5.1 self-test coverage for the production credential helper's write/read path and generated session-secret format.
- No Auth0 client secret was read or recorded by the assistant. Real OIDC and internal membership/role acceptance remain pending; Phase 3 remains incomplete.

## 2026-12-19 — Real PostgreSQL verification preflight blocked

- Inspected the migration runner and migrations 0001–0008 and confirmed the local PostgreSQL 18 service is accepting loopback connections.
- Stopped before database creation because no authorized credential was available (`fe_sendauth: no password supplied`). The required isolated database `axiom_phase3_8_verification` was not checked or created; no existing database, password, authentication configuration, or server setting was changed.
- Real PostgreSQL verification of migrations 0003–0008 remains unverified; no production-security acceptance is claimed.

## 2026-12-18 — Phase 7 cryptographic proof protocol and crash-safe outbox

- Added migration 0007 with immutable private commitments, forced-RLS durable anchor jobs, append-only attempts, leases, retries, recovery states and transition guards.
- Added versioned JCS/SHA-256 salted domain-separated commitment construction, exact decision snapshots, local integrity recomputation, private proof-bundle preparation, idempotent creation and protected metadata/status APIs.
- Added worker claim, lease-expiry recovery, reconciliation-required unknown outcomes, bounded backoff, and tests for crash/uncertain submission handling. No Stellar adapter, transaction or live confirmation was added.
- Added responsive commitment/outbox status UI without exposing salts or private snapshots. Local Phase 7 suite reached 89/89; real PostgreSQL, live authentication, browser, live chain and independent proof verification remain deferred.


## 2026-12-18 — Phase 6 secure agent authentication and policy integrity

- Added migration 0006, preserving migration immutability. It adds Admin-managed agent credentials with one-time server-generated bearer tokens, salted scrypt verifiers, bounded expiry, revocation, rotation, credential lifecycle audit actions, agent/human submission attribution, agent-scoped RLS, policy criteria validation, and sequential policy version checks.
- Added the dedicated `POST /api/v1/agent/decisions` API. It derives workspace and agent identity from the credential, rejects client-supplied agent identity, revoked/expired credentials, paused/archived agents, and cross-tenant use, and preserves existing validation/idempotency/policy behavior.
- Added Admin-only credential list/issue/revoke/rotate APIs and credential controls on the agent details website page. Raw tokens are never stored or written to logs/audit history; the one-time token is returned only in the issuance response.
- Corrected decision history and evidence serialization so agent-authored rows preserve `actorAgentId`/`createdByAgentId` instead of assuming every actor is a human user.
- Separated human and agent idempotency request digests so identical client keys cannot replay across submission modes.
- Added 8 Phase 6 tests, bringing the local suite to 76/76. Lint, typecheck, production build, dependency listing, and npm audit (0 known vulnerabilities) passed. Real PostgreSQL migrations 0003 onward, live Auth0, browser acceptance, and D-032 proof/outbox work remain deferred.

## 2026-12-18 — Phase 5 final implementation acceptance review

- Independently reviewed migration 0005, decision/policy repositories, route handlers, identity and membership checks, RLS/grants, evidence handling, append-only history, idempotency, website pages, and tests.
- Confirmed locally that submitted, evaluated, human-review, authorized, rejected, and denied states enforce the intended transitions; policy versions remain pinned; human authorization is Operator-only and server-identity-derived; revoked memberships and foreign workspaces are denied; history writes roll back mutations and cannot be changed by the app role.
- Recorded the intentional limitation that only authenticated human Admin/Operator members submit requests. A registered agent ID is attribution and active-agent binding, not agent authentication. Scoped agent credentials and agent-only API submission remain deferred for a separately approved phase.
- Recorded a medium hardening recommendation: migration 0005 accepts any JSON object as policy criteria and relies on strict HTTP validation for the full schema. Add database-level criteria validation in a future migration.
- Review verification: `npm test` 68/68, lint, typecheck, build, dependency listing, and `npm audit` (0 known vulnerabilities) passed. Real PostgreSQL, live Auth0, browser, cryptographic commitment, Stellar, independent proof, and outbox requirements remain outstanding.

## 2026-12-18 — Phase 5 financial decision ledger foundation

- Added migration 0005 with tenant-scoped spending policies and immutable numbered versions, agent-associated decision requests, idempotency records, bounded private evidence references, forced RLS, database-checked policy transitions, and append-only decision history.
- Added workspace policy and decision API routes, transaction-bound repositories, strict request validation, role checks, and responsive website pages for listing, submitting, reviewing, and authorizing/rejecting requests. The human decision is separate from policy evaluation; authorization does not execute a payment.
- Added local PGlite and handler coverage for evaluation rules, policy-version pinning, Admin/Operator/Auditor access, tenant isolation, idempotency, input validation, event immutability, and rollback.
- Verification: `npm test` 68/68, lint, typecheck, build, and `npm ls --depth=0` passed; `npm audit` reported 0 known vulnerabilities. Migration 0005 real PostgreSQL verification, live authentication checks, and browser visual/accessibility review remain unverified. Phase 3 remains incomplete and mandatory D-032 commitment, Stellar verification, and outbox requirements remain outstanding.

## 2026-12-18 — Phase 3 backend foundation start

- Recorded explicit Phase 3 authorization and approved App Router, modular monolith, and RLS foundation boundaries as D-034–D-036. OIDC and database/hosting providers remain undecided.
- Added parameterized `pg` access, server-only bounded pool, PostgreSQL URL validation, checksummed/advisory-locked SQL migrations, and an initial tenant/membership schema with forced RLS and restricted runtime grants.
- Added provider-neutral fail-closed Admin/Operator/Auditor permission checks and transaction-local tenant context helper; no login/session provider or authenticated API capability is connected.
- Seven PGlite security/configuration tests passed at foundation start. No PostgreSQL server tools or Docker were available; real-server connectivity, migration runner, and production RLS remained unverified.
- Phase 2 browser/accessibility acceptance remains open. Final light-silver visual polish is deferred until the final UI/UX phase; preserve the approved direction and orbit/scroll requirements during backend work.

## 2026-12-18 — Phase 3 security gap closure review

- Added server-only `authorizeWorkspaceRequest` boundary: a missing/failed identity verifier, invalid HTTPS identity issuer/subject/user ID, invalid workspace ID, missing membership, membership repository error, or insufficient permission fails closed. Role/membership is loaded server-side; a caller-chosen workspace ID is only checked against that lookup. Auditors remain read-only.
- Added five mocked authorization boundary tests for missing auth, malformed identity, no membership/workspace substitution, auditor write denial, and allowed access. These are not provider/OIDC or HTTP-route tests.
- Inventory confirmed there are no API Route Handlers yet. No unauthenticated API is currently exposed, but authenticated API enforcement is not a shipped capability until routes are created and integrated.
- Added `server-only@0.0.1` from the official Next-recommended marker package after verifying its npm metadata and the installed Next 16 docs; changed the test runner to Node's `react-server` condition so tests exercise server modules. npm reported 0 vulnerabilities and a pre-existing `esbuild` install-script approval warning; no install scripts were authorized.
- Research-only recommendation D-037: Auth0 + official Next.js App Router SDK, Proposed pending user approval and privacy/contract/cost review. WorkOS AuthKit and self-hosted Keycloak remain alternatives. No account, provider integration, or credentials were created.
- D-038 proposes PostgreSQL.org's official Windows download page/EDB installer for local PostgreSQL. No server/service was present. System installation is not authorized yet; real PostgreSQL verification remains blocked.
- Current `npm test`: 12/12 pass (7 PGlite/environment/role tests, 5 mocked boundary tests); lint, typecheck, production build, direct dependency tree, and npm audit pass (0 advisories reported). Real PostgreSQL, OIDC integration, HTTP route, session/cookie/CSRF, and browser checks remain unverified.

## 2026-12-18 — Auth0 direction approved; website SDK boundary added

- Recorded the user's exact “Approve Auth0 direction” response in D-037 as approval of the provider direction, not account creation, external connection, or data processing. Auth0 tenant/application provisioning remains unauthorized.
- Added the official `@auth0/nextjs-auth0@4.35.0` SDK (Auth0-maintained npm publisher/repository; official metadata declares Next 16 and React 19 peers). Added a Next.js 16 `src/proxy.ts` integration, strict server-only environment validation, 8-hour absolute/30-minute idle session settings, SameSite Lax, HttpOnly SDK cookies, production Secure cookies, and a verifier boundary mapping an SDK-validated subject to AXIOM's internal user ID.
- Added `.env.example` placeholders only. Missing settings keep `/auth/*` fail-closed with 503 and leave preview pages public; there is no fake login, provider account, secret, real session, or protected product API. Local user resolver and API routes are not yet implemented.
- User explicitly approved installing local PostgreSQL. Downloaded the official EDB PostgreSQL 18.7 installer linked from PostgreSQL.org, matched its official SHA-256 and verified a valid EnterpriseDB Authenticode signature, then launched it interactively. The user is completing UAC/password setup; service/install is not yet verified and real PostgreSQL tests have not run.
- `npm test`: 16/16 pass (7 PGlite/environment/role, 5 mocked workspace authorization, 4 Auth0 configuration tests). `npm run lint`, `npm run typecheck`, `npm run build`, `npm ls --depth=0`, and `npm audit` passed; audit reported 0 known vulnerabilities. These results do not establish live Auth0 or PostgreSQL behavior.

## 2026-12-18 — Real PostgreSQL least-privilege verification

- Investigated the first real PostgreSQL verifier failure. The assertion expected the `NOINHERIT` login to inherit SELECT, even though only `axiom_app` is meant to receive object privileges. The failed label did not establish excess grants. Catalog/runtime checks confirmed that the login has no direct table privileges and `axiom_app` has SELECT-only rights.
- Fixed a real runtime boundary defect found during review: `withWorkspaceTransaction` did not switch from the NOINHERIT login into `axiom_app`. It now issues transaction-local `SET LOCAL ROLE axiom_app` before protected queries.
- Added migration `0002_runtime_least_privilege.sql`, which explicitly revokes ambient PUBLIC/`axiom_app` privileges on schema objects, then grants only schema USAGE, SELECT on protected tables, and EXECUTE on the tenant-context function. It also restricts default privileges for objects created by `axiom_owner`.
- Updated the real PostgreSQL harness to check direct login grants separately from effective application-role grants; verify schema/table/function PUBLIC ACLs; exercise app-role write denial, RLS isolation, context reset, migration checksum drift and failed-migration rollback/recovery; and persist sanitized outcomes to `POSTGRES_REAL_SERVER_VERIFICATION.md`.
- Added an explicit synthetic future-table probe to verify `axiom_owner` default privileges also grant neither `axiom_app` nor PUBLIC access.
- PostgreSQL 18.7 real-server matrix: **PASS** for fresh database/migrations, advisory lock, NOINHERIT/non-superuser/non-BYPASSRLS role, direct-grant denial, app SELECT-only grants, no PUBLIC schema/table/function execution, future-table default ACLs, protected table owner/FORCE RLS, tenant read isolation, missing context, context cleanup on commit/rollback, active/revoked membership, app-role write denial, migration rollback/repair/checksum rejection, concurrent migration serialization, and cleanup. Synthetic test objects only; no credentials were saved.
- `npm test`: **PASS**, 22/22 (9 PGlite/environment/role, 5 authorization, 4 Auth0 configuration, 4 mocked session identity mapping). `npm run lint`, `npm run typecheck`, `npm run build`, `npm ls --depth=0`, and `npm audit` pass; audit reports 0 known vulnerabilities.
- Phase 3 remains open: no Auth0 account/live OIDC, product API routes/HTTP auth tests, session/CSRF integration, production hosting, backups/recovery operations, or D-032 cryptographic commitment, dual-proof verification, and crash-safe anchoring outbox implementation.

## 2026-12-18 — User-approved premium light-silver direction

- Recorded D-033: a white neutral canvas and premium light-silver presentation are approved for the responsive website. All six official Steel Grey colors, D-012 website-only scope, and D-032 security conditions remain unchanged.
- Updated shared browser styling for bright tonal lighting, light graphite typography, silver reflections, stronger floating glass on navigation/controls/orbit, and clearer low-blur content panels. Added a light fallback when backdrop filtering is unavailable and corrected the scrolled navigation cascade to retain its light material.
- Updated the design-system route to show all six exact Steel Grey swatches plus a separately labeled approved white canvas and readable light-surface text roles. Reviewed four supplied visual references; no embedded branding or screenshot assets were imported.
- Static contrast review found a low-contrast translucent form boundary; form fields, selected navigation, and secondary controls were strengthened using Steel Grey tones. Modeled text and field-boundary pairings were recalculated; these are spot checks, not rendered contrast verification.
- `npm run lint`, `npm run typecheck`, `npm run build`, `npm ls --depth=0`, and `npm audit` passed after the fixes; no automated test script is configured. No dependency, manifest, lockfile, backend, provider, payment, chain, external account, or deployment change was made. Rendered browser review remains outstanding and Phase 2 is not accepted.

## 2026-12-18 — Signature orbit and scroll motion engine

- Researched Apple's official Liquid Glass overview, HIG Materials, and WWDC25 session plus MDN CSS animation, IntersectionObserver, and reduced-motion documentation. Recorded that this is an original web approximation, not Apple's native implementation.
- Replaced the static hero circle with a layered animated orbit core, three independently moving elliptical rings, a silver light sweep, and restrained floating policy/audit capsules. Motion pauses offscreen/in hidden tabs and is disabled for reduced-motion preferences.
- Added one IntersectionObserver controller for one-time section reveals and the sticky navigation's scrolled material state. Content remains visible without observer support; no animation library or dependency was added.
- Updated `docs/DESIGN_SYSTEM.md`, `docs/PROJECT_STATUS.md`, `docs/PROJECT_ROADMAP.md`, and `docs/TESTING_AND_VERIFICATION.md`. Browser verification remains outstanding; Phase 2 is not accepted and Phase 3 has not started.

## 2026-12-18 — Premium Liquid Glass visual refinement

- Reworked landing and workspace visuals using only the official Steel Grey palette: ambient layered lighting, reflective glass navigation, clearer translucent surfaces and silver edges, a more dimensional decision-provenance illustration, layered preview/dashboard panels, and a closing landing-page call to action.
- Added responsive CSS treatment and a more opaque fallback for browsers without backdrop filtering. Preserved semantic controls, focus styles, reduced-motion behavior, and development-only/no-backend labels.
- Increased small preview/status text contrast after a modeled glass-surface spot-check found the previous secondary token could be too dim on a bright composite. Removed fixed-attached background lighting to avoid unnecessary mobile scrolling cost.
- Updated `docs/DESIGN_SYSTEM.md`, `docs/PROJECT_STATUS.md`, `docs/PROJECT_ROADMAP.md`, and `docs/TESTING_AND_VERIFICATION.md`. No dependency, provider, backend, authentication, blockchain, payment, deployment, or real financial-data behavior was added. Browser review remains required; Phase 2 is not accepted by this change.

## 2026-12-18 — Phase 2 final technical verification

- Reviewed the current landing, dashboard, design-system routes and responsive/accessibility source foundations without redesigning components. No verified source defect was found and no application code was changed.
- Reran lint, TypeScript, production build, and direct dependency-tree checks: all passed. Confirmed no automated test script is configured.
- Recorded that visual/browser acceptance remains open because local-origin access was previously declined; no alternate browser or workaround was used. Added a manual desktop/tablet/mobile, overflow, keyboard/focus, navigation, and reduced-motion review procedure. Phase 3 remains gated on recorded browser evidence and user acceptance.

## 2026-12-18 — Trusted-source and recovery rules

- Added project-wide rules for trusted software sources, package identity and compatibility review, minimal dependency installation, safe narrow cleanup, autonomous root-cause investigation, regression verification, and explicit safety boundaries.
- Aligned the security checklist and verification log with those rules. Preserved website-only D-012 and the approved D-032 cryptographic commitment, live/independent proof verification, and crash-safe idempotent outbox conditions.
- Documentation-only change; no application source, package manifest, lockfile, installed dependency, or generated project artifact was changed or removed. No new development phase was started.

## 2026-12-18 — Phase 2 website design system and frontend shell

- Created the browser-only Next.js/TypeScript foundation: `/` landing page, `/dashboard` empty workspace shell, and `/design-system` reference page, with reusable brand, icon, navigation, button, section-heading, and glass-panel components.
- Added Steel Grey CSS tokens, type/spacing/layout rules, responsive breakpoints, controlled glass effects, visible focus styles, native responsive navigation, reduced-motion support, labelled form controls, and illustrative loading/empty/error/success examples.
- Added `docs/DESIGN_SYSTEM.md`, package scripts, exact dependency versions and lockfile, TypeScript/Next/ESLint configuration, and `.gitignore`. No backend behavior, external services, remote fonts, tracking, financial operation, or blockchain verification was implemented.
- Dependency review found ESLint 10 incompatible with the ESLint 9-only peer range used by `eslint-config-next`'s import/a11y plugins, while ESLint 9 is now EOL. Replaced that shareable config with ESLint 10, Next's direct flat-config plugin, and TypeScript ESLint; the final installed dependency tree is peer-clean.
- Fixed two lint errors by using Next `Link` for internal navigation; prevented unimplemented dashboard modules from appearing as working links.
- Lint, TypeScript check, production build, dependency tree review, and npm audit passed. Contrast calculations passed for seven representative text/control pairs. Actual viewport/keyboard/reduced-motion browser review is blocked: local-origin permission was declined and the user asked to mark visual review blocked; no alternate browser path was attempted.
- Updated project status and roadmap. Phase 2 implementation is present, but formal acceptance remains open pending visual browser evidence.

## 2026-12-18 — Conditional Phase 1 approval and Phase 2 start

- Recorded the user's exact conditional architecture approval: “The user has explicitly approved the revised Phase 1 architecture CONDITIONALLY. This is an authorization to proceed with Phase 2, subject to the mandatory conditions below.”
- Recorded mandatory crypto, dual-verification, and crash-safe idempotent outbox conditions in the decision register and security checklist; retained all prior decisions, including unchanged D-012.
- Advanced project status/roadmap to Phase 2 website design system and frontend foundation. Approved direction is responsive browser-based Next.js/TypeScript, same-origin web backend architecture, and PostgreSQL; implementation details and providers remain clearly Proposed/Deferred.
- Authorization covers website design-system/frontend-shell work only at this stage. No backend functionality, external provider/account, Testnet action, payment execution, or deployment is authorized by this record.

# 2026-12-18 — Revised Phase 1 Stellar Testnet proposal

- Re-read D-012 and all existing project documentation before revising the architecture; kept D-012 unchanged.
- Added the required Soroban Testnet commitment anchor and independent verification workflow to the proposed MVP; retained private records off-chain and clarified that an anchor/hash does not prove truth or payment.
- Added the isolated deterministic what-if workflow, clarified requested/authorized/completed payment semantics, and updated the initial data model for commitments, outbox jobs, receipts, and simulation runs.
- Updated the architecture, threat model, security acceptance tests, trust matrix, roadmap, status, decision register, README, and verification record. Preserved D-013 as historical and recorded its supersession by D-020.
- No application/contract code, provider, external account, Testnet transaction, or paid service was created. Phase 2 remains blocked until explicit architecture approval.

## 2026-12-18 — Phase 1 proposal package

- Read D-012 and all existing project documentation before planning Phase 1.
- Added `MVP_SPEC.md` with exact proposed MVP scope, roles, five user journeys, exclusions, and acceptance criteria.
- Added `DATA_MODEL.md` with proposed tenant-scoped schema, relationships, authorization controls, and unresolved retention constraints.
- Evaluated browser framework/backend patterns, managed database choices, authentication patterns, private evidence storage, hosting/deployment, security architecture, and Soroban's MVP role using linked primary sources.
- Reassessed all 14 trust requirements; updated the decision register to Proposed, Approved, Rejected, or Deferred.
- Updated project status, roadmap, architecture, threat model, security checklist, README, and verification log.
- Phase 2 remains blocked pending explicit user architecture approval. No code, dependency, provider, account, or service was provisioned.

## 2026-12-18 — Phase 0 foundation

- Inspected the official workspace; it contained no files and was not a Git repository.
- Created the initial persistent project rules, roadmap, architecture, security and trust documents.
# 2026-12-18 — Phase 3 identity and protected API continuation

- Added `db/migrations/0003_identity_api_audit.sql`: exact issuer/subject identity lookup policy; forced-RLS append-only workspace audit events; Admin-only workspace-name update policy; narrow `UPDATE(name)` and audit INSERT grants. Applied role ownership explicitly as `axiom_owner` in the migration. Migrations 0001/0002 were preserved.
- Added server-side PostgreSQL identity and membership repository, server-only Auth0 SDK session mapping, tenant-scoped workspace repository, and protected `/api/v1/me`, workspace summary, audit preview, and Admin settings PATCH Route Handlers.
- The settings PATCH checks same-origin, JSON content type, body size/shape, role, workspace membership, and database RLS; it atomically updates the workspace name and appends an audit event. Responses are no-store and generic on failures.
- Added synthetic HTTP handler, Auth0 SDK encrypted-cookie/callback, and PGlite identity/RLS tests. No Auth0 account/provider, live OIDC, paid service, real user/financial data, payment, Testnet transaction, deployment, or visual redesign was added.
- Final technical checks passed: 43/43 automated tests, lint, typecheck, production build, `npm ls --depth=0`, and `npm audit` (0 known advisories at check time). Real PostgreSQL 18.7 verification for migration 0003 is blocked: one verifier attempt received an empty password submission, and a second was cancelled because the user could not access the terminal. Both stopped before connecting. See `POSTGRES_REAL_SERVER_VERIFICATION.md` and `TESTING_AND_VERIFICATION.md`. Phase 3 remains in progress.
# 2026-12-18 — Phase 4 agent registration and workspace management foundation

- Recorded the user's explicit Phase 3 deferral: real PostgreSQL verification of migration 0003; live Auth0 OIDC; real session/callback behavior; full CSRF/session verification; and final protected-API review against real authentication are deferred to the final comprehensive security review. Phase 3 remains INCOMPLETE. The deferral does not waive security. Migration 0004 real-server verification is also tracked for that review.
- Added migration `0004_agents_workspace_management.sql` for tenant-scoped agents, case-insensitive unique names per workspace, bounded fields, status lifecycle, created-by/timestamps, and RLS/grants enforcing Admin registration/detail updates and Operator status-only changes. Added audit target references and allowed event types while keeping the app unable to update/delete audit history.
- Added protected workspace directory, summary/member, agent list/detail/register/update APIs using the existing verified identity resolver, membership lookup, transaction-local workspace context, and generic no-store responses. Agent and workspace setting writes append actor/workspace/action/target/timestamp audit rows atomically.
- Added responsive browser pages for workspace selection/management and agent listing, registration, details, and allowed status operation using Steel Grey components/styles. No AI provider or agent runtime connection is claimed. Premium Liquid Glass redesign remains deferred.
- Added handler tests for role enforcement, cross-workspace requests, invalid/oversized payloads, duplicate conflicts and repository failures, plus PGlite migration/RLS/role-gated member directory/unique-name/audit and mutation rollback tests. `npm test` passed 54/54; lint and typecheck passed. Final requested build/dependency/security checks are recorded in `TESTING_AND_VERIFICATION.md`.
- No dependency was added; no Auth0 account/live integration, deployment, payment, real financial record, or Stellar transaction was used.


## 2026-12-18 — Phase 4 final implementation acceptance review

- Independently reviewed migration 0004, repositories, handlers, authorization, RLS/grants, audit behavior, UI source, and tests. Fixed archive lifecycle inconsistency: archived agents are now terminal at the database layer, with API conflict behavior and regression coverage. No-op updates no longer create timestamps/audit entries.
- Expanded local lifecycle, role, tenant, revocation, concurrent uniqueness, audit append-only, audit rollback, and handler tests. `npm test` passed 58/58.
- Final checks passed: lint, typecheck, production build, `npm ls --depth=0`, and `npm audit` (0 vulnerabilities reported at check time). No dependencies added.
- Phase 4 implementation acceptance passed for locally verifiable scope. Real PostgreSQL migrations 0003/0004, live Auth0/session/callback/CSRF/authenticated API review, and Phase 2 browser visual/accessibility acceptance remain unverified and deferred. Prior browser-origin permission was declined; no workaround was attempted.
- Phase 3 remains INCOMPLETE. Mandatory commitments, live/independent Stellar verification, and crash-safe idempotent outbox remain unimplemented. Phase 5 is recommended, not started. AXIOM remains website-only.

## 2026-12-18 — Phase 7 cryptographic proof protocol and crash-safe outbox

- Added migration 0007 with immutable private commitments, forced-RLS durable anchor jobs, append-only attempts, leases, retries, recovery states and transition guards.
- Added versioned JCS/SHA-256 salted domain-separated commitment construction, exact decision snapshots, local integrity recomputation, private proof-bundle preparation, idempotent creation and protected metadata/status APIs.
- Added worker claim, lease-expiry recovery, reconciliation-required unknown outcomes, bounded backoff, and tests for crash/uncertain submission handling. No Stellar adapter, transaction or live confirmation was added.
- Added responsive commitment/outbox status UI without exposing salts or private snapshots. Local Phase 7 suite reached 89/89; real PostgreSQL, live authentication, browser, live chain and independent proof verification remain deferred.



## 2026-12-18 — Phase 8 Stellar Soroban Testnet integration

- Added Rust axiom-commitment-anchor with append-only opaque commitment records, invalid/duplicate rejection, and deterministic events.
- Added migration 0008 for Testnet outbox metadata, verification evidence, confirmation guards, and anchor audit actions.
- Added official SDK 17.5.0 integration, hash persistence before submission, reconciliation, exact event verification, protected routes, and truthful UI.
- Local checks passed: 93/93 tests, lint, typecheck, build, 2/2 Rust tests, dependency listing, and npm audit (0 vulnerabilities). Optimized Wasm is blocked by missing wasm32v1-none.
- No deployment, account, wallet, faucet, live transaction, confirmation, or Phase 9 work occurred.


## 2026-12-18 — Phase 8 independent acceptance audit

- Audited the actual contract, SDK adapter, worker, migration 0008, RLS/grants, tests, and documentation without changing implementation files.
- Reran 93/93 JavaScript tests, lint, typecheck, build, 2/2 Rust tests, dependency listing, npm audit, and the blocked Wasm build.
- Recorded missing audit events for lease recovery/retry-limit terminal failure, incomplete emitted-event assertions, and all real-environment verification gaps.
- Recommendation: conditional local acceptance only; Phase 9 not started.


## 2026-12-18 — Phase 8 targeted remediation

- Added transactional anchor.failed and anchor.submission_unknown audit appends for retry-limit and lease-recovery transitions.
- Added a PGlite regression test covering successful audit append and rollback on audit failure.
- Updated the Rust contract test to inspect actual emitted event XDR topics and commitment data.
- Added direct mocked Stellar adapter tests for submission, uncertainty, reconciliation, mismatch, malformed-event, and persistence-failure paths.
- Documented persistent storage TTL/archive behavior and the event-authoritative verification model.
- Local suite now passes 100/100; no Wasm target installation, deployment, live transaction, or Phase 9 work occurred.


## 2026-12-18 — Authorized Soroban target installation

- Installed only the explicitly authorized official Rust target wasm32v1-none with rustup on the existing stable toolchain.
- Attempted cargo build -p axiom-commitment-anchor --target wasm32v1-none --release.
- Build remains blocked by soroban-sdk 30.1.0 requiring stellar-cli v30.0.0 or newer. The CLI was not installed, no Wasm artifact exists, and no Stellar activity occurred.
- Contract tests and the full web/project checks passed after installation.


## 2026-12-19 — Official Stellar CLI and Soroban Wasm build

- Verified and installed Winget package Stellar.StellarCLI 30.1.0 from the Stellar Development Foundation release channel.
- Added the required release profile overflow-checks=true setting.
- Built the contract with stellar contract build --package axiom-commitment-anchor --locked for wasm32v1-none.
- Generated target/wasm32v1-none/release/axiom_commitment_anchor.wasm, 6,943 bytes, SHA-256 1bd1f3111af69c664540c65e225542d668dd104d6d0017f2c3326fd3fa245dc5. The original entry contained a truncated transcription; the correction is recorded below.
- Confirmed the WebAssembly header and parsed contract interface. No deployment, funding, upload, invocation, or live blockchain transaction occurred.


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
## 2026-12-19 — Documentation reconciliation and Phase 9 preparation

- Verified the current Wasm artifact hash before documentation updates: 6,943 bytes, SHA-256 `1bd1f3111af69c664540c65e225542d668dd104d6d0017f2c3326fd3fa245dc5`. The request-supplied value differed and was not copied.
- Reconciled current status language while preserving historical checkpoint entries. The current count is 104/104 application tests and 2/2 Rust contract tests; real PostgreSQL 0001–0008 evidence remains recorded; live Auth0, complete browser acceptance, live Stellar, independent proof verification, and production acceptance remain open.
- Added `docs/DOCUMENTATION_RECONCILIATION_2026-12-19.md` and `docs/PHASE_9_SPECIFICATION.md`. Phase 9 is specification-ready but has not started.

## 2026-12-19 — Phase 9 capability clarification

- Inspected the existing identity verifier, workspace authorization boundary, role permissions, transaction-local RLS context, repositories, protected handlers, migrations, and security tests.
- Confirmed that read-only historical replay, current-policy simulation, and a tenant-scoped Security Center can reuse the existing authorization and database controls without weakening them.
- Added `docs/PHASE_9_IMPLEMENTATION_PLAN.md`. No Phase 9 source implementation was started.

## 2026-12-19 — Phase 9 Workstream A historical replay

- Added read-only historical decision replay using the exact recorded policy version and evaluator version.
- Added explicit matched, mismatch, incomplete-evidence, and unsupported-evaluator results. Replay does not mutate decisions, policies, evidence, history, commitments, outbox jobs, or anchor records.
- Added `GET /api/v1/workspaces/{workspaceId}/decisions/{decisionId}/replay` and a responsive decision-detail replay section.
- Added replay service and authorization regression tests. The local suite now passes 109/109. A local 639x582 browser check covered the website shell, keyboard skip-link focus, no-overflow behavior, and the unauthenticated dashboard failure state. Authenticated replay browser acceptance remains open. Workstreams B and C remain unimplemented.


## 2026-12-19 — Phase 9 Workstream A independent review and remediation

- Independent review identified a false-positive risk in replay history validation.
- Fixed by validating event payloads, actor attribution, authorization details, event ordering, duplicate events, and decision-status consistency.
- Added regression coverage for inconsistent history and repository failure handling.
- Local verification now passes 112/112. Workstreams B and C remain unimplemented. Phase 3 remains incomplete.

## 2026-12-19 — Phase 9 Workstream B current policy simulation

- Added read-only current-policy simulation with active policy-version pinning and explicit hypothetical status.
- Added protected simulation API and responsive website page.
- Added validation, authorization, tenant-isolation, failure, unsupported-evaluator, and no-mutation tests.
- Local suite now passes 117/117. Workstream C remains unimplemented and Phase 3 remains incomplete.

## 2026-12-19 — Phase 9 Workstream B independent security review

- Reviewed policy selection, evaluator reuse, authorization, tenant isolation, input validation, response privacy, and non-mutation behavior.
- Confirmed no production defect in the reviewed implementation.
- Added regression assertions for missing-agent handling and the absence of decision-creation routing.
- Local verification remains 117/117. Workstream B is accepted within verified scope and ready for the next explicitly approved phase review. Workstream C was not started.
## 2026-12-21 — Phase 9 Workstream C Read-only Security Center

- Added a workspace-scoped read-only Security Center API at `GET /api/v1/workspaces/{workspaceId}/security`.
- Added a responsive Security Center page and workspace navigation link.
- Added central status aggregation for audit history, commitment metadata, Stellar outbox states, persisted verification evidence, and explicit operational limitations.
- Kept unknown, unavailable, pending, failed, and inconsistent states distinct from success. No overall security score is shown.
- Added authorization, tenant-isolation, privacy, status-truthfulness, and no-mutation regression tests.
- No database migration, grant, permission expansion, Auth0 configuration, Stellar activity, or native application was added.
- Workstream C is ready for independent review. Phase 9 and Phase 3 remain incomplete.
## 2026-12-21 — Workstream C independent review hardening

- Tightened confirmed-anchor evidence aggregation to reject arbitrary verification text and invalid timestamp ordering.
- Preserved all existing tenant, authorization, read-only, and no-live-chain boundaries.
## 2026-12-21 — Workstream C review clarification

The Security Center now suppresses the expected contract reference when a workspace contains multiple distinct expected contracts. It shows a contract only when the aggregate contains one unambiguous value. This prevents a lexicographically selected contract from being mistaken for the current or confirmed contract.
## 2026-12-21 — Workstream C independent security review

- Corrected arbitrary verification-result text acceptance and ambiguous contract display.
- Added regression coverage for malformed confirmation evidence and contract ambiguity.
- Workstream C recommendation: **ACCEPTED — WITHIN VERIFIED SCOPE**.
- Phase 9 combined acceptance remains open.
## 2026-12-21 — Phase 9 combined closure assessment

- Added PHASE_9_CLOSURE_ASSESSMENT.md.
- Recorded combined acceptance within verified local scope for Workstreams A, B, and C.
- Preserved Phase 9 as incomplete pending Auth0, authenticated browser, live Stellar, independent proof-bundle, and production operational evidence.
- No source code, migration, database, external account, wallet, or deployment change was made.
## 2026-12-21 — Independent proof-bundle verifier

- Added the separate offline proof-bundle verifier module.
- Added the `proof:verify` CLI command.
- Added fixed positive and negative proof-bundle vectors.
- Documented the exact v1 bundle schema and commitment construction.
- Kept Stellar chain verification explicitly unavailable for offline bundles.
- No database migration, Auth0 configuration, wallet, Stellar transaction, deployment, or native application was added.
## 2026-12-21 — Independent verifier targeted remediation

- Aligned the independent verifier with the existing approved snapshot constraints for amounts, currencies, categories, timestamps, metadata, evidence, policy criteria, authorization state, and historical event structure.
- Added a deterministic 32-level recursive depth limit while preserving existing byte and key bounds.
- Added self-consistent malformed and excessive-nesting regression vectors; the v1 fixed vector remains valid.
- No proof format, production commitment generation, database schema, dependency, Auth0, or Stellar behavior changed.

## 2026-12-21 — Final independent verifier compatibility remediation

- Matched the independent verifier to the production persisted normalization rules without changing supplied proof snapshots.
- Enforced evidence and history creator/actor XOR attribution and per-snapshot identifier uniqueness.
- Added self-consistent negative vectors for whitespace, decomposed Unicode, null attribution, and duplicate IDs, plus valid user and agent attribution cases.
- All local checks passed with 132/132 tests; the fixed-vector CLI remained verified with chain status unavailable.
- Preserved both independent review documents unchanged. Final independent review remains required; Phase 9 and Phase 3 remain incomplete.
## 2026-12-21 — Wasm hash documentation correction

- Recalculated `target/wasm32v1-none/release/axiom_commitment_anchor.wasm` without rebuilding it. The canonical SHA-256 is `1BD1F3111AF69C664540C65E225542D668DD104D6D0017F2C3326FD3FA245DC5` (64 hexadecimal characters; 6,943 bytes).
- Corrected current and deployment-preparation documentation to use the canonical value.
- Preserved the original truncated and malformed values in `STELLAR_WASM_HASH_DISCREPANCY_INVESTIGATION.md` and labelled them as historical evidence in the blocked deployment report.
- No contract, application, configuration, or live Stellar transaction changed.

## Local PostgreSQL runtime role-boundary remediation

- Audited effective migration roles across migrations 0001–0008 and the migration-history insert path.
- Kept bootstrap role creation as `axiom_migrator`, switched to `axiom_owner` before owner-only schema grants, and ran later migration DDL under transaction-local owner role.
- Returned to the authenticated migration identity before writing the private migration-history row; application login does not query that table.
- Added migration-role and history-identity regression tests. PostgreSQL provisioning remains incomplete pending the consolidated administrator-assisted run and real-database acceptance checks.

## Local PostgreSQL missing-context RLS correction

- Identified the exact real-verifier failure: after clearing transaction-local workspace context, one workspace row remained visible because the migration 0004 membership-directory policy did not bind rows to that context.
- Added forward migration 0009 to require workspace-context equality and active Admin/Auditor context plus membership; preserved migration 0004 and its historical checksum.
- Extended the real verifier for missing-context/cross-workspace agent reads, complete migration checksums, all-table FORCE RLS ownership, append-only privileges, and application denial of migration-history access.
- Added/updated local RLS regression coverage. `npm test` passed 142/142; lint, typecheck, build, dependency listing, audit (zero vulnerabilities), and PowerShell 5.1 helper checks passed. Migration 0009 has not yet been applied to `axiom_runtime`; real PostgreSQL acceptance remains incomplete.

## 2026-12-22 — PostgreSQL verifier fixture correction

- Corrected the real verifier's FORCE RLS inventory: its own default-privilege probe table was being counted as an application table. The probe is now removed and absence asserted before inventory.
- Added a regression test for fixture cleanup ordering. The actual runtime now reports migrations 0001–0009 with matching checksums, and all 15 application tables are owned by `axiom_owner` with RLS and FORCE RLS enabled.
- The consolidated workflow ran migrations twice and passed migration and application login inspections. It stopped at the verifier's hidden administrator prompt because no administrator credential was available in Windows Credential Manager; no password was entered. The corrected real PostgreSQL verifier remains to be completed. Local checks passed at 143/143 tests, lint, typecheck, build, dependency listing, audit (zero vulnerabilities), and PowerShell 5.1.19041.6456 self-test.

## 2026-12-22 — PostgreSQL audit fixture correction

- The real verifier's synthetic `workspace.name.updated` audit insert omitted required `target_id`, causing PostgreSQL's intended NOT NULL constraint to fail before the fixture completed.
- Updated Admin success and Operator/Auditor denial fixtures to target their workspace, matching production `appendAudit` semantics. The schema constraint and production code are unchanged.
- Added a focused regression for all three fixture inserts. `npm test` passed 144/144; focused verifier/RLS tests passed 25/25; lint, typecheck, build, dependency listing, npm audit (zero vulnerabilities), and Windows PowerShell 5.1.19041.6456 helper tests passed. The corrected full real PostgreSQL verifier still awaits its local hidden administrator prompt.

## 2026-12-23 — first-admin browser acceptance

- Verified the committed first-admin bootstrap through the real Auth0 session: one internal user, one AXIOM Demo Workspace, and one active Admin membership.
- Corrected workspace directory reads to establish each persisted membership's transaction-local workspace and role context before the RLS-protected workspace query. FORCE RLS and tenant isolation were preserved.
- Added a focused regression for context-before-read ordering. `npm test` passed 145/145; lint, typecheck, and production build passed.
- Browser evidence: workspace API returned the expected Admin workspace, dashboard rendered the Admin card, a foreign workspace returned `access_denied`, and logout caused the protected API to return `authentication_required`.
- Live Stellar anchoring and independent live proof verification remain separate next tasks; Phase 3 and Phase 9 remain incomplete.
## 2026-12-23 — queued Testnet anchor control

- Added the existing outbox worker trigger to the decision details page at `/dashboard/workspaces/{workspaceId}/decisions/{decisionId}` as **Submit queued synthetic anchor to Stellar Testnet**.
- The control is shown only for an existing queued commitment and non-Auditor workspace roles. It calls the existing same-origin `POST /api/v1/workspaces/{workspaceId}/outbox/process` route with a bounded worker identifier; it does not create a decision or outbox entry.
- Browser verification confirmed decision `[synthetic identifier omitted]` is synthetic, queued, Testnet, and attempts `0`. The control was displayed but not clicked; no transaction was submitted.
## 2026-12-23 — live anchor attempt outcome

The existing synthetic decision `[synthetic identifier omitted]` was processed once through the protected outbox workflow. Outbox `[synthetic identifier omitted]` recorded one `claimed` attempt and one `terminal_failure`, with transaction hash `b5c45c41444fab0986383d72213d948938bfd16a0e8a6af1dc1ae152a905c0e6`. The application recorded `Stellar RPC rejected the transaction.` Soroban Testnet `getTransaction` returned `NOT_FOUND` and Horizon returned 404; no successful transaction, contract event, or confirmed anchor exists. No retry or duplicate was submitted. Live anchoring and independent proof verification remain incomplete.
## 2026-12-23 — anchor failure hardening

The first live anchor failure could not be attributed to contract simulation: an unsigned read-only Testnet simulation with the exact commitment succeeded and returned the expected contract event and a 44,871-stroop minimum resource fee. The original RPC rejection code was not persisted, so the historical low-level cause remains unavailable. The adapter now signs with the explicit Testnet passphrase, verifies the secure-store signature against the Testnet transaction hash before submission, and preserves an allow-listed RPC result code in sanitized failure output. No live retry or resubmission was performed.

## 2026-12-23 — recovery persistence and Testnet clock-skew correction

- Corrected the recovery-only transaction-hash persistence boundary: a new hash is accepted only after the append-only `recovery_authorized` attempt records the old hash; normal outbox idempotency remains unchanged.
- Confirmed a controlled recovery submission reached Testnet and was rejected as `txTooLate`. Local UTC and the authoritative Testnet ledger close time differed by several hours.
- Updated anchor transaction time bounds to use Testnet `getLatestLedger().closeTime`, with regression coverage. No additional live submission was performed after the rejection; the existing outbox remains terminally failed and historical evidence is preserved.
# 2026-12-24 — Documentation reconciliation and deployment gate

- Added the authoritative current-status matrix to `MASTER_PROJECT_AUDIT.md` and marked older conflicting checkpoint language as historical without deleting it.
- Reconciled project/status, roadmap, architecture, data-model, security, threat, Auth0, PostgreSQL, runtime and acceptance records to the V2 evidence boundary: local implementation and verification are recorded; hosted production and public judge demo remain unimplemented.
- Investigated deployment prerequisites. No authorized hosting provider session/CLI, deploy workflow, managed demo database, production Auth0 configuration or standalone worker deployment is available in this workspace. No public URL or DoraHacks demo-link update was made.
- Closeout checks passed: `npm test` 161/161, lint, typecheck, production build, and `cargo test --workspace --locked` 5/5.
