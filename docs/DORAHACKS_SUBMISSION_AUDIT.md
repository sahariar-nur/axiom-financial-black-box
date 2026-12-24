# AXIOM DoraHacks Submission Audit

**Audit date:** 2026-12-24
**Submission:** <https://dorahacks.io/build/56264>
**Repository:** <https://github.com/sahariar-nur/axiom-financial-black-box>
**Hackathon:** Stellar Hacks: Full Orbit / The 2026 Year in Review Hackathon

## A. Overall result

**NOT READY — technical acceptance gaps remain**

The AXIOM application now has a verified public HTTPS synthetic demo deployed from the current GitHub `main` branch. The normal protected website remains Auth0-backed. The verified demo URL is now saved in DoraHacks and the category picker showed `AI` selected. No final submit, publish, withdraw or reset control was used. Production-security acceptance, full clean-session authentication, worker deployment and responsive acceptance remain documented limitations.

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
| Clear run instructions | VERIFIED WITH LIMITATION | README documents local setup; public `/demo` removes local installation for read-only judging. Protected workspace still needs Auth0. |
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


- No new cloud Stellar anchor is configured; the hosted outbox remains `queued` and confirmed anchors remain `0`.\n- Railway has not yet been observed deploying the later GitHub `main` commit `01e7537`; the verified public demo remains on active image `c3e532b`.

### Medium

- No standalone worker service; outbox processing remains route-triggered.
- Full clean-session Auth0 login/logout, MFA, recovery, CSRF and failure-path testing remain unverified.
- Hosted evidence arrays are empty for the two synthetic decisions; the report does not claim evidence references that were not present.
- Full hosted tablet/mobile and WCAG acceptance remains open.

### Low

- Default DoraHacks logo and `Default Track` reduce presentation clarity.
- No optional demo video was submitted.

### Unverified

- Organizer-side eligibility, author provenance acceptance and submission-window scoring.

## H. Final judge-readiness verdict

The project is judge-accessible through the verified public synthetic demo and the repository. The saved DoraHacks URL and AI category are verified. The truthful verdict remains **NOT READY — technical acceptance gaps remain** because the outbox worker/anchor path, clean-session authentication coverage and production-security acceptance are incomplete. The public demo is a read-only synthetic view of the real application and must not be described as payment execution, a new Stellar anchor, or production-security acceptance.
