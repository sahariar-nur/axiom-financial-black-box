# Security Checklist — Phase 3 Foundation and MVP Gates

> **Current-status pointer — 2026-12-24.** Checklist entries below preserve historical review points. The current evidence matrix is [`MASTER_PROJECT_AUDIT.md`](MASTER_PROJECT_AUDIT.md). Older unchecked live-provider items describe earlier checkpoints; hosted production controls remain open.

## Phase 3 implementation status

- PostgreSQL 18.7 real-server verification of migrations 0001–0008 is recorded in `POSTGRES_REAL_SERVER_VERIFICATION.md`, including forced RLS, tenant isolation, role separation, append-only protections, rollback, and relevant state constraints. Runtime `axiom_app` remains non-owner/non-superuser/non-BYPASSRLS with no direct login grants and uses `SET LOCAL ROLE` per transaction. Historical checkpoint notes below retain their original deferred wording.
- Protected same-origin website APIs and database-backed server identity/membership resolution are implemented. Unit tests include injected HTTP dependencies; official SDK tests use synthetic encrypted cookies and callback requests. These do not count as live OIDC or real Auth0 account/session evidence.
- Live Auth0 connection, provider logout/remote invalidation, MFA/recovery configuration, backups/restore, deployment hardening, and production operations remain unverified. See `SECURITY_ARCHITECTURE.md` and `FINAL_JUDGE_READINESS_REPORT.md`.
- **Phase 3 remains INCOMPLETE.** The user explicitly deferred the real PostgreSQL migration 0003 check, live Auth0 OIDC, real session/callback behavior, full CSRF/session verification, and final protected-API review against real authentication to a final comprehensive review. No deferred check is passed or waived. Phase 4 migration 0004 also requires real PostgreSQL review.
- Migrations 0005 and 0006 add financial decision, credential, and policy-shape enforcement. PGlite remains separate local evidence; the integrated real PostgreSQL 0001–0008 run is the authoritative server evidence for the recorded checks. Do not conflate either evidence source with live Auth0 or live Stellar verification.

In the table, statuses distinguish planned controls from implemented/local evidence and remaining gaps. They do not claim a security audit. Recorded architecture approval: “The user has explicitly approved the revised Phase 1 architecture CONDITIONALLY. This is an authorization to proceed with Phase 2, subject to the mandatory conditions below.” D-032 conditions remain mandatory; current evidence is recorded separately in `FINAL_JUDGE_READINESS_REPORT.md`. Phase 7 implements the local cryptographic commitment and durable outbox foundation; live chain verification and independent proof verification remain deferred.

## Approved mandatory conditions (D-032)

1. **Robust commitments:** secure random per-record salt, domain separation, deterministic canonical serialization, cryptographic integrity verification, and protection against accidental commitment reuse. Keep salts/private records private unless the explicit proof protocol requires disclosure. Clearly state integrity is not event truth.
2. **Two proof paths:** live Stellar Testnet verification and independent verification from an exported proof bundle. Both must check expected contract, event, commitment, and transaction status. Unknown, pending, failed, unavailable, or ambiguous states must never display as successful.
3. **Crash-safe idempotent outbox:** safe retry/reconciliation, duplicate prevention, worker restart recovery, persistent job states, transaction polling, idempotency keys, failure/timeout handling, and no false success. A restart must not create duplicate anchors or lose existing transaction tracking.
4. **Phase 2 UX boundary:** website-only browser deliverables; no secrets in frontend; no invented backend behavior, fabricated financial data, or fake blockchain verification. All sample data is clearly development-only.

These conditions remain acceptance requirements. Phase 7 implements local commitments and durable outbox recovery controls, but no Testnet connection, live verification, or independent proof verifier exists.

## Trusted dependencies and safe recovery

- [ ] Before installing software or dependencies, verify the official source/registry, exact package identity and publisher, version, compatibility, and maintenance status. Keep dependency changes necessary and minimal; preserve manifests and lockfiles.
- [ ] Inspect downloaded scripts before execution. Reject suspicious or unverified sources and do not disable security controls to work around errors.
- [ ] Investigate complete error output, inspect the responsible configuration, and use official documentation or trusted issue trackers as needed. Record root cause, fix, changed files, and successful rerun evidence; an unresolved check remains unverified.
- [ ] Before cleanup, verify each candidate is temporary/safe, not required by AXIOM or another process, and keep the operation narrow. Preserve source, docs, Git history, secrets, recovery data, manifests, lockfiles, and required dependencies; do not broadly clean or modify global tools/unrelated projects.
- [ ] Do not let troubleshooting authorize secret exposure, paid accounts, production deployment, real-fund or blockchain transactions, disabling security, or irreversible changes. Obtain explicit approval for those actions.

