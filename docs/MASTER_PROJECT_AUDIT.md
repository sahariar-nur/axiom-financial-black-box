# AXIOM Master Project Audit

> **Current-status authority — 2026-12-24.** This judge reproducibility closeout supersedes dated checkpoint wording below. Historical records remain unchanged for chronology.

## Current authoritative status

AXIOM is a responsive browser-based website and same-origin backend. It records AI-agent financial requests, policy outcomes, human authorization, evidence references, cryptographic commitments and Stellar anchoring evidence. It does not execute payments, custody funds or prove that a payment occurred. The primary evaluation path is the public repository and a judge-owned local configuration.

| Area | Current classification | Evidence and boundary |
|---|---|---|
| Hackathon submission readiness | **READY** | The verified application source snapshot is `a86c83b`; public `main` also contains the documentation-only closeout commit `36701e9`. README and setup docs describe clone, database, Auth0, tests, demo, proof verification and Stellar evidence. |
| Local reproducibility | **VERIFIED WITH OPERATOR CONFIGURATION** | A clean clone installed 206 packages; PostgreSQL 18.7 applied migrations; 161/161 application tests, lint, typecheck, production build, Rust formatting and 5 Rust tests passed. Local `/`, `/demo`, and `/dashboard` shell startup returned HTTP 200. |
| Auth0 and protected workspace | **CONFIGURATION REQUIRED** | The protected dashboard correctly requires a judge-owned Auth0 application and an active AXIOM identity/workspace membership. No credentials or bypass are published. |
| PostgreSQL schema, migrations and RLS | **VERIFIED LOCALLY** | The isolated clean-clone PostgreSQL 18.7 run applied all migrations and reran them idempotently with separate migration/runtime roles. |
| Decision ledger, policy, evidence and human authorization | **IMPLEMENTED AND TESTED LOCALLY** | The 161-test suite covers role boundaries, policy evaluation, decision history, evidence, authorization and tenant isolation. Hosted synthetic records are supplemental. |
| Cryptographic commitment and durable outbox | **IMPLEMENTED AND TESTED LOCALLY** | Commitment, independent verifier, recovery, idempotency, duplicate prevention, lease expiry and reconciliation tests pass. `verified` means commitment/proof and event integrity verification; it does not establish decision correctness or payment execution. Outbox processing is route-triggered; no standalone worker is required by the hackathon path. |
| Stellar/Soroban evidence | **VERIFIED — PRESERVED TESTNET TRANSACTION** | RPC returned `SUCCESS` for transaction `cf0002c6c95750465a7dd4510181cde201d55f2eee2868aeb70cc60474a9bf00` at ledger `6402452`; its event matches the published contract, protocol and commitment. No new anchor was created. |
| Supplemental public demo | **VERIFIED LIVE** | Railway `/demo` and `/api/demo` return synthetic records, one `verified` proof and one queued outbox item. Confirmed anchors remain `0`; the route is read-only. |
| Railway revision | **DOCUMENTED MISMATCH** | The last directly observed Railway deployment image is `c3e532b`; the verified application source snapshot is `a86c83b`, followed by documentation-only closeout commit `36701e9`. The live endpoint is reachable, but its public HTTP response exposes no deployment SHA, so no newer Railway revision is claimed. The preview is supplemental and must not be described as the full current production application. |
| Production deployment readiness | **DEFERRED / OPTIONAL** | Standalone scheduling, monitoring, backup/restore, MFA/recovery acceptance and other operational controls are not blockers for the hackathon submission. |

### Current phase interpretation

- Phase 3 is **LOCALLY REPRODUCIBLE WITH JUDGE CONFIGURATION**: Auth0 provider values and an active membership are external prerequisites for the protected journey.
- Phases 4–8 are **IMPLEMENTED AND TESTED LOCALLY** within their documented scopes; the preserved Stellar transaction has separate live evidence above.
- The outbox is still route-triggered. No standalone worker service or new cloud anchor was created.
- Public demo is **VERIFIED LIVE** for synthetic read-only access. It is not a production-security acceptance claim.

### Deployment evidence — 2026-12-24

Railway's existing deployment evidence identifies the last directly observed image as `c3e532b`; the verified application source snapshot is `a86c83b`, followed by documentation-only closeout commit `36701e9`. A fresh request on 2026-12-24 returned HTTP 200 for `/demo`, `/api/demo`, and `/dashboard`, and the demo API returned synthetic records. No deployment metadata in the public HTTP response exposes the current commit. The service's encrypted Auth0 variables and non-secret demo selectors are intentionally omitted. The public API and UI are supplemental evidence only.

