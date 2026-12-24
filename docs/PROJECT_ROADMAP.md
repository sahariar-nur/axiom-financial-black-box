# Project Roadmap

> **Current-status authority — 2026-12-24.** The roadmap entries below are dated planning and checkpoint records. They remain useful history, but their status language is superseded by the current matrix in [`MASTER_PROJECT_AUDIT.md`](MASTER_PROJECT_AUDIT.md).

## Current roadmap state

The approved website architecture and local implementation are complete within the verified scopes. Railway now serves the current `main` commit with an isolated Postgres service, and the public synthetic read-only demo is verified at `/demo`. Remaining gates are DoraHacks metadata save, clean-session Auth0 coverage, standalone worker/anchor operations, and production-security acceptance.

## Current Auth0 checkpoint — 2026-12-22

The Auth0 dashboard app is configured as AXIOM Regular Web Application with the Railway callback, logout URL and web origin. The live Railway `/auth/profile` endpoint returned the authenticated session profile. Hosted synthetic workspace mapping and the public read-only demo are verified. The protected dashboard was observed with the configured Auth0 owner session; clean-session and full browser acceptance remain outstanding. Phase 3 remains incomplete; no Phase 10 work is started.

This roadmap contains planned capabilities, not existing product functionality. Every phase is browser-based website/web platform work under the permanent D-012 constraint. Responsive desktop, tablet, and mobile browser layouts are required; mobile application deliverables are prohibited.

## Current canonical status — 2026-12-22

The dated records below preserve their original checkpoint wording. The current evidence matrix is maintained in [`MASTER_PROJECT_AUDIT.md`](MASTER_PROJECT_AUDIT.md); this roadmap does not override it. Public hosting and a judge-accessible synthetic demo are configured and verified; the DoraHacks metadata save remains pending.

## Phase 0 — Foundation (complete: documentation only)
- Inspect workspace, tools, configuration, assets, and Git state.
- Record initial web-first architecture, security model, trust/compliance applicability, decisions, and verification limits.
- Acceptance: tracking documents exist and were checked for required content.

## Phase 1 — Product and technical definition (proposal complete; conditional approval recorded)
- Define invite-only MVP, roles, user journeys, explicit exclusions, and acceptance criteria in `MVP_SPEC.md`, including Soroban Testnet anchoring and isolated what-if simulation.
- Define tenant-scoped entities, constraints, and retention gates in `DATA_MODEL.md`.
- Evaluate website frontend/backend, database, OIDC authentication, private storage, hosting/deployment, security, and a minimal event-only Soroban Testnet contract in `ARCHITECTURE.md`.
- Reassess all 14 trust requirements and update threat/security plans.
- Phase 1 acceptance requires user review of the revised proposal; classify every decision as Proposed, Approved, Rejected, or Deferred. D-012 remains unchanged. The earlier Soroban deferral D-013 is preserved as rejected/superseded by the explicit Testnet requirement D-020.
- **Phase 2 entry gate:** satisfied conditionally on 2026-12-18 under D-031. The approved direction is responsive Next.js/TypeScript website, same-origin backend architecture, and PostgreSQL; implementation conditions are D-032. Provider provisioning, live data, chain/Testnet actions, and production deployment are still separately gated.