| Area | Status | MVP design and evidence required before release |
|---|---|---|
| Authentication and authorization | Local SDK/session and database identity boundary implemented; live Auth0 Deferred | Active identity maps from SDK session sub via restricted RLS lookup; disabled/unmapped identities denied; roles are loaded from database. Account/MFA/recovery/privacy terms remain approval gates. |
| Request authorization boundary | Representative API routes implemented; local tests pass | `/me`, workspace summary, audit preview, and Admin-only settings PATCH enforce server identity, membership, role and generic errors. HTTP tests inject dependencies; live provider wiring remains unverified. |
| Agent/workspace administration | Phase 4 local implementation acceptance passed; real-server 0003/0004 and browser review deferred | Workspace membership directory/summary, agent list/detail/register/update, strict bounded same-origin JSON, case-insensitive tenant uniqueness, terminal archive, Admin detail/settings writes, Operator active/paused-only action, Auditor read-only, atomic append-only audit records. Local tests cover RLS/roles/tenant isolation/audit rollback/revocation/concurrent duplicates. Verify migrations 0003/0004 on real PostgreSQL in final review. |
| Financial decision ledger foundation | Implemented and locally accepted for foundation scope; real PostgreSQL 0005/0006 and live Auth0/API checks unverified | Tenant-scoped requests support authenticated human submitters and the Phase 6 credential-authenticated agent path; exact minor-unit amount; versioned Admin policy; server and DB policy evaluation; Operator-only human decision; bounded private evidence references; 24-hour idempotency; trigger-appended same-transaction history. Auditor read-only. No cap reservations or payment execution. Phase 7 adds local commitments and an outbox, but no live anchoring or cryptographic history anchoring. Verify migrations 0005–0007 with 0003/0004 in final PostgreSQL review. |
| Secure agent authentication and policy integrity | Implemented with local tests; real PostgreSQL 0006 and live authentication unverified | Admin-only credential issue/list/revoke/rotate; high-entropy one-time bearer token; salted scrypt verifier; constant-time comparison; bounded expiry; agent-only submission endpoint derives workspace/agent from credential; paused/archived/revoked/expired rejection; human/agent attribution; agent-scoped RLS; database criteria/version validation. No raw token in DB/logs/audit. Rate limiting, real-server 0003–0006 verification, live Auth0, browser review, and operational secret controls remain open. |
| Sessions/cookies/MFA/passkeys | Local SDK settings and synthetic cookie checks implemented; live provider unverified | SDK HttpOnly/SameSite Lax, Secure production cookie, 8h absolute/30m inactivity limits, fixed redirect default, invalid-state callback check. Live logout/session revocation, MFA/passkeys/recovery remain unverified. |
| CSRF/XSS/SQL injection/output encoding | Proposed | Same-origin mutation controls; CSP; contextual encoding; parameterized SQL; automated and manual tests |
| Tenant isolation / database permissions | Migrations 0001/0002 verified on real server; 0003–0006 remain local-only and require final review | Migrations 0001/0002 have PostgreSQL 18.7 evidence. Migrations 0003–0006 were explicitly deferred; migrations 0003–0006 have only local PGlite verification. Do not claim real-server evidence for migrations 0003–0006. Hosted configuration remains unverified. |
| SSRF and file validation | Rejected for MVP | No URL ingestion or arbitrary file upload. If added later, parser isolation, egress controls, redirects/IP validation, content/size limits, malware handling |
| Input validation and abuse prevention | Proposed | Strict versioned schemas, bounded body/depth, rate limits/quotas, idempotency, credential scopes and expiry |
| CORS/CSP/security headers/cache | Proposed | Same-origin first; deny broad CORS; CSP and standard headers; no shared caching of tenant/session data; verify deployed headers |
| Encryption transit/at rest | Proposed | TLS; managed database encryption and reviewed key controls; determine if field-level encryption is needed after data classification |
| Secrets and key rotation | Proposed | No browser/repository secrets; secret manager; scoped short-lived credentials; API key hash; documented revoke/rotate process |
| Dependency/supply chain/CI | Proposed | Lockfile, supported Node LTS, dependency review/scans, protected branches, reproducible build/artifact provenance, isolated CI secrets |
| Audit logging | Administrative and decision history implemented locally; anchoring/operations deferred | Workspace/agent/policy and credential lifecycle changes use append-only audit rows. Request creation/evaluation/human decisions and agent submissions append structured `decision_events` automatically in the mutation transaction; app role cannot insert/update/delete these events directly. No secrets or raw request/evidence in event details. Not cryptographically anchored. Retention and real-server 0003–0006 verification remain open. |
| Backup and recovery | Deferred | Select region/provider, encryption, retention, RPO/RTO, restore drills and owner before real data/production |
| Blockchain privacy/authorization | Proposed | Soroban Testnet event-only contract; emit only salted, domain-separated 32-byte commitment; no private fields or persistent state; permissionless invocation and spam risk documented; pin source/WASM hash and verify exact event |
| Data minimization, retention, deletion | Proposed / Deferred | Minimal structured JSON and synthetic pilot data; agree retention, legal hold, export/deletion and backup expiry before real data |
| Accessibility and secure UX | Approved requirement; implementation deferred | Browser responsive; keyboard/screen reader/contrast/reduced motion; clear approval and decision labels; test before release |
| Security testing/release review | Deferred | Choose test suite after stack approval; threat-model review, authorization tests, SAST/dependency scan, DAST as appropriate, findings/fixes/retest |
| Soroban permissions and key custody | Proposed | No admin/upgrade entry point; separate Testnet deployer/relayer keys; server-side only; never frontend/repository/log; rate/fee limits and revoke/rotation procedure; no Mainnet key |
| Anchor lifecycle / idempotency | Proposed | Transactional outbox; persist exact signed transaction/hash; retries reconcile same hash; no duplicate new transaction on timeout; only transaction `SUCCESS` plus exact contract/event/commitment marks confirmed |
| Canonicalization / cryptographic integrity | Proposed | RFC 8785 versioned snapshot, exact decimal minor-unit strings, SHA-256, random salt and domain separation; shared test vectors; detect altered bytes, wrong salt, format version and event commitment |
| Replay / status ambiguity / RPC retention | Proposed | Bind proof to network, contract ID, transaction hash, format and commitment; distinguish PENDING/FAILED/NOT_FOUND/unknown; test timeout, duplicate, outage, pruning and independent RPC mismatch paths |
| Policy race / cap reservation | Proposed | Pin immutable policy version and transactionally reserve capacity; concurrency tests prove caps cannot be exceeded; what-if path cannot write reservations or history |

