# Threat Model

> **Current-status pointer — 2026-12-24.** This threat model includes historical design assumptions and dated residuals. Current implementation status is authoritative in [`MASTER_PROJECT_AUDIT.md`](MASTER_PROJECT_AUDIT.md). Earlier “live evidence absent” statements are historical where superseded by the V2 evidence; the hosted deployment threat surface remains unaccepted because no public deployment exists.

**Historical design/checkpoint status:** The original Phase 3 **INCOMPLETE** and pre-V2 unverified-gate wording is retained below for chronology. Current implementation classifications and the hosted-production threat boundary are in the master audit. Phase 6 adds salted scrypt agent credentials and agent/human attribution; Phase 7 adds local salted commitments and a durable outbox.

## Scope and assumptions

Invite-only, multi-workspace responsive website with server-rendered dashboard, same-origin web API, external OIDC proposal, agent API credentials, PostgreSQL, bounded JSON evidence, policy evaluation, human review, private integrity digests, and selected Soroban Testnet commitment anchoring. No real-money payments, payment signing, public registration, files/URL fetch, analytics, or Mainnet. Synthetic data only until legal/retention/operations gates are approved.

## Assets

Workspace identities/memberships; agent API credentials; immutable policy versions; decision requests/outcomes and human approvals; evidence JSON and digests; session and OIDC tokens; database/storage/backup keys; deployment credentials; audit events; availability and user trust.

## Actors and trust boundaries

- Workspace Admin, Operator, Auditor; each may be compromised or malicious.
- Agent integration and its API key; client-generated payload is untrusted.
- Identity provider (not selected); invitations are manually delivered, with no email service in MVP.
- Browser, Internet, reverse proxy/app, database, backups, CI/deployment, and optional later object-store/chain boundaries.
- AXIOM operator/database administrator, who may have privileged access.

Treat all browser/API fields, agent payloads, idempotency keys, OIDC claims, and database contents as untrusted until validated. External auth establishes an identity, not workspace authorization. HTTPS, a database row, or a hash alone is not evidence of truth.

## Threats and proposed mitigations