## Phase 2 — Website design system and frontend foundation (implemented; visual acceptance deferred)
- Recorded user approval: “The user has explicitly approved the revised Phase 1 architecture CONDITIONALLY. This is an authorization to proceed with Phase 2, subject to the mandatory conditions below.”
- Mandatory conditions (D-032): secure random/deduplicated deterministic commitments with private salts; live and independent proof verification where only exact confirmed status/event is success; and crash-safe, persistent, idempotent outbox recovery with no duplicate anchors or false success.
- Create design tokens, typography, spacing/layout, responsive breakpoints, glass surfaces, form controls, navigation, cards/panels, loading/empty/error/success states, and accessibility foundations.
- Build the responsive browser-only landing page and dashboard shell with reusable components. Use development-only sample data with clear labels; do not imply a functional backend, live verification, or real financial activity.
- Acceptance: responsive browser evidence at desktop/tablet/mobile sizes; keyboard and reduced-motion checks; contrast review; dependency review; lint, type check, production build, security scan; fix findings and rerun checks. Phase 2 excludes identity/database provider configuration, live data, Testnet activity, and production deployment.
- Progress: `/`, `/dashboard`, and `/design-system` plus reusable components are implemented. The user-directed light-silver revision adds an approved white canvas while preserving the six Steel Grey colors, light semantic text roles, silver glass surfaces, and a fallback for browsers without backdrop filtering. It corrects the scrolled navigation state, strengthens light-surface control boundaries, and labels the complete palette/canvas distinction in the design-system page. Signature orbit and scroll effects remain CSS/IntersectionObserver based with no new dependency. Technical checks passed; details are in `TESTING_AND_VERIFICATION.md`.
- **Visual acceptance remains OPEN and is deferred:** browser evidence still needs to verify actual light rendering, orbit rotation, scroll transitions, responsive layout, overflow, keyboard/focus, reduced motion, and performance. The user explicitly authorized Phase 3 before this final review and directed the final visual redesign to follow full website functionality/security. Do not block backend work on repeated redesign; do not claim visual acceptance.

## Phase 3 — Authenticated web platform (incomplete; deferred checks remain)
- Build a same-origin modular monolith, PostgreSQL migration/schema foundation, server-only database access, transaction-local tenant context/RLS, and provider-neutral authorization.
- Auth0 direction is approved (D-037); the official Next.js SDK is connected server-side to database-backed identity and membership resolution. No account/client exists; no external connection without separate authorization. Database/hosting vendors remain Deferred; no homegrown credentials or fake login.
- At the Phase 3 checkpoint, protected identity/workspace/audit APIs and local synthetic HTTP/SDK tests passed 43/43. Phase 4 adds agent/workspace management; its current verification is recorded in `TESTING_AND_VERIFICATION.md`. Real PostgreSQL 0003 verification is explicitly deferred by the user and remains unverified; Phase 3 remains incomplete.
- PostgreSQL 18.7 installation and migrations 0001/0002 verification are recorded as PASS. New migration 0003 adds narrowly scoped app grants/policies for active identity mapping and Admin writes; real-server verification is required to confirm effective grants and RLS, including Auditor/Operator denial. Two attempts stopped before connecting because the local password prompt was inaccessible. Resume with `npm run db:verify-postgres` in an interactive terminal; do not treat this as passed based on PGlite.
- At the original Phase 3 checkpoint, Phase 4 was sequenced after these checks. That sequencing was superseded by the user's later explicit Phase 4 authorization and deferral in D-039; Phase 3 remains incomplete and the checks remain required for final review.
- Acceptance: protected route tests and SDK synthetic session/callback checks are implemented; PGlite verifies 0003 policies. Migration 0003 real PostgreSQL evidence is blocked by unavailable interactive terminal access. Live Auth0 provider integration, production operations, and D-032 commitment/proof/outbox implementations and compatibility review remain open. Do not mark Phase 3 complete while blockers remain.

### Explicit deferral — 2026-12-18
The user chose to defer real PostgreSQL migration 0003 verification, live Auth0 OIDC, real session/callback behavior, full CSRF/session verification, and final protected-API review against real authentication to a final comprehensive security review. These checks remain **UNVERIFIED** and are not waived. Phase 3 remains **INCOMPLETE**. This later explicit authorization supersedes the earlier sequencing gate; Phase 4 may proceed on the existing authorization/RLS implementation and local tests, and must not bypass those controls. Add real PostgreSQL verification of the new migration 0004 to the final database review.

