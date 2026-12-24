# AXIOM

**Current release status (2026-12-24):** The website is deployed on Railway with an isolated Postgres database and a public, read-only synthetic demo at <https://axiom-financial-black-box-production.up.railway.app/demo>. The demo uses the real application, hosted records and proof verifier; its allowed decision is verified while its outbox remains queued because no cloud signing identity is configured. The protected workspace uses Auth0. This is a judge-accessible demonstration, not production-security acceptance, payment execution or a claim of a new Stellar anchor.

**AXIOM is a browser-based governance and accountability layer for AI-agent financial decisions.**

Agents can propose actions that may move money, but teams need a durable record of the applicable policy, human authorization, evidence references, and what was committed for later verification. AXIOM records that decision context and anchors a salted SHA-256 commitment to Stellar Testnet. It does not custody funds or execute financial transfers.

Payment infrastructure enables an agent to pay. AXIOM records the proposed decision, governing policy, human authorization, and verifiable commitment evidence around that decision. This is complementary governance; AXIOM does not integrate x402 or MPP and does not initiate a payment.

## Public judge demo

Open <https://axiom-financial-black-box-production.up.railway.app/demo> to inspect the deployed synthetic Demo Workspace without installing dependencies. The page is read-only, clearly labels all records as synthetic, and uses the actual data model and proof verifier. It shows a synthetic AI agent, active policy, allowed and rejected decisions, the verified commitment state, and the durable outbox state. No credentials, private workspace data, payment execution or signing keys are exposed. The normal protected workspace remains at `/dashboard` and requires Auth0.

## Final judge reproducibility audit (2026-12-24)

The verified application source snapshot was independently cloned from public `main` at commit `a86c83b9adb76a06ab14833d4efcaf13468ed2a178ba524185d65094716c5af2`. In that clone, `npm ci` installed 206 packages; a fresh PostgreSQL 18.7 cluster applied all 16 migrations twice idempotently; and the 2026-12-24 rerun passed `npm test` 161/161, lint, typecheck, and `npm run build`. The Rust workspace still has 5 passing contract tests from the verified closeout run. A fresh `npm run dev` previously served `/`, `/demo`, and the protected `/dashboard` shell on `http://localhost:3000`. The subsequent documentation-only closeout commit is `36701e9` and changes no runtime code.

The local clone has no Auth0 tenant, credentials, or seeded workspace. `/dashboard` therefore cannot complete an authenticated journey until a judge supplies an Auth0 Regular Web Application and inserts a matching AXIOM user/workspace membership. The public `/demo` route also requires the optional `AXIOM_PUBLIC_DEMO_WORKSPACE_ID` and `AXIOM_PUBLIC_DEMO_USER_ID` selectors pointing at an already seeded synthetic workspace; it does not seed data or weaken authentication. The hosted synthetic demo is the judge-accessible no-credential path. No Auditor credential or authentication bypass is published.

The durable outbox is implemented and tested locally. Processing is **route-triggered** by the protected `POST /api/v1/workspaces/{workspaceId}/outbox/process` endpoint; there is no independently scheduled worker service. Recovery, idempotency, duplicate prevention, lease expiry, unknown-outcome reconciliation, and retry-limit tests are included in the 161-test suite. The Railway demo remains supplemental: its current observed API returned two synthetic decisions, one independently recomputed proof with `status: verified`, one `queued` outbox item, and `confirmed: 0`. Here `verified` means commitment/proof and event integrity verification; it does not mean the financial decision was correct or that a payment occurred. The last directly observed Railway deployment revision is `c3e532b`; it does not match the verified application source snapshot `a86c83b`, and the public GitHub `main` additionally contains the documentation-only closeout commit `36701e9`. The public Railway response does not expose a deployment SHA, so no newer Railway revision is claimed.

### Judge outcome classification

