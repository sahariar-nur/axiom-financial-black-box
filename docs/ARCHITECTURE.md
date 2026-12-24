# Architecture — Revised Soroban Testnet MVP

> **Current-status pointer — 2026-12-24.** This architecture document contains dated design and implementation records. The authoritative current status is in [`MASTER_PROJECT_AUDIT.md`](MASTER_PROJECT_AUDIT.md). Older statements that call Auth0, PostgreSQL, Stellar or proof verification “unverified” describe earlier checkpoints and are superseded where the V2 evidence records a later pass. Railway hosting is verified for the current deployment: the public landing domain and read-only synthetic `/demo` are live. Protected workspace access was observed with the configured Auth0 owner session; clean-session and production-security acceptance remain unverified.

**Historical checkpoint status:** Phase 1 architecture was conditionally approved under D-031/D-032. The original Phase 3 **INCOMPLETE** and pre-V2 “live evidence unverified” wording is retained below for chronology; current classifications are in the master audit. Railway hosting is verified for the current deployment: the public landing domain and read-only synthetic `/demo` are live. Protected workspace access was observed with the configured Auth0 owner session; clean-session and production-security acceptance remain unverified.

## Product boundary and trust claim

AXIOM is a responsive browser-based website/web platform only. The MVP records requests, policy outcomes, human authorization, immutable decision history, what-if simulations, and Testnet integrity anchors. It does not execute payments or attest to completed payments. A Soroban event proves that a specific 32-byte commitment was emitted by the specified contract in an included Testnet transaction; it does not prove the submitted decision/evidence is true, authentic, or complete.

## Proposed architecture

```text
Responsive browser (Next.js)
        │ same-origin HTTPS; OIDC session
        ▼
Next.js web backend / domain modules ───── Agent REST API (scoped API key)
        │ PostgreSQL transaction                         │
        ├─ append-only decision/events                   │
        ├─ policy eval + cap reservation                 │
        ├─ what-if simulation record                     │
        └─ commitment + transactional anchor outbox ◄────┘
                         │ async worker (server-only Testnet signer)
                         ▼
              Stellar Testnet Soroban RPC
                         │
           event-only, permissionless Soroban contract
                         │
             tx hash + contract ID + event
                         ▼
     Independent verifier / public RPC or archive source
```

### Frontend/backend evaluation

