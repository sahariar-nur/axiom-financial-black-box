# Testing and Verification

> **Current-status pointer — 2026-12-24.** This file retains dated test runs. The latest current evidence is summarized in [`MASTER_PROJECT_AUDIT.md`](MASTER_PROJECT_AUDIT.md). Older test counts and pre-V2 “unverified” statements remain historical. Railway/Auth0 provider configuration and the active deployment were verified on 2026-12-24. Hosted migrations, the isolated synthetic workspace, the public demo and the read-only proof-verifier path are verified within the documented scope; clean-session and production-security acceptance remain open.

## 2026-12-22 — Auth0 protected runtime preparation

- Windows PowerShell 5.1 Credential Manager helper self-test ran twice; both runs returned `CREDENTIAL_HELPER_AND_NPM_CWD_SELF_TESTS_OK`. This exercised synthetic protected credential write/read, UTF-16 terminator decoding, malformed-size rejection, unavailable credential handling, generated 64-hex session-secret shape, project-root npm execution, and child exit-code propagation. It did not read or write any real Auth0 or PostgreSQL credential.
- `npm test`: 144/144 passed; lint, typecheck, production build, and `npm ls --depth=0` passed; `npm audit` found zero vulnerabilities.
- Auth0 dashboard settings were saved as recorded in `AUTH0_SETUP.md`. The application client secret remains unstored and was not exposed. No real OIDC callback, session, logout, protected API, or role mapping was tested.
- The latest PostgreSQL pass result is user-reported; no database provisioning or verification was rerun in this Auth0 task.
## Current Phase 7 verification summary

The current implementation has **104/104 local application tests passing**, plus lint, typecheck, production build, dependency listing, and npm audit with 0 known vulnerabilities. Rust contract tests are **2/2 passing** and the optimized Wasm artifact is recorded separately. Real PostgreSQL 18.7 verification of migrations 0001–0008 is recorded in `POSTGRES_REAL_SERVER_VERIFICATION.md`. Historical Phase 5–8 entries retain their original checkpoint evidence and wording. Live Auth0 provider session configuration is verified at `/auth/profile`; hosted protected workflow, complete browser acceptance and production security acceptance remain open. Existing Stellar and proof evidence are recorded separately.

## 2026-12-18 — Phase 6 secure agent authentication and policy integrity

### Implementation

- Added migration `0006_agent_authentication_policy_integrity.sql` without modifying migrations 0001–0005. It adds Admin-managed `agent_credentials`, salted scrypt verifier storage, bounded expiry/revocation, agent/human submitter and evidence attribution, agent-scoped RLS, credential audit actions, policy criteria validation, and sequential policy version enforcement.
- Added `POST /api/v1/agent/decisions`. The route accepts a bearer token plus bounded request fields but no trusted workspace or agent ID. Credential resolution occurs server-side inside the transaction, locks the credential against concurrent revocation, checks constant-time scrypt verification, expiry, revocation, and active agent status, then records `submission_source = 'agent'` and appends submission history atomically.
- Added Admin-only credential list/issue/revoke/rotate endpoints and agent-detail website controls. The one-time token is returned only in the issuance response; it is not stored, logged, or placed in audit/history payloads. Human and agent submissions remain distinct.

### Local tests and exact checks

- `npm test`: **PASS**, 76/76. Coverage includes valid/invalid credential hashing, fresh salts, constant-time verification path, expiry/revocation, bounded failed-attempt lockout, Admin-only lifecycle, missing/bearer authentication, client agent-identity spoof rejection, policy criteria and version validation, paused/archived and tenant RLS paths, agent attribution, history, and existing Phase 3–5 suites.
- `npm run lint`: **PASS**.
- `npm run typecheck`: **PASS**.
- `npm run build`: **PASS**, Next.js 16.5.3. Generated `/api/v1/agent/decisions`, credential lifecycle routes, and existing website routes.
- `npm ls --depth=0`: **PASS**; no dependency added for Phase 6.
- `npm audit`: **PASS**, 0 known vulnerabilities reported at run time.

### Security boundaries and limitations

- **Locally verified:** credential secrets are never stored plaintext; scrypt hashes use fresh salts; verification uses `timingSafeEqual`; credential identity derives workspace and agent server-side; revoked/expired/paused/archived credentials fail; rotation revokes the old credential; Admin-only lifecycle and Auditor/Operator denial; agent/human attribution; policy criteria and version sequence database checks; forced RLS and transactional history.
- **Not real PostgreSQL evidence:** migration 0006 and integrated migrations 0003–0006 were tested only with PGlite. No real-server migration or grant/RLS verification is claimed.
- **Not live authentication evidence:** Auth0 OIDC, real sessions/callbacks, CSRF/session testing, and protected APIs with real authentication remain deferred.
- **Not browser evidence:** no browser review was performed because the existing browser permission restriction was not bypassed. Responsive credential-management UI, keyboard behavior, and rendered states remain open.
- **Remaining operational risk:** the credential row has a bounded five-failure/ five-minute lockout, but broader distributed rate limiting, production secret custody, monitoring, and incident response remain open. Agent credentials do not enable payments.
- Phase 7 now implements the local salted commitment and crash-safe outbox foundation. Stellar Testnet anchoring, independent proof bundles, and live cryptographic anchoring remain unimplemented mandatory project-wide requirements. No live cryptographic anchoring is claimed.

## 2026-12-18 — Phase 5 final implementation acceptance review

### Independent review result

**Recommendation: accept Phase 5 for the locally verifiable foundation scope; do not treat it as production-security acceptance or full MVP acceptance.** Source and local database/handler review found no externally reachable lifecycle, role, tenant, authorization-actor, evidence-fetch, or history-mutation bypass.

The supported workflow is: authenticated Admin/Operator submits a request for an active same-workspace registered agent; the request begins `submitted`; Admin/Operator evaluation pins the active immutable policy version and records exact comparisons/reason codes; only `human_review_required` can move to `authorized` or `human_rejected`; only an Operator can make that human decision. The database trigger rejects fabricated outcomes, stale policy versions, invalid transitions, conflicting authorization, and post-evaluation fact changes. Unevaluated, denied, rejected, and pending records are not represented as authorized.

### Findings

- **Medium hardening recommendation — policy criteria are not fully schema-constrained in migration 0005.** `spending_policy_versions.criteria` is constrained to JSON objects, while the HTTP `validPolicy` validator enforces numeric strings, threshold ordering, currency/category allowlists, uniqueness, and exact keys. The runtime API path therefore rejects malformed policy input, and no user-facing bypass was found. A future migration should duplicate the criteria schema in a database trigger or normalized columns before relying on the database as an independent policy-integrity boundary. Real PostgreSQL behavior is unverified.
- **Documented product limitation — no agent authentication.** Requests can only be submitted by an authenticated human Admin or Operator. The selected registered `agent_id` supplies workspace-scoped attribution and active-agent validation; it does not prove that the agent submitted the request, and a permitted human can submit on behalf of any active agent in that workspace. The MVP specification calls for scoped agent API credentials and agent-only API submission. This is intentionally deferred and should be implemented in a separately approved phase; it limits full MVP acceptance but does not block this human-submitted ledger foundation.
- No defect was found in policy-version pinning, exact integer comparison, lock ordering between policy writes/evaluation, authorization actor derivation, revoked-membership checks, cross-tenant RLS, evidence URL rejection/no-fetch behavior, event rollback, append-only application grants, or idempotency conflict handling.

### Exact verification run

- `npm test`: **PASS**, 68/68. This is PGlite plus injected-handler/unit evidence, not real PostgreSQL evidence.
- `npm run lint`: **PASS**.
- `npm run typecheck`: **PASS**.
- `npm run build`: **PASS**, Next.js 16.5.3; decision/policy API and website routes generated.
- `npm ls --depth=0`: **PASS**, direct dependency tree resolved.
- `npm audit`: **PASS**, 0 known vulnerabilities reported at run time; this is only a package advisory scan.

### Evidence boundaries

- Real PostgreSQL verification of migrations 0003, 0004, and 0005: **DEFERRED / UNVERIFIED**. The user explicitly preserved this final security-review requirement. No PGlite result is reported as PostgreSQL server evidence.
- Live Auth0 OIDC, real session/callback behavior, CSRF/session security, and protected API testing with real authentication: **DEFERRED / UNVERIFIED**.
- Browser review: **NOT PERFORMED**. The existing local-origin browser permission restriction was not bypassed. Responsive rendering, keyboard traversal, and rendered state behavior remain open; no Liquid Glass redesign was performed.
- At the Phase 5 review checkpoint, salted commitments, live Stellar Testnet verification, independent proof-bundle verification, and crash-safe outbox recovery were **NOT IMPLEMENTED**. Phase 7 later added the local commitment/outbox foundation; live chain verification and cryptographic anchoring remain incomplete. Decision history is not cryptographically anchored.

## 2026-12-18 — Phase 5 financial decision ledger foundation

### Implementation and local verification

- Added migration `0005_decision_ledger.sql`. The migration runner discovers numbered migrations in lexical order and checks their stored SHA-256 before skipping an already-applied file. Migration 0005 has **not** been applied to or verified against real PostgreSQL.
- Added policy versioning/evaluation, request and private evidence repositories, idempotent submission, same-origin API handlers, role authorization, and responsive request/policy pages. The submitter is the authenticated workspace user; there is no agent credential or agent-authenticated submission path.
- PGlite tests exercise role and tenant RLS, immutable policy versions and request facts, DB-side evaluation checks, decision lifecycle/history, append-only event grants, idempotency transaction rules, and rollback if the event append fails. Handler tests exercise unauthenticated/foreign workspace denial, role separation, spoofed/invalid/oversized input and evidence URL rejection.
- One initial test fixture attempted to insert an idempotency row in a later transaction than its decision request; the RLS policy correctly rejected it. The fixture was corrected to test request and idempotency insertion atomically. No application code change was needed for that test failure.

### Checks and results

- `npm test`: **PASS**, 68/68.
- `npm run lint`: **PASS**.
- `npm run typecheck`: **PASS**.
- `npm run build`: **PASS**, Next.js 16.5.3. Generated the policy, decision list/create/detail pages and decision/policy API routes.
- `npm ls --depth=0`: **PASS**, direct dependency tree resolved; no dependency added for Phase 5.
- `npm audit`: **PASS**, 0 known vulnerabilities reported at check time; this is not a security audit.

### Limits and deferred checks

- Real PostgreSQL verification of migrations 0003, 0004, and 0005 remains **UNVERIFIED**. The user explicitly deferred 0003/0004 to the final security review; migration 0005 also requires real-server verification. PGlite is local evidence only.
- Live Auth0 OIDC, real session/callback, full CSRF/session security, and protected API review against real authentication remain **UNVERIFIED**. Phase 3 remains **INCOMPLETE**.
- No manual browser review was performed for this phase. Rendered loading/empty/success/error states, responsive layouts, and keyboard accessibility remain unverified; Phase 2 browser visual/accessibility acceptance remains open.
- No payment execution, agent credentials, daily-cap reservation, cryptographic commitment, Stellar transaction/proof verification, or outbox recovery is implemented. The three D-032 requirements remain mandatory. Decision history is append-only at the application-role boundary but is not cryptographically anchored.

## 2026-12-18 — Phase 3 backend foundation

### Environment and implementation

