# AXIOM DoraHacks Submission Audit

**Audit date:** 2026-12-24
**Submission:** https://dorahacks.io/build/56264
**Repository:** https://github.com/sahariar-nur/axiom-financial-black-box
**Hackathon:** Stellar Hacks: Full Orbit / The 2026 Year in Review Hackathon
**Method:** Read-only inspection of the live public submission and its edit/management views in the existing Microsoft Edge session, direct opening of submitted external links, comparison with the local workspace documentation/source, and a follow-up deployment/account check on 2026-12-24. No submission edit was saved, no source was changed, and no final Submit/Publish/Withdraw control was used.

## A. Overall result

# NOT READY — important judge-readiness issues remain

The submission is substantially truthful and professionally written. The public page correctly explains AXIOM as a browser-based governance/evidence platform and repeatedly states that authorization is not payment execution. The public GitHub repository is accessible and contains the source, README, contracts, docs, setup instructions, and Testnet evidence. The submitted Stellar contract and transaction links resolve and show matching Testnet activity.

A confident GO decision is blocked by:

1. **No public demo URL is submitted.** The edit form contains only the GitHub link. A Railway project and isolated Postgres service now exist, and Auth0 production callback/logout/origin values are configured. The public Railway landing URL is reachable and `/auth/profile` returned a live session profile, but the active deployment is still commit `36fb77c`; the current GitHub `main` (`1a116cd`) has not been picked up because Railway reports no repositories in its GitHub source editor. The application has no anonymous demo route, so the URL cannot be claimed until the current image, migrations, synthetic workspace and protected read-only journey pass fresh-browser verification.
2. **Category/tag state is not confirmed as AI.** The edit modal's single-choice category controls showed no selected option, and the public page displays no category/tag. AI is the semantically correct primary category, but the saved state is blank in the inspected form. I did not change it because blank is a missing optional field, not demonstrably an incorrect selection, and no official category definition was exposed.
3. **The public listing uses the default logo.** This is optional and not an eligibility failure, but it is less polished and makes the project less visually identifiable.
4. **The repository and local records previously contained status-history inconsistencies.** The authoritative matrix in `docs/MASTER_PROJECT_AUDIT.md` now classifies current evidence and marks older checkpoints as historical. The documentation change itself is local until it is pushed to GitHub.
5. **Live authenticated product access is not judge-accessible from the submission alone.** The official requirements allow clone/run instructions, but the documented setup is materially heavier than a one-command demo because Auth0 and PostgreSQL must be supplied.

No DoraHacks correction was made because no public URL was available to verify, and the inspected Edge session is no longer available for a safe edit. No category or other saved value was changed.

## B. Full submission checklist