| Option | Strength | Trade-off | Decision |
|---|---|---|---|
| Next.js App Router, React, TypeScript, Node.js LTS | Responsive public pages and authenticated browser dashboard; Server Components keep DB/secrets server-side; Route Handlers support same-origin browser and agent APIs; one web codebase | Server/client boundaries and caching require strict discipline; hosting adapter behavior differs | **Proposed.** Next.js documents Server/Client Components, Route Handlers, and Node/Docker deployment ([App Router](https://nextjs.org/docs/app), [Route Handlers](https://nextjs.org/docs/app/getting-started/route-handlers), [deployment](https://nextjs.org/docs/pages/getting-started/deploying)). |
| SvelteKit | SSR and server endpoints for a browser platform | No team preference; different ecosystem | **Deferred alternative.** |
| Astro | Efficient public information site | Authenticated dashboard/API needs another server architecture | **Rejected as sole MVP framework.** |
| Separate SPA + API | Independent services/scaling | More deployments, cross-origin/session complexity, and duplicate validation before need exists | **Deferred.** |

**Proposed pattern:** Next.js App Router as browser frontend and backend-for-frontend, server-only domain services, versioned `/api/v1` agent endpoints, and a worker process from the same codebase for durable Testnet jobs. Never put database, OIDC, API, or Stellar signing secrets in browser bundles. Do not rely on Server Actions/Route Handlers as authorization boundaries; each entry checks identity/role, tenant, schema, CSRF/origin, and rate limits. Disable shared caching for private tenant data.

### Database and persistence

| Option | Assessment | Decision |
|---|---|---|
| Managed PostgreSQL, portable schema | Transactions and unique constraints support atomic cap reservations, immutable versions, idempotency, outbox jobs, simulations, and receipts | **Proposed database technology; vendor Deferred.** |
| Supabase integrated Postgres/Auth/Storage | Fast integrated setup, but increases coupling and RLS/service-role configuration risk; a secret service role can bypass RLS | **Deferred.** Supabase documents that exposed tables need grants plus RLS and service-role keys bypass RLS ([guidance](https://supabase.com/docs/guides/database/postgres/row-level-security)). |
| Self-managed PostgreSQL | Control but AXIOM owns patching, HA, backups, recovery, monitoring, and incident response | **Rejected for MVP** absent an existing operations team. |

Use PostgreSQL with tenant-aware composite FKs, parameterized SQL, application authorization, and RLS as defense in depth. App role is neither table owner nor `BYPASSRLS`; use separate migration/admin roles. PostgreSQL notes table owners and bypass roles can evade RLS ([PostgreSQL RLS](https://www.postgresql.org/docs/current/ddl-rowsecurity.html)).

### Private evidence storage

| Option | Assessment | Decision |
|---|---|---|
| Bounded structured evidence in PostgreSQL | Co-locates evidence with tenant-scoped decisions and transactional digests; permits schema/size limits and simpler backup/access controls | **Proposed for MVP.** Keep sensitive fields minimized and encrypted at rest via approved DB controls; field-level encryption and retention need review. |
| Private object storage | Better fit for larger files, but adds bucket/IAM/presigned URL, malware scanning, deletion, backup, and third-party processor concerns | **Deferred.** Arbitrary files are excluded from MVP. Reassess if a demonstrated requirement exists. |
| Public URLs or third-party hosted evidence | Risks SSRF, access drift, disclosure, and evidence changing after submission | **Rejected for MVP.** No URL fetching or public evidence links. |

### Authentication and secrets

- **Approved provider direction (D-037):** Auth0 with the official `@auth0/nextjs-auth0` SDK. Auth0 account/application provisioning, data-processing agreement/region, MFA and recovery policy, and actual external connection remain pending. Code uses the Next.js 16 `proxy.ts` integration and is inactive for login while required environment values are absent. The session verifier now maps the SDK-validated subject to an active AXIOM user through PostgreSQL using a transaction-local issuer/subject pair and RLS.
- **Alternatives:** bespoke local passwords are **Rejected** due to recovery/MFA/storage burden; OIDC is **Proposed** for provider-neutral federation; passkeys/WebAuthn could be added through the selected identity provider but are **Deferred** until provider and recovery design. No provider/account is selected.
- **Rejected:** bespoke password/recovery/MFA implementation for MVP. Auth.js is only a candidate integration library, not an identity provider; JWT-cookie vs database-session tradeoffs are documented ([Auth.js sessions](https://authjs.dev/concepts/session-strategies)).
- The Auth0 SDK configuration sets an 8-hour absolute and 30-minute inactivity cap, SameSite Lax, HttpOnly SDK cookies, Secure cookies in production with a `__Host-` name, fixed `/dashboard` default return path, and same-origin callback/session routing. `AUTH0_SECRET` is required to be a 32-byte hex secret, and production `APP_BASE_URL` must be HTTPS. Protected routes now include identity, workspace summary, audit preview, and Admin-only workspace-name update with an atomic append-only audit event. Auth0 SDK cookie tests and injected HTTP handler tests are local synthetic tests; no OAuth provider can be live-tested without the unapproved account/configuration.
- **Agent credentials:** high-entropy scoped key, one-time display, store a verifier only, expiry/rotation/revocation, per-key throttling, TLS, and idempotency. Never log the credential.
- **Testnet keys:** separate deployer and relayer keys, both Testnet-only. Relayer secret is server-side only; local demonstration uses an ignored local secret store with no commit/log output. Deployer key is offline after deployment. Contract has no admin/upgrade entry point; code changes deploy a new contract ID. No Mainnet key or production signer is in this proposal. Future hosted custody/KMS/HSM choice is **Deferred**.

### Cryptography and commitment

Use RFC 8785 JSON Canonicalization Scheme (JCS) for the versioned finalized snapshot, SHA-256 for snapshot digest, CSPRNG 32-byte per-record salt, and length-prefixed domain separation (`AXIOM:DECISION-ANCHOR:v1`) for a final SHA-256 commitment. Amounts are strings of integer minor units, not floating-point JSON numbers. Assign exactly one salt/commitment per decision+format; enforce a unique commitment constraint and unique `(decision_id, format_version)`. Anchor retry reuses the existing commitment and exact signed transaction envelope/hash; never mint a second commitment for a worker retry. On a commitment-uniqueness collision, regenerate the salt and recompute before creating any anchor job; persist the salt protected off-chain. Implement with reviewed Node built-ins (`crypto`) and independent verifier test vectors. JCS defines deterministic property ordering and serialization for repeatable cryptographic input ([RFC 8785](https://www.rfc-editor.org/rfc/rfc8785.html)).

Encrypt the salt at rest and disclose it only in an explicit proof export. Publish only the resulting 32-byte commitment. The private bundle is necessary to verify; the public commitment is opaque until the salt/snapshot are disclosed. Hash equality is an integrity relation only.

## Soroban design and alternatives

| Design | Evaluation | Decision |
|---|---|---|
| Event-only Soroban `anchor_v1(commitment: BytesN<32>)` | Minimal invocation; emits only the commitment; independent verifier checks event from transaction result; no private record, persistent state, TTL renewal, contract storage migration, or user key | **Proposed MVP contract.** Permissionless invocation; caller's Testnet account pays fee. |
| Persistent mapping `commitment → record` | Easier point lookup, but stores chain state and incurs archival TTL/restore/renewal and long-term storage costs/operations | **Rejected for MVP.** Stellar persistent data can be archived and require restoration ([storage](https://developers.stellar.org/docs/build/guides/storage/use-persistent), [restore](https://developers.stellar.org/docs/tools/cli/cookbook/restore-contract-storage)). |
| Put record, decision ID, amount, user/workspace identifiers, or evidence on-chain | Unnecessary and leaks private data; public records are difficult to retract | **Rejected.** |
| Admin-controlled upgrade/registry methods | Adds privileged-key risk and upgrade trust | **Rejected for MVP.** No admin functions; future code revisions deploy a new contract ID. Soroban upgrades are an explicit contract design capability, not something AXIOM needs here ([upgrade example](https://developers.stellar.org/docs/build/smart-contracts/example-contracts/upgradeable-contract)). |

The anchor method has no `require_auth` for a user/tenant: it records an opaque commitment only. Any Testnet caller can invoke it and pay the network fee. This removes contract-level admin permissions but permits spam; AXIOM controls its own relay queue, rate limits, and Testnet fee balance. The deployed code and artifact hash are pinned. The deployment account is not a contract administrator because there is no upgrade method.

### Anchor job and transaction status

1. Decision finalization writes the immutable decision/events. Later, after an Admin/Operator explicitly selects that finalized record for anchoring, a separate PostgreSQL transaction stores its encrypted salt/commitment and enqueues a unique outbox job. Do not call RPC in either database transaction.
2. Worker builds and simulates the contract invocation, assembles the Soroban transaction, signs with the Testnet-only relayer, computes/stores transaction hash and signed envelope, and calls `sendTransaction`.
3. `sendTransaction` returning `PENDING` means accepted/enqueued, not final. `DUPLICATE` means query the same hash; `TRY_AGAIN_LATER` retries with backoff; `ERROR` records a rejected submission and diagnostic. Never make a second, different transaction merely because the first RPC call timed out.
4. Poll `getTransaction` with bounded backoff. Mark `confirmed` only for `SUCCESS` plus exact expected contract ID, event topic, and commitment in returned transaction events. `FAILED` is not an anchor. `NOT_FOUND`, network errors, or pruned history remain `pending`/`reconciliation_required`, never success or definitive non-inclusion.
5. Persist immutable receipt with Testnet network/passphrase, contract ID, tx hash, ledger/time, event digest, and verification status. Admin UI displays pending/failed/unknown distinctly from confirmed.

Stellar documents that `sendTransaction` only validates/enqueues and clients must call `getTransaction`; the current RPC returns `SUCCESS`, `FAILED`, or `NOT_FOUND`, and the stock transaction/event history window is bounded (default 120,960 ledgers, roughly seven days). The verifier must report “history unavailable” outside retained history; sustained long-term verification beyond that requires a separately approved archive/indexer/node design ([sendTransaction](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/sendTransaction), [getTransaction](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/getTransaction)).

## Technology/service decisions

- **Proposed frontend/backend:** Next.js App Router, TypeScript, supported Node LTS, modular monolith + outbox worker.
- **Proposed DB:** PostgreSQL; managed provider is Deferred.
- **Proposed auth pattern:** OIDC with server-side memberships; identity provider/library Deferred.
- **Proposed contract:** Rust + `soroban-sdk` (pin a currently supported compatible release at implementation) with event-only entry point; use Stellar CLI for build/test/deploy and `@stellar/stellar-sdk` for Node simulation/submit/status polling. Stellar docs provide Rust SDK/CLI tests and JS contract invocation examples ([contract tests](https://developers.stellar.org/docs/learn/fundamentals/contract-development/contract-interactions/tests), [JS invocation](https://stellar.github.io/js-stellar-sdk/guides/06-invoke-a-contract/)).
- **Proposed local workflow:** Rust stable toolchain + Soroban WASM target + Stellar CLI; `cargo test`/`stellar contract test` local contract tests, and Stellar Quickstart local network for RPC integration. No Testnet calls during local test suite. Quickstart supports local network operation ([local Quickstart](https://developers.stellar.org/docs/tools/quickstart/advanced-usage/run-command-examples)).
- **Proposed Testnet demo:** deploy via Stellar CLI to public Testnet, save returned contract ID and deployed Wasm hash; create a Testnet-only relayer account via faucet after approval; use public Stellar Testnet Soroban RPC; submit one synthetic finalized decision; persist actual successful transaction hash; verify from a separate client against the transaction result/event. CLI supports Testnet deployment and invocation ([Stellar CLI Testnet examples](https://github.com/stellar/ecosystem-resources/tree/main/soroban-development)). No provider account, paid tier, or Mainnet use is selected.
- **Key custody:** Testnet-only, least-privilege separate keys, no browser/repo/log exposure; production signing model and custody provider Deferred.

## Repeatable Testnet demonstration workflow (future, after approval)

1. Start clean checkout; install pinned Rust/Soroban SDK/CLI/Node dependencies from lockfiles; run contract and backend tests locally; run local Quickstart integration.
2. Generate an isolated Testnet deployer and relayer keypair, fund with faucet Testnet XLM only, verify network passphrase and public addresses. Never use a user or Mainnet key.
3. Build contract; deploy to Testnet with Stellar CLI. Save the returned **contract ID**, Wasm hash, network, and source revision in a demo manifest. Keep the contract non-upgradeable.
4. Start the web platform and outbox worker with Testnet RPC URL and relayer secret provided only through local secret storage. Create synthetic workspace/agent/policy/request, finalize a policy outcome/human authorization, and explicitly select “Anchor digest on Testnet.”
5. Wait for `getTransaction == SUCCESS`; verify event/commitment; save actual transaction hash and ledger in receipt. A timeout or `NOT_FOUND` is displayed as unconfirmed/history unavailable, not success.
6. Export proof bundle (record snapshot, salt, commitment version, contract ID, network, tx hash). From a separate browser/CLI/client, independently recompute commitment and query another permitted public RPC/archive source; check contract event contents. Record the actual contract ID/hash in the hackathon evidence only after this passes.
7. Run what-if on the same historical requests under a candidate policy and demonstrate the original records, event digests, commitment, and receipts remain unchanged.

A Testnet deployment/transaction does not exist yet. The architecture authorizes no external account creation, faucet use, or Testnet submission.

## Hosting/deployment

| Option | Assessment | Decision |
|---|---|---|
| Portable Node LTS container on a managed container platform | Clear runtime/network control and worker support; operational responsibility remains with AXIOM | **Proposed deployment shape; host Deferred.** |
| Vercel-style managed Next.js platform | Convenient Next.js hosting and preview workflow; verify worker execution model, region, private networking, logs, data terms, and cost fit | **Deferred.** No account/provider selected. |
| Self-managed VM/Kubernetes | Control over network and deployment, but patching, availability, backups, monitoring, and incident response add burden | **Rejected for MVP** without an operations owner. |

Isolate local/staging/production; secrets out of PR builds; protected CI and short-lived workload identity where available. Database/object storage/auth providers are unselected. Production and Mainnet remain outside scope and require separate explicit approval.

## Phase 4 agent and workspace foundation

The website uses same-origin App Router handlers backed by `PostgresWorkspaceRepository` and the existing `PostgresIdentityRepository`. Workspace and agent IDs in route paths are lookup keys only. Every request verifies the Auth0 SDK session through the current adapter, reloads active PostgreSQL membership/role, and runs tenant operations with transaction-local identity/workspace context under `axiom_app` and forced RLS.

Migration 0004 adds `axiom.agents` with a server-generated UUID, workspace-scoped case-insensitive unique name, bounded description, `active`/`paused`/`archived` status, creator, and timestamps. Admin can register/change agent details and status; Operator can only pause/resume; Auditor is read-only. Admin/Auditor can read active workspace membership identifiers and roles. Agent writes and append-only audit entries are in one database transaction. Migration 0006 adds the credential runtime; no prompts or AI connection is implemented.

Responsive browser pages use the current Steel Grey styling for workspace selection/summary/members and agent list/register/detail/status. The new pages call protected APIs and display role from the server response to guide UI; server permission checks remain authoritative. Final Liquid Glass visual redesign remains deferred.

## Phase 5 decision ledger foundation

Migration 0005 adds workspace-scoped policy identities and immutable versions; decision requests associated with active registered agents; structured private evidence references; idempotency keys; and append-only decision events. Migration 0006 adds credential-backed agent submissions and agent/human attribution. Route Handlers remain thin and use the same server-only transaction/RLS pattern. Human workspace/actor/role comes from the verified session and active PostgreSQL membership; the agent endpoint derives workspace and agent from the verified credential and accepts no trusted agent ID in the request body.

Admin creates new policy versions and activates/deactivates the workspace policy. Criteria currently cover maximum amount in integer minor units, allowed currency codes, allowed action categories, and an optional human-review threshold. Admin/Operator submit and evaluate requests; Operator alone can approve/reject a request that requires human review; Auditor reads only. The application evaluator records policy version, result, reason codes, comparisons, evaluator version, and time. A database trigger recomputes the outcome against the active policy before allowing the transition. Human authorization remains a separate transition.

Request lifecycle events are appended automatically by a database trigger in the same transaction as creation, evaluation, or human decision. The runtime app role cannot directly insert, update, or delete decision-event rows. Policy version creation/deactivation is recorded in workspace audit history. Evidence accepts only bounded opaque references and optional supplied digest strings; the app does not fetch URLs or accept file uploads. Exact real-PostgreSQL 0005 behavior remains unverified pending final database review. This phase does not add payment execution, commitments, Stellar anchoring, independent proof bundles, or the outbox worker.

## Phase 6 secure agent authentication and policy integrity

Migration 0006 adds `agent_credentials` with a server-generated credential UUID, a one-time bearer token, a salted scrypt verifier, bounded expiry, revocation, failed-attempt lockout, and Admin-only lifecycle operations. The raw token is never persisted, logged, or included in audit events. Rotation revokes the selected credential and issues a new credential in one workspace transaction; the old token cannot continue authenticating. Credential verification runs server-side with constant-time derived-key comparison inside a transaction that takes a share lock against concurrent revocation.

`POST /api/v1/agent/decisions` is separate from the human workspace route. It accepts a bearer credential and bounded request fields but no trusted workspace or agent identifier. Credential resolution derives the workspace and active agent, rejects revoked/expired credentials and paused/archived agents, and inserts the request with `submission_source = 'agent'`. Human and agent submitters, evidence creators, and submission history actors remain distinguishable. Agent request, evidence, idempotency, and event writes share one transaction under forced RLS.

Migration 0006 adds a database trigger for policy criteria shape and sequential version numbers. The HTTP validator and database trigger use the same current criteria model: positive integer maximum, optional nonnegative threshold no greater than maximum, unique uppercase three-letter currencies, and unique supported action categories. Existing migrations remain immutable; real PostgreSQL verification of 0006 with 0003–0005 remains deferred.

## Approval gate

The user conditionally approved the architecture direction under D-031 and authorized Phase 3 backend foundation under the subsequent explicit Phase 3 start request, subject to D-032. The user later explicitly authorized Phase 4 while deferring migration 0003 real-server verification, live Auth0/session/callback checks, full CSRF/session verification, and final protected-API review to the comprehensive security review. Phase 3 remains INCOMPLETE. Migration 0004 also awaits real-server verification. Local PostgreSQL 18.7 installation and migrations 0001/0002 real-server verification under D-038 are complete. The runtime login uses NOINHERIT and `SET LOCAL ROLE axiom_app`; migrations grant explicit least-privilege rights. Hosting/deployment provider and region remain Deferred. No paid service/account, Testnet account/transaction, real financial data, Mainnet, payment execution, or production deployment is authorized.

## Phase 7 cryptographic commitments and durable outbox

The commitment protocol uses `axiom-decision-commitment-v1`, RFC 8785-style JCS canonicalization, SHA-256, and the explicit domain separator `AXIOM:DECISION-COMMITMENT:v1`. Each commitment receives an independent 32-byte CSPRNG salt. The canonical snapshot binds the decision facts, workspace and agent references, submission attribution, exact request metadata/evidence references, immutable policy version and criteria, evaluation, authorization, and ordered decision history. The server stores the salt and canonical bytes privately; ordinary APIs return only protocol metadata and the commitment. A local recomputation verifies stored integrity and exposes a boolean consistency result, not a truth claim.

Migration `0007_commitments_crash_safe_outbox.sql` adds immutable `decision_commitments`, `anchor_outbox`, and append-only `anchor_outbox_attempts`. Commitment and initial queued outbox rows plus the `commitment.created` audit event are inserted in one workspace transaction. Outbox jobs use stable idempotency digests, `FOR UPDATE SKIP LOCKED` claims, leases, bounded exponential backoff, and explicit `submission_unknown` plus reconciliation-required recovery. Expired worker leases become unknown and are never blindly resubmitted. The Phase 7 worker has no external Stellar adapter and cannot produce a confirmed chain result; only a later verified integration may do so.

Private proof-bundle preparation exists as a server-only method for a future export format containing protocol metadata, commitment, salt, and canonical record. No ordinary route exports it. Exporting salt and record together enables independent recomputation but also reveals the committed private record, so export requires a later explicit policy and access-control decision. No proof bundle is independently verified in this phase.


## Phase 8 Stellar integration (historical pre-artifact checkpoint)

The following implementation description preserves the earlier checkpoint wording. The later artifact record supersedes only the statement that optimized Wasm was not executed; live deployment and live PostgreSQL/Auth0/chain acceptance remain separate gates.

The contract exposes anchor(BytesN<32>, u32) and get_anchor(BytesN<32>), stores an append-only commitment record, and emits AXIOM/anchor/protocol-version topics plus the 32-byte commitment. It has no admin, upgrade, delete, private-data, amount, identity, or workspace fields.

The server-only adapter uses @stellar/stellar-sdk 17.5.0, official Testnet RPC/Horizon endpoints, and Networks.TESTNET. Live submission defaults off. It persists expected contract and deterministic transaction hash before submission, treats lost responses as submission_unknown, reconciles by durable hash, and marks confirmed only after getTransaction SUCCESS plus exact contract/event/commitment matching. Migration 0008 requires evidence before confirmed and appends anchor audit events transactionally. Deployment and optimized Wasm were not executed; real PostgreSQL remains deferred.


## Phase 8 TTL decision

The contract's persistent commitment map is a duplicate-protection and optional lookup aid. It is not the authoritative proof record. Stellar documentation states that persistent entries are archived at TTL expiry and can be restored; reading does not itself extend TTL. AXIOM's independent verification invariant is the authoritative SUCCESS transaction and exact emitted event. A future operational design may add scheduled extension or restore handling if long-term get_anchor lookup is required, but that is outside this targeted remediation and was not implemented.