- Read `CODEX_RULES.md` and the requested project/architecture/security documents. `docs/SECURITY_ARCHITECTURE.md` was missing and was created. Installed Next.js route-handler and environment-variable guidance was reviewed before implementation.
- Host and WSL Ubuntu checks found Node/npm but no `psql`, `pg_ctl`, Docker, or local PostgreSQL server. No global/system database was installed and no provider/account was created.
- Verified package identity/version/repository/license metadata against npm for `pg@8.23.1`, `@electric-sql/pglite@0.6.3`, `tsx@4.23.16`, and `@types/pg@8.23.1`. Installs used `--ignore-scripts`; PGlite/tsx/types are development dependencies, `pg` is runtime. No untrusted source was used.
- Implemented environment URL validation, bounded server-only pool, explicit transaction-local workspace context, a checksum/advisory-locked transactional migration runner, initial tenant/membership schema and RLS, and provider-neutral role permission boundaries. No OIDC session/provider, authenticated API, writes, or fake development login is implemented.
- PGlite is PostgreSQL compiled to WebAssembly and provides meaningful SQL/RLS tests, but it is not proof of actual server/provider behavior. `DATABASE_URL` and privileged `DATABASE_MIGRATION_URL` are placeholders only; migration runner was not connected to a server.

### Checks and results

- `npm test`: **PASS**, 7 tests. Covers PostgreSQL URL validation, unauthenticated denial, Auditor read-only permissions, two-tenant RLS selection, missing-context default denial, and role/table ownership attributes in PGlite.
- `npm run lint`: **PASS**.
- `npm run typecheck`: initially failed on PGlite `unknown` result typing and an overly narrow `ProcessEnv` argument. Added explicit test result types and changed the parser input to a read-only string map; rerun **PASS**.
- `npm run build`: **PASS**, Next.js 16.5.3 generated the three browser routes and `/_not-found`.
- `npm ls --depth=0`: **PASS**; pinned direct dependencies resolve.
- `npm audit`: **PASS**, 0 known vulnerabilities at check time. This is a package advisory scan, not a security audit.
- No live PostgreSQL connectivity, production role grants, migration runner against a server, network failure, or rollback/restore test was possible. These are **UNVERIFIED**. Browser visual/accessibility checks also remain unverified from Phase 2.

### Security and completion limits

- RLS tests run against PGlite with superuser seeding then `SET ROLE axiom_app`; they verify policy behavior and that the protected table owner is `axiom_owner`. They do not prove the eventual connection login's grants, hosted PostgreSQL compatibility, TLS, pooling proxy behavior, or runtime operations.
- OIDC provider/session, CSRF, cookies, MFA, authenticated route integration, audit event persistence, backup recovery, rate limiting, and D-032 commitment/proof/outbox implementations remain unfinished. Phase 3 is **in progress**, not complete. No payment, provider, deployment, or Stellar transaction occurred.

## 2026-12-18 — Phase 3 security gap closure

### Inspection and implementation

- Re-read `CODEX_RULES.md`, README, status, roadmap, architecture, data model, security architecture, threat model, decision register, security checklist, trust checklist, and prior verification history. Reviewed the actual migration, pool, environment validation, migration runner, RLS tests, authorization helpers, and all `src/app` routes.
- Source inventory found no API Route Handlers (`src/app/api/**/route.ts`). There is no current API path to exercise or report as bypassing auth, and no production login/session is present.
- Added `src/server/auth/request-authorization.ts`, a server-only deny-by-default boundary. It rejects absent/throwing verifier, malformed identity (including non-HTTPS issuer), invalid workspace UUID, absent/erroring membership lookup, and unknown/insufficient role. It obtains role from server-side active-membership lookup; a caller-supplied workspace identifier cannot skip this check.
- Added five mocked boundary tests. They establish behavior of the authorization function only; they do not establish actual OIDC validation, cookie/session security, HTTP route enforcement, CSRF, or provider integration.
- Added `server-only@0.0.1`, the exact marker package recommended in the installed Next.js 16 documentation. Checked npm package name/version/description and the Next docs; install from npm reported 0 vulnerabilities. npm emitted a warning that existing `esbuild@0.28.2` install script is not approved under npm's script policy. No install script approval was granted or needed for passing tests/build.
- Updated test runner to `node --conditions=react-server --import tsx --test ...` because `server-only` intentionally throws in a normal Node/default client condition. The first test run exposed that condition mismatch; the official package export map and installed Next docs showed the `react-server` condition is the correct server test context. The corrected runner passed.

### Actual checks

- `npm test`: **PASS**, 12/12 — 5 mocked request authorization tests plus 7 existing PGlite/environment/role tests.
- `npm run lint`: **PASS**.
- `npm run typecheck`: **PASS**.
- `npm run build`: **PASS**, Next.js 16.5.3; `/`, `/dashboard`, `/design-system`, and `/_not-found` built. No API routes exist.
- `npm ls --depth=0`: **PASS**, direct dependency tree resolved including `server-only@0.0.1`.
- `npm audit`: **PASS**, 0 known vulnerabilities reported at check time. This checks dependency advisories only.
- The first new `npm test` run failed because the package was absent, then because the marker package's default export intentionally throws outside server condition. Both causes were verified from output/package exports; adding the documented package and server test condition corrected the run, and all checks above were rerun successfully.

### Real PostgreSQL environment and unrun matrix

- Windows command/service/program checks and WSL package/tool checks found no PostgreSQL server, service, client (`psql`/`pg_ctl`), Docker, or compatible local test environment. No installer was run and no credentials were created.
- Official source research: PostgreSQL.org Windows download page links to EDB's interactive installer; it bundles server and pgAdmin, and StackBuilder is optional. PostgreSQL 19 is released but is not listed in the official Windows installer version table; PostgreSQL 18.7 is the newest currently supported minor listed there. Recommendation D-038 is PostgreSQL 18 via this official link, local-only/synthetic data. System installation requires user approval.
- **Not run; must use real PostgreSQL, never label PGlite as evidence:** fresh database; migration application/checksum drift; advisory lock; failed migration rollback/recovery; actual grants; runtime login's role memberships/NOINHERIT/NOSUPERUSER/NOBYPASSRLS; table owner and FORCE RLS; cross-tenant read and attempted writes; missing context; transaction-local setting cleanup after commit/rollback and connection reuse; active/revoked membership; Auditor writes denied.

### Authentication provider comparison and decision state

- Researched official Auth0, WorkOS, Auth.js, and Keycloak materials. D-037 recommends **Auth0 + the official Next.js App Router SDK**, Proposed only. Rationale: managed OIDC/hosted login, website-specific server SDK and cookie-backed session model, MFA/recovery facilities, and lower operational burden than self-hosted identity. Current Auth0 pricing advertises a free plan up to 25,000 MAU; terms, tier feature limits, data region, retention and processing agreement still require review and may change.
- WorkOS AuthKit offers a dedicated App Router SDK, TOTP MFA/passkeys and sealed-state/PKCE flow; its current docs say production requires billing information even while under its advertised free MAU quota, and the backend receives no built-in claim proving that each session completed MFA. Vendor materials state US hosting/replicated backups, which creates a data-transfer/legal decision.
- Keycloak is an OIDC-capable self-hosted alternative with OTP/WebAuthn and session controls, avoiding per-MAU SaaS charges but transferring patching, availability, DB, backups, email and account-recovery duties to AXIOM. Auth.js is an integration library, not an identity provider and does not itself provide MFA/account recovery.
- No account, provider app/client, integration, credentials, or user data was created/transmitted. **Mocked auth tests are separate from provider integration; actual OIDC remains unverified.** User approval is required for provider direction, and separate explicit authorization is required before creating/connect an external provider account.

### Remaining security and phase status

- No live sessions/cookies, HttpOnly/Secure/SameSite, expiry/revocation, CSRF/origin, callback state/nonce, redirect allowlist, MFA, or session invalidation exists yet. These cannot be implemented truthfully before provider/library selection; no fake login was added.
- No PostgreSQL install approval or identity-provider decision has been granted. Phase 3 is **not complete**. Phase 2 visual browser acceptance remains **open/deferred** by the user's explicit workflow change; it does not block Phase 3. Final Liquid Glass work remains deferred until final UI/UX.
- D-012, D-032, payment boundary, and the three mandatory cryptographic/proof/outbox acceptance conditions remain intact. No provider, deployment, payment, real financial record, or Stellar transaction occurred.
- Final documentation consistency pass: **PASS** — 16 project/generated Markdown files discovered; all 13 required project documents exist; all 38 decision rows have a valid status; D-012 appears once and is unchanged; all local Markdown links resolve. Historical Phase 2 text that previously said Phase 3 was gated is explicitly marked superseded by the later user authorization. No source, dependency, or decision condition was deleted.

## 2026-12-18 — User-directed premium light-silver revision

### Scope and implementation review

- Reviewed all four images supplied with this request as visual references: neutral silver lighting/orbital optics, frosted navigation over clearer content, and a light workspace. They are not screenshots of a verified running AXIOM build; no reference image, embedded logo, or text was imported.
- Updated the website's global light-silver presentation and the landing, dashboard, and design-system surface styles. White `#FFFFFF` is an approved neutral canvas; all six Steel Grey hex values remain in source. Text roles on light surfaces use dark graphite/steel; pale silver `#9CA3AF` is decorative only. No unrelated accent hue or dependency was added.
- Source review found that the old, more-specific scroll-state selector could restore a dark navigation surface. Added a matching light rule after it. Static contrast calculation also found the first 32% steel field border modeled at `1.67:1`; form boundaries now use solid `#4B5563`, selected navigation and secondary button edges use stronger steel, and focus retains a dark outline.
- Confirmed source rules still include three orbit timings/directions (62s, 79s reverse, 101s), observer/visibility gating, reduced-motion disabling, reveal fallback, breakpoints at 1020/760/480px, and explicit no-backdrop-filter fills. This is code inspection, not proof of rendered animation, reflow, focus, contrast, or performance.
- D-033 records the approved presentation change. D-012 and D-032 were not edited; the website-only boundary, mandatory security conditions, architecture, trust requirements, and Phase 2 scope remain unchanged.

### Commands and results after fixes

- `npm run lint`: **PASS** (exit 0).
- `npm run typecheck`: **PASS** (`tsc --noEmit`, exit 0).
- `npm run build`: **PASS** (Next.js 16.5.3/Turbopack; `/`, `/dashboard`, `/design-system`, and `/_not-found` generated).
- `npm ls --depth=0`: **PASS**; all pinned direct dependencies resolve.
- `npm audit`: **PASS**, registry reported 0 known vulnerabilities at check time. This is a dependency advisory result, not a full application security audit.
- `npm run`: confirmed no automated test script or test suite is configured; automated tests are **unavailable**, not passed.
- Static palette scan: **PASS**; website source contains exactly the six Steel Grey hex values plus approved `#FFFFFF`.
- Contrast calculations: **PASS for the modeled pairs** — `#0F1115` on `#FFFFFF` 18.90:1; `#2A2F36` on white 13.48:1; `#4B5563` on white 7.56:1 and on `#F3F4F6` 6.87:1; `#F3F4F6` on `#0F1115` 17.17:1. The strengthened `#4B5563` border at 68% over white models as `#858B95`, 3.43:1. This does not measure translucent browser composites, antialiasing, every component, or all visual states.
- Documentation consistency: **PASS** — 21 local Markdown links resolved; 33/33 decision rows have one of the approved status values; all 14 trust markers, six exact palette colors, approved white canvas, and D-033 were present. D-012 and D-032 wording was preserved.
- No package install, manifest/lockfile edit, cleanup, external account, service, backend, deployment, or blockchain action occurred. Required project dependencies and files remain in place.

### Browser review and acceptance

**Not performed.** The prior local-origin permission was declined. This pass did not start or open the local website and did not use another browser, automation route, or workaround. The four user-provided images are reference material, not live-page evidence. Rendered light appearance, orbit rotation/continuity, scrolled navigation, scroll reveals, desktop/tablet/mobile/320px overflow and clipping, touch targets, keyboard traversal, visible focus, reduced-motion behavior, and scroll performance remain **UNVERIFIED**.