## Phase 4 — Agent Registration & Workspace Management Foundation (local implementation acceptance passed; external verification deferred)
- Add server-generated UUID agent identity, bounded name/description, active/paused/archived status, creator and timestamps. Names are case-insensitively unique within a workspace; no external AI connection is implied.
- Enforce active membership and role in every same-origin protected API, with transaction-local workspace context and RLS. Admin registers and updates details/settings; Operator views agents and can only activate/pause; Auditor is read-only and cannot change settings. Admin/Auditor may read the workspace member directory.
- Record agent registration, details/status changes, and workspace-name changes as append-only audit events in the same PostgreSQL transaction. Events identify actor/workspace/action/target/time and contain no tokens or private payload. They are not cryptographically anchored.
- Implement responsive website pages for workspace selection/management, agent list, registration, and details with loading, empty, error, and success states, retaining current Steel Grey styling. Premium Liquid Glass redesign remains for the final UI phase.
- Local automated tests cover roles, cross-workspace denial, invalid/oversized input, uniqueness, RLS and audit behavior. Real PostgreSQL migration 0004 verification remains part of the final security review.
- Acceptance review on 2026-12-18: 58/58 automated tests, lint, typecheck, production build, dependency listing, and `npm audit` passed. Browser visual/accessibility review remains unperformed because local-origin permission had been declined. Phase 4 was accepted for its locally verifiable scope; real-server 0003/0004, live-auth and browser acceptance remain deferred. At that checkpoint Phase 5 was recommended; the user subsequently authorized Phase 5.
- **Current implementation present; local implementation acceptance passed** on 2026-12-18. Browser and real-auth/database checks remain deferred for final review. Phase 3 remains incomplete.

## Phase 5 — Decision ledger and evidence (foundation implemented; local acceptance checks passing)
- Implement structured tenant-owned requests associated with registered agents, immutable versioned workspace spending policy, deterministic evaluation and explicit policy outcomes, Operator human review, private evidence references, and append-only decision history.
- Current implementation supports exact integer minor-unit amounts; maximum amount, allowed currency/category lists, and optional human-review threshold. Admin authors versions; Admin/Operator submit and evaluate; Operator approves/rejects human review; Auditor is read-only. Human submissions use the server-authenticated workspace user, and agent submissions use the workspace-scoped credential resolver added in Phase 6.
- Local acceptance checks cover end-to-end request and authorization lifecycle, active version pinning, role/tenant tests, evaluation mismatch rejection, immutable facts/history, event rollback, body validation, and evidence data minimization. Migration 0005 has PGlite coverage only; real PostgreSQL verification remains unverified.
- Final implementation review recommends acceptance for the locally verifiable foundation scope. No externally reachable lifecycle, role, tenant, authorization-actor, evidence-fetch, or history-mutation bypass was found. Medium hardening recommendation: add database-level validation for the full policy criteria schema; the current HTTP validator is strict, but migration 0005 only requires a JSON object.
- Phase 6 closes the agent-authentication gap with Admin-managed scoped credentials and a dedicated bearer-authenticated submission endpoint. Human and agent submissions are recorded distinctly.
- At the Phase 5 checkpoint, the broader MVP still deferred agent credentials, finalized snapshots, commitments, independent proof bundles, Testnet anchoring, and outbox recovery. Phase 6 implemented agent credentials; Phase 7 now implements the local snapshot, commitment, and outbox foundation. Live anchoring and independent verification remain later acceptance gates.

## Phase 6 — Secure agent authentication and policy integrity (implemented locally)
- Add migration 0006 without modifying migrations 0001–0005. It creates scoped agent credentials with server-generated high-entropy tokens, salted scrypt hashes, Admin-only lifecycle controls, revocation and bounded expiry, and credential lifecycle audit events with no secrets.
- Add `POST /api/v1/agent/decisions`. It accepts only a bearer credential and bounded request fields; workspace and agent identity come from credential resolution inside a transaction. Paused, archived, revoked, expired, malformed, cross-workspace, and invalid credentials fail closed. Idempotency and existing policy rules remain in force.
- Distinguish `human` and `agent` submitters in decision rows, evidence creators, and history actors. Agent submission history is appended in the same transaction as the request.
- Add database-level policy criteria validation and sequential version enforcement. Local acceptance is 76/76 tests plus lint/typecheck/build/dependency/audit. Real PostgreSQL migration 0006 and integrated 0003–0006 verification remain deferred with the earlier security checks.
- Agent credentials are not shown in bundles/logs/audit events. The one-time token is returned only from the Admin issuance response and is not persisted in plaintext.