## Release blockers

No real financial records, public beta, or production deployment until provider/region, legal privacy basis/notices, retention/deletion, session/auth, tenant isolation, credential lifecycle, backups/recovery, incident handling, and explicit user approvals are resolved. Never state “100% secure” or imply a certification.

## Real PostgreSQL verification status

The user approved the official EDB Windows installer linked by PostgreSQL.org. PostgreSQL 18.7 is installed. The real-server harness for migrations 0001/0002 passed fresh DB creation, checksums, advisory locking, failure rollback/recovery, runtime login role attributes/direct-grant denial, SELECT grants, PUBLIC/default ACL checks, forced RLS, cross-tenant reads, missing context, local context cleanup, membership and migration idempotency/cleanup. Per the user's explicit Phase 4 instruction, real PostgreSQL verification of migrations 0003 and 0004 is deferred to the final comprehensive security review and remains **UNVERIFIED**. The earlier migration-0003 attempts stopped before database connection due to the inaccessible password prompt. Local PGlite coverage is not PostgreSQL 18.7 evidence. See `FINAL_JUDGE_READINESS_REPORT.md` for the current evidence boundary.

## Security acceptance tests (required before MVP acceptance; not run)

1. **Tenant and roles:** two-workspace tests attempt cross-tenant list/read/update/export, guessed IDs, forged tenant headers, missing tenant context, and reused pooled connections. Admin/Operator/Auditor/Agent permission matrix must deny every unauthorized action, including edits/deletes to finalized history.
2. **Credentials and sessions:** API keys are shown once and stored only as verifiers; revoked/expired/scoped credentials fail; session cookie flags, rotation, CSRF, origin, revocation and role-change behavior are checked. No secret appears in browser bundles, responses, logs, source, or test artifacts.
3. **Policy races and idempotency:** concurrent requests at cap boundaries cannot exceed cap; request always pins a known immutable policy version; identical idempotency retry returns same record; conflicting key reuse fails; duplicate outbox delivery does not create a second logical receipt.
4. **Commitment format and reuse:** cross-language RFC 8785/SHA-256 golden vectors match; altered record, evidence digest, policy digest, salt, domain/version or amount fails verification; floats/ambiguous unsupported values are rejected; database uniqueness prevents reuse across decision/format records; a forced uniqueness collision regenerates a salt before enqueue; retry reuses the same existing commitment and signed transaction, never creates a second anchor.
5. **Contract/privacy:** local Soroban tests prove the invocation accepts a 32-byte commitment and emits exactly the documented event; no decision ID, tenant/user ID, amount, prompt, evidence or salt reaches arguments/events; no persistent storage or admin/upgrade method exists; deployed source/WASM hash and contract ID are pinned.
6. **Anchor lifecycle/replay:** mock RPC covers PENDING then SUCCESS, DUPLICATE, TRY_AGAIN_LATER, ERROR, FAILED, timeout, NOT_FOUND, unavailable RPC, malformed/wrong-contract/wrong-topic/wrong-commitment event, and pruned history. Only exact successful transaction/event is confirmed. Retrying reconciles the identical transaction hash; old/replayed proof cannot be confused with a new decision or payment.
7. **Independent Testnet verification:** repeatable Testnet demo uses synthetic data, real contract ID and successful transaction hash, and a second verifier/RPC source; mismatched network, contract, event or proof returns mismatch/unavailable. Capture reproducible manifest and evidence without secrets.
8. **What-if and payment boundary:** simulator tests assert historical records/events, policy reservations, commitments and anchor jobs remain byte-identical; outputs are labeled hypothetical. No endpoint or UI represents authorization as payment completion; completed payment is not modeled.


