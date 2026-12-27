import { readFile } from "node:fs/promises";
import { Networks, rpc, scValToNative, StrKey } from "@stellar/stellar-sdk";
import { verifyProofBundleJson } from "../src/server/crypto/independent-proof-verifier";
import { STELLAR_TESTNET_RPC_URL, verifySuccessfulTransaction } from "../src/server/stellar/testnet-anchor";

import { anchor, gateContract, gateFlows } from "../src/shared/testnet-evidence";

const CONTRACT_ID = anchor.contractId;

class VerificationError extends Error {}

async function readExpectation(path: string) {
  if (path === "--public") {
    return { scope: "public_event", ...anchor };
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

async function verifyGate(server: rpc.Server) {
  for (const flow of gateFlows) {
    for (const [status, ledger, hash] of flow.events) {
      const tx = await server.getTransaction(hash);
      if (tx.status !== rpc.Api.GetTransactionStatus.SUCCESS || tx.txHash !== hash || tx.ledger !== ledger) {
        throw new VerificationError("gate_transaction_unverified");
      }
      const events = tx.events.contractEventsXdr.flat().filter(event =>
        event.contractId && StrKey.encodeContract(event.contractId.toBytes()) === gateContract);
      if (events.length !== 1) throw new VerificationError("gate_event_missing_or_ambiguous");
      const body = events[0].body.value;
      const [domain, name, id, transition] = body.topics.map(value => scValToNative(value));
      const data = scValToNative(body.data);
      if (body.topics.length !== 4 || domain !== "AXIOM" || name !== "human_approval"
        || !(id instanceof Uint8Array) || Buffer.from(id).toString("hex") !== flow.requestId
        || !(data instanceof Uint8Array) || Buffer.from(data).toString("hex") !== flow.commitment
        || !Array.isArray(transition) || transition.length !== 1 || transition[0] !== status) {
        throw new VerificationError("gate_event_mismatch");
      }
    }
  }
  console.log(JSON.stringify({ status: "verified", network: "stellar-testnet", contractId: gateContract, flows: gateFlows }));
}

async function main(): Promise<void> {
  if (process.argv.length !== 3) throw new VerificationError("Usage: npm run proof:verify-chain -- <export.json|--public|--gate>");
  const expected = process.argv[2] === "--gate" ? null : await readExpectation(process.argv[2]);
  const server = new rpc.Server(STELLAR_TESTNET_RPC_URL);
  if ((await server.getNetwork()).passphrase !== Networks.TESTNET) throw new VerificationError("wrong_network");
  if ((await server.getHealth()).status !== "healthy") throw new VerificationError("rpc_unavailable");
  if (!expected) return verifyGate(server);
  const transaction = await server.getTransaction(expected.transactionHash);
  if (transaction.status === rpc.Api.GetTransactionStatus.NOT_FOUND) throw new VerificationError("history_unavailable");
  const evidence = transaction.status === rpc.Api.GetTransactionStatus.SUCCESS
    ? verifySuccessfulTransaction(transaction, CONTRACT_ID, expected.commitment)
    : null;
  if (!evidence || evidence.transactionHash !== expected.transactionHash
    || (expected.scope === "public_event" && evidence.ledger !== anchor.ledger)) throw new VerificationError("chain_event_mismatch");
  console.log(JSON.stringify({ status: "verified", scope: expected.scope, network: "stellar-testnet", ...evidence }));
}

void main().catch((error: unknown) => {
  // File and parser errors may include private paths or fragments of a bundle.
  console.log(JSON.stringify({ status: "unavailable", reason: error instanceof VerificationError ? error.message : "verification_failed" }));
  process.exitCode = 1;
});
