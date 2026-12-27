# Architecture and security boundaries

## From proposal to receipt

1. Next.js serves the browser and same-origin API. The Auth0 SDK reads the session. The server maps issuer and subject to an active internal user and checks membership and permission for each workspace operation. Admin manages policy and credentials, Operator authorizes decisions and Auditor has read access. These application roles are distinct from Soroban signer addresses.
2. An agent calls `POST /api/v1/agent/decisions` with a scoped bearer credential. The credential transaction locks the lookup row, checks expiry, revocation, lockout and secret, and requires an active agent. This endpoint does not call a model.
3. PostgreSQL transactions enter `axiom_app` with transaction-local context. Tenant tables use FORCE RLS. The shared rate-limit table has no direct runtime grants and is accessed through a restricted function. Keep migration credentials out of web requests.
4. The decision ledger serializes duplicate submissions, evaluates integer minor units against a versioned policy and retains history for replay. Review and authorization are separate operations. No payment is sent.
5. Commitment preparation stores a salted snapshot and durable outbox job together. The [v1 verifier](PROOF_BUNDLE_FORMAT.md) recomputes the record independently. The protected export can also carry chain evidence outside the inner bundle.
6. The outbox worker claims work under a lease. The adapter persists the expected contract and signed transaction hash before broadcast. Reconcile ambiguous outcomes against Testnet before considering any retry. A queued job or a locally valid bundle is insufficient to establish inclusion.

## Exposure and operations

- Only configure the public demo against a dedicated synthetic workspace. It requires a matching name, configured membership and synthetic decision flags. It still displays free text, agent descriptions and evidence references. Never mix real data into that workspace. HTTP reads cannot enqueue work or return the private bundle.
- The signing adapter requires an explicitly enabled Testnet configuration and a Stellar CLI secure-store identity. The hosted demo has no managed signer or scheduled worker. Keep signing disabled when either is absent. Never pass a raw signing key to the web app.
- Railway builds the Dockerfile and needs a separate migration step. A GitHub-triggered deployment can report its full commit through `GET /api/version` using [Railway's Git variable](https://docs.railway.com/variables/reference). A null revision means unknown. Compare with GitHub and the provider deployment record. The response is metadata, not an attestation.
- Auth0 configuration, operator provisioning, database access and RPC availability remain external trust boundaries. A compromised operator can misstate evidence. Record integrity alone cannot prove a claim or protect a leaked export.

## Code map

| Boundary | Implementation |
| --- | --- |
| Session and permissions | `src/proxy.ts`, `src/server/auth/`, `src/server/api/handlers.ts` |
| Transactions and lifecycle | `src/server/db/workspace-transaction.ts`, `postgres-decision-ledger-repository.ts`, `db/migrations/` |
| Proof and reconciliation | `src/server/crypto/`, `src/server/db/postgres-commitment-repository.ts`, `postgres-outbox-worker.ts`, `src/server/stellar/testnet-anchor.ts` |
| Shared UI | `src/components/frame.tsx` and `foundation.css` serve the public and protected routes. `src/app/dashboard/layout.tsx` uses the authenticated workspace routes. |
| Public projection | `src/server/demo/public-demo.ts` → `src/app/api/demo/route.ts` → `src/app/demo/page.tsx` |
| Contracts | [Testnet references and recovery boundaries](STELLAR.md) |

## Public verification

The Next.js root opens the governance overview. The `/demo` route opens Decision Lab. GitHub Pages uses the same component with hash navigation and no protected server. The lab imports the same policy evaluator and bounded amount validator as the server. Scenarios are ephemeral. Changing a field cannot save or authorize a request. The timeline includes a separate synthetic PostgreSQL verifier run. Its queued job was discarded with the disposable cluster. The public proof experiment uses the repository's independent-verifier test vector and its explicitly public salt. Never substitute a workspace export.

The two historical approval sequences can be checked with `npm run proof:verify-chain -- --gate`. This checks network, transaction, ledger, contract address, topic, request ID, status and commitment. The host application has no binding between Auth0 membership and the gate's fixed Stellar signer addresses. A historical event cannot authorize a new request.

## Hosting boundaries

A GitHub Pages deployment contains only the browser laboratory and source metadata in `api/version.json`. The full Next.js application uses `/api/version` with Railway, Vercel or Render Git metadata. A missing or malformed revision returns null. Always compare with the provider record.

Keep runtime PostgreSQL credentials separate from migrations. Use a direct connection for session-level migration locks. Requests use the same checked-out client throughout each transaction, transaction-local roles and workspace settings. Policy evaluation uses a shared transaction advisory lock keyed by workspace. Admin writes take its exclusive counterpart. This avoids requiring policy UPDATE visibility for a read under RLS. No hosted worker or signing process is installed by the lab deployment.

The authenticated decision detail view requests `GET .../decisions/{id}/commitment?optional=1`. An authorized reader receives a null commitment for an existing decision awaiting preparation. The default lookup and unknown decisions retain their 404 response.

## Synthetic proposal drafting

The Next.js Studio authenticates an active user at `POST /api/proposal`. The caller supplies a single bounded synthetic instruction. The server checks the origin and validates the language against a small spending vocabulary. It reserves user and global quotas together through the existing PostgreSQL rate limiter. A single configured provider receives just that instruction and a fixed extraction schema. Any response that differs from the validated amount, currency, category or purpose fails closed.

Only an explicit preview action copies the draft to the browser simulator. It cannot create a workspace decision, authorize a request, invoke a contract or pay a vendor. The Pages build excludes the Studio and blocks network connections. See [setup and limits](PUBLIC_SETUP.md#optional-ai-proposal-studio).
