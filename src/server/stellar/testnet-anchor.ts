import "server-only";

import { spawn } from "node:child_process";

import {
  Contract,
  Horizon,
  Account,
  Keypair,
  Networks,
  Transaction,
  TransactionBuilder,
  nativeToScVal,
  rpc,
  scValToNative,
  StrKey,
} from "@stellar/stellar-sdk";
import type { CommitmentRecord, OutboxRecord } from "../db/postgres-commitment-repository";
import type { AnchorSubmissionAdapter, AnchorSubmissionContext, AnchorSubmissionResult } from "../db/postgres-outbox-worker";

export const STELLAR_TESTNET_NETWORK = "testnet" as const;
export const STELLAR_TESTNET_RPC_URL = "https://soroban-testnet.stellar.org";
export const STELLAR_TESTNET_HORIZON_URL = "https://horizon-testnet.stellar.org";
export const STELLAR_TESTNET_PASSPHRASE = Networks.TESTNET;
export const STELLAR_ANCHOR_PROTOCOL_VERSION = 1;
const CONTRACT_ID = /^C[A-Z2-7]{55}$/;
const PUBLIC_KEY = /^G[A-Z2-7]{55}$/;
const TX_HASH = /^[0-9a-f]{64}$/i;
const SIGNING_IDENTITY = /^[A-Za-z0-9._~-]{1,120}$/;
const MAX_SIGNER_OUTPUT_BYTES = 2 * 1024 * 1024;
const SIGNER_TIMEOUT_MS = 15_000;
const LEDGER_WINDOW = 20;
const TIME_WINDOW_SECONDS = 120;

export type AnchorPreflightResult =
  | { readonly kind: "ready"; readonly networkPassphrase: string }
  | { readonly kind: "unavailable" | "failed"; readonly error: string };

function rpcRejectionMessage(response: { readonly errorResult?: { readonly result?: { readonly type?: unknown } } }): string {
  const code = response.errorResult?.result?.type;
  return typeof code === "string" && /^[A-Za-z0-9_]+$/.test(code)
    ? `Stellar RPC rejected the transaction (${code}).`
    : "Stellar RPC rejected the transaction.";
}

export function parseLedgerTimestampSeconds(value: unknown): number {
  const text = typeof value === "string" ? value : typeof value === "number" && Number.isSafeInteger(value) ? String(value) : "";
  if (!/^\d+$/.test(text)) throw new StellarConfigurationError("Stellar Testnet returned an invalid ledger timestamp.");
  const parsed = Number(text);
  if (!Number.isSafeInteger(parsed) || parsed <= 0 || parsed > 4_000_000_000) throw new StellarConfigurationError("Stellar Testnet returned an invalid ledger timestamp.");
  return parsed;
}

interface FreshLedger {
  readonly sequence: number;
  readonly closeTime: number;
  readonly minLedger: number;
  readonly maxLedger: number;
}

async function readFreshLedger(rpcServer: Pick<rpc.Server, "getHealth" | "getLatestLedger">): Promise<FreshLedger> {
  const health = await rpcServer.getHealth();
  if (health.status !== "healthy" || !Number.isSafeInteger(health.latestLedger) || !Number.isSafeInteger(health.oldestLedger)
    || !Number.isSafeInteger(health.ledgerRetentionWindow) || health.latestLedger < health.oldestLedger
    || health.latestLedger - health.oldestLedger > health.ledgerRetentionWindow) {
    throw new StellarConfigurationError("Stellar Testnet RPC health is stale or inconsistent.");
  }
  const latest = await rpcServer.getLatestLedger();
  if (!Number.isSafeInteger(latest.sequence) || latest.sequence <= 0 || latest.sequence > health.latestLedger
    || health.latestLedger - latest.sequence > 2) throw new StellarConfigurationError("Stellar Testnet latest-ledger data is stale or inconsistent.");
  const closeTime = parseLedgerTimestampSeconds(latest.closeTime);
  return { sequence: latest.sequence, closeTime, minLedger: latest.sequence, maxLedger: latest.sequence + LEDGER_WINDOW };
}

