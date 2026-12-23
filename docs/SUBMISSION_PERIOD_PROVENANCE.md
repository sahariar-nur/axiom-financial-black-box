# Submission-period provenance

**Prepared:** 2026-12-23
**Purpose:** truthful chronology for a hackathon submission review.
**Limitation:** this checkout had no Git history before the release gate, so file-level authorship, commit timestamps, and an independently attributable contribution graph cannot be established. The dates below come from the preserved project changelog and reports; they are not backdated commits or proof that every listed change is eligible under the official rules.

## Baseline work

The preserved changelog records substantial AXIOM foundation and product work before the final release gate, including the browser website, PostgreSQL/RLS foundation, policy and decision ledger, Auth0 boundary, agent credentials, commitment protocol, durable outbox, Soroban adapter, and supporting tests. Those entries should be treated as existing baseline work unless the competition organizer confirms otherwise. The repository does not claim that all baseline work was performed during the submission period.

## Work recorded during 2026-12-14 through 2026-12-23

The available records identify these activities during the stated event window:

- **2026-12-18:** documented Phase 5–8 implementation/review outcomes, including policy/decision workflows, agent authentication, salted commitments, crash-safe outbox behavior, and contract integration evidence.
- **2026-12-19 to 2026-12-21:** documented PostgreSQL, Soroban deployment/preflight, proof-verifier, and security/reconciliation reviews. Historical reports distinguish blocked or unverified attempts from confirmed evidence.
- **2026-12-22 to 2026-12-23:** documented Auth0/local-runtime work, the existing synthetic Testnet decision anchor, direct RPC verification, independent verifier controls, and the final judge-readiness documentation pass.
- **2026-12-23 release gate:** added the public README package, sanitized public setup, market-validation note, third-party notices, public repository manifest, CI workflow, and submission-period provenance note; excluded internal instructions, local operator wrappers, provider identifiers, historical local-runtime reports, and generated artifacts; ran the isolated clean-source build and staged a local `main` branch without a remote or commit.

## Evidence boundaries

- This document does not claim that baseline implementation work qualifies for scoring.
- It does not claim a public repository, DoraHacks submission, customer, partnership, or adoption.
- The confirmed Stellar transaction predates this release-gate documentation and is preserved without rebroadcasting.
- The final release-gate files are newly staged locally; no public push has occurred.

The owner should compare this chronology with the official rules and any personal contribution records before submitting. Do not alter timestamps or create a historical commit that implies a different chronology.