### Final current verdict

**READY FOR HACKATHON EVALUATION.** Local reproducibility, automated checks, migration setup, public source, preserved Testnet evidence and judge instructions are complete. Auth0 credentials, a PostgreSQL instance and optional local synthetic seed data remain judge-supplied prerequisites for protected local workflows. The public demo is supplemental. Production deployment readiness remains deferred and is not a submission blocker.

### Closeout evidence

| Check | Result |
|---|---|
| Clean clone | Public `main` cloned and verified at `a86c83b9adb76a06ab14833d4efcaf13468ed2a178ba524185d65094716c5af2`. |
| Dependencies | `npm ci` succeeded; 206 packages installed. |
| Database | PostgreSQL 18.7 isolated cluster; `npm run db:migrate` succeeded and a second run was idempotent. |
| Application checks | `npm test` 161/161, lint, typecheck and production build passed. |
| Contract checks | `cargo fmt -- --check` and `cargo test --workspace --locked` passed (2 commitment-anchor + 3 human-approval-gate tests). |
| Startup | `npm run dev`; `/`, `/demo`, and `/dashboard` shell returned HTTP 200. `/api/demo` correctly returned 404 without local demo selectors/data. |
| Hosted demo | `/api/demo` returned two synthetic decisions, one `verified` proof, one `queued` outbox item and zero confirmed anchors. |
| Outbox | Route-triggered `POST .../outbox/process`; recovery/idempotency/duplicate/reconciliation tests passed; no cloud worker added. |
## Historical audit body (not current status)

**Audit date:** 2026-12-19
**Scope:** Phase 0 through Phase 8, current source, migrations, contract artifact, tests, and project records.
**Audit mode:** Read-only. No source, database, authentication, external provider, wallet, Stellar account, or live transaction was changed or created.

## Executive result

The repository contains a substantial local website foundation through Phase 8. Local application checks, the Rust contract tests, the optimized Wasm artifact, and the previously recorded real PostgreSQL verification are evidence-backed. AXIOM is still **not production-security accepted** and Phase 3 remains **INCOMPLETE**.

The three project-wide security conditions are only partially satisfied:

1. The salted, domain-separated commitment implementation is present and locally tested.
2. Live Stellar Testnet verification and an independently implemented proof-bundle verifier are not evidenced.
3. The durable, idempotent outbox and reconciliation implementation is present and locally tested, but no live external submission has exercised its final chain boundary.

**Recommendation:** do not begin implementation automatically. The next roadmap phase is **Phase 9 — Replay and Security Center**, but only as an explicitly approved, local/read-only slice after the documentation conflicts below are reconciled and its simulator/security-view contract is approved. Phase 8 live Testnet acceptance remains an external gated requirement and must not be represented as complete.

## Evidence inspected

- Project rules and map: `AGENTS.md`, `CODEX_RULES.md`, `graphify-out/GRAPH_REPORT.md`.
- Product and architecture records: `README.md`, `docs/MVP_SPEC.md`, `docs/ARCHITECTURE.md`, `docs/DATA_MODEL.md`, `docs/SECURITY_ARCHITECTURE.md`, `docs/THREAT_MODEL.md`, `docs/SECURITY_CHECKLIST.md`, `docs/TRUST_AND_COMPLIANCE.md`, `docs/DECISIONS.md`, `docs/AUTH0_SETUP.md`.
- Tracking records: `docs/PROJECT_STATUS.md`, `docs/PROJECT_ROADMAP.md`, `docs/TESTING_AND_VERIFICATION.md`, `docs/CHANGELOG.md`, `docs/PHASE8_INDEPENDENT_ACCEPTANCE_AUDIT.md`.
- Migrations `db/migrations/0001_workspace_security.sql` through `0008_stellar_testnet_anchor_verification.sql`.
- Auth, API, database, commitment, outbox, UI, and Stellar adapter sources under `src/`.
- Contract source and tests: `contracts/commitment-anchor/src/lib.rs`, `contracts/commitment-anchor/Cargo.toml`.

## Phase matrix