The user must review the actual website in Chrome. From `D:\Project_AXIOM`, run `npm run dev` and open `http://localhost:3000`. Inspect `/`, `/dashboard`, and `/design-system` at 1440×900, 768×1024, 390×844, and 320px width. On the landing page, observe independent ring motion for at least 20 seconds, scroll through all sections, and check navigation readability, capsules, reflections, clipping, and horizontal overflow. Then test keyboard-only navigation/focus and enable the browser's reduced-motion preference; confirm the full content stays visible and the orbit stops. Capture browser/version, viewport, observations, and screenshots. **Phase 2 remains NOT ACCEPTED.** The earlier Phase 3 gate in this historical Phase 2 entry was superseded by the user's later explicit Phase 3 authorization; visual evidence remains open but is not a Phase 3 entry condition.

## 2026-12-18 — Signature orbit and scroll-motion engineering

### Research and design decisions

- Read the official Apple Liquid Glass overview, Human Interface Guidelines Materials, and WWDC25 “Meet Liquid Glass” session, plus MDN guidance for CSS animations, IntersectionObserver, and reduced motion. The key design choice is layered functional glass for navigation/controls, quieter standard surfaces for content, and readable foreground contrast. AXIOM's web effects are an original CSS approximation; they are not Apple's native material and do not physically distort page pixels.
- The user-marked static hero circle was replaced with a `SignatureOrbit` client component. Three elliptical CSS transform tracks use 62s clockwise, 79s reverse, and 101s clockwise cycles. A moving specular highlight and policy/audit capsules use their own slower alternating transforms. The rings are CSS-only; no animation dependency or requestAnimationFrame loop was added.
- IntersectionObserver sets the orbit active within a 120px viewport margin and pauses its existing animations when out of view. `visibilitychange` pauses it in hidden tabs. Keeping the animations attached and toggling play state preserves their progress across offscreen pauses instead of restarting a rotation.
- `MotionController` observes the four marked landing sections for one-time opacity/translate reveals and a top sentinel for the sticky navigation's stronger scrolled glass. It does not read scroll position in a recurring handler. If observation is unavailable, sections remain visible. Reduced-motion CSS disables orbit/reveal movement and exposes all content.
- Glass hierarchy keeps strong effects on the floating site navigation, controls, orbit, and capsules; content cards remain quieter standard graphite surfaces. CSS gradients, borders, layered highlights, perspective, and blur suggest lensing/refraction without claiming a browser-native optical effect.
- Reviewed source and responsive rules for the orbit, capsules, and section reveals. No local screenshot files were available for pixel comparison in the workspace. The user's prior local-origin browser permission was declined, so this task did not open the site or use another browser/workaround.

### Commands and outcomes

- `npm run lint`: **PASS** (ESLint exit 0).
- `npm run typecheck`: **PASS** (`tsc --noEmit`, exit 0).
- `npm run build`: **PASS** (Next.js 16.5.3/Turbopack; `/`, `/dashboard`, `/design-system`, and `/_not-found` generated).
- `npm ls --depth=0`: **PASS**, pinned direct dependency tree resolved; no dependency/manifest/lockfile changes.
- `npm run`: no automated test script or test suite is configured; tests are **unavailable**, not passed.
- CSS source inspection confirms three distinct durations/directions, initial paused play state, offscreen/visibility gating, reduced-motion overrides, reveal fallback, responsive orbit sizing, and the exact Steel Grey tokens. This does not prove the motion renders smoothly, avoids clipping, meets actual contrast targets, or performs well in a browser.
- The first final documentation assertion used the shorter phrase “Apple HIG Materials,” while the record spells out “Human Interface Guidelines Materials”; that assertion failed on wording only. Corrected the checker to the documented title and reran the structural assertions: **PASS**. No document defect was found.

### Required browser verification and acceptance

**Phase 2 remains NOT ACCEPTED.** No browser evidence was captured for that visual pass. In Chrome, run `npm run dev` from `D:\Project_AXIOM` and inspect `http://localhost:3000`, `/dashboard`, and `/design-system` at 1440×900, 768×1024, 390×844, and 320px width. On the landing page, check ring directions and relative speeds over at least 20 seconds, no visible reset when scrolling the orbit out of view and back, capsule motion, highlight sweep, section reveals, and the navigation's scrolled material/readability. Also inspect clipping/overlap/page overflow, keyboard/focus, reduced-motion (static orbit and immediately visible full content), and scroll performance. Record browser/version, viewport, observations, and screenshots. The former Phase 3 gate in this historical entry was superseded by the later user authorization; the browser review remains open for final UI acceptance.

## 2026-12-18 — Liquid Glass visual refinement verification

### Implementation reviewed

- Refined the existing Next.js browser website only. Landing composition now includes stronger Steel Grey ambient light, a capsule glass navigation, a dimensional decision-provenance centerpiece with floating policy/audit labels, clearer layered workspace preview, and a glass closing section linking to existing preview routes.
- Dashboard and shared surfaces now use stronger translucent gradients, edge reflections, inset highlights, bounded shadows/blur, and clearer selected/empty-state layers. Design-system page controls retain native semantics and labels.
- Responsive CSS adjusts the capsule header, orbit/core illustration, floating labels, preview shell, dashboard, and closing panel at tablet/mobile breakpoints. Decorative CSS has no external images or added package; the ambient page light is static and not fixed to the viewport. A `@supports` fallback raises graphite opacity when backdrop filters are unsupported.
- Only official palette colors are used, with opacity blending. No backend or real financial/blockchain claims were introduced. D-012 and D-032 are unchanged.
- The user-referenced screenshots were not present as workspace files during this turn, so this source review could not compare against the screenshot pixels. Browser access was not attempted: the prior local-origin permission had been declined, and no alternate browser/workaround was used.

### Final commands and results

- `npm run lint`: **PASS** after the visual implementation (ESLint exit 0).
- `npm run typecheck`: **PASS** (`tsc --noEmit`, exit 0).
- `npm run build`: **PASS** (Next.js 16.5.3/Turbopack; `/`, `/dashboard`, `/design-system`, and `/_not-found` generated).
- `npm ls --depth=0`: **PASS**; direct dependency tree resolves. No dependencies, manifests, or lockfiles were changed.
- `npm run` confirms no automated test script/suite is configured; automated tests are **unavailable**, not passed.
- Static CSS review checked responsive media rules, focus-visible styles, reduced-motion behavior, backdrop-filter fallback, static non-animated lighting, and exact Steel Grey tokens. A contrast spot-check modeled a bright glass background as `#414750`: `#9CA3AF` measured 3.69:1, so secondary copy and small status/disclaimer text inside glass surfaces were changed to `#D1D5DB` and raised to at least 0.8rem; that modeled pair measures 6.36:1. This is a representative calculation, not rendered-composite or complete contrast verification.
- A static performance review removed `background-attachment: fixed` from ambient gradients to avoid a needlessly expensive mobile scrolling treatment. After the contrast/typography adjustment, `npm run lint`, `npm run typecheck`, and `npm run build` were rerun and passed. `npm ls --depth=0` passed; no dependency tree changes were made.

### Browser/accessibility status

All rendered visual review remains **UNVERIFIED**: inspect `/`, `/dashboard`, and `/design-system` in Chrome at desktop 1440×900, tablet 768×1024, mobile 390×844, and narrow 320px. Check page-level horizontal overflow, card/text overlap, responsive navigation, every interactive control, keyboard-only order and skip links, visible focus, and reduced-motion behavior. The prior manual procedure below includes exact steps. Record actual browser/version, viewport, observations, and screenshots after the user reviews this updated design.

**Phase 2 remains NOT ACCEPTED.** Automated checks pass, but the visual redesign and required responsive/accessibility behaviors have not been observed in the browser. Do not start Phase 3 until manual evidence is recorded and reviewed.

## 2026-12-18 — Phase 2 final verification and acceptance status

### Scope and implementation review

- Read `CODEX_RULES.md` and the Phase 2 status, roadmap, design-system, testing, and security documents before checking the implementation. The website-only constraint and D-032 conditions remain in force.
- Reviewed the existing source for `/` landing, `/dashboard` empty workspace, `/design-system`, responsive site navigation, shared brand/icon/button/panel/heading components, Steel Grey palette use, restrained translucent glass styling, labelled development-only samples, landmarks/skip links, focus-visible styles, responsive CSS breakpoints, and `prefers-reduced-motion` support. No verified code defect requiring a change was found; no source was rewritten.
- Graphify report was absent; the repository has 11 source files, below the AGENTS.md threshold for generating a graph. No files or dependencies were installed for this review.

### Commands and results

- `npm run lint`: **PASS** (ESLint, exit 0).
- `npm run typecheck`: **PASS** (`tsc --noEmit`, exit 0).
- `npm run build`: **PASS** (Next.js 16.5.3/Turbopack; static routes `/`, `/dashboard`, `/design-system`, and `/_not-found` generated).
- `npm ls --depth=0`: **PASS**; pinned direct dependency tree resolved.
- `npm run`: confirmed there is no `test` script or automated test suite configured; relevant automated tests are **not available**, not passed.
- Static review confirms CSS breakpoints at 1020px, 760px, and 480px, focus-visible outlines, skip links, and a reduced-motion media query. This does not establish rendered behavior or absence of horizontal overflow.
- No source issue was changed, so no fix-specific rerun was needed. No package installation or cleanup occurred.
- The first documentation assertion pass reported false failures because its checks expected a blocker term in every document and an exact lowercase phrase absent from the recorded wording. Reviewed the affected text, corrected the assertions to check each document's actual responsibility/wording, and reran the structural assertions: **PASS**. No documentation defect was indicated by those two assertion failures.

### Browser review: blocked, manual review required

The prior local-origin permission was declined. Per the user's instruction, this task did not open the local site, request another browser path, or use a workaround. These checks remain **UNVERIFIED**: desktop/tablet/mobile appearance, horizontal overflow, actual navigation/control interaction, keyboard-only traversal, visible focus in rendered pages, and rendered reduced-motion behavior.

Manual procedure for the user:

1. In PowerShell, from `D:\Project_AXIOM`, run `npm run dev` and wait for the ready message. Open `http://localhost:3000` in the user's browser. Keep the terminal running during review; stop it with Ctrl+C afterward.
2. Review `/`, `/dashboard`, and `/design-system` at desktop `1440×900`, tablet `768×1024`, and mobile `390×844`. Also inspect the narrow `320px` width. At each size, check for clipped text, overlapping cards, unintended horizontal page scrolling, and controls outside the viewport. The dashboard's horizontal navigation may scroll within its own navigation region; confirm the page itself does not overflow.
3. On landing and design-system pages, open and close the mobile navigation, follow each available link, and verify unavailable preview items are not presented as working controls. On the dashboard, check the responsive workspace navigation and return link. On the design-system page, focus and operate the sample input, select, checkbox, links, and disabled button; confirm samples do not claim to save or submit.
4. Reload each route and navigate using only Tab, Shift+Tab, Enter, and Space where appropriate. Confirm the skip link becomes visible when focused, focus order is sensible, every interactive element has a visible focus indicator, and the native mobile disclosure can be opened and closed from the keyboard.
5. Enable the operating system/browser reduced-motion preference, reload, and revisit the routes. Confirm smooth scrolling/transitions and the loading shimmer are absent or reduced while all content and status remain understandable. Return the preference to its prior setting after review.
6. Record browser/version, actual viewport dimensions, route-by-route results, any overflow or interaction defect, and screenshots if available. Report failures without treating static CSS as proof. If a code fix is needed, capture the finding, fix root cause, rerun the relevant checks above, and update this record.

### Acceptance decision

**Phase 2 is NOT ACCEPTED yet.** Automated checks passed, and implementation/source review is complete, but the mandatory rendered browser checks above lack evidence. Phase 3 remains gated until the manual review evidence is recorded and the user reviews/accepts the result. No backend, provider, deployment, blockchain, or financial operation was performed.

