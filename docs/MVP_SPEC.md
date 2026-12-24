# MVP Specification — Revised Stellar Hackathon Proposal

> **Current-status pointer — 2026-12-24.** Product requirements and earlier proposal status are preserved here. Current implementation and verification classifications are in [`MASTER_PROJECT_AUDIT.md`](MASTER_PROJECT_AUDIT.md). The specification does not imply that a public hosted demo or production deployment exists.

**Historical proposal status:** MVP product scope remains partly proposed in this original record. The V2 implementation includes the independent verifier and documented Stellar evidence within the local/live scopes described in the master audit; public deployment remains unimplemented. D-012 remains unchanged and Approved.

## Product boundary

AXIOM is an invite-only, responsive browser-based website/web platform for desktop, tablet, and mobile browsers. It records AI-agent financial requests, policy evaluations, human authorization where required, immutable decision history, and evidence integrity commitments. It does not execute payments, custody funds, sign payment transactions, or claim access to private model thoughts.

For the hackathon, selected finalized decision commitments are anchored via a minimal Soroban contract on Stellar Testnet. Private decision/evidence data stays off-chain. A successful anchor proves that the specified commitment was included in the contract event; it does not prove the underlying event or evidence is truthful, nor that a payment occurred.

**Pilot boundary:** synthetic/non-production data only until retention, jurisdiction, privacy/legal review, service/provider selection, access controls, backup/recovery, and security operations are approved. Testnet XLM is used only for network fees; no real-money payments or Mainnet actions.

## Roles and authority

- **Workspace Admin:** invites/revokes members, registers agents/credentials, authors and activates policy versions, and may request an anchor for a finalized record.
- **Operator:** inspects operational records, decides pending human reviews with reason and recent reauthentication, requests an anchor for a finalized record, and runs what-if simulations.
- **Auditor:** read-only access to decision history, policy snapshots, simulation reports, anchor receipts, and independent verification/export.
- **Agent integration:** submits scoped, bearer-authenticated requests through `/api/v1/agent/decisions`; it is not a browser user and cannot change policies or authorize human-review requests. Credentials are Admin-managed, salted scrypt verifiers are stored server-side, and the one-time token is never written to audit history.

No public self-sign-up. Invite links are single-use, email-bound, and expire after 24 hours. AXIOM workspace roles remain server-side; the OIDC provider establishes identity only.

## Role permissions

| Capability | Admin | Operator | Auditor | Agent integration |
|---|---:|---:|---:|---:|
| Invite/revoke members and change roles | Yes | No | No | No |
| Register/revoke agents and credentials | Yes | No | No | No |
| Draft/activate immutable policy versions | Yes | No | No | No |
| Submit a financial request | Yes, via UI | Yes, via UI | No | Yes, API only |
| Decide policy outcome | Policy engine only | Policy engine only | No | No |
| Approve/reject human-review request | No | Yes | No | No |
| Request Testnet anchor for finalized record | Yes | Yes | No | No |
| Run policy what-if simulation | Yes | Yes | Read-only reports | No |
| Read decisions, proofs, anchor receipts | Yes | Operationally scoped | Yes, read-only | Own request result only |
| Mutate/delete historical records | No | No | No | No |

Maintain at least one active Admin per workspace. Anchoring a record is an explicit action; simulation never creates an anchor.

## MVP workflows

### 1. Register agent, credential, and policy

Admin creates an agent, issues a high-entropy scoped API credential (shown once, stored only as a salted scrypt verifier, rotatable/revocable and bounded by expiry), drafts policy rules, previews deterministic examples, and activates an immutable version. The agent endpoint derives workspace and agent identity from the credential; paused, archived, revoked, and expired credentials cannot submit. Policy rules cover allowed asset identifiers, maximum request amount, optional per-agent/per-asset UTC-day authorized-request cap, and whether a request needs human review above a threshold. Amounts are integer-minor-unit decimal strings; no floats or FX conversions.

### 2. Submit request and evaluate

A browser Operator/Admin or an agent API submits a versioned request with an idempotency key. Server validates tenant/agent, credential, schema, size, asset, exact amount, request limits, and idempotency; then transactionally evaluates the pinned active policy version and cap reservations. Outcomes are `policy_allowed`, `policy_denied`, or `human_review_required`. Persist the exact request amount, policy version, reason codes, and evaluator version. A policy allowance is an authorization record, not a payment.

Idempotency keys are scoped to workspace and agent; retain the key digest for 24 hours. Identical retries return the original result; conflicting reuse is rejected. `human_review_required` reserves policy capacity until the operator decides or the proposed 24-hour review expiry passes. Reservations aggregate across policy versions for that agent/asset/UTC day. They represent requests/authorizations only, not completed spend.

### 3. Human authorization

Operator sees the exact request, policy version/outcome, and evidence references. For a required review, Operator approves or rejects the full requested amount with a reason and recent reauthentication. No partial authorization in MVP. Append an immutable event with actor/time/reason. `authorized_amount` is the requested amount only after policy allowance or human approval; it is zero on rejection/denial and null while pending. AXIOM has no payment execution or completion signal; completed payments are **not tracked**.

### 4. Historical decision integrity

After a request reaches a final policy/human outcome, seal its canonical snapshot and append-only events. App roles cannot update/delete finalized decisions or events. A correction creates a new record referencing the prior record/commitment; it never rewrites history. Database superusers/administrators can still alter stored data; the chain commitment detects a mismatch against an already anchored snapshot, not tampering that predates anchoring.

### 5. What-if policy simulation