| Threat | Consequence | Proposed mitigation / verification |
|---|---|---|
| Cross-tenant IDOR / role bypass | Financial decision/evidence exposure or mutation | Tenant IDs bound server-side from verified membership; deny-by-default object checks; composite tenant-aware FKs; RLS defense-in-depth; two-tenant positive/negative tests for every role/API |
| Agent registration collision or unauthorized detail/status change | Ambiguous workspace agent or privilege escalation | Server-generated UUID; unique case-insensitive workspace/name index; server validation and same-origin writes; Admin registration/details, Operator active/paused status only, Auditor read-only; forced RLS and transactionally appended audit event; local role and cross-tenant tests; real-server migration 0004 review remains deferred |
| Session theft, CSRF, fixation, XSS | Unauthorized approvals/policy changes | OIDC; secure HttpOnly/SameSite cookies; CSRF token/origin checks; session rotation/revocation and expiry; CSP/output encoding; reauth for sensitive actions; OWASP session/CSRF guidance |
| Wrong or compromised OIDC config/account recovery | Account takeover / privilege escalation | Exact issuer/audience/nonce/state validation via reviewed library; secure redirect URI allowlist; MFA for admins; verified invite binding; recovery alerts and revocation; vendor review |
| Agent key theft/replay | Forged requests or API abuse | Phase 6 uses server-generated high-entropy bearer tokens, salted scrypt verifiers, one-time Admin display, bounded expiry, revocation, rotation, transaction locking, agent status checks, idempotency and replay tests; raw keys are excluded from DB/logs/audit. Rate limiting and operational secret storage remain required. |
| Policy race or incorrect arithmetic | Unauthorized request accepted or legitimate request denied; request cap may be mistaken for real spending | Phase 5/6 uses immutable numbered versions, database-enforced criteria shape and sequence, exact integer minor-unit arithmetic, active-version row locking, database-side outcome recomputation, reason codes and recorded comparisons. Daily cap reservations remain unimplemented; no completed-spend claim. Local evaluator/RLS tests pass; real-server checks remain outstanding. |
| Malformed/oversized JSON, injection | DoS, parser errors, SQL injection, stored XSS | Phase 5 API uses exact key allowlists, bounded body, flat metadata/evidence schemas, parameterized SQL, generic errors and same-origin writes. UI output is React escaped. Rate limits/depth controls and broader deployed-header/browser tests remain outstanding. |
| Malicious file or URL (SSRF/parser attacks) | Internal network access, malware, parser exploit | No arbitrary file upload or URL fetching in MVP. If introduced: isolated parser, strict type/size, malware scanning, egress deny/allowlist, private IP and redirect protections |
| DB/RLS misconfiguration or privileged operator | Cross-tenant data leak or silent mutation | Server-only DB access; least privilege; app role neither owner nor BYPASSRLS; `USING`/`WITH CHECK` on implemented writes; no public DB API; protected migration role; real PostgreSQL policy tests; privileged-access audit |
| Secret/config/CI compromise | API impersonation, data theft, malicious deploy | Secret manager, short-lived workload identity, separate envs, branch protection/reviews, production approval, dependency pinning/scans, log redaction, rotation and incident plan |
| Public commitment enables guessing, linkage, or persistent disclosure | Private decision may be correlated or inferred from public events | Publish only a random-salted, domain-separated 32-byte commitment; exclude identifiers, amounts, prompts, evidence and timestamps from contract input/event; encrypt salt off-chain; review proof-export disclosure and correlation limits |
| Tenant context is attacker-controlled or leaks through pooled DB connections | Cross-tenant reads/writes despite row-level security | Derive tenant from authenticated membership, set tenant context transaction-locally, reset pooled connections safely, use tenant-aware keys/FKs and RLS with a non-owner/non-BYPASSRLS role; test missing/forged tenant context |
| Duplicate/replayed request or anchor job | Repeated authorization/cap reservation or duplicate fees | Decision request foundation scopes domain-separated SHA-256 idempotency-key digests to workspace+agent, stores request digests for 24 hours, and uses a unique key plus transaction lock. Conflicting reuse returns conflict. Phase 7 implements local anchor outbox/reconciliation controls; live external anchoring remains deferred. |
| Policy changes race with request evaluation | Request evaluated against unintended policy or cap overspend | Immutable versions are pinned to decisions; policy changes lock the workspace policy identity and evaluation locks the active pointer; database trigger confirms selected version is current/active. Daily cap reservations and real-PostgreSQL race tests remain outstanding. |
| Canonicalization or amount representation differs across implementations | False mismatch or different data committed | Version snapshot schema; RFC 8785 JCS; exact integer minor-unit strings; publish deterministic test vectors; reject unsupported values and duplicate/ambiguous fields |
| Soroban relay key is stolen or misused | Unauthorized Testnet fees, spam, or false operational state | Testnet-only scoped operational key; no browser exposure; restricted secret access, rate/fee budget, rotation/revocation procedure, redacted logs; no Mainnet key in MVP |
| Contract upgrade/admin key compromises trust | Contract behavior changes after review | Proposed contract has no admin or upgrade entry point; pin source/WASM hash and contract ID; deploy code changes under a new ID; verify the deployed artifact |
| Public permissionless contract is spammed | Testnet fee/resource load or noisy events | No privileged contract function; AXIOM relay only submits authenticated eligible jobs, rate-limits per tenant, caps queue and fee exposure; public callers can still spam Testnet and independent verifiers filter exact contract/commitment |
| RPC timeout/status ambiguity or history pruning | UI falsely reports a committed anchor or cannot verify later | `sendTransaction` is enqueue only; poll `getTransaction`; only `SUCCESS` plus exact contract/event/commitment is confirmed; `FAILED` is failed; timeout/`NOT_FOUND`/RPC outage/pruned history is unknown or unavailable; preserve hash/envelope and reconcile; default RPC retention is bounded (about seven days per current docs) |
| Replay of an old commitment/transaction | A stale proof is presented as the current decision | Proof includes network, contract ID, transaction hash, commitment format/version and exact snapshot digest; bind verifier checks to these values; repeated event is not treated as a new decision or payment |
| What-if output mutates or is confused with a real authorization | Hypothetical result is mistaken for authority/history | Separate simulation tables and read-only source snapshots; no writes to decision/event/reservation/commitment/outbox paths; label simulated; assert byte-for-byte historical invariance |
| Chain event is misrepresented as payment or truth | Users rely on unsupported financial/audit claims | Explicitly distinguish requested amount, authorized amount, and completed payment (not tracked); describe chain as commitment inclusion only; never claim truth, payment, finality beyond verified network status, or compliance |
| Hash marketed as proof of truth | Users trust fabricated or incomplete evidence | Show source, actor, policy version, what bytes were checked; state hash means byte match only; no “tamper-proof”/“verified truth” labels |
| Availability, cost abuse, provider outage | Lost access or excessive spend | Rate limits/quotas, resource bounds, backups, provider status/recovery plan, restore exercises, graceful read-only/degraded mode; RPO/RTO still open |
| Data retained beyond need or deleted inconsistently | Privacy harm, contractual/regulatory exposure | Data inventory, approved retention schedule, deletion/export/anonymization and backup expiry design, legal holds; remain synthetic until approved |

