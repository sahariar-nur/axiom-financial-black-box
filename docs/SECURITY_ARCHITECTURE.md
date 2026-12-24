# Security Architecture

> **Current-status pointer — 2026-12-24.** The detailed controls and dated residuals below are retained. Current classifications are authoritative in [`MASTER_PROJECT_AUDIT.md`](MASTER_PROJECT_AUDIT.md). Earlier statements that all Auth0, PostgreSQL, Stellar or proof checks were open describe pre-V2 checkpoints. Railway hosting and Auth0 provider configuration exist, but hosted migration/seed verification, worker operations, hosted secret custody and operational acceptance remain deferred.

**Historical checkpoint status:** The original Phase 3 **INCOMPLETE** and pre-V2 open-gate wording is retained in the dated records below. Current implementation classifications and remaining hosted-production gates are in the master audit.

## Trust boundaries

- Browser requests are untrusted. The server-only `authorizeWorkspaceRequest` boundary authenticates through an injected verifier, validates identity shape, loads active membership and role server-side, then checks permission. A path/body workspace ID is only a lookup key and cannot grant membership.
- `src/server/**` is server-only. Never import database clients or secrets into client components.
- `DATABASE_URL` is the restricted runtime connection. `DATABASE_MIGRATION_URL` is a separate privileged migration connection and must not be used by request handlers.
- The app DB role is `axiom_app`: NOLOGIN role, NOSUPERUSER, NOBYPASSRLS, and not owner of protected tables. Operators must provision a login role separately and grant only membership in `axiom_app`; no credentials are committed.

## PostgreSQL and tenant boundary

- SQL migrations reside under `db/migrations/`, are immutable after application, checksummed, serialized with an advisory lock, and applied transactionally. Rollbacks are forward corrective migrations; no destructive automatic down migration is provided.
- Protected `axiom.users`, `axiom.workspaces`, `axiom.memberships`, `axiom.agents`, and `axiom.audit_events` tables use ENABLE and FORCE ROW LEVEL SECURITY with explicit policies. Missing selected-tenant context yields no tenant-scoped rows. `axiom_app` has narrowly scoped workspace/agent writes and audit INSERT only; it cannot update/delete audit history. Migration 0003 grants identity mapping for the session-matched issuer/subject and hides disabled users. Migration 0004 requires Admin registration/detail updates, permits Operators only active/paused status changes (with a database trigger guarding unchanged details), and denies Auditor writes.
- `withWorkspaceTransaction` begins a transaction, runs `SET LOCAL ROLE axiom_app` from the NOINHERIT runtime login, sets user identity with parameterized `set_config(..., true)`, verifies active membership/role through RLS, sets workspace and database-verified role context transaction-locally, then executes caller work and commits/rolls back. Transaction-local role/context prevent pooled-connection context leakage.
- Migration `0002_runtime_least_privilege.sql` revokes ambient PUBLIC/`axiom_app` object privileges, grants schema USAGE only, SELECT on protected tables, and EXECUTE on the tenant-context function. It also constrains default privileges for objects created by `axiom_owner`.
- RLS is defense in depth, not a substitute for application authorization or protection from compromised runtime credentials. Migrations require a privileged URL; never place it in browser variables.

## Authentication and authorization

- Auth0 provider direction is approved under D-037 and the official Next.js SDK is used server-side. SDK-configured cookie defaults are HttpOnly (SDK enforced), SameSite Lax, production Secure with `__Host-` name, 8-hour absolute and 30-minute inactivity limits. Local tests use the SDK's encrypted-cookie generator and invalid-state callback; they do not establish live OIDC, provider recovery/MFA or account logout. There is no development bypass.
- `PostgresIdentityRepository` sets transaction-local issuer/subject from the SDK-validated session and resolves at most one active internal UUID under RLS. Membership and role are read from PostgreSQL on every request; user-supplied roles/IDs are ignored. SDK or database failures become generic 503 responses; missing/invalid session becomes 401; missing membership/permission becomes 403.
- Protected routes also include workspace `policy` GET/PUT/PATCH; `decisions` GET/POST; decision detail GET; evaluate POST; human `authorization` POST; Admin-only credential list/issue/revoke/rotate; and bearer-authenticated `POST /api/v1/agent/decisions`. Admin alone creates immutable policy versions and manages credentials; Admin/Operator submit/evaluate human requests; Operator alone can decide human review; Auditor is read-only. Human requests use active same-workspace agents and record the authenticated workspace user. Agent requests derive workspace and agent identity from the verified credential and record agent attribution. Bounded JSON and exact same-origin writes are required for browser mutations; no client role, actor, policy version, workspace, or agent ID is trusted for authentication. No payment execution endpoint exists.
- Migrations 0005/0006 force RLS on policy, request, idempotency, evidence, decision-event, and credential tables. Tenant-composite foreign keys prevent cross-workspace record links. Request facts and policy versions are immutable through app grants/triggers. Database triggers validate policy criteria/version sequence, check evaluation against the current active policy, and automatically append history in the same transaction. `axiom_app` has no direct decision-event INSERT/UPDATE/DELETE privilege; history events are not cryptographically anchored. Credential rows store only salted scrypt verifiers, and the one-time token is excluded from audit records.
- `withWorkspaceTransaction` rechecks role/membership in the database after `SET LOCAL ROLE axiom_app`, establishes local tenant context, and executes tenant reads/writes. DB RLS independently permits workspace-name change and audit insert only to active Admins. Operators cannot perform this administration endpoint; auditors are read-only. Frontend visibility is not an authorization boundary.

