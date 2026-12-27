import "server-only";
import { PostgresDecisionLedgerRepository } from "../db/postgres-decision-ledger-repository";
import { PostgresWorkspaceRepository } from "../db/postgres-workspace-repository";
import { PostgresCommitmentRepository } from "../db/postgres-commitment-repository";
import { verifyProofBundle } from "../crypto/independent-proof-verifier";
import type { WorkspacePrincipal } from "../auth/principal";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const DEMO_NAME = "AXIOM Demo Workspace";

type DemoInput = Pick<import("../db/postgres-decision-ledger-repository").DecisionRecord,
  "id" | "agentName" | "amountMinor" | "currency" | "actionCategory" | "purpose" | "status" |
  "policyOutcome" | "reasonCodes" | "createdAt" | "evidence" | "events" | "metadata">;

// An explicit allowlist keeps arbitrary metadata and private review notes off the public API.
export function publicDecisions(rows: readonly DemoInput[]) {
  if (rows.length > 100 || rows.some((row) => row.metadata.synthetic !== true)) return null;
  return rows.map(({ id, agentName, amountMinor, currency, actionCategory, purpose, status,
    policyOutcome, reasonCodes, createdAt, evidence, events }) => ({
    id, agentName, amountMinor, currency, actionCategory, purpose, status, policyOutcome, reasonCodes, createdAt,
    evidence: evidence.map(({ kind, referenceKey, label }) => ({ kind, referenceKey, label })),
    history: events.map(({ type, occurredAt }) => ({ type, occurredAt })),
  }));
}

export type PublicDemo = NonNullable<Awaited<ReturnType<typeof readPublicDemo>>>;

/** The public demo principal can only read one explicitly configured synthetic workspace. */
export async function readPublicDemo() {
  const workspaceId = process.env.AXIOM_PUBLIC_DEMO_WORKSPACE_ID?.trim();
  const userId = process.env.AXIOM_PUBLIC_DEMO_USER_ID?.trim();
  if (!workspaceId || !userId || !UUID.test(workspaceId) || !UUID.test(userId)) return null;

  // This internal principal is never returned to the browser. The public route
  // exposes only the read methods below; no admin mutation handler is reachable.
  const principal: WorkspacePrincipal = { workspaceId, userId, issuer: "axiom-public-demo", subject: userId, role: "admin" };
  const workspaces = new PostgresWorkspaceRepository();
  const summary = await workspaces.getSummary(principal);
  if (!summary || summary.name !== DEMO_NAME) return null;

  const ledger = new PostgresDecisionLedgerRepository();
  const [agents, policy, summaries] = await Promise.all([
    workspaces.listAgents(principal),
    ledger.getPolicy(principal),
    ledger.listDecisions(principal),
  ]);
  // List rows omit evidence and event details. Refuse mixed provenance before reading either.
  if (summaries.some(row => row.metadata.synthetic !== true)) return null;
  const decisions = [];
  for (const row of summaries) {
    const full = await ledger.getDecision(principal, row.id);
    if (!full) return null;
    decisions.push(full);
  }
  const visible = publicDecisions(decisions);
  if (!visible) return null;

  const commitments = new PostgresCommitmentRepository();
  const integrity = await commitments.getSecurityIntegritySummary(principal);
  const proofs = await Promise.all(decisions.map(async (decision) => {
    const commitment = await commitments.getForDecision(principal, decision.id);
    if (!commitment) return { decisionId: decision.id, status: "not_available" as const, commitment: null, outbox: null };
    const bundle = await commitments.getPrivateProofBundle(principal, commitment.id);
    const verification = bundle ? verifyProofBundle(bundle) : null;
    return {
      decisionId: decision.id,
      status: verification?.status ?? "unavailable",
      commitment: commitment.commitment,
      protocolVersion: commitment.protocolVersion,
      outbox: { state: commitment.outbox.state, transactionId: commitment.outbox.externalTransactionId,
        contractId: commitment.outbox.verifiedContractId, verifiedAt: commitment.outbox.verifiedAt },
    };
  }));

  return {
    workspace: { name: summary.name, synthetic: true },
    agents: agents.map(({ name, description, status }) => ({ name, description, status })),
    policy: policy ? { name: policy.name, version: policy.version, isActive: policy.isActive, criteria: policy.criteria } : null,
    decisions: visible,
    proofs,
    anchors: { confirmed: integrity.confirmedEvidenceCount, pending: integrity.outboxCounts.queued + integrity.outboxCounts.pending + integrity.outboxCounts.submitted,
      expectedContractId: integrity.expectedContractId },
  };
}
