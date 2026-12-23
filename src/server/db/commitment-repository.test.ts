import test from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { retryDelayMs } from "./postgres-commitment-repository";

test("outbox retry backoff is bounded and increases by attempt", () => {
  assert.equal(retryDelayMs(0), 30_000);
  assert.equal(retryDelayMs(1), 30_000);
  assert.equal(retryDelayMs(2), 60_000);
  assert.equal(retryDelayMs(5), 8 * 60_000);
  assert.equal(retryDelayMs(8), 60 * 60_000);
  assert.equal(retryDelayMs(99), 60 * 60_000);
});

test("one-time recovery locks only the mutable outbox row in its decision join", async () => {
  const source = await readFile(join(process.cwd(), "src/server/db/postgres-commitment-repository.ts"), "utf8");
  const recovery = source.slice(source.indexOf("async authorizeRecovery"), source.indexOf("async claimNext"));
  assert.match(recovery, /FOR UPDATE OF o/);
  assert.doesNotMatch(recovery, /FROM axiom\.anchor_outbox o[\\s\\S]*FOR UPDATE`/);
});

test("recovery can persist a new transaction hash only after its old hash is recorded", async () => {
  const source = await readFile(join(process.cwd(), "src/server/db/postgres-commitment-repository.ts"), "utf8");
  const persist = source.slice(source.indexOf("async persistExternalTransactionId"), source.indexOf("async persistExpectedContractId"));
  assert.match(persist, /o\.attempt_count > 1/);
  assert.match(persist, /recovery\.outcome = 'recovery_authorized'/);
  assert.match(persist, /recovery\.external_transaction_id = o\.external_transaction_id/);
  assert.match(persist, /SET external_transaction_id = \$1/);
});
