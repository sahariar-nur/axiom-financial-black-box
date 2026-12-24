# AXIOM DoraHacks Submission Audit

**Audit date:** 2026-12-24
**Submission:** <https://dorahacks.io/build/56264>
**Repository:** <https://github.com/sahariar-nur/axiom-financial-black-box>
**Hackathon:** Stellar Hacks: Full Orbit / The 2026 Year in Review Hackathon

## A. Overall result

**READY FOR HACKATHON EVALUATION — WITH EXPLICIT CONFIGURATION LIMITS**

The public repository at GitHub `main` is the primary evaluation path. The verified application source snapshot is `a86c83b`; the documentation-only closeout commit is `36701e9`. A clean clone installed dependencies, applied PostgreSQL migrations, and the 2026-12-24 rerun passed 161/161 application tests, lint, typecheck and production build; the verified closeout run passed all 5 Rust contract tests. The README now includes concrete database-role setup, Auth0 requirements, startup, demo boundaries, proof verification and the preserved Stellar transaction. The normal protected website remains Auth0-backed; the public Railway demo is a supplemental read-only synthetic preview. No final submit, publish, withdraw or reset control was used.

The public BUIDL page at <https://dorahacks.io/build/56264> was fetched on 2026-12-24. Its embedded record is public (`isPrivate=false`), not deleted, not archived, has `reviewStatus=1`, and includes the GitHub and Railway demo links. The current public page does not expose the owner edit form, so the previously saved `AI` category is historical submission evidence rather than a new category edit claim.

## B. Full submission checklist

| Field / section | Current value or state | Verification |
|---|---|---|
| Public URL | `https://dorahacks.io/build/56264` | Live page inspected in Chrome; accessible. |
| Project title | `AXIOM — Financial Black Box for AI` | Correct and consistent with source and README. |
| Tagline | Verifiable governance and evidence for AI-agent financial decisions, combining human authorization, cryptographic commitments, and Stellar Soroban. | Correct and professional. |
| Main description | Describes problem, AXIOM workflow, policy, human authorization, commitments, Soroban, verification and limits. | Substantively consistent; payment execution is explicitly excluded. |
| Category | `AI` selected in the saved edit form. | Correct primary category; single-choice picker observed. |
| Model Type / Framework / Infrastructure / Technique | No separate saved fields were exposed; technology is described in the prose. | No invented values; implementation uses Next.js/TypeScript, PostgreSQL/RLS, Auth0 and Stellar/Soroban. |
| Logo / cover | Default logo; no project-specific cover was verified. | Optional presentation improvement. |
| Demo URL | `https://axiom-financial-black-box-production.up.railway.app/demo` | Saved successfully and visible on the public submission after update. |
| GitHub URL | `https://github.com/sahariar-nur/axiom-financial-black-box` | Public repository opens and matches the project. |
| Video | None submitted. | Optional; appropriately blank. |
| Team / attribution | One member, `sahariar-nur`, solo attribution. | Consistent with the inspected submission. |
| Hackathon / track | Stellar Hacks: Full Orbit, Default Track. | Association verified; Default Track is not informative but not incorrect. |
| Submission status | Existing submitted/manage state. | Preserve; no reset or withdrawal used. |
| Milestones / attachments | No additional judge-facing milestone or attachment content was exposed. | Optional / not independently verifiable. |

## C. Category decision

`AI` is the correct primary category. AXIOM's primary purpose is accountability for AI-agent financial decisions. Stellar/Soroban supplies cryptographic anchoring and verification; it does not change the product's main problem. The inspected controls are radio buttons, so the category is single-choice. `Crypto / Web3` should not replace `AI` merely because Stellar is used.

**Original observed state:** no selected category was confirmed in the edit modal.
**Required correction:** select `AI` only if the edit session shows it is blank, then save metadata without triggering a submission reset.

## D. External link verification

