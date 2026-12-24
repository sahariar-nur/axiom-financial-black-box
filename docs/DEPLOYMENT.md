# AXIOM Deployment Record

**Current checkpoint:** 2026-12-24 (live endpoint rechecked at 14:46 UTC)
**Status:** VERIFIED LIVE for the public synthetic demo; production-security acceptance remains deferred

## Railway resources

- Project: `humble-nourishment`
- Web service: `axiom-financial-black-box`
- Database service: isolated Railway Postgres (`postgres-volume`)
- Public domain: <https://axiom-financial-black-box-production.up.railway.app/>
- Region: US East; replicas: 1
- Pre-deploy command: `npm run db:migrate`
- Start command: `npm run start -- -p 3000`
- Build command: `npm ci && npm run build`
- Dockerfile: `/Dockerfile`

The last directly observed Railway deployment is `5dfe9b89-0181-4b2b-a8fb-2683f1b6370c`, built from commit `c3e532b`; Railway reported **Deployment successful** for that deployment. The verified application source snapshot is `a86c83b`, followed by documentation-only closeout commit `36701e9`. The live `/demo`, `/api/demo`, and `/dashboard` endpoints were rechecked on 2026-12-24 and returned HTTP 200, but Railway's public HTTP response exposes no deployment SHA, so no newer deployed commit is claimed.

- Landing page: <https://axiom-financial-black-box-production.up.railway.app/>
- Public demo: <https://axiom-financial-black-box-production.up.railway.app/demo>
- Demo API: <https://axiom-financial-black-box-production.up.railway.app/api/demo>

## Auth0

The existing Regular Web Application is configured for the Railway origin:

- callback: `https://axiom-financial-black-box-production.up.railway.app/auth/callback`
- logout: `https://axiom-financial-black-box-production.up.railway.app/`
- web origin: `https://axiom-financial-black-box-production.up.railway.app`

The live `/auth/profile` endpoint returned the authenticated session profile in Chrome. Secrets are stored only in Railway environment-variable management and are intentionally omitted from this record.

## Source and deployment evidence

Railway's GitHub App is connected to `sahariar-nur/axiom-financial-black-box`. The last observed deployment was built from pushed `main` commit `c3e532b`; the image contains the migration runner and public demo route. The service uses the existing encrypted Auth0 and database variables plus two non-secret demo selectors: `AXIOM_PUBLIC_DEMO_WORKSPACE_ID` and `AXIOM_PUBLIC_DEMO_USER_ID`. The verified application source snapshot and later documentation-only closeout are recorded separately above; no public Railway metadata proves either is deployed.

The database is the isolated Railway Postgres service in the same project. Railway's pre-deploy command runs `npm run db:migrate`, and the hosted application read back the synthetic workspace, agent, policy, allowed and rejected decisions, commitment and outbox state.

## Public demo acceptance evidence

- Unauthenticated `GET /demo` rendered the deployed website and `GET /api/demo` returned hosted records marked `synthetic`.
- The demo showed the active policy, synthetic agent, one allowed decision and one rejected decision.
- The deployed proof verifier reported the allowed decision's commitment as `verified`; this means cryptographic commitment/proof integrity verification, not that the decision was correct or that a payment occurred.
- The allowed decision's outbox record remains `queued`; confirmed anchors are `0`. No new Stellar transaction or signing key is claimed.
- An unauthenticated `POST` to the normal decision API returned HTTP `403`.
- The normal protected dashboard still requires Auth0. The public route is GET-only and exposes only the configured synthetic workspace.

## Acceptance still open

- The public DoraHacks BUIDL page is live and includes the repository and demo links. The previously saved `AI` category is historical submission evidence; the current public page does not expose owner edit fields for a fresh category check.
- Full clean-browser Auth0 login/logout, MFA and recovery checks.
- Standalone worker deployment or an explicitly verified schedule for the existing route-triggered outbox.
- Cloud signing identity and a new anchor transaction; these are intentionally not configured.
- Full hosted tablet/mobile and WCAG acceptance.
- Operational production-security acceptance, backup recovery, monitoring and incident response.

No new Stellar anchor, payment execution, private-key transfer or unsupported production claim was made.