## 2026-12-18 — Trusted downloads and autonomous recovery rules

- Updated `CODEX_RULES.md`, `docs/SECURITY_CHECKLIST.md`, `docs/TESTING_AND_VERIFICATION.md`, and `docs/CHANGELOG.md` with trusted-source review, minimal dependency installation, safe cleanup, root-cause investigation, reruns/regression checks, safety boundaries, and verification-before-cleanup requirements.
- Reviewed the existing decision register and confirmed D-012 (website-only) and D-032 (commitments, both proof paths, and crash-safe idempotent outbox) remain present and unchanged. No decision was added, approved, or rewritten.
- This task changed documentation only. No source code, application behavior, project dependencies, `package.json`, lockfile, configuration, or generated dependency files were changed or removed. No cleanup was performed.
- Verification was documentation-focused: reviewed edited text and checked the cited documentation paths and required constraint sections. Application lint, TypeScript, build, automated tests, dependency checks, and security scans were not rerun because application/dependency files were not touched. Existing frontend visual review limitations remain as previously recorded.

## 2026-12-18 — Conditional Phase 1 approval recorded; Phase 2 started

### Approval record

- Exact user approval recorded in `DECISIONS.md`: “The user has explicitly approved the revised Phase 1 architecture CONDITIONALLY. This is an authorization to proceed with Phase 2, subject to the mandatory conditions below.”
- Conditions recorded: (1) robust salted/domain-separated deterministic commitments and integrity verification; (2) live Stellar Testnet and independent proof-bundle verification with only verified success presented as successful; (3) crash-safe idempotent outbox recovery with persistent states, transaction reconciliation/polling, retry safety, and no duplicate anchors or false success.
- Approved architecture direction: responsive browser-based Next.js website, TypeScript, same-origin web backend architecture, PostgreSQL. App Router/runtime/library choices remain implementation details; providers/regions/deployment are Deferred. D-012 remains unchanged.
- Phase 2 authorization is limited to the website design system and frontend foundation. This does not authorize backend implementation, external accounts/providers, Testnet activity, Mainnet, payment execution, or deployment.

### Phase 2 verification

- Implementation and dependency review are in progress. Append exact commands, versions, outcomes, fixes, and remaining unverified items here as checks are run. Do not represent planned backend security conditions as implemented or tested by the frontend shell.

## 2026-12-18 — Phase 2 frontend foundation verification

### Dependencies and environment

- Versions checked before install using `npm view`: Next.js `16.5.3` (`node >=20.9.0`, React peer `^19`); React/React DOM `19.3.1`; TypeScript latest was `7.0.2`, but the selected Next ESLint config peer range was `<6.1`, so TypeScript `5.9.3` was pinned; `@types/node` `26.6.12`, `@types/react` `19.3.4`, and `@types/react-dom` `19.3.0` pinned.
- First ESLint setup selected ESLint `10.17.0` with `eslint-config-next@16.5.3`; npm reported peer overrides because `eslint-plugin-import@2.32.0`, `eslint-plugin-jsx-a11y@6.10.2`, and `eslint-plugin-react@7.37.5` did not declare ESLint 10 support. A temporary ESLint `9.39.5` resolution was rejected after checking the official support policy, which marks ESLint 9 EOL since 2026-08-06. Final setup uses ESLint `10.17.0`, `@next/eslint-plugin-next@16.5.3`, and `typescript-eslint@8.76.0`, whose peer metadata includes ESLint 10.
- `npm install` final tree: 141 packages; final `npm ls --depth=0` lists only pinned direct dependencies with no invalid/unmet direct peer dependency; optional Next platform packages are platform-specific. Registry install/audit reported **0 vulnerabilities**. One npm install pass emitted warnings while reconciling the prior config from the existing tree; the final package manifest and lockfile no longer include `eslint-config-next` or its incompatible ESLint 10 plugin peers.

### Commands and outcomes

- `npm run lint`: initially failed on two internal raw `<a>` links in the design-system page. Replaced them with Next `Link`, then reran lint after the corrected configuration and navigation update: **PASS**.
- `npm run typecheck`: `tsc --noEmit`: **PASS**.
- `npm run build`: Next.js `16.5.3` optimized Turbopack production build: **PASS**; static routes `/`, `/dashboard`, `/design-system`, and `/_not-found` generated. Next updated `tsconfig.json` `jsx` to `react-jsx` as required by its automatic runtime.
- `npm audit`: sandboxed registry attempt could not reach the advisory endpoint; retried with approved registry access: **0 vulnerabilities**.
- `npm ls --depth=0`: **PASS**, final direct dependency tree resolves. `rg` check found no `eslint-config-next`, `eslint-plugin-import`, `eslint-plugin-jsx-a11y`, or ESLint 9 declaration in final manifest/lock.
- PowerShell contrast calculation: **PASS** for 7 representative pairings: #F3F4F6/#0F1115 17.17:1; #D1D5DB/#0F1115 12.82:1; #9CA3AF/#0F1115 7.44:1; #F3F4F6/#2A2F36 12.25:1; #D1D5DB/#2A2F36 9.15:1; #9CA3AF/#2A2F36 5.31:1; #0F1115/#F3F4F6 17.17:1. This is a token-pair calculation, not an audit of every rendered component.
- Palette scan found only the six official Steel Grey hex values in the website source.
- First contrast helper produced empty ratio values due to its PowerShell return expression; corrected the helper and reran it to produce the ratios above. The first peer resolver showed an actual compatibility issue, which was changed as documented above.

### Browser and security review limits

- Started the local Next development server at `http://127.0.0.1:3000` for the requested browser-size review. The browser tool denied navigation after the user declined origin approval. Per the browser security response, no alternate browser, raw CDP, browser command, or workaround was attempted; the user chose “Mark visual review blocked and finish the other checks.” The dev server was stopped after the denial.
- Desktop/tablet/mobile visual reflow, real keyboard traversal, open/close behavior of the mobile disclosure, and rendered reduced-motion behavior are **unverified**. CSS breakpoints/reduced-motion rule and semantic markup were reviewed statically. Do not claim full accessibility or Phase 2 acceptance until visual/browser evidence is provided/permitted.
- No backend/API/auth/database, secrets, Testnet, payment, provider, or deployment behavior was created or tested. npm audit is dependency advisory scanning only, not a security audit of AXIOM.

### Files created or modified

- Created frontend/configuration: `.gitignore`, `package.json`, `package-lock.json`, `tsconfig.json`, `next.config.ts`, `eslint.config.mjs`, `src/app/layout.tsx`, `src/app/globals.css`, `src/app/page.tsx`, `src/app/dashboard/page.tsx`, `src/app/design-system/page.tsx`, and `src/components/{brand,icons,site-header,ui}.tsx`.
- Next.js generated and preserved: `AGENTS.md`, `next-env.d.ts`; Next also changed `tsconfig.json` JSX mode to `react-jsx` during the build.
- Documentation created/updated: `docs/DESIGN_SYSTEM.md`; `CODEX_RULES.md`, `README.md`, `docs/DECISIONS.md`, `docs/PROJECT_STATUS.md`, `docs/PROJECT_ROADMAP.md`, `docs/CHANGELOG.md`, `docs/TESTING_AND_VERIFICATION.md`, `docs/SECURITY_CHECKLIST.md`, `docs/ARCHITECTURE.md`, `docs/MVP_SPEC.md`, and `docs/DATA_MODEL.md`.
- No changes were made to D-012 or to the threat/trust requirements content. The generated `.next/`, `node_modules/`, and `*.tsbuildinfo` are ignored by `.gitignore`.

### Final documentation consistency

- Structural check passed for the 14 project Markdown documents (plus Next-generated `AGENTS.md`): all non-empty; 32 decision rows have valid statuses; D-012 exact row unchanged; exact conditional approval recorded in each approval tracking document; D-032 conditions present; all 14 trust items and six official palette values remain; internal Markdown file links resolve; payment/privacy boundaries and the visual-review limitation are recorded.
- The first version of the final checker reported three false failures because it counted generated `AGENTS.md` as a project requirement and used overly literal phrase matches for the security and browser-blocker wording. Adjusted the checker to treat generated `AGENTS.md` separately and check the actual recorded language; rerun passed all 11 structural checks.
- A follow-up checker then had one false result because a case-sensitive string did not match the capitalized wording in Project Status. Changed that assertion to match the actual text; the final run passed all 11 checks with no document defect.

## 2026-12-18 — Phase 0

### Environment and repository checks

Commands run from `D:\Project_AXIOM`:

- `Get-ChildItem -Force`: no entries; workspace was empty.
- `rg --files -g '!node_modules' -g '!graphify-out'`: zero files.
- `Test-Path graphify-out/GRAPH_REPORT.md` and `Test-Path graphify-out/graph.json`: both false; Graphify generation was not needed for an empty workspace.
- `git rev-parse --show-toplevel`: failed because this directory is not a Git repository. No Git status/history is available.
- `Get-Command node,npm,pnpm,python,py,dotnet,cargo,git,graphify`: Node.js, npm, pnpm, a Python execution alias, Cargo, Git, and Graphify commands were found. `python --version` reported Python was not found (Windows Store alias); no usable Python runtime was verified.
- Versions: Node.js `v26.13.1`; npm `11.20.0`; pnpm `11.25.0`; Cargo `1.100.1`; Git `2.56.1.windows.2`; Graphify `0.9.126`. No project compatibility has been established.
- No package installation, network-dependent setup, or app command was run.

### Documentation verification
The website-only constraint is recorded in the project rules, README, architecture, roadmap, status, decisions, and changelog. Phase 1 has an explicit recommendation-review gate for browser-based delivery and prohibited mobile application deliverables. Phase 0 verification at that time passed for the 11 then-required documents; the Phase 1 verification result is recorded below.

Documentation validation completed: all 11 required files exist and are non-empty; all 14 trust items are present; all 6 official palette values are recorded. This is documentation validation only, not an application test.

### Not run / not applicable

No tests, lint, type check, production build, dependency audit, static analysis, accessibility scan, or contract/security scan could run because no source code or dependency manifests exist. These checks remain unverified and should be selected after Phase 1 stack decisions.





## 2026-12-18 — Phase 1 documentation review

### Inputs reviewed

- Read D-012 first, then all existing project Markdown documents: `CODEX_RULES.md`, `README.md`, and all Markdown files under `docs/` before authoring Phase 1 proposals.
- Compared current official documentation for Next.js App Router, Route Handlers and deployment; PostgreSQL RLS; Auth.js session strategies; OWASP session/CSRF guidance; Supabase RLS; AWS S3 public-access controls; Cloudflare R2 presigned URLs; and Stellar Soroban persistent storage. Links are recorded inline in `ARCHITECTURE.md`.

### Documentation verification

- Required Phase 1 content exists: MVP specification, initial data model, architecture/options assessment, security/threat updates, and all 14 trust requirements, with applicability, trigger, status, and release evidence.
- Decision register uses only Proposed, Approved, Rejected, or Deferred; Proposed technology/service decisions are not approvals.
- Phase 2 is explicitly blocked pending user review and explicit architecture approval.
- Website-only scope and mobile-application prohibition remain explicit in project rules, README, architecture, roadmap, and decision D-012.
- At that earlier review, all 13 project Markdown documents were present and non-empty; the Soroban deferral recorded then was later superseded by the user in the revision below. The Phase 1 review was documentation-only.

### Not run / not applicable

No application source, manifests, schema, or infrastructure exist. Application tests, lint, type checks, builds, database integration, accessibility scans, dependency scans, and security tests were not run. These are unverified and must be selected after architecture approval and implementation.

## 2026-12-18 — Revised Phase 1 Stellar Testnet proposal

### Inputs and scope