function assertPreconditions(transaction: Transaction, expected: FreshLedger): void {
  if (!transaction.timeBounds || transaction.timeBounds.minTime !== "0" || transaction.timeBounds.maxTime !== String(expected.closeTime + TIME_WINDOW_SECONDS)) {
    throw new StellarConfigurationError("Prepared transaction time bounds do not match the authoritative Testnet clock.");
  }
  if (!transaction.ledgerBounds || transaction.ledgerBounds.minLedger !== expected.minLedger || transaction.ledgerBounds.maxLedger !== expected.maxLedger) {
    throw new StellarConfigurationError("Prepared transaction ledger bounds do not match the authoritative Testnet ledger.");
  }
}

export class StellarConfigurationError extends Error {
  constructor(message = "Stellar Testnet anchoring is not configured.") {
    super(message);
    this.name = "StellarConfigurationError";
  }
}

export interface StellarTestnetConfig {
  readonly rpcUrl: string;
  readonly horizonUrl: string;
  readonly contractId: string;
  readonly sourcePublicKey: string;
  readonly signingIdentity: string;
  readonly maxFee: string;
}

function httpsUrl(value: string, name: string): string {
  let parsed: URL;
  try { parsed = new URL(value); } catch { throw new StellarConfigurationError(`${name} is invalid.`); }
  if (parsed.protocol !== "https:") throw new StellarConfigurationError(`${name} must use HTTPS.`);
  return parsed.toString().replace(/\/$/, "");
}

function officialTestnetUrl(value: string, name: string, hostname: string): string {
  const normalized = httpsUrl(value, name);
  const parsed = new URL(normalized);
  if (parsed.hostname !== hostname || parsed.port !== "") {
    throw new StellarConfigurationError(`${name} must use the official Stellar Testnet endpoint.`);
  }
  return normalized;
}

export function readStellarTestnetConfig(env: NodeJS.ProcessEnv = process.env): StellarTestnetConfig {
  if (env.AXIOM_STELLAR_LIVE_SUBMISSION_ENABLED !== "true") {
    throw new StellarConfigurationError("Live Stellar submission is disabled until explicitly enabled.");
  }
  const rpcUrl = officialTestnetUrl(env.AXIOM_STELLAR_RPC_URL ?? STELLAR_TESTNET_RPC_URL, "AXIOM_STELLAR_RPC_URL", "soroban-testnet.stellar.org");
  const horizonUrl = officialTestnetUrl(env.AXIOM_STELLAR_HORIZON_URL ?? STELLAR_TESTNET_HORIZON_URL, "AXIOM_STELLAR_HORIZON_URL", "horizon-testnet.stellar.org");
  const contractId = env.AXIOM_STELLAR_CONTRACT_ID ?? "";
  const sourcePublicKey = env.AXIOM_STELLAR_SOURCE_PUBLIC_KEY ?? "";
  const signingIdentity = env.AXIOM_STELLAR_SIGNING_IDENTITY ?? "";
  if (!CONTRACT_ID.test(contractId)) throw new StellarConfigurationError("AXIOM_STELLAR_CONTRACT_ID is missing or invalid.");
  if (!PUBLIC_KEY.test(sourcePublicKey)) throw new StellarConfigurationError("AXIOM_STELLAR_SOURCE_PUBLIC_KEY is missing or invalid.");
  if (!SIGNING_IDENTITY.test(signingIdentity)) throw new StellarConfigurationError("AXIOM_STELLAR_SIGNING_IDENTITY is missing or invalid.");
  if (env.AXIOM_STELLAR_SOURCE_SECRET_KEY) throw new StellarConfigurationError("Raw source secret configuration is unsupported; use the secure-store signing identity.");
  const maxFee = env.AXIOM_STELLAR_MAX_FEE_STROOPS ?? "1000000";
  if (!/^[1-9][0-9]{0,12}$/.test(maxFee)) throw new StellarConfigurationError("AXIOM_STELLAR_MAX_FEE_STROOPS is invalid.");
  return { rpcUrl, horizonUrl, contractId, sourcePublicKey, signingIdentity, maxFee };
}

export interface StellarSigningProvider {
  sign(transaction: Transaction): Promise<Transaction>;
}

type StellarCliRunner = (args: readonly string[], stdin: string) => Promise<{ readonly stdout: string; readonly stderr: string }>;