## Residual risks and limits

A privileged database/application administrator can rewrite stored records, events, and digests before anchoring, and can deny access to the off-chain proof material. The Testnet event can show that a commitment appeared in a transaction for the specified contract, but cannot prove the source decision/evidence was true, complete, authorized in the real world, or a payment. Salt disclosure permits verification and may enable correlation of the disclosed snapshot; RPC history may be pruned, preventing later independent confirmation from that source. Permissionless contract spam and Testnet outages remain possible. An OIDC provider and hosting operator can affect availability and identity security. These residual risks must be disclosed and reassessed after provider and operational choices.

## Required decisions before real data or deployment

Jurisdiction and data class; retention/deletion and legal notice; OIDC provider/MFA/recovery; hosting/data region; Testnet relayer/deployer custody; anchor history/archive strategy; incident response owner; backup RPO/RTO and restore test; precise evidence schema; role and invitation operations; security test plan; architecture and deployment approval. Mainnet, real-money execution, and production signing remain out of scope.






## Phase 3 implementation status
Real PostgreSQL 18.7 runs for migrations 0001/0002 verified the prior least-privilege/RLS foundation. By explicit user choice, migration 0003 real-server verification, live Auth0 OIDC, real session/callback behavior, full CSRF/session verification, and protected API review against real authentication are deferred to the final comprehensive security review; these remain unverified and Phase 3 remains incomplete. Migration 0004 has PGlite coverage only and also awaits real-server review. The local server-side APIs re-resolve identity and membership and deny cross-tenant or unauthorized requests; HTTP tests use injected synthetic adapters. SDK generated-cookie tests cover missing/malformed/expired encrypted cookie, secure cookie configuration and callback with no transaction state. No live Auth0 account/client/session exists. D-032 live commitments/proof verification, external anchoring, and backup/recovery operations remain incomplete; Phase 7 local commitment/outbox controls are documented separately. A client-supplied workspace ID is only a candidate for server-side membership lookup. See `SECURITY_ARCHITECTURE.md` and `POSTGRES_REAL_SERVER_VERIFICATION.md`.

## Phase 7 threats and mitigations

- **Canonicalization ambiguity or tampering:** versioned JCS snapshots reject unsupported values; the hash binds the exact snapshot, policy, authorization, attribution and ordered history; stored bytes are recomputed on read.
- **Salt disclosure or reuse:** each record gets a fresh 32-byte CSPRNG salt; salts remain private and are absent from ordinary responses, logs and audit payloads. Exporting salt plus record is treated as sensitive proof material.
- **False confirmation:** the outbox distinguishes queued, processing, submitted, unknown, pending, failed, unavailable and confirmed. Phase 7 has no external adapter, and unknown or timeout states never become success.
- **Duplicate or concurrent anchors:** workspace/commitment and idempotency uniqueness, transactional creation, `SKIP LOCKED` claims, leases, persistent attempt history, and reconciliation-required recovery prevent blind duplicate submission.
- **Worker crash or uncertain external outcome:** expired processing leases become `submission_unknown`; reconciliation is required before a retry. A process restart retains the commitment, outbox, attempt history and external transaction identifier.
- **Tenant crossing or unauthorized preparation:** forced RLS, composite workspace keys, transaction-local tenant context, server role checks and narrow grants protect commitment/outbox operations.

Residual risks are real PostgreSQL migration verification, external Stellar protocol correctness, independent verifier implementation, distributed rate limiting, secret custody, monitoring and browser/session review. A commitment is consistency evidence, not proof that a financial claim is truthful.


## Phase 8 threats and mitigations