- Re-read D-012 first and then all existing project Markdown documents, including `MVP_SPEC.md`, `DATA_MODEL.md`, `ARCHITECTURE.md`, `THREAT_MODEL.md`, `DECISIONS.md`, and the trust/security/status/roadmap/verification files.
- Revised documentation only. No Phase 2 work, application/contract code, dependency installation, provider selection, account creation, faucet request, signing, or Testnet transaction occurred.
- Updated D-013 without deleting its historical record: the prior defer-Soroban proposal is marked Rejected/superseded by D-020, which records the user's explicit Testnet-anchor requirement. D-012 text is unchanged.

### Documentation checks

- PowerShell structural validation run from `D:\Project_AXIOM` (using `Get-ChildItem`, `Get-Content`, and a temporary in-memory parser; no script or code artifact was added): **PASS**. It found 2 root Markdown files and 11 `docs/` Markdown files, all non-empty; all 30 decision rows use exactly Proposed/Approved/Rejected/Deferred; D-012's approved row matches the prior wording exactly once; all A–N trust items and six Steel Grey values are present; all internal Markdown links resolve; MVP workflows and payment boundary are represented; Testnet requirement is distinguished from implementation; and the Phase 2 approval gate remains explicit.
- The first version of the status-row validator falsely flagged all 30 valid rows because its regular-expression negative lookahead was incorrect. No document defect was indicated. Replaced that check with a column parser and reran the full structural validation: **PASS**, 10 checks passed, 0 failed.
- A later targeted phrase check initially failed because it expected wording not used in the architecture. Manual inspection exposed a real workflow inconsistency: the architecture step implied every finalized decision was automatically queued, while the MVP/data model require an explicit anchor selection. Corrected the architecture to enqueue only in a separate explicit anchor-request transaction, then reran the full structural validation: **PASS**, all 10 checks passed.
- Manual consistency review found and corrected stale descriptions of Soroban as deferred from the MVP in the status, roadmap, security checklist, README, and prior verification claims. D-013 remains preserved as the rejected historical proposal and D-020 records its superseding requirement.
- Manual review targets: all ten requested MVP capabilities and role workflows; clear Testnet status/reconciliation; private off-chain data; event-only contract permissions/key custody; requested vs authorized vs completed-payment semantics; D-012 website-only scope; all 14 trust items; all six Steel Grey colors; statuses and Phase 2 approval gate.

### Not run / not applicable

- No application tests, lint, type checks, build, database integration, accessibility scan, dependency/security scan, Soroban contract test, or Testnet demo can run: the workspace has documentation only and no implementation/dependencies. These remain unverified, not passed.

## 2026-12-18 — Real PostgreSQL grant-failure investigation and verification

### Root cause and changes

- The first real PostgreSQL run stopped at `runtime login has SELECT-only table grants`. The assertion combined “login can SELECT” and “login cannot mutate”; that expectation was wrong for the deliberately `NOINHERIT` runtime login. The failure did not demonstrate excess privileges. A separate check then verified the intended facts: the runtime login has no direct table grants; only `axiom_app` has SELECT on the protected tables.
- Review found a separate actual defect: `withWorkspaceTransaction` issued protected queries while still using the NOINHERIT login. Added `SET LOCAL ROLE axiom_app` immediately after beginning the database transaction, before context or membership queries.
- Added `db/migrations/0002_runtime_least_privilege.sql` to revoke ambient schema/table/sequence/function grants from PUBLIC and `axiom_app`, grant back schema USAGE, table SELECT and tenant-function EXECUTE only, and constrain `axiom_owner` default privileges.
- Updated the harness to test direct login privilege denial, effective app-role privileges, PUBLIC ACLs, write denial while explicitly in `axiom_app`, and persistent sanitized run evidence. The harness uses uniquely named synthetic DB/login objects, drops only objects it created, and prompts for the admin password without echo or persistence.

### Real PostgreSQL 18.7 evidence

`npm run db:verify-postgres` completed successfully against the installed Windows PostgreSQL 18.7 server at loopback. The full sanitized PASS record is `POSTGRES_REAL_SERVER_VERIFICATION.md`.

Passed checks: server version/readiness; fresh database and migrations 0001/0002; advisory-lock exclusion and release; NOINHERIT/NOSUPERUSER/NOBYPASSRLS login membership; no direct runtime table grants; `axiom_app` NOLOGIN/non-superuser/non-BYPASSRLS and SELECT-only rights; schema USAGE without CREATE; no PUBLIC privileges on AXIOM schema/tables/function; future `axiom_owner` tables receive no app/PUBLIC default grants; protected tables owned by `axiom_owner` with FORCE RLS; selected workspace/self-membership visibility; cross-tenant reads denied; missing tenant context denied; context cleared after commit and rollback on a reused connection; revoked membership hidden; write denied under `axiom_app`; failed migration transactional rollback and repaired retry; changed migration checksum rejected; concurrent migration runners serialized/idempotent; test database and temporary runtime login cleanup.

Write denial is proven by the minimum SELECT-only grants, not an RLS `WITH CHECK` policy; this schema defines no database write policies yet. PGlite remains a separate test environment and is not cited as real-server evidence.

### Current automated and dependency checks

- `npm test`: **PASS**, 22/22: nine PGlite/environment/role, five request authorization, four Auth0 configuration, and four mocked Auth0 session identity mapping tests.
- `npm run lint`: **PASS**.
- `npm run typecheck`: **PASS**.
- `npm run build`: **PASS**, Next.js 16.5.3; static routes `/`, `/dashboard`, `/design-system`, `/_not-found`, plus Proxy.
- `npm ls --depth=0`: **PASS**, resolved direct dependency tree including `@auth0/nextjs-auth0@4.35.0`.
- `npm audit`: **PASS**, zero known advisories at check time; not a code security audit.
- Final documentation consistency checker: **PASS**, 17 project Markdown files, all local Markdown links resolve, all 14 trust rows and six design palette values remain, and the latest PostgreSQL run includes future-default, completion, and cleanup evidence. Two earlier checker attempts produced false failures due incorrect palette-file scope and PowerShell array matching; corrected checks passed. No document defect was found from those attempts.

Auth0 tests are mocked. No Auth0 account/client, live OIDC redirect/callback/session, API routes, HTTP authorization tests, CSRF/session invalidation tests, browser checks, paid provider, deployment, payment, real financial data, or Stellar transaction has been performed. Phase 3 remains **IN PROGRESS**.

## 2026-12-18 — Database-backed identity and protected API continuation

### Implementation and test evidence

- Added migration `0003_identity_api_audit.sql`; it preserves immutable migrations 0001/0002 and adds exact verified issuer/subject mapping under RLS, an append-only audit table, Admin-only name update policy, and only column-scoped app write grants. Runtime access still requires the existing NOINHERIT login plus `SET LOCAL ROLE axiom_app`.
- Added server-only PostgreSQL identity/membership/workspace repositories and four protected same-origin API operations: `/api/v1/me`, workspace summary, audit preview, and Admin-only workspace-name update. The Admin write appends an audit row in the same transaction. No financial execution exists.
- `npm test`: **PASS**, 43/43 (HTTP route-handler factory tests with injected identity/membership/repositories; official Auth0 SDK tests using only synthetic encrypted cookies and an unsolicited callback; session mapper/authorization tests; PGlite RLS and environment tests). PGlite evidence is not real PostgreSQL evidence.
- Official Auth0 SDK test module `@auth0/nextjs-auth0/testing` generated encrypted cookies locally. Tests covered no/malformed/mismatched-key/expired JWE cookie, accepted synthetic session, cookie security/expiry settings and expiry cap on SDK session update, and callback rejection without an Auth0 transaction-state cookie. The installed SDK source's safe redirect handling was reviewed; the configured default is the fixed local path `/dashboard`. No real Auth0 tenant, live redirect/login, callback exchange, provider logout, MFA, recovery, or account was used.
- Mocked API tests cover unauthenticated and malformed identities, disabled/unmapped identity outcome, missing/revoked membership, forged workspace path, insufficient role, Admin allow, Operator/Auditor denial, DB/provider failure fail-closed behavior, same-origin rejection, malformed/oversized request body, no-store and minimized response data.
- `npm run typecheck`: **PASS**, latest rerun after source changes.
- `npm run lint`: **PASS**, latest rerun after source changes.
- `npm run build`: **PASS**, Next.js 16.5.3; includes dynamic routes `/api/v1/me`, `/api/v1/workspaces/[workspaceId]/summary`, `/api/v1/workspaces/[workspaceId]/audit-preview`, and `/api/v1/workspaces/[workspaceId]/settings` alongside `/`, `/dashboard`, and `/design-system`.
- `npm ls --depth=0`: **PASS**, installed direct dependencies resolved; no new package added.
- `npm audit`: **PASS**, 0 known advisories at run time; this is not a security audit.
- `npm run db:verify-postgres`: **BLOCKED / NOT VERIFIED for migration 0003**. Two interactive attempts stopped before database connection: the first received an empty submission; the second was cancelled after the user reported the terminal was inaccessible. Sanitized run records are appended to `POSTGRES_REAL_SERVER_VERIFICATION.md`. No password was recorded and no fresh database or runtime role was created in these attempts. Do not cite prior 0001/0002 results or PGlite for migration 0003. On a usable interactive terminal, rerun the verifier to exercise fresh DB, owner/grants, exact column grants, active/disabled identity map, Admin update/audit insert, Operator/Auditor/cross-tenant write denial, RLS, migration checksum/lock/failure recovery, cleanup, and prior context-isolation checks.

### Boundaries and outstanding evidence

- Mocked route tests establish handler decisions with injected dependencies; they do not prove the production Auth0 SDK is connected to a real tenant or prove a user authenticated with a provider.
- SDK cookie tests establish local SDK behavior for synthetic ciphertext only; real Auth0 callback, redirect registration, provider logout/session invalidation, MFA/recovery, production cookies, provider data region, contract terms, and live CSRF/OIDC flows remain unverified. CSRF write-origin enforcement is verified in the local handler tests.
- A live Auth0 account/client connection remains separately gated; no credentials or account created. No external service, payment, chain transaction, deployment, or real financial data was used.
- Phase 3 remains **IN PROGRESS**. The three D-032 acceptance conditions (robust salted/domain-separated commitments; live plus exported-bundle proof verification with unknown states never successful; crash-safe idempotent outbox recovery) remain mandatory and are not implemented by this work. Phases 4–6 implementation work is recorded in the sections above; these proof-system requirements remain open.





## 2026-12-18 — PostgreSQL authentication target diagnosis

- Read-only Windows service, data-directory, PID-file, configuration, listener, and binary inspection confirms postgresql-x64-18 runs PostgreSQL 18.7 from C:\Program Files\PostgreSQL\18\data, configured for listen_addresses='*' and port 5432. PID 5868 (postgres.exe child of service PID 4364) owns listeners on IPv4 and IPv6 port 5432; exact pg_isready.exe accepts connections at 127.0.0.1:5432.
- Loopback pg_hba.conf rules use scram-sha-256. The verifier targets this same local instance, database postgres, user postgres, with the no-echo prompt passed as the pg password option. Source inspection found no input/forwarding defect; no credential was inspected or logged. Two authentication failures most strongly indicate a mismatch with the role password on this instance, though the supplied value cannot be inspected to distinguish a mistype from an unknown password.
- No config/service change, password reset, auth weakening, install, or data deletion was performed. The generic pg_ctl status output conflicted with PID/service/listener/readiness evidence and remains unexplained.
- `npm run db:verify-postgres` has not successfully authenticated after migration 0003. Migration 0003 remains **UNVERIFIED**. If the postgres role password is unknown, controlled credential recovery requires explicit user approval. See `POSTGRES_REAL_SERVER_VERIFICATION.md`.

## 2026-12-18 — Authorized Phase 4 agent/workspace foundation