function runStellarCli(args: readonly string[], stdin: string): Promise<{ readonly stdout: string; readonly stderr: string }> {
  return new Promise((resolve, reject) => {
    const child = spawn("stellar", [...args], { stdio: ["pipe", "pipe", "pipe"], windowsHide: true });
    const stdout: Buffer[] = [];
    const stderr: Buffer[] = [];
    let outputBytes = 0;
    let settled = false;
    const timer = setTimeout(() => {
      if (settled) return;
      settled = true;
      child.kill();
      reject(new StellarConfigurationError("Secure-store signing timed out."));
    }, SIGNER_TIMEOUT_MS);
    const collect = (target: Buffer[]) => (chunk: Buffer) => {
      outputBytes += chunk.length;
      if (outputBytes > MAX_SIGNER_OUTPUT_BYTES && !settled) {
        settled = true;
        clearTimeout(timer);
        child.kill();
        reject(new StellarConfigurationError("Secure-store signing returned an oversized response."));
        return;
      }
      target.push(chunk);
    };
    child.stdout.on("data", collect(stdout));
    child.stderr.on("data", collect(stderr));
    child.once("error", (error) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      reject(new StellarConfigurationError(error instanceof Error ? "Secure-store signing is unavailable." : "Secure-store signing is unavailable."));
    });
    child.once("close", (code) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      const output = Buffer.concat(stdout).toString("utf8");
      const errorOutput = Buffer.concat(stderr).toString("utf8");
      if (code !== 0) {
        reject(new StellarConfigurationError("Secure-store signing command failed."));
        return;
      }
      resolve({ stdout: output, stderr: errorOutput });
    });
    child.stdin.end(stdin, "utf8");
  });
}

export class StellarCliSecureStoreSigningProvider implements StellarSigningProvider {
  constructor(
    private readonly identity: string,
    private readonly expectedPublicKey: string,
    private readonly runner: StellarCliRunner = runStellarCli,
  ) {}

  async sign(transaction: Transaction): Promise<Transaction> {
    if (!SIGNING_IDENTITY.test(this.identity) || !PUBLIC_KEY.test(this.expectedPublicKey)) {
      throw new StellarConfigurationError("Secure-store signing identity configuration is invalid.");
    }
    try {
      const publicKeyResult = await this.runner(["keys", "public-key", this.identity], "");
      if (publicKeyResult.stdout.trim() !== this.expectedPublicKey) {
        throw new StellarConfigurationError("Secure-store signing identity does not match the configured public key.");
      }
      const signedResult = await this.runner(["tx", "sign", "--network-passphrase", STELLAR_TESTNET_PASSPHRASE, "--sign-with-key", this.identity], transaction.toXDR());
      const signedXdr = signedResult.stdout.trim();
      if (!signedXdr || signedXdr.length > MAX_SIGNER_OUTPUT_BYTES) {
        throw new StellarConfigurationError("Secure-store signing returned an invalid transaction envelope.");
      }
      let signed: ReturnType<typeof TransactionBuilder.fromXDR>;
      try {
        signed = TransactionBuilder.fromXDR(signedXdr, STELLAR_TESTNET_PASSPHRASE);
      } catch {
        throw new StellarConfigurationError("Secure-store signing returned an invalid transaction envelope.");
      }
      if (!(signed instanceof Transaction) || signed.source !== this.expectedPublicKey || signed.signatures.length === 0) {
        throw new StellarConfigurationError("Secure-store signing returned an unsigned or mismatched transaction.");
      }
      if (!Keypair.fromPublicKey(this.expectedPublicKey).verify(signed.hash(), signed.signatures[0].signature)) {
        throw new StellarConfigurationError("Secure-store signing returned a signature that does not match the Testnet transaction.");
      }
      return signed;
    } catch (error) {
      if (error instanceof StellarConfigurationError) throw error;
      throw new StellarConfigurationError("Secure-store signing is unavailable.");
    }
  }
}

export interface StellarVerificationEvidence {
  readonly contractId: string;
  readonly protocolVersion: number;
  readonly commitment: string;
  readonly transactionHash: string;
  readonly ledger: number;
  readonly eventId: string;
}

function nativeBytesHex(value: unknown): string | null {
  if (!(value instanceof Uint8Array)) return null;
  return Buffer.from(value).toString("hex");
}