## Phase 7 — Cryptographic proof protocol and crash-safe outbox (implemented locally)
- Implemented migration 0007 with private decision snapshots, salted/domain-separated commitments, forced-RLS outbox jobs, append-only attempt history, lease ownership, recovery states, retry backoff, and transition guards.
- Implemented protected commitment metadata and outbox status APIs, server-only private proof-bundle preparation, and responsive decision-detail status UI. No private salt or decision snapshot is returned by ordinary APIs.
- Local acceptance is 89/89 tests plus lint/typecheck/build/dependency/audit. Real PostgreSQL migrations 0003 onward, live authentication, browser acceptance, Stellar submission, live chain verification, and independent proof verification remain deferred.

## Phase 8 — Stellar Testnet anchoring and live verification (historical pre-implementation plan)
- Implement the approved event-only contract and external submission/reconciliation adapter only after explicit authorization for Testnet account, faucet, and transaction actions.
- Verify exact network, contract, transaction, event, and commitment from an independent source. Keep private records and salts off-chain; never mark unknown or unavailable status as confirmed.

## Phase 9 — Replay and Security Center
- Implement the approved deterministic what-if simulator as part of MVP only after architecture approval; it must never mutate historical decisions, reservations, commitments, or anchors.
- Expand security views only after exact scope is approved. Acceptance: deterministic tests and truthful limitation disclosures.

## Phase 10 — Release readiness
- Revisit all trust requirements, legal review, accessibility, incident response, monitoring, backups, supply chain, and recovery.
- Acceptance: approved launch evidence, resolved blockers, explicit deployment approval, no unsupported claims.



## Phase 8 — Stellar Soroban Testnet integration

- Implemented locally: append-only Rust anchor contract, migration 0008, official SDK integration, server-only configuration, durable submission/reconciliation, exact transaction/event verification, explicit unknown/unavailable states, protected APIs, and status UI.
- Only a Testnet RPC SUCCESS transaction with expected contract and exact AXIOM/anchor event may become confirmed.
- No account, wallet, faucet, deployment, live transaction, or funds action was performed. Live submission remains disabled pending explicit approval.
- Local scope passes; live Testnet evidence, optimized Wasm, real PostgreSQL 0003–0008, real authentication, browser acceptance, and independent proof-bundle verification remain open.
- Phase 9 is not started and requires explicit authorization.


## Phase 8 remediation status

- Fixed transactional anchor audit coverage for lease recovery and retry-limit terminal failure.
- Added direct mocked Stellar adapter transport tests and actual emitted-event XDR assertions.
- Documented persistent-storage archival/restore behavior; event verification remains authoritative and no TTL worker was added.
- Local remediation checks pass. Real PostgreSQL, Wasm artifact, live Testnet, browser, and independent verifier gates remain open.
- Phase 9 remains not started.


## Wasm build gate update

The authorized wasm32v1-none Rust target is installed on the existing stable toolchain. Contract compilation remains blocked because soroban-sdk 30.1.0 requires official stellar-cli v30.0.0 or newer. Installing that CLI requires a separate explicit approval. No artifact, deployment, or live Testnet activity is claimed.


## Phase 8 Wasm artifact status

The official Stellar CLI 30.1.0 was installed from the verified Stellar Development Foundation Winget package. The existing contract built successfully with the official CLI workflow for wasm32v1-none. Artifact: target/wasm32v1-none/release/axiom_commitment_anchor.wasm, 6,943 bytes, SHA-256 1bd1f3111af69c664540c65e225542d668dd104d6d0017f2c3326fd3fa245dc5. No deployment, upload, invocation, funding, or live transaction occurred. This supersedes the earlier blocked-build note while preserving that note as historical evidence. The hash transcription was corrected on 2026-12-21; see `STELLAR_WASM_HASH_DISCREPANCY_INVESTIGATION.md` and `STELLAR_WASM_HASH_DOCUMENTATION_CORRECTION.md`.