### Explicit user deferral and phase state

The user explicitly chose to defer these Phase 3 checks to a final comprehensive security review:

1. Real PostgreSQL verification of migration 0003.
2. Live Auth0 OIDC integration.
3. Real session and callback behavior.
4. Full CSRF and session security verification.
5. Final review of protected HTTP APIs against real authentication.

This is a deferral, not a pass or waiver. Phase 3 remains **INCOMPLETE**. Phase 4 was explicitly authorized to proceed on the current identity resolver, PostgreSQL authorization/RLS architecture, and local test environment. Migration 0004 real PostgreSQL verification is also unverified and is listed for the final database review.

### Automated verification

- `npm test`: **PASS**, 54/54. Includes synthetic/injected Admin, Operator, and Auditor handler tests; unauthorized and cross-workspace denial; server-side identity/membership behavior; invalid, unknown-key, control-character and oversized inputs; generic database-error responses; duplicate conflict response; PGlite migrations 0001–0004, tenant/RLS enforcement, Admin/Auditor-only member-directory visibility, case-insensitive duplicate-name rejection, Admin registration, Operator active/paused-only updates, Auditor write denial, append-only audit checks, and transaction rollback when audit append fails. This does not establish live Auth0 or real PostgreSQL 0003/0004 behavior.
- `npm run lint`: **PASS**.
- `npm run typecheck`: **PASS**.
- `npm run build`: **PASS**, Next.js 16.5.3 production build and route generation. New dynamic routes: `/api/v1/workspaces`, `/api/v1/workspaces/[workspaceId]/agents`, `/api/v1/workspaces/[workspaceId]/agents/[agentId]`, `/api/v1/workspaces/[workspaceId]/members`, and `/dashboard/workspaces/[workspaceId]` with agent list/new/detail pages.
- `npm ls --depth=0`: **PASS**, installed direct dependency tree resolved; no dependency was added for Phase 4.
- `npm audit`: **PASS**, 0 known vulnerabilities reported at check time.

### Limitations and final-review register

- Migration 0003 real-server verification remains **UNVERIFIED**. The user's explicit deferral is recorded above; prior 0001/0002 PostgreSQL results do not apply to 0003.
- Migration 0004 is validated only under PGlite. Real PostgreSQL grants, FORCE RLS, unique index, trigger enforcement and audit writes remain to be checked in the final database matrix.
- Auth0 SDK/unit tests and handler tests use synthetic cookies/identities and injected dependencies; they do not verify a live provider, browser callback, production session/CSRF behavior, or protected routes against real authentication.
- Phase 2 visual acceptance remains **OPEN**. The new responsive pages use existing Steel Grey styling but have not had a manual browser/keyboard/reduced-motion review. Premium light-silver Liquid Glass redesign remains deferred.
- No agents are actually connected to AI systems. The foundation only stores AXIOM registration metadata. Audit events are append-only through the app role and are not cryptographically anchored. The decision ledger, D-032 commitments, independent Stellar proof verification, and crash-safe outbox remain unimplemented and mandatory for final acceptance.
- No dependency install, external account/provider connection, deployment, real financial data, payment, or Stellar transaction occurred.

## 2026-12-18 — Phase 4 final implementation acceptance review

### Review result

**Phase 4 implementation acceptance: PASSED for the locally verifiable scope.** Phase 5 is recommended but was not started. This result is not a claim of full production security. Phase 3 remains **INCOMPLETE**.

### Findings and fixes

- Review found that archived agents were hidden from lifecycle controls in the UI but the database allowed an Admin to restore them. Archive is now terminal: migration 0004's update trigger rejects transitions out of `archived`, and the API surfaces this as a conflict. The lifecycle test verifies rejection.
- Agent and workspace no-op updates now avoid timestamp changes and audit entries, preventing misleading events when nothing changed.
- Added/expanded local tests for full register/list/detail/edit/pause/resume/archive lifecycle, duplicate names, invalid/unarchive transitions, role-denial matrix, unauthenticated and foreign-workspace operations, membership revocation, concurrent case-insensitive duplicate registration, audit contents and append-only behavior, and transaction rollback when audit append fails.

### Final verification evidence

- `npm test`: **PASS**, 58/58. PGlite evidence is local only; HTTP handler tests use injected identity/repository dependencies.
- `npm run lint`: **PASS**.
- `npm run typecheck`: **PASS**.
- `npm run build`: **PASS**, Next.js 16.5.3 production build. Generated workspace and agent API/UI routes successfully.
- `npm ls --depth=0`: **PASS**, direct dependency tree resolved; no dependencies added for Phase 4.
- `npm audit`: **PASS**, 0 vulnerabilities reported at check time.

### Lifecycle, permissions, audit, isolation

- Local tests verify register/list/detail/edit/pause/resume/archive; case-insensitive duplicate rejection; invalid status and terminal archive behavior; and generic database failure handling.
- Admin can register and update details, Operator can list and change only active/paused status, and Auditor is read-only. Unauthenticated and foreign-workspace requests are denied at the handler layer. PGlite tests verify RLS role restrictions, missing tenant context denial, cross-tenant isolation, and visibility loss after membership revocation.
- Successful state/detail changes append accurate actor/workspace/action/target/time records in the same transaction. Failed audit append rolls back the agent mutation. Application grants reject audit update/delete. Audit history is append-only at the application database role boundary, not cryptographically anchored.
- The local concurrency test submitted two case-insensitive duplicate registrations together and observed one insert and one uniqueness rejection. Local transaction tests cover rollback. These results do not substitute for real PostgreSQL 0004 verification.

### Browser and deferred verification

- Website browser review was **not performed**. Prior local-origin browser permission had been declined. No alternate browser, permission workaround, or local server/browser path was used. Therefore rendered workspace selection, form behavior, responsive layouts, keyboard traversal, and visual loading/empty/error/success states remain unverified. Phase 2 browser visual/accessibility acceptance remains open; final Liquid Glass redesign was not performed.
- Real PostgreSQL verification of migrations 0003 and 0004 is deferred and **UNVERIFIED**. Existing PostgreSQL evidence applies only to migrations 0001/0002.
- Live Auth0 OIDC, real session and callback behavior, full CSRF/session security testing, and protected API review with real authentication remain deferred and **UNVERIFIED**.
- Mandatory final AXIOM requirements remain open: salted domain-separated cryptographic commitments; live Stellar Testnet verification plus independent proof-bundle verification; crash-safe idempotent outbox recovery. No cryptographic audit anchoring is claimed.
- AXIOM remains a responsive browser website/web platform. No native mobile application was created.

## 2026-12-18 — Phase 7 cryptographic proof protocol and crash-safe outbox

### Implementation

- Added migration `0007_commitments_crash_safe_outbox.sql` with immutable private decision commitments, forced-RLS outbox jobs, append-only attempt history, leases, bounded retries, recovery states and transition guards.
- Added versioned RFC 8785-style JCS canonicalization, fresh 32-byte random salts, SHA-256 domain-separated commitments, snapshot integrity verification and server-only private proof-bundle preparation.
- Added transactional commitment creation with stable idempotency, protected commitment metadata/outbox APIs, responsive decision-detail status UI, worker claim/reconciliation logic, and explicit unknown/unavailable states. No external Stellar adapter or live confirmation exists.

### Local verification

- `npm test`: 89/89 (PGlite/RLS, crypto/unit, injected-handler and worker tests).
- `npm run lint`: **PASS**. `npm run typecheck`: **PASS**. `npm run build`: **PASS**, Next.js 16.5.3. `npm ls --depth=0`: **PASS** with the existing dependency set. `npm audit`: **PASS**, 0 known vulnerabilities.
- Local tests cover canonicalization determinism and rejection, Unicode/numeric edge cases, salt randomness/non-reuse, domain separation, tampered records/wrong salts/versions, duplicate commitment requests, transaction rollback, tenant isolation, append-only history, concurrent claims, lease expiry, worker crash/unknown outcomes, reconciliation, retry/backoff, and secret non-exposure.

### Evidence boundaries

PGlite and injected/unit tests are local evidence, not real PostgreSQL integration. Migrations 0003–0007 remain unverified on a real PostgreSQL server. No live Stellar transaction, RPC polling, confirmed anchor, independent proof-bundle verifier, live Auth0/session/callback, CSRF/session review, protected API review with real authentication, or browser visual/accessibility review is claimed. Phase 3 remains **INCOMPLETE**.






## Phase 8 verification record

- npm test: PASS, 93/93 local PGlite/RLS, unit, handler, worker, commitment, and Stellar verification tests.
- npm run lint: PASS.
- npm run typecheck: PASS.
- npm run build: PASS, Next.js 16.5.3.
- cargo test -p axiom-commitment-anchor: PASS, 2/2.
- npm ls --depth=0: PASS, @stellar/stellar-sdk@17.5.0 present.
- npm audit: PASS, 0 vulnerabilities.
- Optimized cargo build: BLOCKED because soroban-sdk 30.1.0 requires wasm32v1-none with Rust 1.82+; target not installed.
- Live Stellar submission/verification: NOT PERFORMED. No account, wallet, faucet, deployment, secret, transaction, or chain evidence exists.
- Browser visual/accessibility review: OUTSTANDING because prior browser permission was declined.

These checks are local evidence only. They do not establish real PostgreSQL, live Auth0/session/CSRF, real-auth API, browser, live Stellar, independent proof verification, or production security. Phase 3 remains INCOMPLETE.


## Phase 8 independent acceptance audit

See PHASE8_INDEPENDENT_ACCEPTANCE_AUDIT.md. The audit reran all local checks with 93/93 JavaScript tests and 2/2 Rust tests. It identified missing anchor audit appends on retry-limit and lease-recovery state changes, and confirmed that Wasm, real PostgreSQL, live Stellar, browser, and independent proof verification remain unverified.


## Phase 8 remediation verification

- npm test: PASS, 100/100. Added tests cover atomic lease-recovery/retry-limit audit behavior, actual contract event contents, direct adapter transport outcomes, exact reconciliation evidence, and persistence failures.
- npm run lint: PASS.
- npm run typecheck: PASS.
- The remediation tests remain local PGlite/unit/injected-handler and Soroban host tests. They are not real PostgreSQL or live Stellar verification.
- cargo build for wasm32v1-none was not attempted because the target is not installed and installation was not approved.


## Wasm target and build verification

- Before installation, active toolchain was stable-x86_64-pc-windows-msvc with Rust/cargo 1.100.1; installed targets were wasm32-unknown-unknown and x86_64-pc-windows-msvc.
- Authorized command rustup target add wasm32v1-none: PASS. The target is now installed. No toolchain was upgraded or replaced.
- Authorized build command cargo build -p axiom-commitment-anchor --target wasm32v1-none --release: BLOCKED by soroban-sdk 30.1.0 requiring stellar-cli v30.0.0 or newer. The CLI is absent from PATH and was not installed.
- Artifact search: no generated .wasm file exists under target. No checksum or Wasm validation is claimed.
- cargo test -p axiom-commitment-anchor: PASS, 2/2.
- npm test: PASS, 100/100.
- npm run lint: PASS.
- npm run typecheck: PASS.
- npm run build: PASS.
- npm ls --depth=0: PASS.
- npm audit: PASS, 0 vulnerabilities.


## Official CLI and Wasm artifact verification

