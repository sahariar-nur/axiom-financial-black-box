# AXIOM final judge-readiness report

> **Current closeout pointer — 2026-12-24.** This report records the V2 source/evidence release. The public Railway synthetic demo is currently reachable and is supplemental read-only evidence; the last directly observed Railway image is `c3e532b`, while the verified application source snapshot is `a86c83b` and the documentation-only closeout commit is `36701e9`. No production-security or current-deployment-SHA claim is made; see [`MASTER_PROJECT_AUDIT.md`](MASTER_PROJECT_AUDIT.md).

**Review date:** 2026-12-24
**Scope:** Final V2 release-readiness pass within the existing five-mission project. The approved V2 corrections add a separate human-approval Soroban contract, shared database-backed rate limiting, a credential-lock concurrency fix, privacy-safe competition wording, and judge documentation. The human-approval gate was deployed once to Stellar Testnet and its synthetic authorization transitions were verified; no payment capability, Mainnet deployment, or token transfer was initiated.

## Executive assessment

AXIOM has a coherent working website, a documented governance workflow, protected PostgreSQL/RLS architecture, automated tests, a Soroban contract, and a real confirmed Testnet anchor that was queried directly during this review. The strongest judge evidence is the existing transaction plus the independent verifier and the clearly stated boundary between commitment integrity and truth/payment execution.

This package has completed the locally actionable authenticated release checks and the authorized public release closeout. The supplied repository is public, `main` is published, the V2 manifest includes the new contract and rate-limit source, the SHA-256 clean clone passed, and GitHub Actions passed with official SHA-256-capable checkout and Node 24 actions. Root license ownership/provenance is still unconfirmed. A legitimate existing Chrome/Auth0 session completed the Admin browser journey against the protected PostgreSQL runtime, including the decision detail, proof export, and read-only independent chain verifier. Operator and Auditor live identities are not present in this workspace; their authorization boundaries remain covered by genuine role fixtures and automated tests, without claiming live role-browser evidence. Competition-specific legal and payment eligibility is outside this repository's evidence and remains an owner-controlled decision under the organizer's rules and applicable law.

The public repository is https://github.com/sahariar-nur/axiom-financial-black-box. The public DoraHacks BUIDL page is https://dorahacks.io/build/56264; its current public record is non-private and non-archived and contains the repository and demo links. Owner-only category/edit state is not independently re-opened in this pass.

## Independent review summary

Three read-only reviewers rechecked the final manifest, CI, license metadata, and secret boundaries. The lead review also completed a legitimate Admin/Auth0 browser session against the protected runtime and incorporated the resulting route, proof-export, and responsive observations. No reviewer edited project files.

## Competition requirements checked 2026-12-24

