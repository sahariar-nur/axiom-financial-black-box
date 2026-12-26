# Stellar Testnet evidence

## Commitment anchor

The [public transaction](https://stellar.expert/explorer/testnet/tx/cf0002c6c95750465a7dd4510181cde201d55f2eee2868aeb70cc60474a9bf00) is a historical synthetic example, separate from the hosted workspace. Run `npm run proof:verify-chain -- --public` to check the Testnet passphrase, RPC health, transaction hash, contract, protocol topics and event bytes. A Testnet reset or expired RPC history can make this check unavailable.

The anchor accepts opaque commitments from any caller and rejects zero, duplicate and unsupported records. It makes no statement about the identity of the submitter. No private salt goes on chain.

## Human approval gate

The human-approval gate is a separate Soroban contract package. It stores an opaque request commitment and immutable requester, reviewer, and approver roles. Three distinct synthetic Testnet signer identities were used, and every state transition requires the corresponding role's `Address.require_auth` authorization.

- **Network:** Stellar Testnet
- **Contract:** [`CABW6UDRB3PRNR26ADYJ5NJIBH6TQPV5KYI6NIMNMSILBWWZEVI7MX67`](https://stellar.expert/explorer/testnet/contract/CABW6UDRB3PRNR26ADYJ5NJIBH6TQPV5KYI6NIMNMSILBWWZEVI7MX67)
- **Deployment transaction:** [`313a8e20fb183998a8f3fc6fb7df0e43564ae9e3c77062d31da1e942939aa798`](https://stellar.expert/explorer/testnet/tx/313a8e20fb183998a8f3fc6fb7df0e43564ae9e3c77062d31da1e942939aa798)
- **Wasm SHA-256:** `2d805c8d237d92654eb3312cc58adaa1c5a9c6789d3373d8c956088096499e92`

**Flow A — SUBMIT → REVIEW → ALLOW**

- Submit: [`9d46e5cd70668c10246f8905934e45977a05870e444f378aee1f51415d5f7fd0`](https://stellar.expert/explorer/testnet/tx/9d46e5cd70668c10246f8905934e45977a05870e444f378aee1f51415d5f7fd0) — ledger `6415058`
- Review: [`33be52dbaf645e03ad94d2028a243d2442b79730c89719f0af3a43bd28eba9c6`](https://stellar.expert/explorer/testnet/tx/33be52dbaf645e03ad94d2028a243d2442b79730c89719f0af3a43bd28eba9c6) — ledger `6415061`
- Allow: [`18db397e0817f6c60d3668e451922d071893095962e3a142bf5ce7f5af70389f`](https://stellar.expert/explorer/testnet/tx/18db397e0817f6c60d3668e451922d071893095962e3a142bf5ce7f5af70389f) — ledger `6415062`
- Final state: `Allowed`

**Flow B — SUBMIT → REVIEW → REJECT**

- Submit: [`829ac326b1d5f9e58f07e3fd37933a1e1fce15793e717fe38bbdce5983d3ca11`](https://stellar.expert/explorer/testnet/tx/829ac326b1d5f9e58f07e3fd37933a1e1fce15793e717fe38bbdce5983d3ca11) — ledger `6415065`
- Review: [`47614e0c4cc6b20eabecae70fcc116db51068428eeb53432b445ae4bff50b3ce`](https://stellar.expert/explorer/testnet/tx/47614e0c4cc6b20eabecae70fcc116db51068428eeb53432b445ae4bff50b3ce) — ledger `6415066`
- Reject: [`35c26b367db07f65122dbb38e87b5db01c9adbd17687e7b3b48a83d38b17daad`](https://stellar.expert/explorer/testnet/tx/35c26b367db07f65122dbb38e87b5db01c9adbd17687e7b3b48a83d38b17daad) — ledger `6415067`
- Final state: `Rejected`

## Operations

These gate transactions demonstrate separate signers. The web ledger does not submit gate transitions. Before linking the two, bind each workspace role to an authenticated address and reconcile request ID, commitment, network, contract, event and final status before displaying chain approval.

Both contracts use persistent entries. The gate extends request lifetime on writes. Neither contract provides an automatic instance renewal service. Monitor instance, code and record lifetimes separately. Check archival and restoration before interpreting an unavailable entry. Preserve IDs, transaction hashes and original records during recovery. Replacing a contract cannot recreate its historical events.