Admin/Operator selects an existing finalized request set and a candidate policy version. The deterministic policy evaluator runs in simulation mode with no writes to decisions, authorization events, cap reservations, or Testnet jobs. Store a separate simulation report containing evaluator version, input record IDs/digests, baseline/candidate policy versions, per-record hypothetical result, and totals. Mark every result “simulated”; do not label simulated approvals as authorization or spend. Historical records and existing commitments remain byte-for-byte unchanged.

### 6. Testnet anchor

For a finalized record selected by Admin/Operator, generate a private proof bundle and opaque commitment. A durable outbox job submits a call to the configured, pinned Soroban Testnet contract. Record the network, contract ID, transaction hash, commitment, ledger, status, and event verification result. Only mark `confirmed` after `getTransaction` returns `SUCCESS` and the expected event from the exact contract contains the exact commitment. `PENDING`, `NOT_FOUND`, timeouts, and RPC errors are not success. See the testnet demonstration workflow in `ARCHITECTURE.md`.

### 7. Independent verification

Auditor exports a proof bundle containing the canonical finalized snapshot/evidence digests, commitment version, random salt, network, contract ID, and transaction hash. A separate browser/verifier tool recomputes the canonical SHA-256 commitment, queries an independent Stellar Testnet RPC/archive source by transaction hash, verifies transaction success and contract event topic/data, then compares the 32-byte commitment. Return one of `verified`, `mismatch`, `failed transaction`, or `history unavailable/unconfirmed`; never turn missing RPC history into “not anchored.” A successful hash comparison says bytes match the committed digest only.

## Cryptographic commitment format (Proposed)

1. Construct a versioned snapshot from finalized decision fields, exact amounts as decimal strings, immutable policy-version digest, decision-event digests, and evidence-content digests. Exclude email, user names, workspace/agent IDs, prompts, API keys, and raw financial evidence from the public payload.
2. Canonicalize using RFC 8785 JCS; compute `record_digest = SHA-256(canonical_bytes)`.
3. Generate a cryptographically random 32-byte per-record salt and retain it encrypted off-chain. Compute `commitment = SHA-256(length_prefixed("AXIOM:DECISION-ANCHOR:v1") || salt32 || record_digest32)`.
4. Soroban receives/emits only the 32-byte commitment. A verifier needs the exported record/evidence, salt, contract ID, network, and transaction hash. If salt is not disclosed, an independent party cannot recompute the commitment.

This makes a stable commitment for a given canonical snapshot and stored salt while making public values difficult to correlate by guessing. Salt handling, serialization test vectors, and SHA-256 implementation require security review. Neither commitment nor Testnet inclusion proves truth, authenticity, policy correctness, authorization outside the recorded process, or payment execution.

## Explicit exclusions

- Android, iOS, APK, React Native, Flutter, native mobile apps, or any non-browser mobile deliverable.
- Real-money payment execution, wallets, payment transaction signatures/custody, Mainnet use, or financial advice.
- Private prompts, raw evidence, user/workspace/agent identifiers, names, or amounts on-chain.
- Public registration, billing, analytics, embeds, email provider, arbitrary file uploads, URL fetching, external financial-service connectors.
- What-if simulation that changes an actual decision, cap reservation, authorization, or anchor.
- Claims that Testnet anchor proves truth, “tamper-proof” operation, legal compliance, certification, or completed payment.

## MVP acceptance criteria (implementation/test plan; not yet run)

- All ten requested capabilities are demonstrated: agent registration; policy creation/versioning; request submission; policy outcome; human authorization; append-only historical records; cryptographic verification; Soroban Testnet anchor; independent chain verification; and isolated what-if simulation.
- Each final anchor has a real Testnet contract ID and successful transaction hash, saved to `anchor_receipts` and exported. No placeholder/fabricated IDs or hashes.
- Independent verifier confirms transaction `SUCCESS`, correct network and contract ID, expected event topic, and commitment equality against record + salt. RPC `NOT_FOUND` or history-pruned results remain unverifiable, never successful.
- Security acceptance tests in `SECURITY_CHECKLIST.md` pass, including tenant isolation, role denial, idempotency/replay, concurrent cap tests, immutable-history tests, commitment vectors/tampering, contract event/permission tests, and outbox status recovery.
- What-if tests prove original record, events, reservations, commitments, and anchor jobs are unchanged.
- Desktop/tablet/mobile browsers meet approved responsive/accessibility criteria; privacy/legal/retention and provider approvals precede real data or external pilot.
- Architecture direction was conditionally approved on 2026-12-18 under D-031. Phase 3 backend-foundation work is now explicitly authorized by a later user request, subject to D-032. Identity/database/hosting providers, full MVP product capability work, Soroban contracts/Testnet actions, and deployment remain subject to their recorded decisions and separate approvals.


## Phase 8 status

The local foundation covers the contract interface, Testnet-only integration, durable outbox submission/reconciliation, and exact verification rules. The MVP item requiring a real Testnet transaction remains OPEN: no deployment, account, faucet funding, live submission, or live confirmation was authorized or performed. A hash or RPC acceptance alone is never an anchor. Independent proof-bundle verification remains a Phase 9 requirement.

## 2026-12-21 — Proof verifier clarification

Earlier MVP text records the independent verifier as unimplemented and the commitment format as proposed. Those statements remain historical checkpoints. The current v1 offline verifier is implemented in the separate module and CLI documented in INDEPENDENT_PROOF_VERIFIER.md. It verifies cryptographic commitment integrity and structure only. The existing v1 bundle does not include authoritative Stellar transaction evidence, so live chain verification remains outstanding.
