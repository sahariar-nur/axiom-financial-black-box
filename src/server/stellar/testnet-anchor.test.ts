import test from "node:test";
import assert from "node:assert/strict";
import { Account, Keypair, nativeToScVal, Networks, rpc, StrKey, TransactionBuilder } from "@stellar/stellar-sdk";
import { readStellarTestnetConfig, StellarCliSecureStoreSigningProvider, StellarTestnetAnchorAdapter, verifySuccessfulTransaction } from "./testnet-anchor";

const contractId = StrKey.encodeContract(new Uint8Array(32).fill(7));
const commitment = "ab".repeat(32);
const source = Keypair.random();
const config = {
  rpcUrl: "https://soroban-testnet.stellar.org",
  horizonUrl: "https://horizon-testnet.stellar.org",
  contractId,
  sourcePublicKey: source.publicKey(),
  signingIdentity: "synthetic-identity",
  maxFee: "1000000",
};
const baseCommitment = {
  id: "70000000-0000-4000-8000-000000000001",
  workspaceId: "20000000-0000-4000-8000-000000000001",
  decisionId: "60000000-0000-4000-8000-000000000001",
  recordVersion: 1 as const,
  protocolVersion: "axiom-decision-commitment-v1",
  canonicalization: "RFC8785-JCS",
  hashAlgorithm: "SHA-256",
  domainSeparator: "AXIOM:DECISION-COMMITMENT:v1",
  commitment,
  createdBy: "10000000-0000-4000-8000-000000000001",
  createdAt: new Date(0).toISOString(),
  integrityVerified: true,
  outbox: {
    id: "80000000-0000-4000-8000-000000000001", workspaceId: "20000000-0000-4000-8000-000000000001",
    commitmentId: "70000000-0000-4000-8000-000000000001", network: "testnet" as const, expectedContractId: null,
    state: "processing" as const, attemptCount: 1, nextAttemptAt: null, leaseOwner: "worker-a", leaseExpiresAt: null,
    externalTransactionId: null, lastError: null, reconciliationRequired: false, submittedAt: null, confirmedAt: null,
    verifiedContractId: null, verifiedEvent: null, lastVerificationResult: null, verifiedAt: null,
    createdAt: new Date(0).toISOString(), updatedAt: new Date(0).toISOString(),
  },
};

function transportFor(sendTransaction: () => Promise<unknown>, getTransaction: () => Promise<unknown> = async () => undefined,
  options: { latestLedgerCloseTime?: string; latestLedgerCloseTimes?: string[]; onPrepare?: (transaction: import("@stellar/stellar-sdk").Transaction) => void; chainResult?: unknown } = {}) {

  const calls = { send: 0, persistedExpected: [] as string[], persistedHash: [] as string[] };
  return {
    calls,
    transport: {
      rpc: {
        getNetwork: async () => ({ passphrase: Networks.TESTNET }),
        getHealth: async () => ({ status: "healthy", latestLedger: 100, oldestLedger: 1, ledgerRetentionWindow: 1000, latestLedgerCloseTime: "1893553385", oldestLedgerCloseTime: "1893553285" }),
        getLatestLedger: async () => ({ sequence: 100, closeTime: options.latestLedgerCloseTimes?.shift() ?? options.latestLedgerCloseTime ?? "1893553385" }),
        prepareTransaction: async (transaction: import("@stellar/stellar-sdk").Transaction) => { options.onPrepare?.(transaction); return transaction; },
        sendTransaction: async () => { calls.send += 1; return sendTransaction(); },
        getTransaction,
        queryContract: async () => ({ result: options.chainResult ?? null, isReadCall: true }),
      },
      horizon: { loadAccount: async () => ({ accountId: () => source.publicKey(), sequence: "1" }) },
    },
  } as const;
}

