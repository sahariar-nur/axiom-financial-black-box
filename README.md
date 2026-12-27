![AXIOM](docs/axiom.svg)

# AXIOM
## The Financial Black Box for AI

AXIOM records what an agent proposed, which policy applied and who authorized the outcome, then lets an auditor check the record against a Stellar commitment.

**[Open Governance overview](https://sahariar-nur.github.io/axiom-financial-black-box/)** · [Deployed revision](https://sahariar-nur.github.io/axiom-financial-black-box/api/version.json) · [Setup](docs/PUBLIC_SETUP.md) · [Testnet evidence](docs/STELLAR.md)

![AXIOM governance overview with a synthetic purchase under human review](docs/governance.png)

*Next.js workspace preview · Synthetic proposal · The public site runs the same dashboard without the protected server.*

### Why keep a decision record?

A transfer receipt can show what moved. It rarely captures the proposal, the policy in force or the review that preceded it. AXIOM keeps those decisions inspectable even when policy changes.

The protected workspace supports agent credentials, policy simulation, review, historical replay and private proof export. The interactive lab runs entirely in the browser. The [original Railway demo](https://axiom-financial-black-box-production.up.railway.app/demo) serves an earlier synthetic ledger with an unverified deployment revision. Neither demo uses the historical anchor below for its proposals.

### Inspect a decision

1. Switch scenarios in **Overview**, then open **Decision Lab**. Set the purchase to 3,000 USD for human review or 5,001 USD for denial.
2. Open **Decision Autopsy** to compare a simulation with a recorded PostgreSQL test run.
3. In **Break the Proof**, remove the accent from *café*. Compare the 32 digest bytes, then restore the original.
4. Open **Stellar Inspector** to check the historical anchor and the separate approval flows.

[Run a scoped agent proposal locally](docs/PUBLIC_SETUP.md#run-the-agent-example) · [Inspect the public test vector](src/shared/public-vector.ts)

### How it works

```mermaid
flowchart LR
  B[Browser • Auth0] --> API[Next.js API]
  A[Agent • scoped credential] --> API
  API --> DB[(PostgreSQL • RLS)]
  DB --> P[Policy and review]
  P --> C[Salted commitment]
  C --> V[Private proof verifier]
  C --> Q[Durable outbox]
  Q --> S[Stellar Testnet]
  S --> V
```

[Architecture and security boundaries](docs/ARCHITECTURE.md) · [Proof format](docs/PROOF_BUNDLE_FORMAT.md)

### Verify a real Testnet event

[Transaction at ledger 6,402,452](https://stellar.expert/explorer/testnet/tx/cf0002c6c95750465a7dd4510181cde201d55f2eee2868aeb70cc60474a9bf00) · [Anchor contract](https://stellar.expert/explorer/testnet/contract/CBATZA3BW7IXSODEXIR75S7DAHJ775W4A3IOB6EOHK5RKBJ5MOV6VUK3)

Compare the `AXIOM / anchor / 1` event with this commitment.

```text
5d01d24ca6dd87100fe29183727f054b90b5239dcce7457cf11954525771c907
```

### Quickstart

Use recent Git with SHA-256 repository support and Node.js 24 or newer. No credentials are needed for the governance overview or public event check.

```sh
git clone https://github.com/sahariar-nur/axiom-financial-black-box.git
cd axiom-financial-black-box
npm ci
npm run proof:verify-chain -- --public
npm run proof:verify-chain -- --gate
npm run dev
```

Open [the local lab](http://localhost:3000/demo). The read-only check needs Testnet RPC history. It checks the event only. Private decision verification requires an export. For PostgreSQL, Auth0 and workspace membership, follow [public setup](docs/PUBLIC_SETUP.md).

### Run the checks

Contract builds require Rust stable and Stellar CLI 30.1.0.

```sh
npm test
npm run lint
npm run typecheck
npm run build
npm audit
cargo fmt --all -- --check
cargo test --workspace --locked
rustup target add wasm32v1-none
stellar contract build --locked
```

### Trust boundaries

- AXIOM does not run an AI model, hold funds or execute payments. An event proves inclusion of a commitment. It cannot establish the truth of the inputs.
- Keep proof bundles private. They contain the salt and decision snapshot.
- Hosted signing and scheduled processing are unconfigured. The [human approval gate](docs/STELLAR.md) is a separate Soroban demonstration. Application decisions use PostgreSQL.
- This hackathon build has no production security sign-off.

### Credits and provenance

Built by Sahariar Islam Nur for [Stellar Hacks — Full Orbit](https://dorahacks.io/build/56264). AI tools including OpenAI Codex assisted with engineering, tests and documentation. [Submission history](docs/SUBMISSION_PERIOD_PROVENANCE.md) distinguishes earlier work from event-period changes. Eligibility is for the organizer to determine.

[Third-party notices](docs/THIRD_PARTY_NOTICES.md) · The Rust workspace declares Apache-2.0. No repository-wide license has been granted.
