# Initial Data Model — Revised Soroban Proposal

> **Current-status pointer — 2026-12-24.** This document preserves the original data-model checkpoint. Use [`MASTER_PROJECT_AUDIT.md`](MASTER_PROJECT_AUDIT.md) for current implementation and verification status. Earlier “no live verifier/anchor” wording is historical; the documented Testnet transaction and local chain-verifier result are now verified. No hosted demo database is claimed.

**Historical checkpoint status:** Migrations 0001–0008 implement the records listed below. The original “no live Auth0/anchor/verifier” wording is retained as a dated checkpoint; current evidence is in the master audit. Private records and salts remain off-chain.

## Core records

### Implemented database schema (migrations `0001`–`0007`)

Migrations 0001–0007 create the identity/workspace/agent foundation, Admin-managed credential verifier table, Phase 5/6 request, policy, evidence, idempotency, and event tables, plus Phase 7 commitments and outbox tables. The Auth0 identity policy exposes only the active row matching transaction-local issuer and subject; it is not a general user directory query. `axiom_app` is NOLOGIN, NOSUPERUSER, NOBYPASSRLS and not the protected table owner. Migrations 0005/0006 use forced RLS, tenant-aware foreign keys, role-specific policies, immutable policy versions, status-transition triggers, credential checks, and database triggers that append decision lifecycle events. PGlite migration tests pass locally. Real PostgreSQL verification of migrations 0003–0007 remains unverified; see `FINAL_JUDGE_READINESS_REPORT.md` for the current evidence boundary.

`PostgresIdentityRepository` maps the verified Auth0 issuer/subject and loads active workspace role from PostgreSQL. `withWorkspaceTransaction` connects through a distinct NOINHERIT runtime login, sets `SET LOCAL ROLE axiom_app`, uses parameterized transaction-local context and rechecks active membership/role under RLS. `authorizeWorkspaceRequest` is wired into the representative protected routes. HTTP route tests inject identities and membership results; they are not live Auth0 integration.

| Entity | Important fields | Constraints / lifecycle |
|---|---|---|
| `users` | `id`, OIDC `issuer`, `subject`, timestamps, disabled | Unique issuer/subject; no local password |
| `workspaces` | `id`, name, status, timestamps | Tenant root |
| `workspace_invitations` | `id`, workspace, protected recipient email, role, token verifier, inviter, expiry/accept/revoke | Single use; 24-hour proposed expiry; no email delivery provider in MVP |
| `memberships` | workspace, user, role, inviter, timestamps/revocation | Roles admin/operator/auditor; keep one active admin |
| `agents` | id, workspace, name, bounded description, active/paused/archived status, creator, created/updated time | Implemented in migration 0004; tenant-scoped; unique case-insensitive workspace name; no prompts/config secrets or AI connection |
| `agent_credentials` | id, workspace, agent, label, salted scrypt verifier, creator, expiry/revocation, failed-attempt lockout | One-time high-entropy token; no plaintext; Admin issue/revoke/rotate; active credential lookup is tenant-scoped; repeated failures lock briefly |
| `spending_policies` | id, workspace, current name/version, active flag, creator/time | Implemented; one workspace policy identity; Admin only |
| `spending_policy_versions` | id, workspace, policy, version, immutable name and criteria, creator/time | Implemented; unique monotonic version; app role cannot update/delete; decisions pin exact version |
| `decision_requests` | id, workspace, agent, submitting user, `amount_minor numeric(38,0)`, currency, category, purpose, bounded metadata, lifecycle state, policy version/outcome/comparisons/reasons, human decision/actor/time | Implemented; exact integer minor units; immutable request facts; state transitions are guarded; no completed-payment field |
| `decision_events` | id, workspace, decision, event type, actor, reason, structured details, timestamp | Implemented; automatic trigger append for submission/evaluation/human decision; runtime role has SELECT only, trigger appends; no update/delete |
| `decision_evidence` | id, workspace, decision, reference kind/key, label, optional SHA-256 digest, creator/time | Implemented; bounded opaque references only; URL fetch and file upload are not supported |
| `request_cap_reservations` | workspace, agent, asset, UTC day, decision, amount, status, created/released | Planned, not implemented; later control for transactionally protecting daily caps; not payment execution |
| `decision_idempotency` | workspace, agent, SHA-256 key/request digests, decision, create/expiry timestamps | Implemented; unique workspace/agent/key; 24-hour replay window; raw idempotency key is not stored |
| `simulation_runs` | id, workspace, actor, source decision IDs/digests, baseline/candidate policy versions, evaluator version, hypothetical results/totals, created | Separate immutable simulation artifact; cannot update decision/events/reservations/anchors |
| `decision_commitments` | id, workspace, decision, format version, canonical snapshot digest, encrypted 32-byte salt, 32-byte commitment, selected_by/time | Only finalized decisions; unique by decision+format and unique commitment bytes; salt private; retry reuses exact commitment; no sensitive fields in contract call |
| `anchor_jobs` | id, workspace, commitment, network passphrase, contract ID, status, signed-envelope hash/XDR protected, tx hash, attempts, retry time, last error class | Durable outbox; status `queued/submitted/pending/confirmed/failed/reconciliation_required`; unique idempotency key; redacted errors |
| `anchor_receipts` | id, workspace, commitment, network, contract ID, tx hash, ledger sequence/time, event topic/data digest, verifier status | Append-only success proof; unique network+tx hash+commitment; no receipt marked confirmed without transaction and event checks |
| `audit_events` | id, workspace, actor, action, target, redacted metadata, timestamp | Append-only application events; never store tokens/raw payloads |