## Phase 7 — cryptographic commitments and crash-safe outbox

| Area | Status | Evidence / remaining gate |
|---|---|---|
| Commitment canonicalization and hashing | Implemented locally | Versioned JCS snapshot, SHA-256, explicit domain separator, fresh private salt, tamper/wrong-salt/version tests. Cross-language vectors and real PostgreSQL verification remain open. |
| Commitment privacy | Implemented locally | Salt/canonical bytes are private server columns; ordinary APIs omit them; no public chain payload exists. Proof export policy remains deferred. |
| Outbox durability and recovery | Implemented locally | Transactional creation, stable idempotency, leases, append-only attempts, bounded backoff, unknown/reconciliation state, and crash/recovery tests. Real PostgreSQL and external adapter verification remain open. |
| Stellar anchoring | Not started / deferred | No contract, account, RPC submission, transaction, or live confirmation in Phase 7. Phase 8 requires explicit authorization and independent verification. |
| Independent proof-bundle verification | Deferred | Private bundle format is prepared server-side; no independently implemented verifier has been built or tested. |
| Production acceptance | Not claimed | Migrations 0003–0007 real-server, live Auth0, CSRF/session, protected real-auth APIs, browser review, operations and monitoring remain outstanding. |


## Phase 8 — Stellar Testnet integration

| Area | Status | Evidence / remaining gate |
|---|---|---|
| Soroban contract | Implemented locally | Rust tests 2/2; no deployment. |
| SDK/network | Implemented locally | SDK 17.5.0, official Testnet endpoints/passphrase, live flag off. |
| Construction | Implemented locally | Server-only call and hash persistence before submission; no live evidence. |
| Verification | Implemented locally | Exact SUCCESS/hash/contract/event/commitment checks. |
| Outbox recovery | Implemented locally | Durable leases, attempts, reconciliation and no blind resubmit. |
| Migration/RLS | Local only | Migration 0008 in PGlite/RLS suite; real PostgreSQL 0003–0008 deferred. |
| Optimized Wasm | Incomplete | wasm32v1-none absent; no install authorized. |
| Live Testnet | Deferred | No account, wallet, faucet, submission, or confirmation. |
| Production acceptance | Not claimed | Auth0/session/CSRF, browser, operations, and Phase 9 remain open. |


## Phase 8 remediation update