| Phase | Current status | Evidence and remaining gate |
|---|---|---|
| 0 — Foundation | Documentation complete | Initial project records exist. |
| 1 — Product and technical definition | Proposal/conditional approval recorded | D-031/D-032 and the MVP acceptance plan are documented; provider and external-action approvals remain separate. |
| 2 — Website design system/frontend | Implemented locally; visual acceptance open | Source has responsive breakpoints, focus styles, skip links, semantic labels, and reduced-motion rules. Rendered three-breakpoint/accessibility acceptance is incomplete. |
| 3 — Authenticated web platform | **INCOMPLETE** | Local Auth0/session/authorization controls and tests exist. Real PostgreSQL 0001–0008 evidence is recorded. Live Auth0/OIDC, real callback/session behavior, CSRF/session testing with real authentication, protected API testing with real sessions, and complete browser acceptance remain open. |
| 4 — Agent/workspace management | Local implementation accepted | Role, tenant, lifecycle, and audit behavior are locally tested; real PostgreSQL evidence is included in the later 0001–0008 verification. Browser/live-auth gates remain open. |
| 5 — Financial decision ledger | Local foundation accepted | Policy versioning, evaluation, human authorization, evidence references, and history are implemented and locally tested; no payment execution. |
| 6 — Secure agent authentication/policy integrity | Locally implemented | Scoped salted scrypt credentials, revocation/rotation/expiry, agent submission, and policy database validation are present. Operational distributed rate limiting and live-auth evidence remain open. |
| 7 — Cryptographic proof/outbox | Locally implemented | JCS-style canonicalization, SHA-256/domain separation, fresh 32-byte salts, immutable snapshots, leases, retries, reconciliation, and explicit unknown states are implemented. Independent verifier and live chain evidence are absent. |
| 8 — Stellar Soroban integration | Local implementation and artifact verified; live acceptance not started | Contract, server adapter, migration 0008, mocked transport tests, and Wasm artifact exist. No deployment, account, funding, live transaction, or authoritative Testnet verification occurred. |
| 9 — Replay and Security Center | **Not started** | Roadmap requires architecture approval for a deterministic what-if simulator and security views. Independent proof verification is also described elsewhere as a Phase 9 requirement and needs explicit scope reconciliation. |
| 10 — Release readiness | Not started | Legal/privacy, accessibility, incident response, monitoring, backup/restore, supply chain, operations, and deployment approval remain later gates. |

## Confirmed implementation strengths

### Website and authorization

- The project remains a browser-only Next.js website. No native mobile project or deliverable was found.
- Protected routes resolve identity server-side through the Auth0 SDK session and the internal subject mapping. Workspace membership and role are rechecked per request; browser-supplied workspace IDs and roles are not trusted.
- Cookie-authenticated mutations enforce same-origin checks. API failures are generic and `no-store` responses are used on protected failures.
- `next.config.ts` emits CSP, frame, content-type, referrer, permissions, and production HSTS headers through `src/server/security/security-headers.ts`.
- Agent credentials use salted scrypt verifiers, one-time issuance display, expiry, revocation, rotation, and no raw secret in audit payloads.

### Database and tenant isolation

- Migrations 0001–0008 are present and ordered. The recorded isolated real-server run against PostgreSQL 18.7 database `axiom_phase3_8_verification_20261219_2227` applied all eight migrations, verified checksums, passed a second idempotent run, and completed with `SECURITY_TESTS_OK`.
- The recorded real-server matrix includes forced RLS, tenant isolation, missing-context denial, application-role least privilege, append-only protections, rollback, state guards, commitment/outbox constraints, and context cleanup. This evidence is preserved; no verification database was touched in this audit.
- Migration 0008 requires Testnet network identity, immutable expected contract evidence, explicit outbox transitions, and sufficient evidence before `confirmed`.

### Cryptography and outbox

- `src/server/crypto/commitment-protocol.ts` defines `axiom-decision-commitment-v1`, RFC8785-JCS-style canonicalization, SHA-256, `AXIOM:DECISION-COMMITMENT:v1`, and 32-byte CSPRNG salts.
- Commitment snapshots bind the decision, workspace/agent references, submission attribution, request/evidence references, policy/evaluation, authorization, and ordered history. Stored integrity is recomputed before exposure.
- The ordinary commitment API does not return salts or private snapshots. Private proof-bundle preparation is server-only; no independent verifier implementation was found.
- `src/server/db/postgres-outbox-worker.ts` and `src/server/db/postgres-commitment-repository.ts` persist leases, attempts, transaction identifiers, unknown states, retry limits, and transactional audit events. Uncertain outcomes are reconciled rather than blindly resubmitted.

### Soroban contract and local artifact