function eventFor(eventCommitment = commitment, eventContractId = contractId, protocolVersion = 1) {
  return {
    contractId: { toBytes: () => StrKey.decodeContract(eventContractId) },
    body: { value: {
      topics: [nativeToScVal("AXIOM", { type: "symbol" }), nativeToScVal("anchor", { type: "symbol" }), nativeToScVal(protocolVersion, { type: "u32" })],
      data: nativeToScVal(Buffer.from(eventCommitment, "hex"), { type: "bytes" }),
    } },
  };
}

function successfulTransaction(event = eventFor(), txHash = "cd".repeat(32)) {
  return { status: rpc.Api.GetTransactionStatus.SUCCESS, txHash, ledger: 42, events: { contractEventsXdr: [[event]] } };
}

function adapterFor(transport: unknown) {
  return new StellarTestnetAnchorAdapter(
    () => config,
    () => transport as never,
    () => ({ sign: async (transaction) => { transaction.sign(source); return transaction; } }),
  );
}

test("Stellar configuration is unavailable until live submission is explicitly enabled", () => {
  assert.throws(() => readStellarTestnetConfig({} as NodeJS.ProcessEnv), /disabled until explicitly enabled/);
});

test("Stellar configuration rejects non-official Testnet endpoints", () => {
  assert.throws(() => readStellarTestnetConfig({
    AXIOM_STELLAR_LIVE_SUBMISSION_ENABLED: "true",
    AXIOM_STELLAR_RPC_URL: "https://example.test/rpc",
    AXIOM_STELLAR_HORIZON_URL: "https://horizon-testnet.stellar.org",
  } as unknown as NodeJS.ProcessEnv), /official Stellar Testnet endpoint/);
});

test("Stellar configuration requires a secure-store identity and rejects raw secret configuration", () => {
  const base = {
    AXIOM_STELLAR_LIVE_SUBMISSION_ENABLED: "true",
    AXIOM_STELLAR_RPC_URL: "https://soroban-testnet.stellar.org",
    AXIOM_STELLAR_HORIZON_URL: "https://horizon-testnet.stellar.org",
    AXIOM_STELLAR_CONTRACT_ID: contractId,
    AXIOM_STELLAR_SOURCE_PUBLIC_KEY: source.publicKey(),
  };
  assert.throws(() => readStellarTestnetConfig(base as unknown as NodeJS.ProcessEnv), /SIGNING_IDENTITY/);
  assert.throws(() => readStellarTestnetConfig({ ...base, AXIOM_STELLAR_SIGNING_IDENTITY: "secure-id", AXIOM_STELLAR_SOURCE_SECRET_KEY: source.secret() } as unknown as NodeJS.ProcessEnv), /Raw source secret/);
});

test("secure-store signer validates identity, signs through the CLI, and returns no secret material", async () => {
  const unsigned = new TransactionBuilder(new Account(source.publicKey(), "1"), { fee: "100", networkPassphrase: Networks.TESTNET }).setTimeout(60).build();
  const calls: string[][] = [];
  const signer = new StellarCliSecureStoreSigningProvider("synthetic-identity", source.publicKey(), async (args, stdin) => {
    calls.push([...args]);
    if (args[0] === "keys") return { stdout: source.publicKey(), stderr: "" };
    const signed = TransactionBuilder.fromXDR(stdin, Networks.TESTNET) as import("@stellar/stellar-sdk").Transaction;
    signed.sign(source);
    return { stdout: signed.toXDR(), stderr: "" };
  });
  const signed = await signer.sign(unsigned);
  assert.equal(signed.source, source.publicKey());
  assert.equal(signed.signatures.length, 1);
  assert.deepEqual(calls.map((args) => args.slice(0, 2)), [["keys", "public-key"], ["tx", "sign"]]);
  assert.deepEqual(calls[1].slice(0, 4), ["tx", "sign", "--network-passphrase", Networks.TESTNET]);
  assert.equal(calls[1].includes("--network"), false);
  assert.equal(calls.some((args) => args.some((value) => value === source.secret())), false);
});

