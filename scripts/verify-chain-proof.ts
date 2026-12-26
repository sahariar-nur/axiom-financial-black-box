import { readFile } from "node:fs/promises";
import { Networks, rpc } from "@stellar/stellar-sdk";
import { verifyProofBundleJson } from "../src/server/crypto/independent-proof-verifier";
import { STELLAR_TESTNET_RPC_URL, verifySuccessfulTransaction } from "../src/server/stellar/testnet-anchor";

const CONTRACT_ID = "CBATZA3BW7IXSODEXIR75S7DAHJ775W4A3IOB6EOHK5RKBJ5MOV6VUK3";

class VerificationError extends Error {}

async function readExpectation(path: string) {
  if (path === "--public") {
    return {
      scope: "public_event",
      transactionHash: "cf0002c6c95750465a7dd4510181cde201d55f2eee2868aeb70cc60474a9bf00",
      commitment: "5d01d24ca6dd87100fe29183727f054b90b5239dcce7457cf11954525771c907",
    };
  }
  const parsed = JSON.parse(await readFile(path, "utf8"));
  const result = verifyProofBundleJson(JSON.stringify(parsed?.proofBundle));
  if (result.status !== "verified" || !result.commitment) throw new VerificationError("proof_bundle_invalid");
  const chain = parsed.chainEvidence;
  if (chain?.network !== "stellar-testnet" || chain.contractId !== CONTRACT_ID
    || typeof chain.transactionHash !== "string" || !/^[0-9a-f]{64}$/.test(chain.transactionHash)
    || (chain.event?.commitment !== undefined && chain.event.commitment !== result.commitment)) {
    throw new VerificationError("chain_metadata_invalid");
  }
  return { scope: "private_bundle_and_event", transactionHash: chain.transactionHash, commitment: result.commitment };
}

async function main(): Promise<void> {
  if (process.argv.length !== 3) throw new VerificationError("Usage: npm run proof:verify-chain -- <export.json|--public>");
  const expected = await readExpectation(process.argv[2]);
  const server = new rpc.Server(STELLAR_TESTNET_RPC_URL);
  if ((await server.getNetwork()).passphrase !== Networks.TESTNET) throw new VerificationError("wrong_network");
  if ((await server.getHealth()).status !== "healthy") throw new VerificationError("rpc_unavailable");
  const transaction = await server.getTransaction(expected.transactionHash);
  if (transaction.status === rpc.Api.GetTransactionStatus.NOT_FOUND) throw new VerificationError("history_unavailable");
  const evidence = transaction.status === rpc.Api.GetTransactionStatus.SUCCESS
    ? verifySuccessfulTransaction(transaction, CONTRACT_ID, expected.commitment)
    : null;
  if (!evidence || evidence.transactionHash !== expected.transactionHash) throw new VerificationError("chain_event_mismatch");
  console.log(JSON.stringify({ status: "verified", scope: expected.scope, network: "stellar-testnet", ...evidence }));
}

void main().catch((error: unknown) => {
  // File and parser errors may include private paths or fragments of a bundle.
  console.log(JSON.stringify({ status: "unavailable", reason: error instanceof VerificationError ? error.message : "verification_failed" }));
  process.exitCode = 1;
});
