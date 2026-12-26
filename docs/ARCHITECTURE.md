# Architecture and security boundaries

## From proposal to receipt

1. Next.js serves the browser and same-origin API. The Auth0 SDK reads the session. The server maps issuer and subject to an active internal user and checks membership and permission for each workspace operation. Admin manages policy and credentials, Operator authorizes decisions and Auditor has read access. These application roles are distinct from Soroban signer addresses.
2. An agent calls `POST /api/v1/agent/decisions` with a scoped bearer credential. The credential transaction locks the lookup row, checks expiry, revocation, lockout and secret, and requires an active agent. No model is connected.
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
| Public projection | `src/server/demo/public-demo.ts` → `src/app/api/demo/route.ts` → `src/app/demo/page.tsx` |
| Contracts | [Testnet references and recovery boundaries](STELLAR.md) |