| Requirement | Finding | Source / confidence |
|---|---|---|
| Dates / deadline | Official rules encode `2026-12-29T20:00:00Z` (UTC). Submissions open December 14; late submissions are not accepted. The DoraHacks countdown is the official clock. | [DoraHacks rules](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules), [details](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail). |
| Registration, submission fields, and updates | The Details page displays pre-registration at `2026/12/10 16:00` and deadline at `2026/12/29 20:00`; it marks a GitHub/GitLab/Bitbucket link as required. The Rules say to register and submit the BUIDL before the deadline. No separate registration closing time, late-submission exception, or explicit update policy is disclosed on the official pages reviewed; submit early and treat any update ability as unconfirmed. | [DoraHacks details](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/detail), [rules](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules). |
| Public source, Stellar evidence, and run instructions | Required: a public source repository; something running on Stellar Testnet or Mainnet with contract IDs or transaction hashes; and clear run instructions or a live link. Demo video is optional. AXIOM meets the source, Testnet evidence, and run-instruction portions. | [DoraHacks rules](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules); repository and direct RPC evidence below. |
| README/run instructions | README now includes quickstart, environment requirements, verification commands, architecture, the separate human-approval contract boundary, and honest limitations. The V2 public clean clone includes the updated source manifest and passed the documented build checks. | Local and public clean-source verification. |
| Judging weights / tie-break | Working Product 30, Innovation 25, Market Fit 25, Code Quality 20; judges clone/build/run and check on-chain references; unconfirmable claims count as not done; ties go to the higher Working Product score. | [DoraHacks rules](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules). |
| Only hackathon-period work eligible | Only work done during the submission period is scored, and the repository as it stood at the deadline is judged. AXIOM has substantial pre-existing baseline work; the provenance note separates it from work recorded during Dec 14–29. | [DoraHacks rules](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules); [provenance](SUBMISSION_PERIOD_PROVENANCE.md). |
| Prize / eligibility | Prizes are valued in USD and paid in XLM. Rules require legal majority, sanctions screening, identity and tax documents, a controlled Stellar address, and completion within 14 days; no prize is paid where payment would break sanctions or other laws. | [DoraHacks rules](https://dorahacks.io/hackathon/stellar-hacks-full-orbit/rules). |

The official rules are recorded above. **COMPETITION-SPECIFIC LEGAL AND PAYMENT ELIGIBILITY: UNCONFIRMED — OWNER ACTION REQUIRED.** This repository makes no individual eligibility or prize/payment determination. The owner must verify the organizer's requirements and applicable law before accepting any prize.

### Unsent organizer inquiry draft

> Hello DoraHacks team. Please clarify: (1) whether a project with a pre-existing technical foundation is permitted when all event-period work is disclosed; (2) how judges distinguish existing baseline functionality from work completed during the submission period; and (3) what evidence should accompany that disclosure. Please confirm in writing. Thank you.

This neutral draft is prepared for the owner and has not been sent or published.

### Deployment and demo requirements

The official rules do not require a publicly hosted AXIOM website when judges can clone the public repository, follow clear setup instructions, and run the product. They require Stellar Testnet or Mainnet functionality with contract IDs or transaction hashes plus clear run instructions or a live link; a demo video is optional. AXIOM provides the confirmed existing Testnet transaction, the deployed human-approval gate evidence below, README, one-command website start instruction, and a supplemental public synthetic demo. An authenticated run requires judge-supplied PostgreSQL and Auth0 configuration described in `docs/PUBLIC_SETUP.md`; no public Auth0 credentials, database, or insecure demo bypass is claimed.

## Rubric assessment (internal, not a predicted judge score)

| Category | Evidence-based strengths | Weaknesses / evidence gap |
|---|---|---|
| Working product | Browser website routes and APIs exist; 161-test reference is in repo docs; confirmed real Testnet anchor and independent verifier are present. | Authenticated Admin browser acceptance is demonstrated locally. The public deployment is supplemental synthetic preview evidence, not production acceptance. |
| Innovation | Distinct governance/evidence positioning around an agent-proposed financial action; Testnet commitment is real and scoped honestly. | No x402/MPP integration by design; judges may value direct payment innovation more. Product-market novelty has not been tested with users. |
| Market fit | Plausible target profiles and interview hypotheses are documented without invented traction. | No interviews, pilot, customers, partnerships, quantified demand, or willingness-to-pay evidence. |
| Code quality | Locked dependencies, migrations, RLS tests, proof verifier, outbox recovery tests, Rust contract tests, and CI workflow are present. | The public repository has an honest initial commit plus a CI compatibility fix; GitHub Actions passed both application and contract jobs. |

## Five-mission status

1. **Mission 1 — Admin & Dashboard Access: COMPLETE WITH EVIDENCE.** Legitimate Admin/Auth0 browser flow passed against the protected local runtime. Operator and Auditor live identities were unavailable; role authorization, workspace isolation, and RLS remain covered by automated fixtures and tests.
2. **Mission 2 — Live Stellar Testnet Anchor: COMPLETE WITH PRESERVED EVIDENCE.** The existing transaction is `SUCCESS` at ledger `6402452`, its contract event matches the commitment. The separate human-approval gate was deployed to Testnet and both synthetic three-role flows were independently verified below; no payment or token transfer occurred.
3. **Mission 3 — Independent Proof Verification: COMPLETE WITH EVIDENCE.** The local chain verifier returned `status: verified` for the exported synthetic bundle and existing transaction. The verifier proves commitment and event integrity, not the truth of AI reasoning or payment execution.
4. **Mission 4 — Browser Acceptance & Documentation: COMPLETE FOR OBSERVED SURFACES; MOBILE LIMITATION RECORDED.** Desktop and tablet Admin observations, landing/design-system routes, focus/reduced-motion CSS, and unauthenticated fallbacks were recorded. Live 390px and 360px browser journeys, and live Operator/Auditor identities, remain unverified in this environment.
5. **Mission 5 — Hackathon Submission Readiness: READY WITH EXPLICIT OWNER ACTIONS.** The public repository, exact manifest, clean clone, README, official competition facts, rate-limit and contract evidence, passing CI and public DoraHacks BUIDL page are ready. The owner must confirm project ownership/licensing, decide whether to record a genuine demo video, and verify organizer requirements and applicable law.

## Feature evidence matrix

Automated test coverage is not browser acceptance. “Source/API” means the capability is present in route/component/repository source; the evidence table says what execution evidence is available.

| Capability | Purpose / route | Role | API / service | Data / migration | Test coverage | Evidence and verification mode |
|---|---|---|---|---|---|---|
| Admin workspace management | `/dashboard`, `/dashboard/workspaces/{workspaceId}` | Admin | `/api/v1/workspaces`, `/api/v1/workspaces/{id}/settings`, `/members` | `workspaces`, memberships; 0001–0003, 0009 | `handlers`, workspace repository, RLS, auth tests | Source + automated tests + authenticated Admin browser. |
| Agent registration / lifecycle | `/dashboard/workspaces/{id}/agents`, `/agents/new`, `/agents/{agentId}` | Admin; Operator limited pause/resume; Auditor read-only | `/api/v1/workspaces/{id}/agents` | `agents`, workspace audit; 0004, 0006 | handler/repository/authorization/RLS tests | Source + automated tests + authenticated Admin browser; registration form inspected without mutation. |
| Agent credential authentication | Agent API route; credential controls in agent detail | Admin manages; active agent submits | `/agents/{agentId}/credentials`, rotate/revoke; `/api/v1/agent/decisions` | `agent_credentials`; 0006 | agent credential, auth, handler, RLS tests | Source + automated tests; no external agent client run in this pass. |
| Shared request throttling | Sensitive agent submission and human authorization writes | Authenticated agent credential or workspace principal | `PostgresRateLimiter` and `axiom.consume_rate_limit` | `rate_limit_buckets`; 0016 | handler, migration, and source tests | Isolated real PostgreSQL verification exercised five concurrent calls against the atomic counter, confirmed exactly two allowed and three denied, and observed retry-after values for 429 handling; production deployment capacity remains operational evidence. |
| Policy versioning and evaluation | `/dashboard/workspaces/{id}/policy` and decision evaluate/simulate routes | Admin manages policy; Operator evaluates | `/policy`, `/decisions/{id}/evaluate`, `/decisions/simulate` | policy versions, decisions; 0005, 0006 | policy evaluator/simulation, handler, migration tests | Source + automated tests + authenticated Admin browser. |
| Decision request | `/decisions`, `/decisions/new` | Operator or authenticated agent | `/decisions`, `/api/v1/agent/decisions` | `decision_requests`, idempotency/evidence; 0005–0006 | handler, repository, RLS, credential tests | Source + automated tests; authenticated Admin inspected the request form and existing synthetic ledger record. |
| Human authorization / rejection | `/decisions/{decisionId}` | Operator with permission | `/decisions/{id}/authorization` | request state + decision events; 0005 | auth, API, database tests | Source + automated tests; live Admin workspace has no Operator identity and the existing record requires no human authorization. |
| Human-approval Soroban gate | Separate opaque commitment workflow with requester, reviewer, and approver roles | Three immutable on-chain roles | `contracts/human-approval-gate` | Separate contract storage/events | Rust contract tests, host auth-negative test, Wasm build | Real Testnet deployment and independently queried three-signer Flow A and Flow B evidence are recorded below. |
| Immutable decision history / audit | Decision detail and Security Center | Authorized workspace roles; Auditor read-only | decision detail, `/audit-preview`, security API | `decision_events`, `audit_events`; 0003, 0005, 0006 | ledger repository, handlers, RLS tests | DB-trigger and repository evidence in source/tests; live record presence is documented. |
| Evidence references | Decision create/detail | Agent submitter or Operator; scoped readers | decision APIs | evidence reference rows; 0005 | handler/repository/RLS coverage | References and optional digests only; bytes are not fetched or truth-checked. Automated/source evidence. |
| Canonicalization + salted SHA-256 commitment | Decision detail / commitment controls | Authorized workspace member | `/decisions/{id}/commitment`, crypto service | private snapshot, salt and commitment; 0007 | commitment protocol and repository tests | Automated crypto tests; confirmed demo commitment independently matched chain event. |
| Durable outbox and recovery | Decision detail / outbox controls | Admin for bounded recovery; worker server-side | `/outbox`, process, reconcile, recover | `anchor_outbox`, attempts, recovery generation; 0007, 0010–0015 | worker, recovery, migration, verifier tests | Automated tests + documented real database recovery history; no new mutation in this pass. |
| Soroban contract anchoring | Server worker; no wallet UI | Server-side authorized operator config | Stellar adapter | Contract record/event; migration 0008 | `testnet-anchor.test.ts`; Rust contract tests | Direct RPC confirms the existing transaction; the separate human-approval gate has independently verified Testnet transitions, and no payment was executed. |
| Stellar transaction reconciliation | Decision detail/outbox | Authorized workspace read; worker writes | `/outbox/{id}/reconcile` and RPC service | persisted status/hash/event; 0008, 0013–0015 | adapter/outbox/reconciliation tests | Existing confirmed event independently queried by RPC in this pass. |
| Proof export | `/decisions/{decisionId}` | Authorized workspace member | `/decisions/{id}/proof` | private commitment snapshot and chain evidence; 0007–0008 | proof export/handler tests | Authenticated Admin browser exported the synthetic bundle; it was verified locally and not published. |
| Independent verification | CLI command, not a public upload route | Anyone with a valid local proof bundle | `npm run proof:verify-chain` | Reads bundle locally; RPC read-only | independent verifier and chain adapter tests | Browser-exported bundle returned `status: verified`; no upload or transaction occurred. |
| Auditor read-only access | Workspace, agents, policy, decisions, Security Center | Auditor | Same protected APIs, role authorization | workspace-scoped tables and FORCE RLS; 0001–0009 | `authorize`, `rls`, handler tests | Automated/source evidence; this workspace has no separate live Auditor identity. |
| Workspace isolation / RLS | All protected workspace routes | All roles, with per-role permissions | workspace transaction context | FORCE RLS across protected data; 0001–0015 | `rls.test.ts`, PostgreSQL verifier | Repo docs report PostgreSQL migration checksum/RLS verification; live DB not independently re-run in this pass. |

Routes and test files listed are source-mapped from the current checkout. They should not be read as proof of live Auth0, browser, or external-provider execution.

## Human-approval Testnet evidence

The separate human-approval gate was deployed once to the public Stellar Testnet using three distinct synthetic secure-store identities. No secret key or secure-store content is published. The Wasm is `6,731` bytes with SHA-256 `2d805c8d237d92654eb3312cc58adaa1c5a9c6789d3373d8c956088096499e92`.

- Network: `Test SDF Network ; September 2015` (Stellar Testnet).
- Contract: `CABW6UDRB3PRNR26ADYJ5NJIBH6TQPV5KYI6NIMNMSILBWWZEVI7MX67`.
- Deployment transaction: `313a8e20fb183998a8f3fc6fb7df0e43564ae9e3c77062d31da1e942939aa798` (Wasm upload: `7378584b76b2629e04208bc5c4458f194c78305d13bcc52015ff84fd13721832`).
- **Flow A — SUBMIT → REVIEW → ALLOW:** request ID `01` repeated 32 times; commitment `11` repeated 32 times. Transactions: submit `9d46e5cd70668c10246f8905934e45977a05870e444f378aee1f51415d5f7fd0` at ledger `6415058`, review `33be52dbaf645e03ad94d2028a243d2442b79730c89719f0af3a43bd28eba9c6` at ledger `6415061`, allow `18db397e0817f6c60d3668e451922d071893095962e3a142bf5ce7f5af70389f` at ledger `6415062`. Each RPC result was `SUCCESS`; decoded `AXIOM / human_approval` events reported `Submitted`, `UnderReview`, and `Allowed` with the expected request ID and commitment. A read-only `get_request` query confirmed final status `Allowed` and all three configured role addresses.
- **Flow B — SUBMIT → REVIEW → REJECT:** request ID `02` repeated 32 times; commitment `22` repeated 32 times. Transactions: submit `829ac326b1d5f9e58f07e3fd37933a1e1fce15793e717fe38bbdce5983d3ca11` at ledger `6415065`, review `47614e0c4cc6b20eabecae70fcc116db51068428eeb53432b445ae4bff50b3ce` at ledger `6415066`, reject `35c26b367db07f65122dbb38e87b5db01c9adbd17687e7b3b48a83d38b17daad` at ledger `6415067`. Each RPC result was `SUCCESS`; decoded events reported `Submitted`, `UnderReview`, and `Rejected` with the expected request ID and commitment. A read-only `get_request` query confirmed final status `Rejected` and all three configured role addresses.
- Public links: [deployment](https://stellar.expert/explorer/testnet/tx/313a8e20fb183998a8f3fc6fb7df0e43564ae9e3c77062d31da1e942939aa798), [contract](https://lab.stellar.org/r/testnet/contract/CABW6UDRB3PRNR26ADYJ5NJIBH6TQPV5KYI6NIMNMSILBWWZEVI7MX67).

These transitions are authorization records only. The contract has no token transfer, payment, custody, or upgrade method. The commitment values are synthetic and do not disclose any private proof bundle.

## Stellar evidence verification

Read-only request to `https://soroban-testnet.stellar.org` on 2026-12-23 used SDK `getNetwork()` and `getTransaction()` for the existing transaction, then the repository's `verifySuccessfulTransaction()` against the expected contract and commitment.

- Network passphrase: `Test SDF Network ; September 2015` (Testnet)
- Transaction status: `SUCCESS`
- Ledger: `6402452`
- Contract: `CBATZA3BW7IXSODEXIR75S7DAHJ775W4A3IOB6EOHK5RKBJ5MOV6VUK3`
- Decoded event: `AXIOM / anchor / 1`, protocol version 1, expected commitment
- Public links: [transaction](https://stellar.expert/explorer/testnet/tx/cf0002c6c95750465a7dd4510181cde201d55f2eee2868aeb70cc60474a9bf00), [contract](https://stellar.expert/explorer/testnet/contract/CBATZA3BW7IXSODEXIR75S7DAHJ775W4A3IOB6EOHK5RKBJ5MOV6VUK3)
- No new transaction was created or submitted.

The project chain verifier recomputes the bundle commitment from local private proof material and queries transaction/event data. The authenticated Admin browser exported the existing synthetic bundle during this pass; `verify-chain-proof.ts` returned `status: verified` for the exact Testnet transaction and event. The bundle was not staged or published.

## Demo script (2-3 minutes)

1. **0:00–0:20 — Identity and boundary.** “AXIOM governs and records AI-agent financial decisions. It does not custody funds or execute transfers.”
2. **0:20–0:45 — Workspace and agent.** Show a synthetic workspace, registered agent, and credential lifecycle controls. Do not reveal the one-time raw bearer credential.
3. **0:45–1:10 — Policy.** Show a policy version and evaluation outcome for a clearly synthetic request.
4. **1:10–1:35 — Human control and history.** Show a request requiring review, authorize or reject in the prepared demo, then inspect the actor-stamped lifecycle history and evidence reference.
5. **1:35–2:00 — Commitment and outbox.** Explain canonical snapshot, private salt, SHA-256 commitment, durable outbox, and reconciliation. State that only the commitment/version are anchored.
6. **2:00–2:30 — Public proof.** Open the existing Testnet transaction and contract links; show `SUCCESS`, ledger, event, and commitment. Explain that an anchor proves commitment integrity, not truth of reasoning or execution of a payment. Testnet tokens have no asserted mainnet financial value.

Use only synthetic data. The proof export contains private material and should be verified locally, not displayed or uploaded.

## Browser and responsive acceptance

Read-only local browser check on 2026-12-23 used the running Next.js website. The landing page rendered with a skip link, labeled navigation, clear AXIOM value proposition, and explicit “authorization is not a payment” language. `/design-system` rendered its typography/color guidance and reported no captured console errors or warnings. `/dashboard` initially showed a loading state and, after the request resolved without configured runtime authentication, rendered the explicit `Workspace unavailable` fallback with a retry button; no internal error text or console errors were observed. This confirms the public routes and unauthenticated fallback are understandable in this environment.

A legitimate existing Chrome profile with an active Auth0 tenant session completed the protected Admin flow on 2026-12-23 using the protected Auth0 runtime configuration. The browser verified the workspace summary and Admin role, agent list/detail and registration form, policy version/evaluation and simulation form, decision ledger, decision details, commitment/anchor presentation, Security Center, and proof export. The exported synthetic bundle was independently verified read-only against the existing Testnet transaction. No AXIOM-originated console exception or unexpected application error was observed in the inspected screens.

The same Chrome window was checked at full desktop width and a snapped tablet-width layout. Decision details and Security Center retained readable hierarchy, semantic labels, visible controls, and no horizontal overflow at the tablet width; the source CSS includes the 760px and 480px responsive rules and reduced-motion handling. Live 390px and 360px browser journeys were not available in this environment and remain unverified; the CSS breakpoints are source evidence only. A separate live Operator or Auditor identity is not present: the workspace reports one active Admin member. Role restrictions remain verified by genuine authorization/RLS fixtures and 161 automated tests, without claiming live role-browser evidence. Screenshots were captured from real synthetic application screens during the earlier Admin review and were not added to the public tree because they contain workspace identifiers.

## Clean clone, CI, and tests

- Git metadata: SHA-256 repository on branch `main`, tracking the supplied public `origin`. Final source/verifier commit tested by the full CI and clean clone: `83a9ed4656cefa09606f84034f014b42120914b9ece2b67d1aa5b082edf0d13c`. GitHub Actions run [51542387609](https://github.com/sahariar-nur/axiom-financial-black-box/actions/runs/51542387609) passed both jobs with zero annotations. Any later documentation-only closeout commit is marked `[skip ci]`; the owner handoff records the exact resulting public HEAD.
- Public clean-clone reproducibility: **passed** from `https://github.com/sahariar-nur/axiom-financial-black-box.git` at the V2 code commit, in a new SHA-256 clone with no project environment file. Git 2.56.1 was used; GitHub documents Git 2.30 or later for SHA-256 repositories. A final shallow clone of the documentation HEAD also passed the SHA-256 and 161-file checks.
- CI: `.github/workflows/ci.yml` uses verified official `actions/checkout` v6.0.3 SHA-256 support and `actions/setup-node` v7.2.0 for Node 24, then runs `npm ci`, tests, lint, typecheck, production build, dependency listing and audit, plus stable Rust formatting and locked contract tests. Final source/verifier run [51542387609](https://github.com/sahariar-nur/axiom-financial-black-box/actions/runs/51542387609) completed successfully; both `Node application checks` and `Soroban contract checks` jobs passed with no annotations.
- Environment separation: CI runs ordinary deterministic source checks without Auth0/PostgreSQL secrets. Environment-specific integration checks stay local and require operator configuration.
- Local test and dependency results: `npm ci` completed successfully and installed 206 packages (207 audited). The V2 application suite passed 161/161; lint, typecheck, production build, `npm ls --depth=0`, and `npm audit --audit-level=low` all passed; audit reported 0 vulnerabilities. The existing Axios override was updated from 1.21.0 to patched 1.22.0 after the fresh-clone audit surfaced the advisory. `cargo fmt --all -- --check` passes after installing the supported rustfmt component, and `cargo test --workspace --locked` passed 5/5 contract tests (2 anchor, 3 human-approval). Build output and `node_modules` remain ignored local artifacts.
- Migration checksum/RLS: a fresh isolated PostgreSQL 18.7 verification passed after the verifier excluded the intentionally non-tenant rate-limit bucket table from the forced-RLS tenant inventory. All tenant tables remain forced-RLS and owned by `axiom_owner`; migration versions and SHA-256 checksums match; the shared rate limiter is inaccessible directly, atomic under five concurrent calls, and returned denial plus retry-after data at the configured limit. The verifier-created database and runtime role were removed, and no password was stored.

### Isolated clean-source result

An isolated temporary release copy containing exactly the final 161 manifest paths was created without `node_modules`, `.next`, `target`, environment files, logs, databases, or generated analysis. In that exact release copy:

- `npm ci`: passed; 206 packages installed (207 audited), 0 vulnerabilities.
- `npm test`: passed 161/161.
- `npm run lint`: passed.
- `npm run typecheck`: passed.
- `npm run build`: passed.
- `npm ls --depth=0`: passed.
- `npm audit`: passed; 0 vulnerabilities.
- `cargo fmt --all -- --check`: passed after installing rustfmt with rustup.
- `cargo test --workspace --locked`: passed 5/5 (2 commitment-anchor, 3 human-approval-gate).
- The supported Stellar CLI 30.1.0 builds passed for both packages: `axiom-commitment-anchor` produced the deterministic 6,943-byte Wasm with SHA-256 `1bd1f3111af69c664540c65e225542d668dd1047d6d0017f2c3326fd3fa245dc5` and exports `anchor`, `get_anchor`; `axiom-human-approval-gate` produced a 6,731-byte Wasm with SHA-256 `2d805c8d237d92654eb3312cc58adaa1c5a9c6789d3373d8c956088096499e92` and exports `__constructor`, `allow`, `get_request`, `reject`, `review`, `roles`, `submit`. Plain Cargo Wasm builds remain unsupported without Stellar CLI metadata (exit 101), so the documented CLI command is required.

## Security residuals and repository readiness

The closeout removed raw database error text from workspace transaction logs; only stable error type/code fields are retained. No critical authorization, RLS, cryptographic, outbox, or proof-verifier bypass was found. Distributed rate limiting/quotas remain deployment-specific, and live Operator/Auditor identities plus a fresh real-PostgreSQL migration run were not available in this environment.

No root `LICENSE` or `NOTICE` is present, and the public history consists of the initial release plus the CI compatibility fix. `Cargo.toml` declares Apache-2.0 for the contract crate, but that alone cannot establish ownership of the website or all first-party files. Dependency source remains in package manager caches/lockfiles, and Soroban-generated build output is not part of source. No copied first-party source was positively identified in the files inspected, but the absence of contribution history prevents a reliable provenance review. The Apache 2.0 recommendation is not applied to the full project until ownership is confirmed. Third-party license notices should not be replaced or extended by AXIOM.

`.gitignore` excludes local env files, dependencies, build outputs, Rust `target`, and local verification artifacts. `.env.example` contains placeholders. A narrow scan for common private-key/token patterns found no matches outside the placeholder `.env.example` database URL; this is not a substitute for a dedicated secret scanner.

## Final public release update

The exact public source manifest is in [`docs/PUBLIC_REPOSITORY_FILE_MANIFEST.md`](PUBLIC_REPOSITORY_FILE_MANIFEST.md). It contains 161 public candidate paths and excludes internal instructions, machine/operator wrappers, provider-specific identifiers, historical local-runtime reports, generated output, dependency caches, and credential material. [`docs/PUBLIC_SETUP.md`](PUBLIC_SETUP.md) replaces the excluded Auth0/local-runtime instructions with configuration-neutral judge setup. [`docs/THIRD_PARTY_NOTICES.md`](THIRD_PARTY_NOTICES.md) records the dependency license inventory without granting a project-wide license.

Rustfmt was installed through the supported `rustup component add rustfmt` mechanism. `cargo fmt --all -- --check` now passes, and `cargo test --workspace --locked` passes 5/5. `actionlint` is not installed in this environment, so workflow syntax was inspected structurally but not actionlint-validated. The CI file uses push and pull-request triggers, Node 24, stable Rust with rustfmt, lockfile installs, minimal read-only contents permission, and no secrets or local paths.

The V2 release manifest contains exactly 161 public paths. The local `main` is clean and tracks the supplied public `origin`; no local-only artifacts were published.

## Documentation and evidence inventory

- Judge-facing overview and quickstart: `README.md`
- This readiness assessment and feature matrix: `docs/FINAL_JUDGE_READINESS_REPORT.md`
- Live chain and synthetic demo record: `docs/AXIOM_DEMO_EVIDENCE_2026-12-23.md`
- Proof semantics: `docs/PROOF_BUNDLE_FORMAT.md`
- Threat model and security architecture: `docs/THREAT_MODEL.md`, `docs/SECURITY_ARCHITECTURE.md`
- Setup: `docs/PUBLIC_SETUP.md`
- Market hypotheses: `docs/MARKET_VALIDATION.md`
- Screenshots: none in the inspected docs inventory; capture from real application screens with synthetic data before public submission.

## Remaining weaknesses and user-controlled actions

1. Send the prepared neutral inquiry to DoraHacks through an official channel, asking only how pre-existing foundations, event-period work, and supporting evidence should be disclosed. The inquiry remains unsent pending owner approval.
2. No CI action remains. The post-upgrade run linked above passed both jobs.
3. Confirm ownership/contribution provenance before applying Apache-2.0 to the complete project; retain third-party notices as required.
4. The protected local Admin flow, decision detail, proof export, and independent verification passed during this gate; no public authenticated deployment is claimed.
5. Produce real application screenshots using synthetic data. Never publish an exported proof bundle or personal information.
6. Remote CI and public clean-clone verification are complete for the published repository.
7. Collect real user interviews if market validation is desired. There is no feedback or adoption evidence today.
8. The fresh PostgreSQL 18.7 migration/RLS/rate-limit concurrency run passed in an isolated verifier database; the verifier-created database and role were removed.

**Outcome: READY WITH EXPLICIT OWNER ACTIONS.** The source release, public Testnet human-approval evidence, real PostgreSQL verification and public DoraHacks BUIDL record are complete. Remaining owner actions are ownership confirmation for any root license, optional genuine demo recording, neutral organizer clarification and final organizer/eligibility review.