export function verifySuccessfulTransaction(
  transaction: rpc.Api.GetSuccessfulTransactionResponse,
  expectedContractId: string,
  expectedCommitment: string,
  expectedProtocolVersion = STELLAR_ANCHOR_PROTOCOL_VERSION,
): StellarVerificationEvidence | null {
  if (transaction.status !== rpc.Api.GetTransactionStatus.SUCCESS) return null;
  const events = transaction.events.contractEventsXdr.flat();
  for (const event of events) {
    const contractId = event.contractId ? StrKey.encodeContract(event.contractId.toBytes()) : null;
    if (contractId !== expectedContractId) continue;
    const topics = event.body.value.topics.map((topic) => scValToNative(topic));
    if (topics.length !== 3 || topics[0] !== "AXIOM" || topics[1] !== "anchor" || topics[2] !== expectedProtocolVersion) continue;
    const commitment = nativeBytesHex(scValToNative(event.body.value.data));
    if (commitment !== expectedCommitment.toLowerCase()) continue;
    return { contractId, protocolVersion: expectedProtocolVersion, commitment, transactionHash: transaction.txHash, ledger: transaction.ledger, eventId: `${transaction.txHash}:${event.contractId?.toString() ?? "contract"}` };
  }
  return null;
}

interface StellarTransport {
  readonly rpc: Pick<rpc.Server, "getNetwork" | "getHealth" | "getLatestLedger" | "prepareTransaction" | "sendTransaction" | "getTransaction" | "queryContract">;
  readonly horizon: Pick<Horizon.Server, "loadAccount">;
}

function defaultTransport(config: StellarTestnetConfig): StellarTransport {
  return { rpc: new rpc.Server(config.rpcUrl), horizon: new Horizon.Server(config.horizonUrl) };
}

export class StellarTestnetAnchorAdapter implements AnchorSubmissionAdapter {
  constructor(
    private readonly configReader: () => StellarTestnetConfig = () => readStellarTestnetConfig(),
    private readonly transportFactory: (config: StellarTestnetConfig) => StellarTransport = defaultTransport,
    private readonly signingProviderFactory: (config: StellarTestnetConfig) => StellarSigningProvider = (config) => new StellarCliSecureStoreSigningProvider(config.signingIdentity, config.sourcePublicKey),
  ) {}

  async preflight(commitment: CommitmentRecord, outbox: OutboxRecord): Promise<AnchorPreflightResult> {
    let config: StellarTestnetConfig;
    try { config = this.configReader(); } catch (error) {
      return { kind: "unavailable", error: error instanceof Error ? error.message : "Stellar configuration is unavailable." };
    }
    if (!/^[0-9a-f]{64}$/.test(commitment.commitment)) return { kind: "failed", error: "Commitment encoding is invalid." };
    if (commitment.protocolVersion !== "axiom-decision-commitment-v1") return { kind: "failed", error: "Commitment protocol is unsupported." };
    if (!commitment.integrityVerified) return { kind: "failed", error: "Commitment integrity verification failed." };
    if (outbox.network !== STELLAR_TESTNET_NETWORK || (outbox.expectedContractId && outbox.expectedContractId !== config.contractId)) {
      return { kind: "failed", error: "Configured Testnet contract does not match the durable outbox job." };
    }
    try {
      const transport = this.transportFactory(config);
      const network = await transport.rpc.getNetwork();
      if (network.passphrase !== STELLAR_TESTNET_PASSPHRASE) return { kind: "failed", error: "RPC network passphrase is not Stellar Testnet." };
      const fresh = await readFreshLedger(transport.rpc);
      const chainState = await transport.rpc.queryContract(config.contractId, "get_anchor", { commitment: Buffer.from(commitment.commitment, "hex") });
      if (!chainState.isReadCall || chainState.result !== null) return { kind: "failed", error: "The exact AXIOM commitment is already present on the Testnet contract." };
      const accountResponse = await transport.horizon.loadAccount(config.sourcePublicKey);
      const account = new Account(accountResponse.accountId(), accountResponse.sequence);
      const operation = new Contract(config.contractId).call(
        "anchor",
        nativeToScVal(Buffer.from(commitment.commitment, "hex"), { type: "bytes" }),
        nativeToScVal(STELLAR_ANCHOR_PROTOCOL_VERSION, { type: "u32" }),
      );
      const transaction = new TransactionBuilder(account, { fee: config.maxFee, networkPassphrase: STELLAR_TESTNET_PASSPHRASE })
        .addOperation(operation)
        .setTimebounds(0, fresh.closeTime + TIME_WINDOW_SECONDS)
        .setLedgerbounds(fresh.minLedger, fresh.maxLedger)
        .build();
      const prepared = await transport.rpc.prepareTransaction(transaction);
      if (prepared instanceof Transaction) assertPreconditions(prepared, fresh);
      return { kind: "ready", networkPassphrase: STELLAR_TESTNET_PASSPHRASE };
    } catch {
      return { kind: "unavailable", error: "Stellar Testnet preflight is unavailable." };
    }
  }