## Secret, error, and recovery handling

- `.env.example` contains placeholders only. `.env*` is gitignored except the example. Never log connection strings, query parameters, personal data, or cryptographic material.
- Generic client errors must not expose SQL or stack traces. Server diagnostics should identify error class/operation without sensitive values.
- DB pool is bounded with connection, idle, and statement timeouts. Process-local pool reuse supports Next development hot reload; production pool sizing must be revisited for the selected host.
- Backups, encryption, rotation, monitoring, incident response, and restore tests are deferred until provider/operations decisions are approved.

## Tests and limitations

The Phase 5/6 local suite covers policy evaluation, RLS/role restrictions, exact version pinning, decision lifecycle, append-only event contents, event rollback, credential hashing/expiry/revocation/rotation, agent attribution, policy schema validation, and API validation/authorization. PGlite and injected HTTP tests do not establish real PostgreSQL migration 0003–0006 behavior or live OIDC. Existing real PostgreSQL evidence applies only to migrations 0001/0002. See `FINAL_JUDGE_READINESS_REPORT.md` for the current deferred-verification register.

The Phase 6/7 local suite covers credential hashing/constant-time verification, policy integrity, versioned commitments, outbox leases/recovery, audit/history behavior, and RLS isolation. PGlite and injected HTTP tests do not establish real PostgreSQL migrations 0003–0007 behavior or live OIDC. Existing real PostgreSQL evidence applies only to migrations 0001/0002. Credential abuse rate limiting, live authentication, browser review, and operational secret storage remain open.

## OIDC provider comparison (research only; no account created)

| Option | Assessment for the browser website | Status |
|---|---|---|
| Auth0 + official Next.js SDK | Managed OIDC/hosted login and current App Router SDK; server-side web session uses encrypted HttpOnly cookie and SameSite Lax. Authorization Code + PKCE and callback state/nonce handling are SDK responsibilities but not integration-tested yet. Foundation sets 8h absolute/30m idle expiry; production Secure cookie and exact HTTPS origin. MFA/recovery configuration and session revocation/incident response need review/testing. Current pricing advertises a free tier up to 25,000 MAU; caps/prices must be rechecked. Provider data region/retention/transfer terms remain a gate. | **Approved direction (D-037); live integration unverified.** |
| WorkOS AuthKit + Next.js SDK | First-party App Router SDK; hosted UI, email/password/passkey and TOTP MFA; sealed OAuth state, PKCE and encrypted HttpOnly session cookie with SameSite Lax default. Production activation requires billing information even while under its currently advertised 1M MAU free quota; enterprise SSO/Directory Sync cost extra. Its docs say tokens/session objects do not include a built-in per-session MFA-completion claim, complicating step-up enforcement. Vendor materials state AuthKit data is US-hosted with backup replication; transfer/contract review required. | Alternative; not selected. |
| Keycloak self-hosted | Standards-based OIDC with TOTP/WebAuthn, forgot-password and session controls in its official admin guide. No per-MAU identity SaaS charge, but AXIOM owns patching, production hardening, availability, email/recovery, database, backups, monitoring and incident response. Personal data location follows the deployment, making AXIOM's own operational responsibility higher. | Alternative; not selected. |
| Auth.js | Active Next.js integration library with JWT or database sessions and HttpOnly cookie behavior; no identity service, MFA, end-user recovery, hosting, or data processing is included. OIDC server/tenant must still be chosen, operated and supported. | Library alternative, not an IdP. |