| Area | Verdict | Evidence |
|---|---|---|
| Hackathon submission readiness | **READY** | Public repository, run instructions, Testnet contract/transaction references, and supplemental demo are available. |
| Local reproducibility | **VERIFIED WITH OPERATOR CONFIGURATION** | Clean-clone install, PostgreSQL migrations, 161 application tests, lint, typecheck, production build, Rust tests, and local startup passed. Auth0 and synthetic seed data remain judge-supplied. |
| Optional public demo | **SUPPLEMENTAL READY** | Railway `/demo` is read-only synthetic data and does not expose credentials or mutation routes. The endpoint is live; the last observed deployment image is `c3e532b`, and the API reports a queued outbox with no new anchor. |
| Production deployment readiness | **DEFERRED** | Standalone scheduling, operational monitoring, backup/restore, MFA/recovery acceptance, and other production controls are outside the hackathon evaluation path. |

## Verified Stellar Testnet proof

The existing confirmed synthetic decision anchor was independently queried from Stellar Testnet RPC on 2026-12-23. The transaction returned `SUCCESS` at ledger `6402452`; the event came from the contract below and contained the expected protocol version and commitment.

- Transaction: [`cf0002c6c95750465a7dd4510181cde201d55f2eee2868aeb70cc60474a9bf00`](https://stellar.expert/explorer/testnet/tx/cf0002c6c95750465a7dd4510181cde201d55f2eee2868aeb70cc60474a9bf00)
- Contract: [`CBATZA3BW7IXSODEXIR75S7DAHJ775W4A3IOB6EOHK5RKBJ5MOV6VUK3`](https://stellar.expert/explorer/testnet/contract/CBATZA3BW7IXSODEXIR75S7DAHJ775W4A3IOB6EOHK5RKBJ5MOV6VUK3)
- Event topics: `AXIOM` / `anchor` / `1`
- Commitment: `5d01d24ca6dd87100fe29183727f054b90b5239dcce7457cf11954525771c907`

The anchor demonstrates that this commitment was recorded and can be checked for integrity. It does not prove that the agent's reasoning was correct, that referenced evidence is true, or that a payment was executed. Testnet XLM is not mainnet money. See [live demo evidence](docs/AXIOM_DEMO_EVIDENCE_2026-12-23.md) and [proof format](docs/PROOF_BUNDLE_FORMAT.md).

## Product and verified capabilities

AXIOM provides workspace-scoped administration, agent registration and bearer credential lifecycle, versioned policy evaluation, decision submission and review, append-only decision history, evidence references, private canonical salted SHA-256 commitments, durable anchor outbox processing and recovery, shared PostgreSQL rate limits, Soroban anchoring, a separate human-approval Soroban gate, transaction reconciliation, protected proof export, independent proof verification, and an Auditor read-only role. The browser interface is a responsive website. No AI model is connected, no customer adoption is claimed, and production-security acceptance has not been granted.

The full [feature-to-code-to-test evidence matrix](docs/FINAL_JUDGE_READINESS_REPORT.md#feature-evidence-matrix) distinguishes automated coverage, live API/database checks, browser observations, and unverified areas. There are no committed screenshots yet; use the real app with synthetic demo data when capturing them.

## Architecture

```mermaid
flowchart LR
  Agent[Agent client] -->|Bearer credential| API[Same-origin Next.js API]
  Human[Admin / Operator / Auditor browser] -->|Auth0 session| Web[AXIOM website]
  Web --> API
  API --> Auth[Authorization and workspace context]
  Auth --> DB[(PostgreSQL: FORCE RLS, policies, decisions, audit, outbox)]
  DB --> Worker[Durable outbox worker]
  Worker -->|server-side signing, Testnet only| Contract[Soroban commitment anchor]
  Approval[Human approval roles] --> ApprovalContract[Separate Soroban approval gate]
  Contract --> RPC[Stellar Testnet RPC]
  Export[Protected proof bundle] --> Verify[Independent verifier]
  Verify --> RPC
  Verify --> Check[Commitment and event integrity result]
```

```mermaid
sequenceDiagram
  participant A as Agent or human
  participant X as AXIOM API
  participant P as Policy engine
  participant H as Authorized human
  participant D as PostgreSQL
  participant S as Stellar Testnet
  A->>X: Submit structured decision and evidence references
  X->>P: Evaluate against active policy version
  P-->>X: Allow, deny, or require review
  X->>D: Store request and append lifecycle event atomically
  H->>X: Authorize or reject a request requiring review
  X->>D: Store decision, audit event, and immutable history
  X->>D: Canonicalize snapshot, salt, hash, enqueue durable outbox
  D->>S: Worker submits commitment anchor
  S-->>D: RPC result and matching contract event
  X-->>A: Export protected proof bundle for independent verification
```

### Trust boundaries and data flow

Browser sessions are authenticated through Auth0. Agent submissions use scoped bearer credentials. The server derives workspace and agent identity from verified credentials, enforces role permissions, and sets transaction-local PostgreSQL workspace context. FORCE RLS remains the database isolation boundary. Agent credentials are stored as salted scrypt verifiers; raw credentials are returned only at issuance. Auditors have read-only permissions.

Decision details, policy versions, actor history, evidence reference keys, private snapshots, and commitment salts stay off-chain in PostgreSQL. The contract receives only the 32-byte salted commitment and protocol version. The exported proof bundle is protected because it includes private material needed to recompute the commitment; do not publish an actual export. Public transaction data exposes the commitment and event, not the underlying private decision.

## Judge quickstart

Prerequisites: Node.js 24 or newer, Stellar CLI 30.1.0, a Rust toolchain compatible with `soroban-sdk = 30.1.0`, and a PostgreSQL instance. The full authenticated website requires the user's own Auth0 application and PostgreSQL roles/configuration. There is no completely offline authenticated setup. Never use production credentials in a demo.

```powershell
git clone https://github.com/sahariar-nur/axiom-financial-black-box.git
cd axiom-financial-black-box
npm ci
Copy-Item .env.example .env.local
# Set up PostgreSQL and Auth0 values in your local environment, not in source control.
npm run db:migrate
npm run dev
```

Open `http://localhost:3000`. Follow [public setup](docs/PUBLIC_SETUP.md) for the required PostgreSQL roles, Auth0 application values, callback configuration, and protected runtime requirements. Those steps require locally supplied configuration and are not credentials-free. Run the application with your own synthetic workspace and data.

The PostgreSQL bootstrap is intentionally explicit. As an administrator, create the database and migration login, then grant the migration login access to the `public` schema:

```sql
CREATE DATABASE axiom;
CREATE ROLE axiom_migrator LOGIN CREATEROLE PASSWORD 'change-this-locally';
GRANT CONNECT, CREATE ON DATABASE axiom TO axiom_migrator;
\connect axiom
GRANT USAGE, CREATE ON SCHEMA public TO axiom_migrator;
```

Set `DATABASE_MIGRATION_URL` and run `npm run db:migrate`. After it succeeds, create the restricted runtime login and point `DATABASE_URL` at it:

```sql
CREATE ROLE axiom_runtime LOGIN NOSUPERUSER NOCREATEDB NOCREATEROLE NOINHERIT NOREPLICATION NOBYPASSRLS PASSWORD 'change-this-locally';
GRANT axiom_app TO axiom_runtime;
GRANT CONNECT ON DATABASE axiom TO axiom_runtime;
```

The public repository contains no seed data or Auth0 credentials. The protected dashboard requires a judge-owned Auth0 Regular Web Application and an active AXIOM membership. The hosted synthetic `/demo` is the no-credential judge path; optional local `AXIOM_PUBLIC_DEMO_WORKSPACE_ID` and `AXIOM_PUBLIC_DEMO_USER_ID` values only expose an already seeded synthetic workspace and never bypass authentication.

### Verification commands

```powershell
npm test
npm run lint
npm run typecheck
npm run build
npm ls --depth=0
npm audit
cargo fmt --manifest-path contracts/commitment-anchor/Cargo.toml -- --check
cargo test --workspace
stellar contract build --package axiom-commitment-anchor --locked
stellar contract build --package axiom-human-approval-gate --locked
```

### Deployed human-approval gate evidence

The human-approval gate is a separate Soroban contract package. It stores an opaque request commitment and immutable requester, reviewer, and approver roles. Three distinct synthetic Testnet signer identities were used, and every state transition requires the corresponding role's `Address.require_auth` authorization.

- **Network:** Stellar Testnet
- **Contract:** [`CABW6UDRB3PRNR26ADYJ5NJIBH6TQPV5KYI6NIMNMSILBWWZEVI7MX67`](https://stellar.expert/explorer/testnet/contract/CABW6UDRB3PRNR26ADYJ5NJIBH6TQPV5KYI6NIMNMSILBWWZEVI7MX67)
- **Deployment transaction:** [`313a8e20fb183998a8f3fc6fb7df0e43564ae9e3c77062d31da1e942939aa798`](https://stellar.expert/explorer/testnet/tx/313a8e20fb183998a8f3fc6fb7df0e43564ae9e3c77062d31da1e942939aa798)
- **Wasm SHA-256:** `2d805c8d237d92654eb3312cc58adaa1c5a9c6789d3373d8c956088096499e92`

**Flow A — SUBMIT → REVIEW → ALLOW**

- Submit: [`9d46e5cd70668c10246f8905934e45977a05870e444f378aee1f51415d5f7fd0`](https://stellar.expert/explorer/testnet/tx/9d46e5cd70668c10246f8905934e45977a05870e444f378aee1f51415d5f7fd0) — ledger `6415058`
- Review: [`33be52dbaf645e03ad94d2028a243d2442b79730c89719f0af3a43bd28eba9c6`](https://stellar.expert/explorer/testnet/tx/33be52dbaf645e03ad94d2028a243d2442b79730c89719f0af3a43bd28eba9c6) — ledger `6415061`
- Allow: [`18db397e0817f6c60d3668e451922d071893095962e3a142bf5ce7f5af70389f`](https://stellar.expert/explorer/testnet/tx/18db397e0817f6c60d3668e451922d071893095962e3a142bf5ce7f5af70389f) — ledger `6415062`
- Final state: `Allowed`

**Flow B — SUBMIT → REVIEW → REJECT**

- Submit: [`829ac326b1d5f9e58f07e3fd37933a1e1fce15793e717fe38bbdce5983d3ca11`](https://stellar.expert/explorer/testnet/tx/829ac326b1d5f9e58f07e3fd37933a1e1fce15793e717fe38bbdce5983d3ca11) — ledger `6415065`
- Review: [`47614e0c4cc6b20eabecae70fcc116db51068428eeb53432b445ae4bff50b3ce`](https://stellar.expert/explorer/testnet/tx/47614e0c4cc6b20eabecae70fcc116db51068428eeb53432b445ae4bff50b3ce) — ledger `6415066`
- Reject: [`35c26b367db07f65122dbb38e87b5db01c9adbd17687e7b3b48a83d38b17daad`](https://stellar.expert/explorer/testnet/tx/35c26b367db07f65122dbb38e87b5db01c9adbd17687e7b3b48a83d38b17daad) — ledger `6415067`
- Final state: `Rejected`

These flows record approval or rejection evidence only. The gate transfers no tokens, executes no payments, and does not custody funds. The existing commitment-anchor contract and its confirmed transaction remain separate and unchanged.

To verify the confirmed public transaction without submitting anything, use the explorer links above or query the public Testnet RPC. The project verifier additionally checks a privately exported proof bundle:

```powershell
npm run proof:verify-chain -- C:\path\to\axiom-proof.json
```

That command reads the proof file locally. Do not share the file; it contains private proof material. For the RPC method details, see Stellar's [`getTransaction`](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/getTransaction) and [`getEvents`](https://developers.stellar.org/docs/data/apis/rpc/api-reference/methods/getEvents) references.

## Demo script

The complete 2–3 minute script is in [docs/FINAL_JUDGE_READINESS_REPORT.md](docs/FINAL_JUDGE_READINESS_REPORT.md#demo-script-2-3-minutes). In brief: show an agent and policy version, submit a synthetic decision, inspect policy evaluation and human authorization, follow the immutable history and evidence references, then show the already-confirmed Testnet commitment and independently verify it. Explain that the anchor proves commitment integrity, not reasoning truth or payment execution.

## Security model and limitations

AXIOM is a governance record system, not a bank, wallet, custody service, payment processor, or financial transfer executor. It does not assess whether evidence references are truthful, connect to an AI model, or validate model reasoning. An on-chain commitment proves only that the corresponding commitment value was recorded under the stated contract and event. The commitment salt and source snapshot remain private and must be retained to verify a proof bundle.

The demonstrated chain is Stellar Testnet. There is no Mainnet deployment claim. Authentication and database configuration are operator-supplied. Rate limiting, provider operations, and production availability require deployment-specific controls. The real Testnet transaction is public; synthetic decision details are not published here.

## Market context and validation

AXIOM targets fintech engineering teams, AI-agent platform builders, treasury and finance operations, and compliance/audit teams that need an accountable control record around agent-proposed financial actions. Stellar's own Full Orbit program describes x402 and MPP as live agent payment rails; AXIOM's distinct role is governance and evidence around a decision. See the [market-validation note](docs/MARKET_VALIDATION.md) for alternatives and interview questions. No interviews, pilots, customers, or partnerships are claimed.

## Competition status

The official DoraHacks rules state that submissions open December 14, 2026 and close at `2026-12-29T20:00:00Z`; late submissions are not accepted. They require a public source repository, something running on Stellar Testnet or Mainnet with contract IDs or transaction hashes, and clear run instructions or a live link. A demo video is optional. Only work done during the submission period is scored, and the repository at the deadline is judged. The rubric is Working Product 30, Innovation 25, Market Fit 25, and Code Quality 20, with ties going to the higher Working Product score. Prizes are paid in XLM subject to the organizer's identity, sanctions, tax, and payment checks. See the [official details](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail), [rules](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules), and the [readiness report](docs/FINAL_JUDGE_READINESS_REPORT.md#competition-requirements-checked-2026-12-24). The public source repository is [sahariar-nur/axiom-financial-black-box](https://github.com/sahariar-nur/axiom-financial-black-box). The public BUIDL page is [DoraHacks build 56264](https://dorahacks.io/build/56264); its current public record is non-private and non-archived and includes the repository and demo links.

## License and contribution provenance

The Rust workspace declares `Apache-2.0`, but no root project license is applied because complete first-party ownership and contribution provenance are not established. The public repository now contains the initial release history; third-party packages remain governed by their own licenses and lockfile metadata. See the readiness report for the provenance limitation.

## Documentation

- [Final judge-readiness report](docs/FINAL_JUDGE_READINESS_REPORT.md)
- [Feature evidence and demo](docs/FINAL_JUDGE_READINESS_REPORT.md#feature-evidence-matrix)
- [Market validation](docs/MARKET_VALIDATION.md)
- [Architecture](docs/ARCHITECTURE.md)
- [Threat model](docs/THREAT_MODEL.md)
- [Security architecture](docs/SECURITY_ARCHITECTURE.md)
- [Proof bundle format](docs/PROOF_BUNDLE_FORMAT.md)
- [Verification and release evidence](docs/FINAL_JUDGE_READINESS_REPORT.md)
- [Public setup](docs/PUBLIC_SETUP.md)
- [Third-party notices](docs/THIRD_PARTY_NOTICES.md)
- [Submission-period provenance](docs/SUBMISSION_PERIOD_PROVENANCE.md)
