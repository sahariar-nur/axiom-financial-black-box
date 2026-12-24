# AXIOM Master Project Audit

> **Current-status authority — 2026-12-24.** This matrix supersedes dated checkpoint wording below. Historical records remain unchanged for chronology.

## Current authoritative status

AXIOM is a responsive browser-based website and same-origin backend. It records AI-agent financial requests, policy outcomes, human authorization, evidence references, cryptographic commitments and Stellar anchoring evidence. It does not execute payments, custody funds or prove that a payment occurred.

| Area | Current classification | Evidence and boundary |
|---|---|---|
| Website and protected APIs | **VERIFIED LIVE** | Railway deployment `5dfe9b89-0181-4b2b-a8fb-2683f1b6370c` is ACTIVE from GitHub commit `c3e532b`. Chrome verified Auth0-protected dashboard/workspace pages and the public demo route. |
| Auth0 and session authorization | **VERIFIED LIVE** for configured owner session | Production callback, logout and origin use the Railway HTTPS origin. Chrome observed `/auth/profile` and the protected workspace. MFA, recovery and a clean unauthenticated login/logout cycle remain unverified. |
| PostgreSQL schema, migrations and RLS | **VERIFIED LIVE** for hosted migration and isolated database | Railway pre-deploy `npm run db:migrate` succeeded against the isolated Postgres service. The synthetic workspace and records were read back through the deployed application. |
| Decision ledger, policy, evidence and human authorization | **VERIFIED LIVE** for synthetic demo records | Public `/demo` reads real hosted records: synthetic agent, active policy, allowed decision and rejected decision. No payment execution is exposed. |
| Cryptographic commitment and durable outbox | **IMPLEMENTED AND TESTED LOCALLY; LIVE COMMITMENT VERIFIED** | Public demo recomputed one stored proof bundle as `verified`; its outbox remains `queued` because no cloud signing identity or anchor contract is configured. No new Stellar anchor is claimed. |
| Independent proof verification | **VERIFIED LIVE** for one demo commitment | The deployed public demo uses the actual independent verifier and reported `verified` for the allowed synthetic decision. |
| Stellar/Soroban evidence | **VERIFIED LIVE — HISTORICAL TESTNET EVIDENCE** | Existing transaction `cf0002c6c95750465a7dd4510181cde201d55f2eee2868aeb70cc60474a9bf00` remains independently verified at ledger `6402452`. The hosted demo reports zero confirmed anchors and does not imply a new transaction. |
| Railway hosting and isolated database | **VERIFIED LIVE** | Project `humble-nourishment`, web service `axiom-financial-black-box`, isolated Postgres with persistent volume, US East, one replica, HTTPS domain `https://axiom-financial-black-box-production.up.railway.app/`. |
| Judge-accessible public demo URL | **IMPLEMENTED AND VERIFIED LIVE** | `https://axiom-financial-black-box-production.up.railway.app/demo` loads without Auth0 and displays synthetic data from `/api/demo`. Only GET is exposed; normal dashboard and mutation APIs remain protected. |
| Unauthorized write protection | **VERIFIED LIVE** | Unauthenticated POST to the normal decision API was rejected with HTTP 403. |
| Responsive/accessibility acceptance | **PARTIALLY IMPLEMENTED** | Semantic labels, skip links, focus styles and reduced-motion rules exist. Full hosted mobile/tablet and WCAG acceptance remain open. |
| Production/security acceptance | **DEFERRED** | Backup recovery, monitoring, incident response, MFA, clean-session logout and operational acceptance remain open. |

### Current phase interpretation

- Phase 3 is **PARTIALLY IMPLEMENTED**: live Auth0 session and hosted workspace access work, but provider MFA/recovery, CSRF and complete browser acceptance remain open.
- Phases 4–8 are **IMPLEMENTED AND TESTED LOCALLY** within their documented scopes; existing Stellar evidence has the separate live classification above.
- The outbox is still route-triggered. No standalone worker service or new cloud anchor was created.
- Public demo is **VERIFIED LIVE** for synthetic read-only access. It is not a production-security acceptance claim.

### Deployment evidence — 2026-12-24

Railway GitHub App access is connected to `sahariar-nur/axiom-financial-black-box`. The active deployment is commit `c3e532b` and Railway reports “Deployment successful.” The service has the encrypted Auth0 variables plus the demo workspace selector variables; values are intentionally omitted. The public API and UI were opened in Chrome and the real hosted records were visible.

### Final current verdict

**NOT READY — technical acceptance gaps remain.** The deployed application, public synthetic demo, saved DoraHacks URL and AI category are verified. Remaining blockers are the route-triggered outbox with no standalone worker or new anchor, incomplete clean-session Auth0/MFA/CSRF/browser coverage, and deferred production-security operations acceptance.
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