  async submit(commitment: CommitmentRecord, context: AnchorSubmissionContext): Promise<AnchorSubmissionResult> {
    let config: StellarTestnetConfig;
    try { config = this.configReader(); } catch (error) {
      return { kind: "unavailable", error: error instanceof Error ? error.message : "Stellar configuration is unavailable." };
    }
    if (!/^[0-9a-f]{64}$/.test(commitment.commitment)) return { kind: "failed", retryable: false, error: "Commitment encoding is invalid." };
    if (commitment.protocolVersion !== "axiom-decision-commitment-v1") return { kind: "failed", retryable: false, error: "Commitment protocol is unsupported." };
    if (!commitment.integrityVerified) return { kind: "failed", retryable: false, error: "Commitment integrity verification failed." };
    if (commitment.outbox.expectedContractId && commitment.outbox.expectedContractId !== config.contractId) return { kind: "failed", retryable: false, error: "Configured contract does not match the durable outbox contract." };
    if (commitment.outbox.network !== STELLAR_TESTNET_NETWORK) return { kind: "failed", retryable: false, error: "Invalid outbox network." };
    await context.persistExpectedContractId(config.contractId);
    const transport = this.transportFactory(config);
    try {
      const network = await transport.rpc.getNetwork();
      if (network.passphrase !== STELLAR_TESTNET_PASSPHRASE) return { kind: "failed", retryable: false, error: "RPC network passphrase is not Stellar Testnet." };
      const fresh = await readFreshLedger(transport.rpc);
      const accountResponse = await transport.horizon.loadAccount(config.sourcePublicKey);
      const account = new Account(accountResponse.accountId(), accountResponse.sequence);
      const operation = new Contract(config.contractId).call(
        "anchor",
        nativeToScVal(Buffer.from(commitment.commitment, "hex"), { type: "bytes" }),
        nativeToScVal(STELLAR_ANCHOR_PROTOCOL_VERSION, { type: "u32" }),
      );
      const transaction = new TransactionBuilder(account, { fee: config.maxFee, networkPassphrase: STELLAR_TESTNET_PASSPHRASE })
        .addOperation(operation)
        .setTimebounds(0, fresh.closeTime + TIME_WINDOW_SECONDS)
        .setLedgerbounds(fresh.minLedger, fresh.maxLedger)
        .build();
      const prepared = await transport.rpc.prepareTransaction(transaction);
      if (!(prepared instanceof Transaction)) throw new StellarConfigurationError("Stellar RPC returned an invalid prepared transaction.");
      assertPreconditions(prepared, fresh);
      const preparedFresh = await readFreshLedger(transport.rpc);
      if (prepared.ledgerBounds === undefined || prepared.ledgerBounds.maxLedger <= preparedFresh.minLedger
        || !prepared.timeBounds || Number(prepared.timeBounds.maxTime) <= preparedFresh.closeTime) {
        throw new StellarConfigurationError("Prepared Stellar transaction expired before submission.");
      }
      const signed = await this.signingProviderFactory(config).sign(prepared);
      assertPreconditions(signed, fresh);
      // Signing is an external process. Re-read authoritative Testnet state
      // immediately before broadcast so a delayed signer cannot submit an
      // envelope whose bounds have already expired.
      const beforeSend = await readFreshLedger(transport.rpc);
      if (signed.ledgerBounds === undefined || signed.ledgerBounds.maxLedger <= beforeSend.minLedger
        || !signed.timeBounds || Number(signed.timeBounds.maxTime) <= beforeSend.closeTime) {
        throw new StellarConfigurationError("Signed Stellar transaction expired before submission.");
      }
      const hash = Buffer.from(signed.hash()).toString("hex");
      await context.persistTransactionId(hash);
      try {
        const response = await transport.rpc.sendTransaction(signed);
        if (typeof response.hash === "string" && response.hash.toLowerCase() !== hash.toLowerCase()) {
          return { kind: "unknown", externalTransactionId: hash, error: "RPC hash differs from the signed envelope. Reconciliation required." };
        }
        if (response.status === "PENDING" || response.status === "DUPLICATE") return { kind: "pending", externalTransactionId: hash };
        if (response.status === "TRY_AGAIN_LATER") return { kind: "unknown", externalTransactionId: hash, error: "RPC returned TRY_AGAIN_LATER; transaction outcome requires reconciliation." };
        return { kind: "failed", retryable: false, externalTransactionId: hash, error: rpcRejectionMessage(response) };
      } catch {
        return { kind: "unknown", externalTransactionId: hash, error: "RPC response was lost after transaction submission." };
      }
    } catch (error) {
      return { kind: "failed", retryable: true, error: error instanceof Error ? "Stellar transaction preparation failed." : "Stellar transaction preparation failed." };
    }
  }