- Winget metadata: Stellar.StellarCLI 30.1.0, publisher Stellar Development Foundation, official GitHub release installer, installer SHA-256 d1ec7e6cdaad0aa55ae88cfbae5ab32e5164ab557993f9b180f2a0e162cacc3d.
- Installation: winget install --id Stellar.StellarCLI --exact --source winget — PASS.
- Executable: C:\Program Files (x86)\Stellar CLI\stellar.exe.
- stellar --version: 30.1.0.
- Build configuration: Cargo.toml release profile overflow-checks=true, required by the CLI.
- Build command: stellar contract build --package axiom-commitment-anchor --locked — PASS.
- Artifact: D:\Project_AXIOM\target\wasm32v1-none\release\axiom_commitment_anchor.wasm.
- Artifact size: 6,943 bytes.
- Artifact SHA-256: 1bd1f3111af69c664540c65e225542d668dd104d6d0017f2c3326fd3fa245dc5.
- WebAssembly validation: PASS for the WebAssembly magic/version header 00 61 73 6D 01 00 00 00. stellar contract inspect also parsed the artifact and reported anchor and get_anchor.
- CLI metadata: Rust 1.100.1, soroban-sdk 30.1.0, stellar-cli 30.1.0.
- No private keys, accounts, deployment, upload, invocation, funding, or transaction activity occurred.
- The artifact is not deployment or production-security evidence.


### 2026-12-19 real PostgreSQL verification preflight

The PostgreSQL 18 service was reachable at `127.0.0.1:5432`, but the process had no authorized credential. The password-disabled client check failed with `fe_sendauth: no password supplied`. As required, verification stopped before checking or creating `axiom_phase3_8_verification`; no migration runner was connected to `postgres` or any existing AXIOM database, and no database or authentication setting was changed. Migrations 0003–0008, real RLS/grants, tenant isolation, rollback, and outbox/anchor constraints remain **UNVERIFIED** against real PostgreSQL.

## 2026-12-19 — Authorized credential attempt (blocked by terminal input)

The user authorized verification after restoring SCRAM authentication. PostgreSQL 18.7 continued to accept loopback connections. A visible Git CMD was opened with a hidden `Read-Host -AsSecureString` prompt, but the prompt completed with no password supplied and `psql` returned `fe_sendauth: no password supplied`. The isolated database `axiom_phase3_8_verification` was not checked or created, and no migration or security query ran. No existing database or authentication configuration was changed. Verification remains **BLOCKED/UNVERIFIED** until the password is entered directly in a user-controlled local terminal.

## 2026-12-19 — Authenticated verification stopped because target database exists

A visible hidden prompt was used successfully. Fresh TCP authentication to `127.0.0.1:5432` succeeded as `postgres` against PostgreSQL `18.7`, confirming `18.7|postgres|postgres`. The required existence query then found `axiom_phase3_8_verification` already present. Per the verification authorization, execution stopped immediately: migrations were not run, the existing database was not inspected, reset, reused, dropped, or modified, and no server authentication settings changed. Real migration/security verification remains **BLOCKED/UNVERIFIED** until the user explicitly provides a different approved isolated database or authorizes a separate safe procedure; the existing target must not be overwritten.

## 2026-12-19 — Real PostgreSQL 0001–0008 verification completed on isolated database

- Fresh TCP authentication to PostgreSQL 18.7 at `127.0.0.1:5432` succeeded as `postgres`.
- The previously existing `axiom_phase3_8_verification` database was not inspected or modified. The newly authorized database `axiom_phase3_8_verification_20261219_2227` was confirmed absent, created, and preserved.
- The actual migration runner applied migrations `0001` through `0008` in order. A second runner invocation was idempotent. The verifier confirmed each recorded migration checksum matched its source SQL; no checksum drift was observed.
- Real PostgreSQL checks passed for application-role least privilege, forced RLS with separated ownership, workspace and agent tenant isolation, missing tenant context denial, cross-workspace write denial, append-only audit/history protections, invalid policy criteria and version-gap rejection, decision evaluation persistence, confirmation evidence guards, outbox lease/state guards, anchor-attempt immutability, commitment immutability, invalid audit-action rejection, and transaction rollback/context cleanup.
- The verifier completed with `SECURITY_TESTS_OK`. These results are real PostgreSQL evidence for this isolated database, not PGlite or mocked evidence.
- Temporary password-wrapper and verifier files were deleted. No password was written to project files, logs, or documentation. No other database, authentication setting, Stellar account, wallet, transaction, or Phase 9 work was touched.
- Phase 3 remains **INCOMPLETE**. Live Auth0/session/callback and CSRF verification, browser acceptance, protected API testing with real authentication, live Stellar Testnet verification, independent proof-bundle verification, and production operational controls remain outstanding.

### Verification-run notes

Earlier attempts against the same newly created database stopped before completing the matrix because of temporary verifier execution/fixture issues (tsx top-level-await/module resolution, non-unique synthetic identities, an invalid synthetic policy shape, and a missing worker-context setting). They did not alter migrations or weaken database controls. The temporary verifier was corrected, rerun against the preserved database, and completed with `SECURITY_TESTS_OK`; the final lint run was also clean after the temporary verifier was removed.

### Verification commands and exact results — 2026-12-19

- `npm test`: PASS — 100 tests, 100 passed, 0 failed.
- `npm run lint`: PASS after temporary verifier cleanup.
- `npm run typecheck`: PASS.
- `npm run build`: PASS (`next build` completed successfully).
- `npm ls --depth=0`: PASS.
- `npm audit`: PASS — 0 vulnerabilities.
- Real database wrapper: authenticated TCP PASS; migration first pass PASS; migration second pass PASS; security verifier `SECURITY_TESTS_OK`.

## 2026-12-19 — Phase 3 remaining acceptance audit

### Auth0 and identity status

- Inspected `src/server/auth/auth0-config.ts`, `auth0.ts`, `auth0-session-verifier.ts`, `request-authorization.ts`, `authorize.ts`, `src/proxy.ts`, the API runtime, and protected route handlers.
- Local controls verified: HTTPS Auth0 domain validation, production HTTPS base URL validation, constrained encrypted session cookies, production `__Host-` cookie naming, SameSite Lax, 8-hour absolute expiry, 30-minute inactivity expiry, SDK callback state rejection, fixed safe login return path, logout cookie clearing, verified subject-to-active-internal-user mapping, per-request membership/role lookup, server-side permission checks, generic failures, and same-origin mutation checks.
- Live Auth0 OIDC, provider issuer/audience/signature behavior against a real tenant, real callback exchange, provider logout/revocation, MFA/recovery, and real-session protected-API testing remain **UNVERIFIED**. No tenant, credentials, client secret, or external configuration was created or used.

### Confirmed defect and fix

The website had no baseline response security headers. Added `src/server/security/security-headers.ts` and wired `next.config.ts` to emit `X-Content-Type-Options`, `X-Frame-Options`, `Referrer-Policy`, `Permissions-Policy`, and a restrictive CSP on every route. Production additionally emits HSTS. Development CSP permits `unsafe-eval` only for Next/React development tooling; production CSP does not.

Added regression coverage for the header policy, Auth0 logout cookie clearing and safe redirect handling, and cross-origin rejection for every cookie-authenticated state-changing handler. No authorization, RLS, migration, or database behavior was weakened.

### Browser evidence

A local browser review was completed at the available `639x582` in-app viewport, which exercises the mobile/tablet CSS breakpoint. Home and design-system pages had no horizontal overflow; mobile navigation opened with labeled links; focus was visible on the skip link; the dashboard showed a generic unavailable state without internal details; and a fresh load emitted no browser console errors or warnings. CSS inspection confirmed desktop/tablet/mobile media queries, focus-visible rules, and reduced-motion rules. Explicit desktop-width and reduced-motion emulation were unavailable in this browser surface, so those remain limited to source inspection.

### Verification commands

- `npm test`: **PASS** — 104 tests, 104 passed, 0 failed.
- `npm run lint`: **PASS**.
- `npm run typecheck`: **PASS**.
- `npm run build`: **PASS**.
- `npm ls --depth=0`: **PASS**.
- `npm audit`: **PASS** — 0 vulnerabilities.
- Real PostgreSQL baseline remains preserved: migrations 0001–0008, checksums, idempotency, RLS, tenant isolation, least privilege, rollback, and state-constraint checks previously completed with `SECURITY_TESTS_OK` on `axiom_phase3_8_verification_20261219_2227`.

### Phase 3 decision

Phase 3 remains **INCOMPLETE**. The remaining gates are live Auth0/OIDC and real session/callback verification, full CSRF/session review against deployed authentication, protected API testing with real Auth0 sessions, complete desktop/tablet/mobile browser acceptance, and the mandatory project-wide proof-system and operational requirements. No Phase 9 work, Stellar activity, external account creation, or database changes were performed.

## 2026-12-19 — Live Auth0 readiness and browser acceptance preparation

- Added `docs/AUTH0_SETUP.md` with the exact installed SDK configuration checklist, required environment variable names, Regular Web Application type, callback/logout/origin URL patterns, effective SDK scopes, cookie/session requirements, MFA/recovery review, and sanitized live-verification procedure.
- No Auth0 tenant, application, external account, credentials, or provider setting was created or changed. Live Auth0 remains **UNVERIFIED**.
- The prior real PostgreSQL 18.7 verification of migrations 0001–0008 and `SECURITY_TESTS_OK` on `axiom_phase3_8_verification_20261219_2227` remains valid and unchanged.
- Browser evidence remains local-only: the permitted in-app browser provides a `639x582` viewport, exercising the mobile/tablet CSS breakpoint. Home and design-system pages had no horizontal overflow; navigation, labeled controls, skip-link focus, generic dashboard failure state, and development security headers were checked. Desktop-width and reduced-motion emulation are unavailable in this browser surface, so complete three-breakpoint browser acceptance remains **BLOCKED/UNVERIFIED**.
- Required next step is an approved Auth0 test tenant and secure local configuration, followed by provider-backed OIDC/session/CSRF/API tests and complete desktop, tablet, and mobile viewport review.

### Final readiness command note — 2026-12-19

The requested commands completed with `npm test` 104/104 passing, lint passing, typecheck passing, `npm ls --depth=0` passing, and `npm audit` reporting 0 vulnerabilities. A parallel invocation briefly exposed a `.next/dev/types` race between `typecheck` and `next build`; the build was rerun alone and completed successfully. No source defect was present.

## 2026-12-19 — Phase 9 Workstream A historical replay

### Implementation

- Added a read-only historical replay path to `PostgresDecisionLedgerRepository`. It uses the decision's pinned policy version, stored evaluator version, request inputs, evidence-reference structure, and ordered decision events.
- The replay compares reconstructed policy outcome, reason codes, and limit comparisons with the recorded evaluation. It returns explicit `matched`, `mismatch`, `incomplete_evidence`, or `unsupported_evaluator` states and never substitutes the current policy.
- Added `GET /api/v1/workspaces/{workspaceId}/decisions/{decisionId}/replay` under the existing `ledger:read` authorization boundary. Added a read-only historical replay section to the decision detail page.

### Verification

- `npm test`: **PASS** — 109 tests, 109 passed, 0 failed.
- `npm run lint`: **PASS**.
- `npm run typecheck`: **PASS**.
- `npm run build`: **PASS**.
- `npm ls --depth=0`: **PASS**.
- `npm audit`: **PASS** — 0 vulnerabilities.
- New replay tests cover exact policy-version selection, matching and mismatching evaluations, missing policy/history/evidence, unsupported evaluator versions, no mutation of the input record, role access, cross-workspace denial, unauthenticated denial, and invalid IDs.

These are local unit, injected-handler, and existing PGlite-backed tests. No new real PostgreSQL database was created or used for this workstream. A permitted local browser check at 639x582 verified the public shell had no horizontal overflow, the skip link received keyboard focus, and the protected dashboard returned a generic unavailable state without a session. The authenticated replay workflow, desktop and reduced-motion variants remain unverified. Workstreams B and C remain unimplemented.

## Phase 9 Workstream A independent review — 2026-12-19

The initial replay tests and implementation were reviewed independently. A confirmed gap was found in append-only history consistency validation. Required event types were checked, but event payloads and actor attribution were not. This could have produced a false-positive `matched` status if the policy-evaluation or authorization history disagreed with the decision snapshot.