| Field / section | Live value or state | Result |
|---|---|---|
| Public URL | `https://dorahacks.io/build/56264` | **Verified accessible** in Edge. |
| Project title | `AXIOM — Financial Black Box for AI` | **Correct and consistent** with README and repository. |
| Short tagline | `Verifiable governance and evidence for AI-agent financial decisions, combining human authorization, cryptographic commitments, and Stellar Soroban.` | **Correct and professional.** |
| Main description | Problem, solution, workflow, human approval gate, Testnet contracts, technology, verification, limitations, source/setup | **Mostly correct and complete.** It communicates Problem → Solution → How it works → accountability → cryptographic verification → Stellar/Soroban. |
| Payment boundary | Explicitly says AXIOM does not execute payments, transfer tokens, or custody funds; authorization is not payment | **Correct and strong.** This matches `CODEX_RULES.md` and README. |
| AI reasoning boundary | Explicitly says AXIOM does not prove model reasoning is true | **Correct.** |
| Workflow claims | Agent request, policy evaluation, human review, authorization, salted commitment, Stellar anchor, independent verification | **Supported by current source/docs**, with the caveat that authenticated website access is operator-configured. |
| Human approval gate | SUBMIT → REVIEW → ALLOW and SUBMIT → REVIEW → REJECT; synthetic roles | **Externally verified** on the submitted contract page. |
| Commitment anchor | Contract ID and confirmed transaction link | **Externally verified**; transaction is `Successful`, ledger `6402452`, and invokes `anchor(...)` on the listed contract. |
| Technology list | Next.js/TypeScript, PostgreSQL/RLS, Rust/Soroban, Stellar Testnet, SHA-256, independent verification, shared rate limiting | **Consistent with current implementation and public README.** |
| Test claims | 161 application tests, 5 Soroban tests, lint/typecheck/build/audit/CI/clone claims | **Verified in this closeout:** `npm test` 161/161, lint, typecheck and production build passed; `cargo test --workspace --locked` passed 5/5. No hosted deployment test exists. |
| Repository link | `https://github.com/sahariar-nur/axiom-financial-black-box` | **Verified public and correct.** |
| Demo URL | None | **Missing.** No public judge-facing demo was submitted. |
| Video link | None | **Optional under official requirements; appropriately absent if no approved video exists.** |
| Logo | Default DoraHacks logo selected; public project image is generic gray/default | **Optional but could be improved.** |
| Cover image | No project-specific cover visible; hackathon banner is separate | **Optional / not independently exposed as a project field.** |
| Team | Public page shows Members: 1; team description in edit form is `solo` | **Correct if the project is solo.** |
| Attribution | Public account `@sahariar_nur`; edit form contains Telegram/WhatsApp contact entries | **Attribution verified.** Contact details are not displayed in the public description inspected. |
| GitHub link type | Edit form identifies it as GitHub Repo | **Correct.** |
| Other links | No public website, video, X, LinkedIn, or other project link visible | **Optional and blank.** |
| Tags/category button | Edit form opens `Set Tags` with Crypto / Web3, Quantum Computing, Space, AI, Robotics, Biotechnology, Other | **Single-choice behavior is indicated by radio controls.** |
| Current category selection | All radio controls appeared unselected in the inspected modal; no category/tag appeared publicly | **Missing / unconfirmed.** |
| Model Type | No such field exposed in the inspected edit form | **Not present / not independently verifiable.** |
| Framework | No separate metadata field exposed; framework appears only in prose (`Next.js App Router and TypeScript`) | **Correct in prose; no separate saved field.** |
| Infrastructure | No separate metadata field exposed; PostgreSQL, Auth0, and Stellar Testnet appear in prose | **Correct in prose; no separate saved field.** |
| Technique | No separate metadata field exposed; commitments, RLS, Soroban appear in prose | **Correct in prose; no separate saved field.** |
| Hackathon association | Event management panel lists AXIOM under `Stellar Hacks: Full Orbit`; track field is `Default Track` | **Association verified. Specific track is not informative beyond Default Track.** |
| Submission status | Event page shows `Manage Submission` and `Unregister`; project is attached to the event | **Submitted/managed state verified.** |
| Milestones | Public tab exists but no milestone content was exposed in the inspected detail page | **Not independently verified / likely optional.** |
| Accessibility | Semantic headings/lists and readable public layout were exposed by Edge accessibility tree; no dedicated WCAG audit performed | **Partially verified; full accessibility acceptance remains unverified.** |
| Page completeness | Entire public DOM/accessibility content included footer and final section; no lower content was omitted | **Top-to-bottom public inspection completed.** |

## C. Category decision

**AI is the correct primary category on substance.** AXIOM's primary purpose is accountability and governance for AI-agent financial decisions. Stellar/Soroban is the verification and anchoring mechanism, not the product's main user problem. The hackathon's published description is broad ("Anything on Stellar") and does not expose definitions that make Crypto / Web3 mandatory for a project using Soroban.

The inspected edit form presented the choices as radio controls, so the interface is single-choice. The inspected saved form showed no selected option, and the public page showed no category/tag. The original reported `AI` selection could not be confirmed in the current saved state.

**Final selection observed:** no category selected.
**Correction:** none applied. Selecting AI remains the evidence-supported correction, but it requires the DoraHacks edit session and was not saved because the current Edge session is unavailable in this closeout. Saving must be done without triggering a reset or final submission.

## D. External link verification

