# AXIOM verified demo evidence

## Database identity and record reconciliation

The protected application runtime uses PostgreSQL database `axiom_runtime` on `127.0.0.1:5432` through the restricted `axiom_runtime_login` connection. The approved records were present; context-free inspection returned zero rows because the tables use FORCE RLS. Under the normal `axiom_app` transaction context, the workspace, Admin membership, agent, decision, commitment, outbox, attempts, and audit history were all verified.

The original failed transaction hash remains preserved as historical evidence:

`b5c45c41444fab0986383d72213d948938bfd16a0e8a6af1dc1ae152a905c0e6`

Its authoritative Testnet result was NOT_FOUND within the RPC retention window. No historical hash or attempt was overwritten.

## Confirmed anchor

- Workspace: `a5a7e0d0-3b44-4c0b-9fd6-2fdd4a5e1c11`
- Decision: `810efbe6-4ec2-42ce-93f2-eae446467333`
- Commitment: `5d01d24ca6dd87100fe29183727f054b90b5239dcce7457cf11954525771c907`
- Outbox: `72e4196c-c193-4190-986f-0d24b416f9c7`
- Recovery generation: `2`
- Transaction: `cf0002c6c95750465a7dd4510181cde201d55f2eee2868aeb70cc60474a9bf00`
- Contract: `CBATZA3BW7IXSODEXIR75S7DAHJ775W4A3IOB6EOHK5RKBJ5MOV6VUK3`
- Network: Stellar Testnet
- Ledger: `6402452`
- Event: topics `AXIOM`, `anchor`, `1`; event data equals the commitment.

The database outbox is `confirmed` only after direct RPC `SUCCESS` and exact event verification. The independent verifier queried Testnet directly and returned `verified` for the exported bundle.

## Recovery migration repair

Migration `0013_reconcile_recovery_generation.sql` repaired the missing derived generation field from the preserved first recovery audit. Migrations `0014` and `0015` allow pending/submitted reconciliation and verified processing-to-confirmed transitions while retaining FORCE RLS and immutable identity fields. Migration history contains all 15 source checksums.

## Demo steps

1. Follow [`docs/PUBLIC_SETUP.md`](PUBLIC_SETUP.md) to configure a local PostgreSQL/Auth0 environment, then start the website with `npm run dev`.
2. Sign in through Auth0 and open the decision details page for the decision above.
3. Confirm the page shows `Confirmed on Stellar Testnet` and the transaction hash.
4. Select **Export independent proof bundle**.
5. Run `npm run proof:verify-chain -- <exported-proof.json>` and require `{"status":"verified"}`.

The export is intentionally protected and contains private proof material. It must be handled as demo evidence and must not be published with credentials or signing material.