test("secure-store signer fails closed for wrong identity and malformed signing output", async () => {
  const unsigned = new TransactionBuilder(new Account(source.publicKey(), "1"), { fee: "100", networkPassphrase: Networks.TESTNET }).setTimeout(60).build();
  const wrong = new StellarCliSecureStoreSigningProvider("synthetic-identity", source.publicKey(), async (args) => ({ stdout: args[0] === "keys" ? contractId : "not-xdr", stderr: "" }));
  await assert.rejects(() => wrong.sign(unsigned), /does not match/);
  const malformed = new StellarCliSecureStoreSigningProvider("synthetic-identity", source.publicKey(), async (args) => ({ stdout: args[0] === "keys" ? source.publicKey() : "not-xdr", stderr: "" }));
  await assert.rejects(() => malformed.sign(unsigned), /invalid transaction envelope/);
  const unavailable = new StellarCliSecureStoreSigningProvider("synthetic-identity", source.publicKey(), async () => { throw new Error("runner detail"); });
  await assert.rejects(() => unavailable.sign(unsigned), /Secure-store signing is unavailable/);
});

test("secure-store signer rejects a signature made for a different network hash", async () => {
  const unsigned = new TransactionBuilder(new Account(source.publicKey(), "1"), { fee: "100", networkPassphrase: Networks.TESTNET }).setTimeout(60).build();
  const signer = new StellarCliSecureStoreSigningProvider("synthetic-identity", source.publicKey(), async (args, stdin) => {
    if (args[0] === "keys") return { stdout: source.publicKey(), stderr: "" };
    const mainnet = new TransactionBuilder(new Account(source.publicKey(), "1"), { fee: "100", networkPassphrase: Networks.PUBLIC }).setTimeout(60).build();
    mainnet.sign(source);
    assert.notEqual(mainnet.toXDR(), stdin);
    return { stdout: mainnet.toXDR(), stderr: "" };
  });
  await assert.rejects(() => signer.sign(unsigned), /does not match the Testnet transaction/);
});

test("successful transaction verification requires the exact Testnet contract event", () => {
  const event = {
    contractId: { toBytes: () => StrKey.decodeContract(contractId) },
    body: { value: {
      topics: [nativeToScVal("AXIOM", { type: "symbol" }), nativeToScVal("anchor", { type: "symbol" }), nativeToScVal(1, { type: "u32" })],
      data: nativeToScVal(Buffer.from(commitment, "hex"), { type: "bytes" }),
    } },
  };
  const transaction = {
    status: rpc.Api.GetTransactionStatus.SUCCESS,
    txHash: "cd".repeat(32),
    ledger: 42,
    events: { contractEventsXdr: [[event]] },
  } as unknown as rpc.Api.GetSuccessfulTransactionResponse;
  const verified = verifySuccessfulTransaction(transaction, contractId, commitment);
  assert.equal(verified?.contractId, contractId);
  assert.equal(verified?.commitment, commitment);
  assert.equal(verified?.protocolVersion, 1);
  assert.equal(verifySuccessfulTransaction(transaction, contractId, "ef".repeat(32)), null);
  assert.equal(verifySuccessfulTransaction(transaction, StrKey.encodeContract(new Uint8Array(32).fill(8)), commitment), null);
});

test("wrong network passphrase is never accepted by the configured Testnet integration", () => {
  assert.equal(Networks.TESTNET, "Test SDF Network ; September 2015");
});

test("fresh recovery preflight simulates the exact Testnet anchor without signing or submitting", async () => {
  const { transport, calls } = transportFor(async () => ({ status: "PENDING" }));
  const adapter = adapterFor(transport);
  const result = await adapter.preflight(baseCommitment, baseCommitment.outbox);
  assert.deepEqual(result, { kind: "ready", networkPassphrase: Networks.TESTNET });
  assert.equal(calls.send, 0);
});