## Real PostgreSQL 0003–0008 verification preflight (blocked — 2026-12-19)

The PostgreSQL 18 service accepted loopback connections, but the verification process had no authorized credential. `psql` with prompting disabled returned `fe_sendauth: no password supplied`. The required isolated database `axiom_phase3_8_verification` was not checked or created, and no existing database was modified. The migration/RLS/grant/state-transition review remains unverified until secure local credentials are available.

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

## 2026-12-19 — Master project audit pointer

[`MASTER_PROJECT_AUDIT.md`](MASTER_PROJECT_AUDIT.md) is the read-only project-wide status comparison. It preserves the historical Phase 8 “not started” entry while clarifying the current state: local Phase 8 implementation and Wasm artifact are verified, live Testnet acceptance is not. Phase 3 remains **INCOMPLETE**. Phase 9 — Replay and Security Center — is the next numbered phase, but it has not started and requires explicit scope approval. Independent proof-bundle verification must be explicitly included in or scheduled alongside that phase before final acceptance.

The Phase 9 capability clarification and implementation boundaries are recorded in [`PHASE_9_IMPLEMENTATION_PLAN.md`](PHASE_9_IMPLEMENTATION_PLAN.md). Existing server authorization and PostgreSQL isolation controls are the approved foundation for the read-only work.

## 2026-12-19 — Phase 9 Workstream A implementation

Historical Decision Replay is implemented locally with a protected read-only API and decision-detail UI. It uses the exact recorded policy version and evaluator version, reports matched, mismatch, incomplete-evidence, and unsupported-evaluator states, and does not modify financial records. Workstreams B and C have not started. Real PostgreSQL verification for any new Phase 9 database objects was not needed because no migration or database object was added.

## 2026-12-19 — Phase 9 Workstream B implementation

- Added a pure current-policy simulation function that reuses the approved evaluator and reports the active policy version, evaluator version, outcome, reason codes, and limit comparisons.
- Added a protected read-only simulation endpoint at `POST /api/v1/workspaces/{workspaceId}/decisions/simulate`.
- Added a responsive website page at `/dashboard/workspaces/{workspaceId}/decisions/simulate` with explicit hypothetical and non-binding language.
- Simulation is available to Admin, Operator, and Auditor ledger readers through existing authorization and RLS boundaries.
- Invalid input, missing active policy, unsupported evaluator, missing active agent, cross-workspace access, and repository failures fail safely.
- No migration, grant, database object, Auth0 setting, Stellar operation, or payment path was added.
- Workstream A remains accepted within verified scope. Workstream C remains unimplemented.
## 2026-12-21 — Phase 9 Workstream C status

Workstream C Read-only Security Center is implemented within the existing Phase 9 architecture. It has a workspace-scoped API and responsive website page, uses `integrity:read`, and is read-only over audit, commitment, and outbox evidence. The implementation is ready for independent review. It does not close live Auth0, live Stellar, independent proof-bundle, full browser, or production operations gates. Phase 9 remains open until the three workstreams and combined acceptance evidence are reviewed.
## 2026-12-21 — Phase 9 combined closure assessment

Workstreams A, B, and C have independent acceptance recommendations within their verified local implementation scopes. The combined assessment found no cross-workstream defect in authorization, tenant isolation, replay/simulation separation, status truthfulness, or read-only guarantees.

Phase 9 remains open because its documented acceptance still requires external identity evidence, authenticated browser evidence, live Stellar evidence, independent proof-bundle verification, and production operational evidence. See [PHASE_9_CLOSURE_ASSESSMENT.md](PHASE_9_CLOSURE_ASSESSMENT.md) for the complete register and recommended sequence. Phase 10 must not start automatically.

## 2026-12-21 — Independent proof-bundle verifier status

The independent proof-bundle verifier is implemented locally as an offline CLI and separate verification module. It closes the offline cryptographic verification gap for the current v1 bundle format within its documented scope. The format does not carry authoritative Stellar chain evidence, so live chain verification remains a separate Phase 8/final integration requirement. Phase 9 remains incomplete pending independent review and the remaining external and operational evidence.
