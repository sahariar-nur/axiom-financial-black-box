![AXIOM](docs/axiom.svg)

# AXIOM
## The Financial Black Box for AI

AXIOM records what an agent proposed, which policy applied and who authorized the outcome, then lets an auditor check the record against a Stellar commitment.

**[Open Governance overview](https://sahariar-nur.github.io/axiom-financial-black-box/)** · [Deployed revision](https://sahariar-nur.github.io/axiom-financial-black-box/api/version.json) · [Setup](docs/PUBLIC_SETUP.md) · [Testnet evidence](docs/STELLAR.md)

![Local Next.js console with a synthetic purchase requiring human review](docs/governance.png)

*The screenshot shows the local Next.js build with AI Proposal Studio. The public demo runs in your browser without the Studio. You can explore synthetic decisions without signing in, connecting a wallet or supplying an API key.*

### A 90-second judge walkthrough

| Time | Try it | What to look for |
| --- | --- | --- |
| 0–25s | Choose a purchase preset in **Overview**. Drag the slider or enter 3000, then 5001 in the USD field. | The policy dial moves from human review to denial. |
| 25–45s | Select **Trace decision**. | **Decision Autopsy** explains your simulation alongside a separate recorded PostgreSQL test run. |
| 45–65s | In **Break the Proof**, change *café* to *cafe*, then restore it. | The commitment changes and returns to its original value. This public test vector is unanchored. |
| 65–90s | Open **Stellar Inspector** and compare the historical event with the digest below. | The anchor and approval flows come from separate Testnet transactions. Your edits stay local. |

### What the protected workspace adds

A receipt can show what moved. AXIOM preserves the proposal, policy and review behind a decision so an auditor can replay it after the rules change. The Next.js application supports scoped agent credentials, Operator review and private proof export.

The optional [AI Proposal Studio](docs/PUBLIC_SETUP.md#optional-ai-proposal-studio) drafts synthetic proposals for signed-in users. Policy evaluation stays deterministic. A draft creates no Operator decision or Stellar event. A local production build used Groq to draft three requests. After preview, policy allowed $1,250, required review at $3,800 and denied $6,400. Gemini inference has not been verified.

The [earlier Railway demo](https://axiom-financial-black-box-production.up.railway.app/demo) uses a separate synthetic ledger. Its deployment revision is unverified.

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

### Verify the application in one command

From the repository root in Bash or PowerShell 7, run the following without provider credentials.

```sh
npm ci && npm test && npm run lint && npm run typecheck && npm run build
```

### Additional checks

Contract builds require Rust stable and Stellar CLI 30.1.0.

```sh
npm audit
cargo fmt --all -- --check
cargo test --workspace --locked
rustup target add wasm32v1-none
stellar contract build --locked
```

### Trust boundaries

- AXIOM never holds funds or executes payments. An event proves inclusion of a commitment. It cannot establish the truth of the inputs.
- Keep proof bundles private. They contain the salt and decision snapshot.
- Hosted signing and scheduled processing are unconfigured. The [human approval gate](docs/STELLAR.md) is a separate Soroban demonstration. Application decisions use PostgreSQL.
- This hackathon build has no production security sign-off.

### Credits and provenance

Built by Sahariar Islam Nur for [Stellar Hacks — Full Orbit](https://dorahacks.io/build/56264). AI tools including OpenAI Codex assisted with engineering, tests and documentation. [Submission history](docs/SUBMISSION_PERIOD_PROVENANCE.md) distinguishes earlier work from event-period changes. Eligibility is for the organizer to determine.

[Third-party notices](docs/THIRD_PARTY_NOTICES.md) · The Rust workspace declares Apache-2.0. No repository-wide license has been granted.