| Area | Status | Evidence |
|---|---|---|
| Transactional anchor audit events | Remediated locally | Lease recovery and retry-limit transitions append matching audit events; PGlite regression test verifies rollback when audit insertion fails. |
| Contract event assertions | Remediated locally | Rust test inspects actual emitted XDR topics and data. |
| Adapter transport failures | Remediated locally | Direct mocked transport tests cover pending, duplicate, uncertainty, timeout, failed, missing history, mismatches, malformed events, confirmation, and persistence failures. |
| Persistent storage TTL | Documented | Persistent records may archive; event verification is authoritative. No TTL worker was added. |
| Wasm artifact | Still incomplete | wasm32v1-none is not installed; no artifact exists and no installation was authorized. |
| Real PostgreSQL/live Testnet/browser | Deferred | Not performed. |


### 2026-12-19 PostgreSQL verification attempt

The PostgreSQL 18 service was accepting loopback connections, but no authorized credential was available to the verification process (`fe_sendauth: no password supplied`). The isolated database `axiom_phase3_8_verification` was not checked or created, and no database or server authentication setting was modified. Real PostgreSQL security evidence for migrations 0003–0008 remains **BLOCKED/UNVERIFIED**; local PGlite evidence is not substituted.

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

## Phase 9 Workstream A status — 2026-12-19

Historical replay is implemented as a read-only `ledger:read` operation. It reuses server-side identity and membership authorization, transaction-local workspace context, forced RLS, and existing least-privilege repositories. It does not write financial history, commitments, outbox records, or anchor records. Local tests cover role denial, cross-workspace denial, missing history, unsupported evaluator versions, mismatch handling, and sensitive-data response boundaries. No new database migration or grant was added. Real PostgreSQL verification for the existing migrations remains preserved separately. A local 639x582 browser check covered the shell and unauthenticated dashboard failure state, while authenticated replay browser acceptance remains open.

## 2026-12-19 — Live Auth0 readiness and browser acceptance preparation

- The configuration-neutral setup checklist is maintained in `docs/PUBLIC_SETUP.md`; provider-specific identifiers and operational setup remain local-only.
- No Auth0 tenant, application, external account, credentials, or provider setting was created or changed. Live Auth0 remains **UNVERIFIED**.
- The prior real PostgreSQL 18.7 verification of migrations 0001–0008 and `SECURITY_TESTS_OK` on `axiom_phase3_8_verification_20261219_2227` remains valid and unchanged.
- Browser evidence remains local-only: the permitted in-app browser provides a `639x582` viewport, exercising the mobile/tablet CSS breakpoint. Home and design-system pages had no horizontal overflow; navigation, labeled controls, skip-link focus, generic dashboard failure state, and development security headers were checked. Desktop-width and reduced-motion emulation are unavailable in this browser surface, so complete three-breakpoint browser acceptance remains **BLOCKED/UNVERIFIED**.
- Required next step is an approved Auth0 test tenant and secure local configuration, followed by provider-backed OIDC/session/CSRF/API tests and complete desktop, tablet, and mobile viewport review.

## 2026-12-19 — Workstream A independent review and remediation

- Confirmed the replay route uses `authorizeWorkspaceRequest` with `ledger:read`, existing workspace transactions, transaction-local tenant context, and forced RLS.
- Fixed a false-positive risk where event-type presence alone could allow a replay to appear matched despite inconsistent append-only history.
- Replay now validates history ordering, duplicate event types, submission attribution, policy event details, authorization details, status consistency, and policy-record consistency.
- Added tests for inconsistent policy history, repository failure, generic error handling, no-store responses, and the existing role and tenant boundaries.
- Local verification is 112/112 tests. Real PostgreSQL verification was not rerun because no database object changed. Authenticated browser replay remains unverified.

Review recommendation: **WORKSTREAM A ACCEPTED — WITHIN VERIFIED SCOPE**. This does not mark Phase 9 complete and does not close Phase 3, Auth0, real-browser, live Stellar, or independent proof-verification requirements.

## 2026-12-19 — Phase 9 Workstream B security status

Current Policy Simulation is a read-only `ledger:read` operation. It validates same-origin requests and bounded hypothetical inputs, resolves workspace membership and role server-side, verifies an active agent context, reads only the active policy within transaction-local workspace context, and reuses the approved policy evaluator. It does not create or modify financial decisions, policies, authorization records, audit history, commitments, outbox jobs, anchor attempts, or payments.

Admin, Operator, and Auditor access uses the existing role matrix. Unauthenticated, foreign-workspace, invalid, missing-policy, and repository-failure paths fail safely. The response is `no-store` and excludes credentials, salts, private snapshots, and private evidence. Authenticated browser acceptance and real PostgreSQL re-verification for new queries remain outstanding.

## 2026-12-19 — Workstream B independent security review