  async reconcile(outbox: OutboxRecord, commitment: CommitmentRecord): Promise<AnchorSubmissionResult> {
    let config: StellarTestnetConfig;
    try { config = this.configReader(); } catch (error) {
      return { kind: "unavailable", error: error instanceof Error ? error.message : "Stellar configuration is unavailable." };
    }
    if (!outbox.externalTransactionId || !TX_HASH.test(outbox.externalTransactionId)) return { kind: "unknown", error: "No durable transaction hash is available for reconciliation." };
    if (outbox.expectedContractId && outbox.expectedContractId !== config.contractId) return { kind: "failed", retryable: false, error: "Configured contract does not match the durable outbox contract." };
    try {
      const transport = this.transportFactory(config);
      if (outbox.network !== STELLAR_TESTNET_NETWORK || (await transport.rpc.getNetwork()).passphrase !== STELLAR_TESTNET_PASSPHRASE) {
        return { kind: "unknown", externalTransactionId: outbox.externalTransactionId, error: "Network identity does not match Stellar Testnet." };
      }
      const health = await transport.rpc.getHealth();
      if (health.status !== "healthy" || !Number.isSafeInteger(health.latestLedger) || !Number.isSafeInteger(health.oldestLedger)
        || !Number.isSafeInteger(health.ledgerRetentionWindow) || health.latestLedger < health.oldestLedger
        || health.latestLedger - health.oldestLedger + 1 > health.ledgerRetentionWindow) {
        return { kind: "unknown", externalTransactionId: outbox.externalTransactionId, error: "Transaction history window is stale or does not cover this attempt." };
      }
      const transaction = await transport.rpc.getTransaction(outbox.externalTransactionId);
      if (transaction.status === rpc.Api.GetTransactionStatus.NOT_FOUND) {
        const latestLedger = transaction.latestLedger;
        const oldestLedger = transaction.oldestLedger;
        const latestClose = parseLedgerTimestampSeconds(transaction.latestLedgerCloseTime);
        const oldestClose = parseLedgerTimestampSeconds(transaction.oldestLedgerCloseTime);
        if (!Number.isSafeInteger(latestLedger) || !Number.isSafeInteger(oldestLedger) || latestLedger < oldestLedger
          || latestLedger < health.oldestLedger || oldestLedger > health.latestLedger || latestClose < oldestClose) {
          return { kind: "unknown", externalTransactionId: outbox.externalTransactionId, error: "Transaction history window is stale or does not cover this attempt." };
        }
        return { kind: "unknown", externalTransactionId: outbox.externalTransactionId, error: "Transaction is not available from the RPC history." };
      }
      if (transaction.txHash.toLowerCase() !== outbox.externalTransactionId.toLowerCase()) return { kind: "unknown", externalTransactionId: outbox.externalTransactionId, error: "RPC transaction hash does not match the durable outbox job." };
      if (transaction.status === rpc.Api.GetTransactionStatus.FAILED) return { kind: "failed", retryable: false, error: "Stellar Testnet transaction failed." };
      const evidence = verifySuccessfulTransaction(transaction, config.contractId, commitment.commitment);
      if (!evidence) return { kind: "failed", retryable: false, error: "Successful transaction did not contain the expected AXIOM contract event." };
      return { kind: "confirmed", externalTransactionId: outbox.externalTransactionId, verifiedContractId: evidence.contractId, verifiedEvent: { ...evidence }, verificationResult: "Stellar Testnet SUCCESS transaction and exact AXIOM anchor event verified." };
    } catch {
      return { kind: "unknown", externalTransactionId: outbox.externalTransactionId, error: "Stellar transaction verification is unavailable." };
    }
  }
}
