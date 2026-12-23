# AXIOM Stellar Testnet Contract Deployment

**Date:** 2026-12-21
**Result:** Contract deployed and independently verified on Testnet
**Network checked:** Stellar Testnet / `Test SDF Network ; September 2015`

## Authorized deployment result — 2026-12-21

The final preflight passed, and the existing Wasm was deployed once using the secure-store identity `axiom-testnet-deployer`.

| Item | Evidence |
|---|---|
| Network | Stellar Testnet / `Test SDF Network ; September 2015` |
| RPC | `https://soroban-testnet.stellar.org` |
| Deployer public key | `GABV5A4UGIZTIYNOA2EPWWV5RUYS5RKETQZTJXLSQX5ZIQG4JB4JXBQH` |
| Wasm path | `target/wasm32v1-none/release/axiom_commitment_anchor.wasm` |
| Wasm size | 6,943 bytes |
| Wasm SHA-256 | `1BD1F3111AF69C664540C65E225542D668DD104D6D0017F2C3326FD3FA245DC5` |
| Wasm upload transaction | `b7efc95882dbe94058b3a8275b056265f1c0cce368c71500019d6c145e892066` |
| Upload RPC status | `SUCCESS`, ledger `6371105`, `2026-12-21T18:53:02Z` |
| Contract deployment transaction | `da9019156bc4eb8cc9fd0ccf4db148ed572fe4a791a1b78c0f3575f9c6406333` |
| Deployment RPC status | `SUCCESS`, ledger `6371107`, `2026-12-21T18:53:12Z` |
| Contract ID | `CBATZA3BW7IXSODEXIR75S7DAHJ775W4A3IOB6EOHK5RKBJ5MOV6VUK3` |
| Upload fee charged | 51,431,857 stroops (5.1431857 XLM) |
| Deployment fee charged | 96,948 stroops (0.0096948 XLM) |
| Total fees charged | 51,528,805 stroops (5.1528805 XLM) |
| Post-deployment native balance | 9,994.8471195 XLM |

The upload RPC return value contained the exact canonical Wasm hash. The deployment RPC return value contained the contract ID above. The deployment transaction's `create_contract` executable also contained the exact canonical Wasm hash.

Read-only post-deployment verification passed:

```powershell
stellar contract info hash --contract-id CBATZA3BW7IXSODEXIR75S7DAHJ775W4A3IOB6EOHK5RKBJ5MOV6VUK3 --network testnet
stellar contract info interface --contract-id CBATZA3BW7IXSODEXIR75S7DAHJ775W4A3IOB6EOHK5RKBJ5MOV6VUK3 --network testnet --output json-formatted
```

The returned hash matched the local artifact, and the interface contained `anchor`, `get_anchor`, `AnchorEvent`, `AnchorRecord`, and `AnchorError`. No `anchor` or `get_anchor` invocation was made.

## Historical pre-deployment result (preserved)

The deployment procedure stopped before signing because the current Wasm artifact hash did not match the hash supplied in the approved deployment instructions and recorded in the preflight documentation. The safety rule required stopping rather than replacing the artifact or silently correcting the record.

| Check | Result |
|---|---|
| Stellar CLI version | PASS — `30.1.0` |
| Testnet RPC | PASS — `https://soroban-testnet.stellar.org/` |
| Testnet passphrase | PASS — `Test SDF Network ; September 2015` |
| Secure-store identity | PASS — `axiom-testnet-deployer` available |
| Deployer public key | PASS — `GABV5A4UGIZTIYNOA2EPWWV5RUYS5RKETQZTJXLSQX5ZIQG4JB4JXBQH` |
| Testnet balance | PASS — `10000.0000000` native XLM |
| Wasm path | PASS — `target/wasm32v1-none/release/axiom_commitment_anchor.wasm` |
| Wasm size | PASS — `6,943` bytes |
| Wasm SHA-256 | **FAIL — recorded value differs from actual value** |
| Deployment transaction | NOT ATTEMPTED |
| Contract ID | NOT AVAILABLE |
| Authoritative deployment confirmation | NOT AVAILABLE |

## Hash discrepancy

The value recorded in the approved preflight/instructions at the time of this blocked attempt was the following **historical, incorrect transcription**:

```text
1BD1F3111AF69C664540C65E225542D668DD1047D6D0017F2C3326FD3FA245DC
```

The blocked attempt also recorded the following **historical, incorrectly transcribed “actual” value**:

```text
1BD1F3111AF69C664540C65E225542D668DD1047D6D0017F2C3326FD3FA245DC5
```

The later read-only investigation established the authoritative 64-character artifact hash as:

```text
1BD1F3111AF69C664540C65E225542D668DD104D6D0017F2C3326FD3FA245DC5
```

The artifact size remained 6,943 bytes, and no source or artifact file was changed during this deployment attempt. The original values above are preserved as historical evidence of the transcription discrepancy; future checks must use the authoritative value.

## Historical commands and state before deployment authorization

These checks were read-only:

```powershell
stellar --version
stellar network ls --long
stellar keys ls --long
stellar keys public-key axiom-testnet-deployer
Get-FileHash target/wasm32v1-none/release/axiom_commitment_anchor.wasm -Algorithm SHA256
Invoke-RestMethod https://horizon-testnet.stellar.org/accounts/<PUBLIC_KEY>
```

At that historical checkpoint, the deployment command was **not** executed:

```powershell
stellar contract deploy `
  --network testnet `
  --wasm target/wasm32v1-none/release/axiom_commitment_anchor.wasm `
  --source-account axiom-testnet-deployer
```

No private key was accessed or displayed in that historical checkpoint. No application configuration or `.env` file was modified.

## Historical required next action

An authorized operator must reconcile the recorded hash with the actual artifact and explicitly approve which evidence is authoritative. Do not rebuild, replace, or deploy the artifact until that discrepancy is resolved and the final SHA-256 is independently recorded. After resolution, rerun all mandatory pre-deployment checks and use the original transaction hash for any uncertain submission outcome.

**Historical classification: DEPLOYMENT BLOCKED — AUTHORITATIVE CONFIRMATION NOT ESTABLISHED**

## Hash correction note — 2026-12-21

`docs/STELLAR_WASM_HASH_DISCREPANCY_INVESTIGATION.md` established the canonical artifact hash and identified the variants preserved above. This correction preserved the historical blocked result; the later authorized deployment evidence is recorded above.

## Current final status

The authorized deployment completed once. Both submitted transactions reached authoritative Testnet RPC `SUCCESS`, the returned contract ID is independently readable, and the deployed Wasm hash and interface match the local artifact.

No contract method was invoked and no decision commitment was submitted. Application live configuration remains unchanged.

**STELLAR TESTNET CONTRACT DEPLOYED AND VERIFIED**