The remediation validates event ordering, duplicate event types, request submission attribution, policy-evaluation details, authorization details, status consistency, and policy-record consistency. Any inconsistency returns `incomplete_evidence` with diagnostic type names and `deterministic: false`. The replay remains read-only and uses the existing `ledger:read` authorization boundary.

Verification results after remediation:

- `npm test`: **PASS** — 112 tests, 112 passed, 0 failed.
- `npm run lint`: **PASS**.
- `npm run typecheck`: **PASS**.
- `npm run build`: **PASS**.
- `npm ls --depth=0`: **PASS**.
- `npm audit`: **PASS** — 0 vulnerabilities.
- Browser: unauthenticated fail-closed behavior and public layout checks completed at 1280x720. Authenticated replay was not exercised because no session was available.
- Real PostgreSQL: no new verification run. Existing 18.7 migration and security evidence remains unchanged.

## Phase 9 Workstream B verification — 2026-12-19

Implementation tests cover valid approval, policy rejection, inclusive review thresholds, active policy-version pinning, missing and inactive policies, unsupported evaluators, invalid inputs, oversized input, role access, unauthenticated access, cross-workspace denial, origin denial, repository failures, no-store responses, and sensitive-data non-disclosure.

Verification results:

- `npm test`: **PASS** — 117 tests, 117 passed, 0 failed.
- `npm run lint`: **PASS**.
- `npm run typecheck`: **PASS**.
- `npm run build`: **PASS**. The simulation API and website route were present in the route manifest.
- `npm ls --depth=0`: **PASS**.
- `npm audit`: **PASS** — 0 vulnerabilities.
- Browser: simulation route inspected at 1280x720. The unauthenticated page failed closed with a generic unavailable state and no horizontal overflow. Authenticated form and result states were not exercised.
- Real PostgreSQL: no new verification run because no database object, migration, grant, or RLS policy changed. Existing real PostgreSQL evidence remains preserved.

## Workstream B independent review — 2026-12-19

The review traced the simulation request through the route, handler, authorization boundary, workspace transaction, active-agent query, active-policy query, and pure evaluator. The transaction performs only membership, agent, and policy reads plus transaction-local context setup. It does not call any mutation repository or worker.

Review tests confirmed role access, cross-workspace denial, missing-agent handling, repository failure handling, no-store responses, generic errors, sensitive-data exclusion, and handler routing without decision creation. No new real PostgreSQL verification was performed. Existing PostgreSQL evidence remains preserved.
## 2026-12-21 — Workstream C verification

Added Security Center aggregation tests for commitment presence versus verification, inconsistent confirmed anchor evidence, distinct unknown/pending/failed/unavailable states, tenant-scoped authorization, unauthenticated and foreign-workspace denial, no-store responses, sensitive-field exclusion, and read-only routing.

Results:
- `npm test`: PASS — 122 tests, 122 passed, 0 failed.
- `npm run lint`: PASS.
- `npm run typecheck`: PASS.
- `npm run build`: PASS. The Security Center API and page appear in the route manifest.
- `npm ls --depth=0`: PASS.
- `npm audit`: PASS — 0 vulnerabilities.
- Real PostgreSQL: no new run. Existing migrations 0001–0008, checksum, idempotency, RLS, tenant-isolation, least-privilege, rollback, and state-constraint evidence remains preserved.
- Browser: no authenticated Security Center workflow was claimed. The page has not received authenticated desktop, tablet, or mobile acceptance.
## 2026-12-21 — Workstream C independent review remediation

Review finding fixed: the Security Center previously accepted any non-empty persisted verification-result text when counting a confirmed anchor. The read-side predicate now requires the exact adapter-produced success result and sensible timestamp ordering. No live Stellar operation or real PostgreSQL verification was performed for this correction.
## 2026-12-21 — Workstream C review clarification

The Security Center now suppresses the expected contract reference when a workspace contains multiple distinct expected contracts. It shows a contract only when the aggregate contains one unambiguous value. This prevents a lexicographically selected contract from being mistaken for the current or confirmed contract.

## 2026-12-21 — Workstream C independent security review result

The review confirmed authorization, tenant isolation, no-store responses, sensitive-field exclusion, read-only repository execution, and explicit non-success states. It added regression coverage for malformed persisted verification evidence and confirmed-anchor ambiguity.

- `npm test`: PASS — 122 tests, 122 passed, 0 failed.
- `npm run lint`: PASS.
- `npm run typecheck`: PASS.
- `npm run build`: PASS.
- `npm ls --depth=0`: PASS.
- `npm audit`: PASS — 0 vulnerabilities.
- Real PostgreSQL: not rerun.
- Live Stellar: not performed.

## 2026-12-21 — Independent verifier targeted remediation

The reviewed false-positive path was remediated without changing the v1 proof-bundle format or importing production commitment code. The verifier now independently enforces the approved production constraints for minor units, currencies, categories, timestamps, metadata, evidence, policy criteria, limit comparisons, authorization consistency, and historical event structure. Recursive validation and canonicalization reject nesting deeper than 32 levels before descent.

Regression tests construct self-consistent malformed snapshots, recompute their domain-separated commitments independently, and verify rejection. They cover invalid amounts, unsupported currency/category, impossible timestamps, invalid metadata/evidence/policy/authorization values, and excessive nesting. A valid lower-bound vector remains accepted, and the earlier abbreviated synthetic vector is retained as an explicitly rejected incomplete vector.

Latest remediation checks:
- `npm test`: PASS — 130 tests, 130 passed, 0 failed.
- `npm run lint`: PASS.
- `npm run typecheck`: PASS.
- `npm run build`: PASS.
- `npm ls --depth=0`: PASS.
- `npm audit`: PASS — 0 vulnerabilities.
- Fixed-vector CLI: PASS — exit code 0; chain status remained `unavailable`.

The original independent review remains historical evidence. A second independent review is still required.
- Browser: unauthenticated local route behavior only. No authenticated browser acceptance claimed.
## 2026-12-21 — Independent proof-bundle verifier

Added fixed-vector and tamper tests for the independent verifier. Coverage includes valid bundles, changed snapshots, salts, commitments, domain separators, algorithms, unsupported versions, unknown fields, duplicate fields, malformed encodings, Unicode, oversized records, and truncated input. A source-level test verifies the independent module does not import the production commitment verifier.

Latest local result:
- `npm test`: PASS — 127 tests, 127 passed, 0 failed.
- `npm run typecheck`: PASS.
- `npm run proof:verify -- <fixed local vector>`: PASS — exit code 0 with `status: "verified"`; the result explicitly reported `chain.status: "unavailable"`.
- Real PostgreSQL: not rerun. The verifier has no database access or schema change.
- Live Stellar: not performed.

## 2026-12-21 — Final independent verifier compatibility remediation

The independent verifier now requires production-canonical persisted text (NFC plus trim for purpose, evidence labels, policy names, and authorization reasons; trim-only for evidence reference keys) and enforces evidence/history creator-or-actor XOR and identifier uniqueness. Tests build each malformed snapshot, independently recompute its valid commitment, and assert rejection. Valid user and agent attribution alternatives and the existing valid v1 vector remain accepted.

Latest remediation results:
- `npm test`: PASS — 132 tests, 132 passed, 0 failed.
- `npm run lint`: PASS.
- `npm run typecheck`: PASS.
- `npm run build`: PASS.
- `npm ls --depth=0`: PASS.
- `npm audit`: PASS — 0 vulnerabilities.
- Fixed-vector CLI: PASS — exit code 0; status `verified`; chain status `unavailable`.
- Real PostgreSQL: no new run; existing PostgreSQL evidence is preserved.
- Live Stellar/Auth0/browser acceptance: not performed.

The first and second independent review documents remain unchanged historical evidence. A separate final independent review is still required.

## Local PostgreSQL runtime permission workflow follow-up

Read-only inspection of `axiom_runtime` found the latest migration attempt rolled
back with zero migration-history rows and no `axiom` schema. Migration 0001's
schema grant was still executing as the NOINHERIT `axiom_migrator`; later
migrations also had role-reset boundaries that could leave grants under that
login. The runner now applies owner DDL through `axiom_owner` and returns to the
authenticated migration identity before writing migration-history rows. Checksums
remain over the original migration files.

Focused migration runner regression tests: 7/7 passed. Windows PowerShell 5.1
script parsing and the production Credential Manager helper self-test passed.
Latest local checks: `npm test` 142/142, lint, typecheck, production build,
`npm ls --depth=0`, and `npm audit` (zero vulnerabilities) all passed. These are
local/unit results, not final real-PostgreSQL migration acceptance. The one
administrator-assisted workflow remains unexecuted; real runtime migrations,
checksum/idempotency, final RLS/security verification, and temporary privilege
revocation after that run remain required.

## Real PostgreSQL missing-context RLS regression follow-up

The real PostgreSQL verifier's failing assertion was identified as
`missing workspace context must expose no workspaces`: expected `rowCount` 0,
observed 1. Migration 0004's permissive workspace directory policy checked
active membership but did not require the workspace row to equal the
transaction-local `axiom.workspace_id`. Migration 0009 replaces that policy
with the context equality plus active Admin/Auditor checks; migration 0004 and
its recorded checksum are unchanged. The PGlite RLS suite applies 0009 and
passes 23/23, including the cleared-context regression. The real PostgreSQL
runtime was read-only confirmed at migrations 0001–0008 with matching
checksums; 0009 is not applied there yet.

The extended real verifier now checks migration names/checksums against source,
owner plus FORCE RLS on all AXIOM tables, cross-workspace agents, missing-context
agents, append-only table grants, and application denial of migration-history
access. Full local results after this source change: `npm test` 142/142,
lint/typecheck/build passed, dependency listing passed, npm audit found zero
vulnerabilities, and Windows PowerShell 5.1 parser/production-helper self-tests
passed. No administrator-assisted workflow or real verifier execution was
performed in this follow-up; PostgreSQL acceptance remains incomplete.

## 2026-12-22 — verifier table-inventory fixture correction

The later failing check was not an AXIOM migration table: the verifier-created
`axiom.default_privilege_probe` lacked RLS and was included by the subsequent
schema-wide relation inventory. The verifier now drops it and asserts absence
before inventorying protected tables. A regression test prevents that ordering
regression. A fresh read-only runtime inspection found all 15 application
tables owned by `axiom_owner` with FORCE RLS. The consolidated runner applied
migration 0009 idempotently twice, verified all nine migration hashes, and
passed migration- and application-identity inspections. It then stopped at its
hidden administrator password prompt because no matching Credential Manager
item was available; no password was entered and no verifier database was
created by that invocation. `npm test` passed 143/143; lint, typecheck, build,
dependency listing, audit (zero vulnerabilities), and Windows PowerShell
5.1.19041.6456 helper/preflight checks passed. Full real-verifier completion
remains pending.

## 2026-12-22 — audit-event verifier input regression

After the probe-table fix, the real verifier reached the synthetic
`workspace.name.updated` audit insert and PostgreSQL rejected its missing
`target_id` (NOT NULL). Production schema and repository contract require a
target; production supplies the workspace ID. The verifier fixture now supplies
that ID in the Admin success and Operator/Auditor denied attempts. A focused
regression checks that all three audit fixtures include a target and that the
migration constraint and production caller remain intact. The failed
verifier-owned database and role were recorded as cleaned up by the verifier's
`finally` block. Focused tests: 25/25. Full `npm test`: 144/144; lint,
typecheck, build, dependency list, npm audit (zero vulnerabilities), and
PowerShell 5.1.19041.6456 tests passed. The corrected disposable-database
verifier still needs one hidden local administrator prompt and has not yet
completed; PostgreSQL is not marked complete.
