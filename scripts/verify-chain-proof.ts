import { readFile } from "node:fs/promises";
import { Networks, rpc } from "@stellar/stellar-sdk";
import { verifyProofBundleJson } from "../src/server/crypto/independent-proof-verifier";
import { verifySuccessfulTransaction } from "../src/server/stellar/testnet-anchor";

const CONTRACT_ID = "CBATZA3BW7IXSODEXIR75S7DAHJ775W4A3IOB6EOHK5RKBJ5MOV6VUK3";
const RPC_URL = "https://soroban-testnet.stellar.org";
async function main(): Promise<void> {
  const path = process.argv[2]; if (!path) throw new Error("Usage: npm run proof:verify-chain -- <export.json>");
  const parsed = JSON.parse(await readFile(path, "utf8")) as { proofBundle?: unknown; chainEvidence?: { network?: unknown; contractId?: unknown; transactionHash?: unknown; event?: { commitment?: unknown } } };
  const bundleResult = verifyProofBundleJson(JSON.stringify(parsed.proofBundle));
  if (bundleResult.status !== "verified" || !bundleResult.commitment) throw new Error("proof_bundle_invalid");
  if (parsed.chainEvidence?.network !== "stellar-testnet" || parsed.chainEvidence.contractId !== CONTRACT_ID || typeof parsed.chainEvidence.transactionHash !== "string") throw new Error("chain_metadata_invalid");
  const server = new rpc.Server(RPC_URL);
  const network = await server.getNetwork();
  if (network.passphrase !== Networks.TESTNET) throw new Error("wrong_network");
  const health = await server.getHealth();
  if (health.status !== "healthy") throw new Error("rpc_unavailable");
  const transaction = await server.getTransaction(parsed.chainEvidence.transactionHash);
  const evidence = transaction.status === rpc.Api.GetTransactionStatus.SUCCESS
    ? verifySuccessfulTransaction(transaction, CONTRACT_ID, bundleResult.commitment)
    : null;
  if (!evidence || evidence.transactionHash !== parsed.chainEvidence.transactionHash) throw new Error("chain_event_mismatch");
  process.stdout.write(JSON.stringify({ status: "verified", network: "stellar-testnet", contractId: evidence.contractId, transactionHash: evidence.transactionHash, ledger: evidence.ledger, commitment: evidence.commitment, eventId: evidence.eventId }) + "\n");
}
void main().catch((error) => { process.stdout.write(JSON.stringify({ status: "unavailable", reason: error instanceof Error ? error.message : "verification_failed" }) + "\n"); process.exitCode = 1; });