### Implemented administrative foundation

`agents` stores UUID, workspace, name, bounded description, active/paused/archived status, creator, and created/updated timestamps. A case-insensitive unique index on `(workspace_id, lower(name))` prevents ambiguous same-workspace registrations. Agent IDs are generated on the server. Registration defaults to active and records the creating internal user. Operators can only change active/paused status; Admins can change details and status; Auditors cannot write. No field asserts that an AI integration exists.

`audit_events` stores UUID, workspace, actor, action, target UUID, and timestamp. Supported actions are workspace-name update, agent registration, agent detail update, and agent status change. Each mutation and its audit insertion are issued in one workspace transaction. Active workspace members may read events; only Admin operations and permitted Operator status operations may append. The runtime role has no audit update/delete grant. Events contain no secret, token, or arbitrary request payload. They are append-only at the application privilege/policy boundary, not cryptographically anchored, and do not constitute the future decision ledger.

Migration 0005 adds one workspace `spending_policies` identity and immutable numbered `spending_policy_versions`. Criteria are maximum minor-unit amount, allowed currency codes, allowed action categories, and an optional human-review threshold. A version change inserts a new row and moves the current-version pointer in one transaction; previous versions remain pinned by existing decisions. The deterministic evaluator produces `policy_allowed`, `policy_denied`, or `human_review_required` and stores the exact version, reason codes, comparisons, evaluator identifier, and time. A database trigger independently recomputes and validates the result against the active version.

The HTTP policy validator and migration 0006 database trigger enforce the complete current criteria shape, including exact keys, positive integer strings, threshold ordering, unique allowlists, bounded arrays, and sequential version assignment. Migration 0005 remains immutable; the integrity trigger is added by migration 0006.

Migration 0006 adds `agent_credentials` with a public credential UUID, label, salted scrypt verifier, creator, expiry, and revocation timestamp. The raw bearer token is returned once on Admin issuance and never stored. `decision_requests` records `submission_source` and exactly one of `submitted_by_user_id` or `submitted_by_agent_id`. Human requests use the verified workspace member; agent requests use the verified credential's active agent. Workspace and agent identity are never taken from an agent request body. Paused, archived, revoked, and expired agents/credentials cannot submit. The request amount is a positive integer string of minor units; currencies are three uppercase letters. A policy allowance or Operator approval records the requested amount in `authorized_amount_minor`; denial/rejection records zero; pending review remains null. This is a governance record and does not represent a payment.

Submission, evaluation, and human authorization/rejection automatically append structured `decision_events` through a database trigger in the same transaction as the request mutation. Agent submitter and evidence creator attribution use the agent UUID; human evaluation/authorization uses the verified user UUID. The trigger function is the only runtime path allowed to insert those rows; the app role has SELECT but no direct event mutation grant. Policy activation/deactivation and credential lifecycle changes use the general append-only workspace `audit_events`. Evidence rows are opaque reference keys and optional supplied content digests only; no source bytes are fetched or verified. Idempotency keys are domain-separated SHA-256 digests scoped to workspace/agent, stored for 24 hours, and may be reused after expiry. These digests are retry controls, not record commitments.

Migration 0004 RLS reads are tenant-scoped. Agent inserts require active Admin membership; Admin updates are limited to name/description/status/timestamp; Operator updates are restricted by both column grants/RLS and a database trigger to active/paused status; Auditor has no write grant. Workspace membership directory reads use server authorization (Admin/Auditor) plus a transaction-local role set only after membership/role is rechecked in PostgreSQL, and selected-workspace context; the browser cannot supply a trusted role.

## Relationships and amount semantics