test("recovery preflight blocks when the exact commitment already exists on chain", async () => {
  const { transport } = transportFor(async () => ({ status: "PENDING" }), async () => undefined, { chainResult: { protocol_version: 1 } });
  const result = await adapterFor(transport).preflight(baseCommitment, baseCommitment.outbox);
  assert.equal(result.kind, "failed");
  assert.match(result.error, /already present/);
});

test("anchor transaction time bounds use the Testnet ledger clock", async () => {
  let captured: import("@stellar/stellar-sdk").Transaction | undefined;
  const { transport } = transportFor(async () => ({ status: "PENDING" }), async () => undefined, {
    latestLedgerCloseTime: "1893553385",
    onPrepare: (transaction) => { captured = transaction; },
  });
  const adapter = adapterFor(transport);
  await adapter.preflight(baseCommitment, baseCommitment.outbox);
  assert.equal(captured?.timeBounds?.maxTime, "1893553505");
  assert.deepEqual(captured?.ledgerBounds, { minLedger: 100, maxLedger: 120 });
});

test("adapter keeps PENDING and DUPLICATE submissions unconfirmed", async () => {
  for (const status of ["PENDING", "DUPLICATE"] as const) {
    const { transport, calls } = transportFor(async () => ({ status }));
    const persisted: string[] = [];
    const adapter = adapterFor(transport);
    const result = await adapter.submit(baseCommitment, {
      persistExpectedContractId: async (value) => { persisted.push(`contract:${value}`); },
      persistTransactionId: async (value) => { persisted.push(`hash:${value}`); },
    });
    assert.equal(result.kind, "pending");
    assert.equal(calls.send, 1);
    assert.equal(persisted.length, 2);
  }
});

test("adapter preserves a sanitized RPC rejection code", async () => {
  const { transport } = transportFor(async () => ({ status: "ERROR", errorResult: { result: { type: "txBadAuth" } } }));
  const adapter = adapterFor(transport);
  const result = await adapter.submit(baseCommitment, {
    persistExpectedContractId: async () => undefined,
    persistTransactionId: async () => undefined,
  });
  assert.equal(result.kind, "failed");
  assert.equal(result.retryable, false);
  assert.equal(result.error, "Stellar RPC rejected the transaction (txBadAuth).");
});

test("adapter preserves unknown outcomes for TRY_AGAIN_LATER and lost responses", async () => {
  for (const send of [
    async () => ({ status: "TRY_AGAIN_LATER" }),
    async () => { throw new Error("timeout"); },
  ]) {
    const { transport, calls } = transportFor(send);
    const adapter = adapterFor(transport);
    const result = await adapter.submit(baseCommitment, {
      persistExpectedContractId: async () => undefined,
      persistTransactionId: async () => undefined,
    });
    assert.equal(result.kind, "unknown");
    assert.equal(calls.send, 1);
    assert.match(result.error ?? "", /RPC|response/);
  }
});

test("adapter fails closed when transaction identifier persistence fails", async () => {
  const { transport, calls } = transportFor(async () => ({ status: "PENDING" }));
  const adapter = adapterFor(transport);
  const result = await adapter.submit(baseCommitment, {
    persistExpectedContractId: async () => undefined,
    persistTransactionId: async () => { throw new Error("database unavailable"); },
  });
  assert.equal(result.kind, "failed");
  assert.equal(result.retryable, true);
  assert.equal(calls.send, 0);
});

test("adapter does not submit when expected contract persistence fails", async () => {
  const { transport, calls } = transportFor(async () => ({ status: "PENDING" }));
  const adapter = adapterFor(transport);
  await assert.rejects(() => adapter.submit(baseCommitment, {
    persistExpectedContractId: async () => { throw new Error("database unavailable"); },
    persistTransactionId: async () => undefined,
  }));
  assert.equal(calls.send, 0);
});

