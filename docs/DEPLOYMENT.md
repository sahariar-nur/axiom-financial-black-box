# AXIOM Deployment Record

**Current checkpoint:** 2026-12-24  
**Status:** PARTIALLY IMPLEMENTED / BLOCKED BEFORE JUDGE ACCEPTANCE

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

The public landing page is reachable over HTTPS. The active deployment is `50fc4c41-6e90-42a1-8251-411b7b843959`, built from commit `36fb77c`.

## Auth0

The existing Regular Web Application is configured for the Railway origin:

- callback: `https://axiom-financial-black-box-production.up.railway.app/auth/callback`
- logout: `https://axiom-financial-black-box-production.up.railway.app/`
- web origin: `https://axiom-financial-black-box-production.up.railway.app`

The live `/auth/profile` endpoint returned the authenticated session profile in Chrome. Secrets are stored only in Railway environment-variable management and are intentionally omitted from this record.

## Source/deployment blocker

GitHub `main` is at `1a116cd`, with migration-image fix `9b4d6a2`. Railway did not detect these commits. Its source editor reports **No repositories found — try a different search** and offers **Configure GitHub App**. The latest pre-deploy failure therefore ran the older image and reported that `/app/src/server/db/migrate.ts` was missing.

The next action is to authorize Railway's GitHub App for `sahariar-nur/axiom-financial-black-box`, then verify a deployment from current `main`. This is an account-permission step; no source disconnect or duplicate service was performed.

## Acceptance still open

- Hosted migrations and schema verification.
- Synthetic Demo Workspace seed and read-only judge path.
- Hosted dashboard, ledger, policy, evidence and proof-verifier journey.
- Standalone worker or an explicitly verified schedule for the existing route-triggered outbox.
- Fresh-browser unauthorized-write rejection and responsive acceptance.
- DoraHacks Demo URL update after the public demo passes all checks.

No new Stellar anchor, payment execution, private-key transfer or unsupported production claim was made.