- `contracts/commitment-anchor/src/lib.rs` accepts exactly `BytesN<32>` and protocol version `1`, rejects zero and duplicate commitments, stores only opaque anchor metadata, emits `AXIOM`/`anchor` event topics with protocol version and commitment, and has no admin, upgrade, or delete entry point.
- `cargo test -p axiom-commitment-anchor` passed 2/2 tests. `stellar contract inspect` succeeded against the actual artifact and reported Rust 1.100.1, soroban-sdk 30.1.0, and stellar-cli 30.1.0 metadata.
- Verified artifact: `D:\Project_AXIOM\target\wasm32v1-none\release\axiom_commitment_anchor.wasm`, 6,943 bytes, SHA-256 `1BD1F3111AF69C664540C65E225542D668DD104D6D0017F2C3326FD3FA245DC5`. The earlier transcription discrepancy is preserved in `STELLAR_WASM_HASH_DISCREPANCY_INVESTIGATION.md`.

## Unverified, incomplete, or blocked requirements

1. **Live Auth0:** no tenant, application, provider exchange, issuer/signature/audience verification, real callback, logout/revocation, MFA, recovery, or real-session protected API evidence exists. `docs/AUTH0_SETUP.md` is a configuration checklist, not live evidence.
2. **Live Stellar:** no account, wallet, funding, deployment, transaction, or independent chain query was performed. The adapter is config-gated and its mocked tests do not establish live RPC behavior.
3. **Independent proof-bundle verification:** the code prepares a private bundle but contains no separate verifier that recomputes the commitment and independently checks chain evidence.
4. **Full browser acceptance:** current evidence covers a local desktop run at 1280x720 and prior compact in-app evidence at 639x582. Dedicated tablet/mobile viewport control, full keyboard traversal across protected workflows, reduced-motion emulation, and rendered accessibility acceptance remain incomplete.
5. **Operations:** distributed credential rate limiting, secret custody, monitoring/alerting, incident response, backup/restore exercises, retention/legal decisions, and deployment controls remain open.
6. **Git evidence:** `git status --short` could not run because `D:\Project_AXIOM` has no `.git` metadata. Current uncommitted-change state therefore cannot be independently established from Git.

## Documentation inconsistencies found

Historical records were not rewritten. The following conflicts should be reconciled in the next documentation pass:

- `docs/PROJECT_ROADMAP.md` first labels Phase 8 “not started” and later records the local Phase 8 implementation and artifact. The accurate distinction is **local implementation complete, live acceptance not started**.
- `README.md`, `docs/PROJECT_STATUS.md`, `docs/DATA_MODEL.md`, `docs/SECURITY_ARCHITECTURE.md`, and older roadmap sections retain statements that Wasm or real PostgreSQL 0003–0008 are blocked/unverified, while later dated entries record the artifact and real PostgreSQL run. The older statements should remain as history but be marked superseded by the dated evidence.
- `docs/PROJECT_STATUS.md` still has an older top date and 93/93 count; the current local suite is 104/104. The historical 93/93 entry is valid for its checkpoint but is not the current count.
- The roadmap/MVP records independent proof verification as a Phase 9 requirement, while the Phase 9 bullets describe only replay and security views. The Phase 9 scope must explicitly include or separately schedule the verifier before acceptance.

## Commands executed in this audit

| Command | Result |
|---|---|
| `git status --short` | **BLOCKED** — directory is not a Git repository; no source was changed. |
| `npm test` | **PASS** — 104 tests, 104 passed, 0 failed. |
| `npm run lint` | **PASS**. |
| `npm run typecheck` | **PASS**. |
| `npm run build` | **PASS** — Next.js production build completed and listed all expected routes. |
| `npm ls --depth=0` | **PASS** — installed SDK versions include `@auth0/nextjs-auth0@4.35.0`, `@stellar/stellar-sdk@17.5.0`, `next@16.5.3`. |
| `npm audit` | **PASS** — 0 vulnerabilities. |
| `cargo test -p axiom-commitment-anchor` | **PASS** — 2 tests passed, 0 failed. |
| `stellar contract inspect --wasm target/wasm32v1-none/release/axiom_commitment_anchor.wasm` | **PASS** — actual artifact inspected; CLI emitted only the documented dotenv-setting/deprecation warnings. |
| Artifact hash/size check | **PASS** — 6,943 bytes and SHA-256 recorded above. |

The real PostgreSQL commands and evidence were completed previously and are recorded in `docs/POSTGRES_REAL_SERVER_VERIFICATION.md`; they were not rerun or altered in this read-only audit.

## 2026-12-23 — authenticated first-admin browser evidence

The authorized first-admin bootstrap committed one internal user, one workspace,
and one active Admin membership. A real Auth0 session then returned the expected
workspace from `GET /api/v1/workspaces`; the dashboard rendered the workspace
with the `ADMIN` role. A foreign workspace request returned `access_denied`, and
logout was verified by a subsequent protected API response of
`authentication_required`.