- Confirmed active policy and active-agent selection are workspace-scoped and run inside the existing workspace transaction.
- Confirmed the handler uses `ledger:read`, same-origin validation, bounded input, generic failures, and `no-store` responses.
- Confirmed the simulation path has no calls to decision creation, authorization, audit, commitment, outbox, anchor, reconciliation, or payment operations.
- Strengthened tests for missing agents and direct handler routing without decision creation.
- No production defect was confirmed. Real PostgreSQL row-count verification was not repeated because no database boundary changed. Authenticated browser result states remain outstanding.
- Workstream B is **ACCEPTED WITHIN VERIFIED SCOPE**. Workstream C remains unimplemented.
## 2026-12-21 — Security Center controls

- [x] Security Center uses existing server-side workspace authorization with `integrity:read`.
- [x] Security Center queries run through existing workspace transaction and RLS repository boundaries.
- [x] Responses use `Cache-Control: no-store`.
- [x] Response schema excludes salts, private snapshots, credentials, private evidence, signing keys, and raw database errors.
- [x] Unknown, unavailable, pending, failed, and inconsistent states are not presented as success.
- [x] Confirmed anchor counts require consistent persisted transaction, contract, protocol, commitment, timestamp, and verification-result evidence.
- [x] Security Center has no mutation controls or calls to financial, audit, commitment, outbox, anchor, or payment mutation paths.
- [ ] Authenticated browser acceptance remains outstanding.
- [ ] Live Auth0, live Stellar, independent proof-bundle verification, and production security acceptance remain outstanding.
## 2026-12-21 — Independent review hardening

- [x] Confirmed anchor evidence requires the exact producer verification result string.
- [x] Future confirmation or verification timestamps are excluded from evidentiary counts.
- [x] Verification cannot precede a recorded submission timestamp.
## 2026-12-21 — Workstream C review clarification

The Security Center now suppresses the expected contract reference when a workspace contains multiple distinct expected contracts. It shows a contract only when the aggregate contains one unambiguous value. This prevents a lexicographically selected contract from being mistaken for the current or confirmed contract.
## 2026-12-21 — Workstream C independent review result

- [x] Arbitrary persisted verification text is excluded from confirmed evidence.
- [x] Ambiguous contract references are suppressed instead of selected.
- [x] Workstream C review found no remaining in-scope false-success, tenant-isolation, secret-leakage, or hidden-mutation defect.
## 2026-12-21 — Independent proof-bundle verifier

- [x] Verifier is separate from production commitment-generation and verification code.
- [x] Protocol version, domain separator, canonicalization, and hash algorithm are validated.
- [x] Salt length and encoding are validated.
- [x] Canonical snapshot structure and unexpected fields are rejected.
- [x] Duplicate JSON fields are rejected.
- [x] Commitment is independently recomputed with domain-separated SHA-256.
- [x] Commitment equality uses constant-time comparison after validation.
- [x] Input size is bounded.
- [x] Salts, snapshots, credentials, and evidence are not logged or persisted by the verifier.
- [x] Offline success does not imply Stellar confirmation or truthfulness.
- [ ] Independent code review remains outstanding.
- [ ] Live Stellar Testnet verification remains outstanding.
## 2026-12-21 — Independent verifier remediation

- [x] Independent proof-bundle validation aligns with approved production constraints without importing production verification logic.
- [x] Self-consistent malformed snapshots are rejected.
- [x] Recursive canonicalization and validation enforce a deterministic maximum depth of 32.
- [x] Fixed-vector, malformed-vector, privacy, and depth regression tests pass locally.
- [ ] Second independent review remains outstanding.
- [ ] Live Stellar evidence remains unavailable; offline commitment verification is not chain verification.

## 2026-12-21 — Final verifier compatibility remediation

- [x] Noncanonical persisted normalization is rejected without transforming the supplied snapshot before commitment verification.
- [x] Request purposes, evidence labels, policy names, and authorization reasons require production NFC-plus-trim representation.
- [x] Evidence reference keys require the production trim-only representation.
- [x] Evidence creator attribution enforces exactly one user or agent ID.
- [x] History actor attribution enforces exactly one user or agent ID.
- [x] Evidence and history identifiers must be unique within the snapshot.
- [x] Self-consistent malformed normalization, attribution, and duplicate-ID vectors fail closed.
- [ ] Final independent review remains outstanding.
- [ ] Live Stellar evidence remains unavailable; offline commitment verification is not chain verification.