Primary references: [Auth0 Next.js App Router integration](https://developer.auth0.com/resources/guides/web-app/nextjs/basic-authentication), [Auth0 pricing](https://auth0.com/pricing), [Auth0 session security model](https://support.auth0.com/center/s/article/Security-Model-Comparison-auth0-react-v-nextjs-auth0), [Auth0 MFA recovery guidance](https://support.auth0.com/center/s/article/Account-Locked-MFA-Resets-Requests), [WorkOS Next.js SDK](https://workos.com/docs/sdks/authkit-nextjs), [WorkOS MFA](https://workos.com/docs/authkit/mfa), [WorkOS sessions](https://workos.com/docs/authkit/sessions), [WorkOS pricing](https://workos.com/pricing), [Keycloak administration guide](https://www.keycloak.org/docs/latest/server_admin/), and [Auth.js session strategies](https://authjs.dev/concepts/session-strategies).

The user approved the Auth0 direction on 2026-12-18. Account recovery ownership, region/data-processing terms, plan caps, MFA assurance semantics, and legal notice impact remain to review before creating an account or processing any user data. No account/client ID/secret/data transfer has occurred. Source wires the SDK to database-backed identity and role repositories; route/CSRF behavior has local synthetic tests. Live login, provider callback, logout invalidation, provider MFA/recovery, and hosted session configuration remain unverified. Safe redirects use a fixed `/dashboard` default; installed SDK source also validates per-request return paths before use.

## Local PostgreSQL gate

The official [PostgreSQL Windows download page](https://www.postgresql.org/download/windows/) links to EDB's interactive installer. PostgreSQL 18.7 was verified against EDB's SHA-256 and Authenticode signature; the user approved and completed installation. The local automatic service is running, the server is PostgreSQL 18.7, and `pg_isready` accepts loopback connections at 127.0.0.1:5432. This verifies installation/readiness only. The harness prompts for the local admin password without echo and does not save it. Use only local synthetic data. No cloud database or external account was created.

Run the real-server matrix described by `PUBLIC_SETUP.md` with a privileged local migration connection and a distinct non-owner runtime login; never substitute PGlite for those results. A test run must record its sanitized outcome before any matrix item is marked passed.

## Mandatory future acceptance

Preserve D-032: salted domain-separated commitments; live plus independent proof verification with unknown states never successful; crash-safe idempotent outbox recovery. Also require real PostgreSQL role/grant/RLS isolation tests, cross-tenant forged-ID tests, API role tests, session/CSRF tests, and operational recovery review before Phase 3 completion. No claim of full security is made.

## Phase 7 cryptographic and outbox controls

- Commitment snapshots use a documented versioned JCS format, SHA-256, the domain separator `AXIOM:DECISION-COMMITMENT:v1`, and a fresh 32-byte cryptographic salt per record. Unsupported values, undefined fields, non-finite numbers, and ambiguous object types are rejected.
- Salt and canonical snapshot bytes are stored only in private database columns used by server-side verification. Ordinary handlers return metadata and commitment only. A commitment binds the immutable decision, policy, authorization, attribution, evidence references, and ordered history snapshot; it does not prove the underlying claim is true.
- Commitment creation, queued outbox insertion, and audit append share one transaction. Duplicate decision or conflicting idempotency-key reuse fails safely. Immutable commitment triggers and forced RLS prevent tenant crossing or later mutation.
- The outbox uses lease-based `SKIP LOCKED` claims, persistent attempt rows, bounded backoff, and explicit unknown/reconciliation states. Expired leases become `submission_unknown`; an uncertain submission is reconciled before any future submission. Phase 7 has no Stellar adapter and cannot mark a job confirmed from a timeout, worker completion, hash receipt, or unavailable RPC.
- Real PostgreSQL verification of migrations 0003–0007, live Auth0/session security, browser acceptance, operational secret custody, live Stellar verification, and independent proof-bundle verification remain deferred.


## Phase 8 Stellar controls

Contract input is exactly a 32-byte commitment plus supported protocol version and the contract has no mutation or upgrade path. Configuration is server-only, Testnet-passphrase checked, restricted to official Testnet endpoints, and disabled unless explicitly enabled. Keys never enter browser code, responses, logs, or audit payloads. Hashes persist before submission; PENDING/DUPLICATE remain pending, ambiguity becomes submission_unknown, and no blind resubmission occurs before reconciliation. Confirmed requires authoritative getTransaction SUCCESS, exact durable hash, contract, topics, version, and commitment. Migration 0008 requires evidence and transactionally appends audit. Live deployment, real PostgreSQL 0003–0008, Auth0/session/CSRF, browser, secret custody, monitoring, and independent proof verification remain deferred.


## Phase 8 remediation controls

- Retry-limit failure and lease-expiry recovery now append anchor audit events in the same transaction as the state and attempt changes. Audit failure rolls back the entire mutation.
- Actual emitted contract event XDR is asserted in Rust tests, including exact topics and 32-byte data.
- Direct adapter tests assert that send acceptance, timeouts, missing history, malformed events, wrong hashes, and wrong contract/protocol/commitment never produce confirmed.
- Persistent contract storage is not the independent-proof anchor. Stellar's persistent entries can be archived and restored; the verified transaction event is the authoritative inclusion evidence. No unapproved TTL extension or restoration service was added.