| Link | Result |
|---|---|
| GitHub repository | **PASS.** Public repository opened in Edge as `sahariar-nur/axiom-financial-black-box`, with `Public`, `main`, source folders, contracts, migrations, docs, `.env.example`, README, and 21 commits visible. The closeout documentation commit is now public at `58e63773b21c507afe5c117052d1dc559039fb6d45f307258a43925ffb3d7b6b`. |
| Human approval contract | **PASS.** StellarExpert Testnet page resolved. It showed a WASM contract, hash prefix matching the documented `2d805c8d...96499e92`, deployment, and both synthetic ALLOW/REJECT flow transactions. |
| Commitment anchor contract | **PASS.** StellarExpert Testnet page resolved. It showed the listed WASM contract and an `anchor(..., 1u32)` invocation. |
| Commitment anchor transaction | **PASS.** StellarExpert showed transaction `cf0002...a9bf00` as `Successful`, ledger `6402452`, and invocation of the listed contract's `anchor` function. |
| Demo URL | **Not submitted.** |
| Video URL | **Not submitted; optional.** |
| Other project links | **None submitted publicly.** |

## E. Hackathon requirement verification

The live hackathon detail page states:

1. **Open-source repository required:** **VERIFIED COMPLIANT.** The GitHub repository is public and has a clear README with what AXIOM does, who it is for, setup steps, environment-variable guidance, and run commands.
2. **Something that runs on Stellar Testnet or Mainnet:** **VERIFIED COMPLIANT.** Submitted contract IDs and a transaction hash resolve on StellarExpert; the transaction is successful and the contract invocation is visible.
3. **Clear run instructions:** **VERIFIED WITH LIMITATION.** README supplies clone, `npm ci`, `.env.local`, database migration, and `npm run dev`. The authenticated platform requires operator-supplied PostgreSQL/Auth0 configuration; no credentials-free demo is provided.
4. **Demo video:** **NOT APPLICABLE / optional.** No video is submitted.
5. **Hackathon/track association:** **VERIFIED.** Event management lists the build under Stellar Hacks: Full Orbit, with `Default Track`.
6. **Only work during submission period is scored:** **NOT INDEPENDENTLY VERIFIED.** Repository documentation discusses provenance and dates, but organizer-side eligibility and scoring determination remain outside this audit.
7. **Individual legal/payment eligibility:** **NOT INDEPENDENTLY VERIFIABLE.** No organizer contact was made and no personal eligibility determination was attempted.

## F. Corrections made

**None.** The local documentation reconciliation is not a DoraHacks metadata correction. The category and demo URL remain unchanged on the live submission.

I opened the edit interface, category modal, and event management panel, then exited without saving. No category, tag, description, link, logo, team, track, or submission status was changed.

## G. Remaining problems

### Critical

- None found in the public text or submitted Stellar links.

### High

- No judge-ready demo URL. Railway hosting exists, but the source refresh, hosted migrations, synthetic workspace and protected read-only journey are still blocked.
- Category state is blank/unconfirmed despite the requested AI classification.

### Medium

- Default generic logo reduces professional presentation.
- Current and historical repository documents contain conflicting status language. `docs/MASTER_PROJECT_AUDIT.md` has older text saying independent verification/live Stellar evidence were absent, while later sections and `docs/FINAL_JUDGE_READINESS_REPORT.md` record those capabilities as complete with evidence.
- No separate public video or visual walkthrough is available, even though a video is optional.

### Low

- Public page has no visible project tags.
- Event management displays `Default Track`, which is not judge-informative.
- Full responsive/accessibility acceptance and a public authenticated journey remain unverified from the submission.

### Unverified

- Organizer-side eligibility, authorship/provenance acceptance, and whether all scored work falls within the official submission window.
- A judge's ability to complete the authenticated setup from a clean machine without owner assistance.
- Public page rendering at all target mobile widths and non-Chromium browsers.

## H. Final judge-readiness verdict

The submission is **truthful and technically credible**, with unusually strong direct Testnet evidence and clear payment-boundary language. It is not yet a confident GO for evaluation because the public submission does not provide a demo URL, the current saved category is not confirmed as AI, and the authenticated run requires substantial judge-supplied infrastructure.

The minimum owner actions before calling it ready are:

1. In an authorized DoraHacks edit session, confirm the single-choice category is AI and save it only if the edit flow preserves the submission.
2. Authorize Railway GitHub App access to `sahariar-nur/axiom-financial-black-box`, then verify a deployment from current `main`, migrations, synthetic data, protected read-only access and fresh-browser behavior before updating this submission.
3. Push the reconciled documentation and verify the public GitHub HEAD.
4. Consider replacing the default project logo.