The workspace-directory repository now reads each active membership first and
sets that persisted workspace ID and role in transaction-local context before
the RLS-protected workspace read. This corrected an empty-directory defect after
the new context-required policy. No RLS policy, grant, migration, or privilege
was weakened. The focused context-order regression and full local suite pass
(145/145). Live Stellar and independent live proof evidence remain outstanding.

## What can proceed without Auth0 or live Stellar

An explicitly approved Phase 9 local slice can proceed without weakening the deferred requirements if it is read-only and uses synthetic or already verified local data. It may define deterministic replay semantics, show security/integrity status, and test tenant/role boundaries. It must not claim provider-backed identity, a Testnet anchor, independent chain confirmation, or proof of truth.

Live Auth0, live Testnet deployment/verification, and independent proof verification remain acceptance gates for the final MVP/security review. They are not silently waived by beginning local Phase 9 work.

## Recommended next phase: Phase 9 — Replay and Security Center

This is the next numbered phase in the roadmap after the locally implemented Phase 8 foundation. It is the smallest useful website-only phase that can proceed without external accounts, live chain activity, or source architecture changes, provided its scope receives explicit approval. Phase 8 live acceptance should remain a parallel external gate and must not be relabeled complete.

### Proposed Phase 9 implementation plan

1. Reconcile the roadmap, README, status, data-model, and security-document status language without deleting historical entries.
2. Approve a simulator input/output contract and threat model. Define immutable snapshot inputs, policy version selection, and explicit simulation-only result states.
3. Implement a read-only server endpoint and responsive pages for replay/security views. Reuse existing identity resolution, workspace membership checks, RLS context, and error conventions.
4. Ensure the simulator cannot write decisions, history, reservations, commitments, outbox rows, anchor receipts, or authorization records.
5. Add deterministic vectors for policy versions, amounts, currencies, categories, Unicode, metadata ordering, evidence references, and repeated execution.
6. Add truthful status disclosures: simulated, local integrity-checked, unknown, pending, unavailable, and mismatch must remain distinct; none may be shown as a live authorization, payment, or confirmed anchor.
7. Add role, tenant, failure, malformed-input, concurrent-read, and no-mutation tests, then perform the available browser review.

### Measurable Phase 9 acceptance criteria

- Approved scope and threat model are recorded in `DECISIONS.md` before implementation.
- Replaying identical immutable inputs produces byte-identical output and reason codes.
- No simulator request changes any decision, history, policy version, commitment, outbox, or anchor row; database tests prove this.
- Admin, Operator, and Auditor permissions match the existing server-side matrix; unauthenticated and foreign-workspace requests are denied.
- Historical policy and authorization versions are pinned; the simulator never silently substitutes the current policy.
- Security views distinguish local consistency from chain confirmation and never turn unknown/unavailable evidence into success.
- Input limits and schema validation reject malformed or oversized requests without leaking database errors.
- `npm test`, lint, typecheck, build, dependency listing, and audit pass; any new browser evidence records exact viewport dimensions.
- No Auth0 tenant, external account, Stellar wallet, deployment, funding, live transaction, or Mainnet activity is required or performed for the local slice.

## Deliberately not performed

- No source implementation changes.
- No database connection, migration rerun, database reset, or PostgreSQL configuration change.
- No Auth0 account, tenant, application, credentials, or provider configuration.
- No Stellar account, wallet, faucet, contract deployment, transaction, or Mainnet access.
- No Phase 9 implementation and no visual redesign.

**Final recommendation:** Phase 3 remains **INCOMPLETE**. Phase 8 is **locally implemented with verified local artifact and previously recorded real PostgreSQL evidence, but live acceptance is outstanding**. After explicit scope approval and documentation reconciliation, the next implementation target is **Phase 9 — Replay and Security Center**. Phase 10 and production-security acceptance must wait for the remaining Auth0, browser, independent-proof, live-Testnet, and operational gates.
## 2026-12-21 — Independent verifier clarification

The earlier audit correctly found no independent verifier at that checkpoint. A separate offline verifier now exists for the current v1 bundle format. It independently recomputes commitment integrity and rejects malformed or tampered bundles. It does not perform live chain verification because the v1 bundle has no authoritative transaction response or event payload. Independent code review remains outstanding.

## 2026-12-23 — repeated authenticated browser acceptance

After a fresh Auth0 sign-in, `/auth/profile` returned the verified session profile,
`GET /api/v1/workspaces` returned `AXIOM Demo Workspace` with `admin`, and the
dashboard rendered the Admin workspace. A foreign workspace request returned
`access_denied`. Logout redirected to the public home page, and the next
protected workspace request returned `authentication_required`. The browser was
left logged out after verification.
