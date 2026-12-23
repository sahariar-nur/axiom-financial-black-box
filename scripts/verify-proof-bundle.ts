import { readFile } from "node:fs/promises";
import { verifyProofBundleJson } from "../src/server/crypto/independent-proof-verifier";

async function main(): Promise<void> {
  const path = process.argv[2];
  if (!path) {
    console.error("Usage: npm run proof:verify -- <proof-bundle.json>");
    process.exitCode = 2;
    return;
  }

  try {
    const input = await readFile(path, "utf8");
    const result = verifyProofBundleJson(input);
    process.stdout.write(`${JSON.stringify(result)}\n`);
    process.exitCode = result.status === "verified" ? 0 : 1;
  } catch {
    process.stdout.write(`${JSON.stringify({ status: "unavailable", reasonCodes: ["bundle_read_failed"], explanation: "The proof bundle could not be read." })}\n`);
    process.exitCode = 1;
  }
}

void main();