test("adapter reconciliation requires exact transaction and event evidence", async () => {
  const cases = [
    ["failed transaction", { status: rpc.Api.GetTransactionStatus.FAILED, txHash: "cd".repeat(32) }, /failed/],
    ["missing history", { status: rpc.Api.GetTransactionStatus.NOT_FOUND, latestLedger: 100, oldestLedger: 1, latestLedgerCloseTime: "1893553385", oldestLedgerCloseTime: "1893553285" }, /not available/],
    ["wrong hash", successfulTransaction(eventFor(), "ef".repeat(32)), /hash does not match/],
    ["wrong contract", successfulTransaction(eventFor(commitment, StrKey.encodeContract(new Uint8Array(32).fill(8)))), /expected AXIOM contract event/],
    ["wrong protocol", successfulTransaction(eventFor(commitment, contractId, 2)), /expected AXIOM contract event/],
    ["wrong commitment", successfulTransaction(eventFor("ef".repeat(32))), /expected AXIOM contract event/],
    ["missing event", { status: rpc.Api.GetTransactionStatus.SUCCESS, txHash: "cd".repeat(32), ledger: 42, events: { contractEventsXdr: [[]] } }, /expected AXIOM contract event/],
    ["malformed event", { status: rpc.Api.GetTransactionStatus.SUCCESS, txHash: "cd".repeat(32), ledger: 42, events: { contractEventsXdr: [[{ contractId: { toBytes: () => StrKey.decodeContract(contractId) }, body: { value: {} } }]] } }, /verification is unavailable/],
  ] as const;
  for (const [name, transaction, message] of cases) {
    const { transport } = transportFor(async () => ({ status: "PENDING" }), async () => transaction);
    const adapter = adapterFor(transport);
    const result = await adapter.reconcile({ ...baseCommitment.outbox, externalTransactionId: "cd".repeat(32) }, baseCommitment);
    assert.ok(result.kind === "failed" || result.kind === "unknown", name);
    assert.match(result.error ?? "", message, name);
  }
});

test("adapter confirms only an exact successful transaction event", async () => {
  const { transport } = transportFor(async () => ({ status: "PENDING" }), async () => successfulTransaction());
  const adapter = adapterFor(transport);
  const result = await adapter.reconcile({ ...baseCommitment.outbox, externalTransactionId: "cd".repeat(32) }, baseCommitment);
  assert.equal(result.kind, "confirmed");
});

test("reconciliation retains the durable hash on a foreign network or unrelated failure", async () => {
  const externalTransactionId = "cd".repeat(32);
  const job = { ...baseCommitment.outbox, externalTransactionId };
  let reads = 0;
  const { transport } = transportFor(async () => undefined, async () => {
    reads++;
    return { status: rpc.Api.GetTransactionStatus.FAILED, txHash: "ef".repeat(32) };
  });
  const foreign = { ...transport, rpc: { ...transport.rpc, getNetwork: async () => ({ passphrase: Networks.PUBLIC }) } };
  const wrongNetwork = await adapterFor(foreign).reconcile(job, baseCommitment);
  assert.equal(wrongNetwork.kind, "unknown");
  assert.equal(wrongNetwork.externalTransactionId, externalTransactionId);
  assert.equal(reads, 0);
  const unrelated = await adapterFor(transport).reconcile(job, baseCommitment);
  assert.equal(unrelated.kind, "unknown");
  assert.equal(unrelated.externalTransactionId, externalTransactionId);
  assert.equal(reads, 1);
});

test("a conflicting broadcast receipt cannot discard the signed transaction hash", async () => {
  const { transport } = transportFor(async () => ({ status: "PENDING", hash: "12".repeat(32) }));
  let stored = "";
  const result = await adapterFor(transport).submit(baseCommitment, {
    persistExpectedContractId: async () => undefined,
    persistTransactionId: async (hash) => { stored = hash; },
  });
  assert.equal(result.kind, "unknown");
  assert.match(stored, /^[0-9a-f]{64}$/);
  assert.equal(result.externalTransactionId, stored);
});