Wrong network/endpoint is rejected by Testnet passphrase and official host checks. False confirmation is prevented by exact SUCCESS/hash/contract/event/version/commitment checks. Durable hash persistence, leases, reconciliation-before-retry, and contract duplicate checks address duplicate anchors. submission_unknown and verification_unavailable survive crashes. Only the opaque commitment reaches the contract; keys, salts, snapshots, evidence, identities, and amounts remain server-side. Live chain evidence, deployment, optimized Wasm, real PostgreSQL, authentication/session, browser, secret custody, monitoring, and independent verification remain open.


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

## Phase 9 Workstream A replay threats — 2026-12-19

Historical replay uses the existing workspace authorization boundary and transaction-local RLS context. It pins the stored policy version and evaluator version. Missing or unsupported historical data returns an explicit incomplete or unsupported state. Replay is read-only and cannot call authorization, commitment, outbox, anchor, or payment mutation paths. The new route does not return salts, private commitment snapshots, credentials, or private evidence contents. Live Auth0, browser, and production operational review remain outstanding.

## Workstream A independent review — 2026-12-19

The replay threat model now includes inconsistent append-only history as a false-positive risk. Event-type presence is insufficient evidence for replay. The implementation validates the recorded event payloads and attribution against the immutable decision snapshot and returns an incomplete result when those records disagree. This does not provide cryptographic anchoring or truth about the underlying financial event.

## Workstream B simulation threats — 2026-12-19

Simulation has a separate route, result type, and UI label so it cannot be confused with historical replay. The service reads the active policy without changing it, includes the exact policy version used, and returns a hypothetical non-binding result. The handler cannot accept client-supplied roles, actors, policy outcomes, authorization states, or confirmation flags. No simulation request reaches decision creation, authorization, commitment, outbox, Stellar, or payment methods.

## 2026-12-19 — Workstream B independent security review

The independent review confirmed that simulation is separate from historical replay through its route, result type, and UI label. It uses the active workspace policy and active registered agent context, returns the exact policy version and evaluator version, and remains hypothetical and non-binding. No confirmed security defect was found. The review strengthened regression assertions for missing-agent behavior and non-mutation routing.
## 2026-12-21 — Workstream C Security Center threats

The Security Center introduces a read-only aggregation boundary. Its controls are:
- Workspace identity is resolved by `authorizeWorkspaceRequest`, then all repository reads use transaction-local workspace context and forced RLS.
- The response is an allowlist of status summaries. It does not return credentials, salts, canonical private records, private evidence, lease ownership, or raw operational errors.
- Record existence does not imply cryptographic commitment verification. Stored confirmed anchor evidence is checked for transaction hash, contract, protocol version, commitment, timestamps, and verification result consistency before it is counted.
- There is no overall security score. The view stays in review-required status while external and operational evidence remains unavailable.
- The endpoint is GET-only and invokes no mutation repository or worker operation.

Residual risks are live identity-provider verification, full browser acceptance, independent proof-bundle verification, live Stellar evidence, and production operational controls.
## 2026-12-21 — Workstream C review finding

Malformed persisted verification text is treated as insufficient evidence. Confirmed-anchor aggregation requires the exact adapter-produced success message, non-future confirmation and verification timestamps, and verification no earlier than submission. This reduces false-positive status from stale or malformed local evidence. Live chain verification remains outside this read-only view.
## 2026-12-21 — Workstream C review clarification

The Security Center now suppresses the expected contract reference when a workspace contains multiple distinct expected contracts. It shows a contract only when the aggregate contains one unambiguous value. This prevents a lexicographically selected contract from being mistaken for the current or confirmed contract.
## 2026-12-21 — Workstream C independent review result

The review found and corrected two status-integrity risks: arbitrary non-empty verification text and ambiguous workspace contract selection. Both now fail closed in the aggregate. Persisted evidence still depends on the existing database immutability and worker verification path, and the Security Center does not perform a fresh chain query.
## 2026-12-21 — Independent proof-bundle verifier threats

The verifier treats imported bundles as untrusted input. It bounds total and canonical-record size, rejects duplicate and unexpected fields, validates nested snapshot structure, rejects unsupported versions, and fails closed on malformed JSON, encoding, canonicalization, and commitment mismatches.

The verifier performs no network access or persistence. It does not trust AXIOM status fields or call the production commitment verifier. A valid result establishes consistency between the supplied salt, canonical snapshot, protocol metadata, and commitment digest. It does not establish truth, authorization outside the snapshot, or Stellar inclusion.

The current v1 bundle has no authoritative chain response. Chain status is therefore explicitly unavailable.