Workspaces own memberships, invitations, agents, policies, decisions, simulations, commitments, jobs, receipts, and audit events. An agent owns credentials and requests. A decision pins exactly one immutable policy version and has ordered events/evidence. A finalized decision may have one commitment and multiple delivery attempts/receipts if transport retries occur.

`requested_amount_minor` is what was requested. `authorized_amount_minor` is what AXIOM recorded as allowed by policy or approved by a human (full amount only in MVP); it is `0` for denial/rejection and `NULL` while awaiting review. **Completed payment is not represented or inferred.** No payment-execution table/integration exists in MVP.

## Soroban transaction records and durability

The contract is event-only and does not keep commitment state. The outbox/receipt live off-chain. The Soroban `anchor_v1` event contains only the 32-byte commitment; contract ID and transaction hash identify its ledger transaction. This avoids a persistent-storage TTL/renewal dependency. Stellar RPC transaction/event history is bounded; the current docs show a default retention window of 120,960 ledgers (about seven days). An independent verifier must report history unavailable after the query horizon; durable verification beyond that period needs an approved archival/indexing design, not an unsupported permanence claim ([Stellar getTransaction](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/getTransaction)).

## Authorization and immutability controls

- Application server verifies workspace membership and role for each operation; composite tenant FKs and PostgreSQL RLS provide defense in depth.
- App DB role is neither table owner nor `BYPASSRLS`; migration/signer roles are separate; tenant context is transaction-local.
- Deny update/delete to app roles for finalized records, policy versions, decision events, simulation outputs, and receipts. Use append-only migrations and tests; privileged DB admins remain a residual trust risk.
- Decision finalization commits the immutable record and events. A separate explicit anchor request transaction creates the commitment and durable outbox job atomically; simulation has no path to create either. RPC calls never occur inside a DB transaction. Worker updates job state and inserts immutable successful receipts.
- Store Testnet signer material only in server-side secret storage. Never return it or export it in proof bundles. Never include raw payload, email, UUID, workspace/agent IDs, or amounts in contract args/events.

## Retention, export, and correction

Retention, salt retention, backup expiry, legal holds, deletion/anonymization, and export/privacy process remain **Deferred**. Deleting off-chain evidence may make a commitment unverifiable; document that consequence. Corrections create a new decision linked to the earlier digest; never mutate an anchored snapshot. No real financial data until these rules are approved.

## Phase 7 commitment and outbox records

Migration `0007_commitments_crash_safe_outbox.sql` adds:

- `decision_commitments`: one immutable record per workspace decision, with protocol/canonicalization/hash/domain identifiers, a 64-character commitment, private 32-byte salt, canonical JSON and bytes, snapshot version, creator and timestamp. A trigger permits creation only for policy-allowed or human-authorized decisions. Forced RLS and grants allow member metadata reads and Admin/Operator preparation; update/delete are denied.
- `anchor_outbox`: one durable job per commitment and stable idempotency key. States are `queued`, `processing`, `submitted`, `submission_unknown`, `pending`, `confirmed`, `failed`, and `verification_unavailable`. Attempt count, next-attempt time, lease owner/expiry, external transaction identifier, reconciliation flag, and bounded error are persisted. Transition triggers reject identity changes, invalid state changes, decreasing attempts, missing leases, missing transaction evidence, or lease retention outside processing.
- `anchor_outbox_attempts`: append-only claim/submission/reconciliation/retry/failure history with worker identity, outcome, external transaction identifier, error and timestamp. The application role cannot update or delete these rows.

Commitment, queued outbox row, and administrative audit event are created atomically. Salts and canonical snapshots are private server data and are excluded from ordinary API responses, logs, audit payloads, and future public chain payloads. No live anchor, receipt, or confirmed chain status is represented by Phase 7.


## Phase 8 anchor evidence

Migration 0008 extends anchor_outbox with Testnet-only network, immutable expected_contract_id, verified_contract_id, bounded verified_event, last_verification_result, and verified_at. Guards require transaction, contract, event, result, and verification evidence before confirmed; network and expected contract cannot change after assignment. Anchor audit actions are append-only. Only public chain metadata is stored here; salts, snapshots, credentials, and financial data remain private. Real PostgreSQL 0003–0008 verification is recorded in `POSTGRES_REAL_SERVER_VERIFICATION.md`; the hosted Railway migration and synthetic readback were also verified on 2026-12-24.


## Phase 8 TTL note

Persistent commitment records may be archived after their network TTL. The verified transaction event, contract ID, protocol version, and commitment are the authoritative proof material. get_anchor is a convenience/duplicate-protection lookup and is not treated as permanent independent evidence. No restoration or TTL extension process is implemented in Phase 8.
