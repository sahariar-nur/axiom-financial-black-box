# Submission-period provenance

**Prepared:** 2026-12-24
**Purpose:** truthful chronology for a hackathon submission review.
**Limitation:** this checkout had no Git history before the release gate, so file-level authorship, commit timestamps, and an independently attributable contribution graph cannot be established. The dates below come from the preserved project changelog and reports; they are not backdated commits or proof that every listed change is eligible under the official rules.

## Baseline work

The preserved changelog records substantial AXIOM foundation and product work before the final release gate, including the browser website, PostgreSQL/RLS foundation, policy and decision ledger, Auth0 boundary, agent credentials, commitment protocol, durable outbox, Soroban adapter, and supporting tests. Those entries should be treated as existing baseline work unless the competition organizer confirms otherwise. The repository does not claim that all baseline work was performed during the submission period.

## Work recorded during 2026-12-14 through 2026-12-23

The available records identify these activities during the stated event window:

- **2026-12-18:** documented Phase 5–8 implementation/review outcomes, including policy/decision workflows, agent authentication, salted commitments, crash-safe outbox behavior, and contract integration evidence.
- **2026-12-19 to 2026-12-21:** documented PostgreSQL, Soroban deployment/preflight, proof-verifier, and security/reconciliation reviews. Historical reports distinguish blocked or unverified attempts from confirmed evidence.
- **2026-12-22 to 2026-12-23:** documented Auth0/local-runtime work, the existing synthetic Testnet decision anchor, direct RPC verification, independent verifier controls, and the final judge-readiness documentation pass.
- **2026-12-23 to 2026-12-24 public release closeout:** published the README package, sanitized public setup, market-validation note, third-party notices, public repository manifest, CI workflow, and this provenance note; excluded internal instructions, local operator wrappers, provider identifiers, historical local-runtime reports, and generated artifacts; verified the public SHA-256 repository, clean clone, and successful CI run. The closeout corrections do not claim that baseline product work was created during the event.

## Evidence boundaries

- This document does not claim that baseline implementation work qualifies for scoring.
- It does not claim a DoraHacks submission, customer, partnership, or adoption. The public repository is now https://github.com/sahariar-nur/axiom-financial-black-box.
- The confirmed Stellar transaction predates this release-gate documentation and is preserved without rebroadcasting.
- The public repository contains the release history through the final closeout commit. This document does not alter or backdate earlier work.

The owner should compare this chronology with the official rules and any personal contribution records before submitting. Do not alter timestamps or create a historical commit that implies a different chronology.