| Link | Result and evidence |
|---|---|
| GitHub | PASS. Public repository, README, source, migrations, contracts and documentation are accessible. |
| Public demo | PASS. `GET /demo` rendered in Chrome and `GET /api/demo` returned hosted synthetic records. |
| Normal mutation boundary | PASS. Unauthenticated POST to the normal decision API returned HTTP 403. |
| Proof verification | PASS for the allowed synthetic record. The deployed verifier returned `verified` for commitment `d906487b...57059f`; values are read-only. |
| Stellar evidence | Historical Testnet transaction `cf0002c6c95750465a7dd4510181cde201d55f2eee2868aeb70cc60474a9bf00` remains independently verified at ledger `6402452`. The hosted demo has zero confirmed anchors and claims no new transaction. |
| Video / other links | None submitted; optional. |

## E. Hackathon requirement verification

| Requirement | Status | Evidence |
|---|---|---|
| Correct event / track | VERIFIED COMPLIANT | Live submission is attached to Stellar Hacks: Full Orbit; track is Default Track. |
| Public open-source repository | VERIFIED COMPLIANT | GitHub repository is public and contains README, source, contracts, migrations and setup guidance. |
| Something running on Stellar | VERIFIED COMPLIANT | Submitted Soroban contract and successful Testnet transaction resolve on StellarExpert; this is separate from the hosted demo's pending outbox. |
| Clear run instructions | VERIFIED | README and `docs/PUBLIC_SETUP.md` document prerequisites, PostgreSQL roles, migrations, Auth0 values, startup, tests, demo boundaries, proof verification and expected results. Protected workspace still needs a judge-owned Auth0 application. |
| Demo URL | VERIFIED COMPLIANT | Railway URL is live, verified and now visible on the public DoraHacks submission. |
| Video | NOT APPLICABLE / optional | No video was submitted. |
| Submission-period and personal eligibility | NOT INDEPENDENTLY VERIFIABLE | Organizer-side eligibility and scoring decisions were not accessible. |

## F. Corrections made

| Original | Replacement | Reason / evidence |
|---|---|---|
| No submitted demo URL | `https://axiom-financial-black-box-production.up.railway.app/demo` | Verified live Railway deployment, Chrome-rendered public demo and successful DoraHacks save. |
| Category unconfirmed | `AI` saved in the edit form | Single-choice control showed AI selected and the build saved successfully; do not choose Crypto/Web3 as a substitute. |

No irreversible DoraHacks control was used. No submission was deleted, withdrawn, duplicated or reset.

## G. Remaining problems

### Critical

- None found in the inspected public text, repository link or historical Stellar evidence.

### High

- None for the hackathon evaluation path. The preserved Testnet transaction is independently queryable; no new cloud anchor is claimed.
- The last directly observed Railway revision is `c3e532b`; it does not match the verified application source snapshot `a86c83b` or the documentation-only closeout commit `36701e9`. The live endpoint is reachable, but its public response exposes no deployment SHA; the preview is supplemental and may lag the repository.

### Medium

- No standalone worker service; outbox processing remains route-triggered by the protected process endpoint. This is documented behavior, not an unresolved deployment blocker.
- Full clean-session Auth0 login/logout, MFA, recovery, CSRF and failure-path testing remain unverified.
- Hosted evidence arrays are empty for the two synthetic decisions; the report does not claim evidence references that were not present.
- Full hosted tablet/mobile and WCAG acceptance remains open.

### Low

- Default DoraHacks logo and `Default Track` reduce presentation clarity.
- No optional demo video was submitted.

### Unverified

- Organizer-side eligibility, author provenance acceptance and submission-window scoring.

## H. Final judge-readiness verdict

The project is **READY FOR HACKATHON EVALUATION** through the public repository, clear local run instructions, preserved Testnet evidence and the supplemental synthetic demo. Local protected workflows require judge-supplied PostgreSQL and Auth0 configuration; the repository publishes no credentials and provides no authentication bypass. The outbox is durable and tested but route-triggered, and the Railway preview reports a queued synthetic outbox with zero confirmed anchors. Production deployment readiness, standalone scheduling and full operational acceptance remain deferred and are not grounds to mark the hackathon submission not ready.
