import "server-only";
import { createHash, randomUUID } from "node:crypto";
import type { WorkspacePrincipal } from "../auth/principal";
import { WorkspaceConflictError, withAgentCredentialTransaction, withWorkspaceTransaction } from "./workspace-transaction";
import { PostgresRateLimiter, RateLimitExceededError } from "./postgres-rate-limiter";

export const ACTION_CATEGORIES = ["transfer", "purchase", "investment", "withdrawal", "other"] as const;
export type ActionCategory = (typeof ACTION_CATEGORIES)[number];
export type PolicyOutcome = "policy_allowed" | "policy_denied" | "human_review_required";
export type DecisionStatus = "submitted" | PolicyOutcome | "authorized" | "human_rejected";

export interface PolicyCriteria {
  readonly maxAmountMinor: string;
  readonly reviewThresholdMinor: string | null;
  readonly allowedCurrencies: readonly string[];
  readonly allowedCategories: readonly ActionCategory[];
}

export interface PolicyInput { readonly name: string; readonly criteria: PolicyCriteria }
export interface EvidenceReference {
  readonly kind: "internal_record" | "document_reference" | "transaction_reference";
  readonly referenceKey: string;
  readonly label: string;
  readonly contentSha256: string | null;
}
export interface CreateDecisionInput {
  readonly agentId: string;
  readonly amountMinor: string;
  readonly currency: string;
  readonly actionCategory: ActionCategory;
  readonly purpose: string;
  readonly metadata: Readonly<Record<string, string | number | boolean>>;
  readonly evidence: readonly EvidenceReference[];
  readonly idempotencyKey: string;
}

export interface SpendingPolicy {
  readonly id: string;
  readonly name: string;
  readonly isActive: boolean;
  readonly version: number;
  readonly versionId: string;
  readonly criteria: PolicyCriteria;
  readonly createdBy: string;
  readonly createdAt: string;
}

export interface DecisionEvent {
  readonly id: string;
  readonly type: string;
  readonly actorUserId: string | null;
  readonly actorAgentId: string | null;
  readonly reason: string | null;
  readonly details: Readonly<Record<string, unknown>>;
  readonly occurredAt: string;
}

export interface DecisionEvidence extends EvidenceReference {
  readonly id: string;
  readonly createdBy: string | null;
  readonly createdByAgentId: string | null;
  readonly createdAt: string;
}

export interface DecisionRecord {
  readonly id: string;
  readonly workspaceId: string;
  readonly agentId: string;
  readonly agentName: string;
  readonly submittedBy: string;
  readonly submittedByUserId: string | null;
  readonly submittedByAgentId: string | null;
  readonly submissionSource: "human" | "agent";
  readonly amountMinor: string;
  readonly currency: string;
  readonly actionCategory: ActionCategory;
  readonly purpose: string;
  readonly metadata: Readonly<Record<string, unknown>>;
  readonly status: DecisionStatus;
  readonly policyVersionId: string | null;
  readonly policyVersion: number | null;
  readonly policyName: string | null;
  readonly policyCriteria: PolicyCriteria | null;
  readonly policyOutcome: PolicyOutcome | null;
  readonly reasonCodes: readonly string[];
  readonly limitComparisons: Readonly<Record<string, unknown>>;
  readonly evaluatorVersion: string | null;
  readonly evaluatedAt: string | null;
  readonly authorizedAmountMinor: string | null;
  readonly humanDecision: "approve" | "reject" | null;
  readonly humanReason: string | null;
  readonly humanAuthorizedBy: string | null;
  readonly humanAuthorizedAt: string | null;
  readonly createdAt: string;
  readonly evidence: readonly DecisionEvidence[];
  readonly events: readonly DecisionEvent[];
}

export type HistoricalReplayStatus = "matched" | "mismatch" | "incomplete_evidence" | "unsupported_evaluator";

export interface HistoricalReplayResult {
  readonly decisionId: string;
  readonly status: HistoricalReplayStatus;
  readonly deterministic: boolean;
  readonly policyVersionId: string | null;
  readonly policyVersion: number | null;
  readonly evaluatorVersion: string | null;
  readonly recorded: {
    readonly decisionStatus: DecisionStatus;
    readonly policyOutcome: PolicyOutcome | null;
    readonly reasonCodes: readonly string[];
    readonly limitComparisons: Readonly<Record<string, unknown>>;
  };
  readonly reconstructed: {
    readonly outcome: PolicyOutcome;
    readonly reasonCodes: readonly string[];
    readonly limitComparisons: Readonly<Record<string, unknown>>;
  } | null;
  readonly evidence: { readonly count: number; readonly complete: boolean };
  readonly history: { readonly eventCount: number; readonly complete: boolean; readonly missingTypes: readonly string[]; readonly inconsistentTypes: readonly string[] };
  readonly attribution: { readonly submissionSource: "human" | "agent"; readonly authorized: boolean; readonly createdAt: string; readonly evaluatedAt: string | null };
  readonly explanation: string;
}

export interface PolicySimulationInput {
  readonly agentId: string;
  readonly amountMinor: string;
  readonly currency: string;
  readonly actionCategory: ActionCategory;
}

export type PolicySimulationStatus = "simulated" | "no_active_policy" | "unsupported_evaluator" | "invalid_input";

export interface PolicySimulationResult {
  readonly status: PolicySimulationStatus;
  readonly hypothetical: true;
  readonly evaluatorVersion: string;
  readonly policy: { readonly id: string; readonly versionId: string; readonly version: number; readonly name: string } | null;
  readonly request: PolicySimulationInput;
  readonly outcome: PolicyOutcome | null;
  readonly reasonCodes: readonly string[];
  readonly limitComparisons: Readonly<Record<string, unknown>>;
  readonly explanation: string;
}

type Client = import("pg").PoolClient;
type CriteriaRow = Record<string, unknown>;
type PolicyRow = { id: string; name: string; is_active: boolean; version: number; version_id: string; version_name: string; criteria: CriteriaRow; created_by: string; created_at: Date };
type DecisionRow = {
  id: string; workspace_id: string; agent_id: string; agent_name: string; submitted_by_user_id: string | null; submitted_by_agent_id: string | null; submission_source: "human" | "agent"; amount_minor: string;
  currency: string; action_category: ActionCategory; purpose: string; metadata: Record<string, unknown>; status: DecisionStatus;
  policy_version_id: string | null; policy_version: number | null; policy_name: string | null; policy_criteria: CriteriaRow | null;
  policy_outcome: PolicyOutcome | null; reason_codes: string[]; limit_comparisons: Record<string, unknown>;
  evaluator_version: string | null; evaluated_at: Date | null; authorized_amount_minor: string | null;
  human_decision: "approve" | "reject" | null; human_reason: string | null; human_authorized_by: string | null;
  human_authorized_at: Date | null; created_at: Date;
};

function criteriaFromJson(value: CriteriaRow): PolicyCriteria {
  return {
    maxAmountMinor: String(value.maxAmountMinor),
    reviewThresholdMinor: value.reviewThresholdMinor === null ? null : String(value.reviewThresholdMinor),
    allowedCurrencies: value.allowedCurrencies as string[],
    allowedCategories: value.allowedCategories as ActionCategory[],
  };
}

function mapPolicy(row: PolicyRow): SpendingPolicy {
  return { id: row.id, name: row.name, isActive: row.is_active, version: row.version, versionId: row.version_id,
    criteria: criteriaFromJson(row.criteria), createdBy: row.created_by, createdAt: row.created_at.toISOString() };
}

const policySelect = `SELECT p.id, p.name, p.is_active, v.version, v.id AS version_id, v.policy_name AS version_name, v.criteria, v.created_by, v.created_at
  FROM axiom.spending_policies p JOIN axiom.spending_policy_versions v
    ON v.workspace_id = p.workspace_id AND v.policy_id = p.id AND v.id = p.current_version_id`;

const decisionSelect = `SELECT d.id, d.workspace_id, d.agent_id, a.name AS agent_name, d.submitted_by_user_id, d.submitted_by_agent_id, d.submission_source,
  d.amount_minor::text AS amount_minor, d.currency, d.action_category, d.purpose, d.metadata, d.status,
  d.policy_version_id, v.version AS policy_version, v.policy_name AS policy_name, v.criteria AS policy_criteria,
  d.policy_outcome, d.reason_codes, d.limit_comparisons, d.evaluator_version, d.evaluated_at,
  d.authorized_amount_minor::text AS authorized_amount_minor, d.human_decision, d.human_reason,
  d.human_authorized_by, d.human_authorized_at, d.created_at
  FROM axiom.decision_requests d
  JOIN axiom.agents a ON a.workspace_id = d.workspace_id AND a.id = d.agent_id
  LEFT JOIN axiom.spending_policy_versions v ON v.workspace_id = d.workspace_id AND v.id = d.policy_version_id
  LEFT JOIN axiom.spending_policies p ON p.workspace_id = d.workspace_id AND p.id = v.policy_id`;

function mapDecision(row: DecisionRow, evidence: DecisionEvidence[] = [], events: DecisionEvent[] = []): DecisionRecord {
  return {
    id: row.id, workspaceId: row.workspace_id, agentId: row.agent_id, agentName: row.agent_name,
    submittedBy: row.submitted_by_user_id ?? row.submitted_by_agent_id ?? "unknown", submittedByUserId: row.submitted_by_user_id,
    submittedByAgentId: row.submitted_by_agent_id, submissionSource: row.submission_source, amountMinor: row.amount_minor, currency: row.currency,
    actionCategory: row.action_category, purpose: row.purpose, metadata: row.metadata, status: row.status,
    policyVersionId: row.policy_version_id, policyVersion: row.policy_version, policyName: row.policy_name,
    policyCriteria: row.policy_criteria ? criteriaFromJson(row.policy_criteria) : null,
    policyOutcome: row.policy_outcome, reasonCodes: row.reason_codes, limitComparisons: row.limit_comparisons,
    evaluatorVersion: row.evaluator_version, evaluatedAt: row.evaluated_at?.toISOString() ?? null,
    authorizedAmountMinor: row.authorized_amount_minor, humanDecision: row.human_decision, humanReason: row.human_reason,
    humanAuthorizedBy: row.human_authorized_by, humanAuthorizedAt: row.human_authorized_at?.toISOString() ?? null,
    createdAt: row.created_at.toISOString(), evidence, events,
  };
}

function sha256(domain: string, value: string): string {
  return createHash("sha256").update(domain, "utf8").update("\0", "utf8").update(value, "utf8").digest("hex");
}

function stableJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableJson).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b));
    return `{${entries.map(([key, entry]) => `${JSON.stringify(key)}:${stableJson(entry)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function appendPolicyAudit(client: Client, principal: WorkspacePrincipal, action: "policy.version.activated" | "policy.deactivated", targetId: string) {
  return client.query("INSERT INTO axiom.audit_events (id, workspace_id, actor_user_id, action, target_id) VALUES ($1, $2, $3, $4, $5)",
    [randomUUID(), principal.workspaceId, principal.userId, action, targetId]);
}

export async function readDecision(client: Client, workspaceId: string, decisionId: string, lock = false): Promise<DecisionRecord | null> {
  const result = await client.query<DecisionRow>(`${decisionSelect} WHERE d.workspace_id = $1 AND d.id = $2${lock ? " FOR UPDATE OF d" : ""}`,
    [workspaceId, decisionId]);
  const row = result.rows[0];
  if (!row) return null;
  const evidenceRows = await client.query<{ id: string; reference_kind: EvidenceReference["kind"]; reference_key: string; label: string; content_sha256: string | null; created_by: string | null; created_by_agent_id: string | null; created_at: Date }>(
    "SELECT id, reference_kind, reference_key, label, content_sha256, created_by, created_by_agent_id, created_at FROM axiom.decision_evidence WHERE workspace_id = $1 AND decision_id = $2 ORDER BY created_at, id",
    [workspaceId, decisionId]);
  const eventRows = await client.query<{ id: string; event_type: string; actor_user_id: string | null; actor_agent_id: string | null; reason: string | null; details: Record<string, unknown>; created_at: Date }>(
    "SELECT id, event_type, actor_user_id, actor_agent_id, reason, details, created_at FROM axiom.decision_events WHERE workspace_id = $1 AND decision_id = $2 ORDER BY created_at, id",
    [workspaceId, decisionId]);
  const evidence = evidenceRows.rows.map((item) => ({ id: item.id, kind: item.reference_kind, referenceKey: item.reference_key,
    label: item.label, contentSha256: item.content_sha256, createdBy: item.created_by, createdByAgentId: item.created_by_agent_id, createdAt: item.created_at.toISOString() }));
  const events = eventRows.rows.map((item) => ({ id: item.id, type: item.event_type, actorUserId: item.actor_user_id, actorAgentId: item.actor_agent_id,
    reason: item.reason, details: item.details, occurredAt: item.created_at.toISOString() }));
  return mapDecision(row, evidence, events);
}

export function evaluatePolicy(criteria: PolicyCriteria, request: { amountMinor: string; currency: string; actionCategory: ActionCategory }): { outcome: PolicyOutcome; reasons: string[]; comparisons: Record<string, unknown> } {
  const allowedCurrency = criteria.allowedCurrencies.includes(request.currency);
  const allowedCategory = criteria.allowedCategories.includes(request.actionCategory);
  const withinMaximum = BigInt(request.amountMinor) <= BigInt(criteria.maxAmountMinor);
  const reviewRequired = criteria.reviewThresholdMinor !== null && BigInt(request.amountMinor) >= BigInt(criteria.reviewThresholdMinor);
  const reasons: string[] = [];
  if (!allowedCurrency) reasons.push("CURRENCY_NOT_ALLOWED");
  if (!allowedCategory) reasons.push("ACTION_CATEGORY_NOT_ALLOWED");
  if (!withinMaximum) reasons.push("AMOUNT_EXCEEDS_POLICY_LIMIT");
  const outcome: PolicyOutcome = reasons.length ? "policy_denied" : reviewRequired ? "human_review_required" : "policy_allowed";
  if (outcome === "human_review_required") reasons.push("HUMAN_REVIEW_THRESHOLD_MET");
  if (outcome === "policy_allowed") reasons.push("WITHIN_POLICY_LIMITS");
  return { outcome, reasons, comparisons: {
    requestedAmountMinor: request.amountMinor, maximumAmountMinor: criteria.maxAmountMinor, withinMaximum,
    currencyAllowed: allowedCurrency, actionCategoryAllowed: allowedCategory,
    reviewThresholdMinor: criteria.reviewThresholdMinor, humanReviewRequired: reviewRequired,
  } };
}

export const POLICY_EVALUATOR_VERSION = "axiom-policy-evaluator/1";
const HISTORICAL_EVALUATOR_VERSION = POLICY_EVALUATOR_VERSION;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const MINOR_UNITS = /^[0-9]{1,38}$/;
const CURRENCY = /^[A-Z]{3}$/;

function validHistoricalCriteria(criteria: PolicyCriteria | null): boolean {
  if (!criteria || !MINOR_UNITS.test(criteria.maxAmountMinor) || BigInt(criteria.maxAmountMinor) <= BigInt(0)) return false;
  if (criteria.reviewThresholdMinor !== null && (!MINOR_UNITS.test(criteria.reviewThresholdMinor)
    || BigInt(criteria.reviewThresholdMinor) > BigInt(criteria.maxAmountMinor))) return false;
  if (criteria.allowedCurrencies.length < 1 || criteria.allowedCurrencies.length > 20
    || criteria.allowedCurrencies.some((currency) => !CURRENCY.test(currency))
    || new Set(criteria.allowedCurrencies).size !== criteria.allowedCurrencies.length) return false;
  if (criteria.allowedCategories.length < 1 || criteria.allowedCategories.length > ACTION_CATEGORIES.length
    || criteria.allowedCategories.some((category) => !ACTION_CATEGORIES.includes(category))
    || new Set(criteria.allowedCategories).size !== criteria.allowedCategories.length) return false;
  return true;
}

function stableReplayJson(value: unknown): string {
  if (Array.isArray(value)) return `[${value.map(stableReplayJson).join(",")}]`;
  if (value && typeof value === "object") {
    const entries = Object.entries(value as Record<string, unknown>).sort(([left], [right]) => left < right ? -1 : left > right ? 1 : 0);
    return `{${entries.map(([key, entry]) => `${JSON.stringify(key)}:${stableReplayJson(entry)}`).join(",")}}`;
  }
  return JSON.stringify(value);
}

function historicalEvidenceComplete(decision: DecisionRecord): boolean {
  return decision.evidence.every((item) => item.id.length > 0 && item.referenceKey.length > 0 && item.label.length > 0
    && (item.contentSha256 === null || /^[0-9a-f]{64}$/i.test(item.contentSha256)));
}

function sameHistoricalTimestamp(value: unknown, expected: string | null): boolean {
  if (typeof value !== "string" || !expected) return false;
  const actualTime = Date.parse(value);
  const expectedTime = Date.parse(expected);
  return Number.isFinite(actualTime) && actualTime === expectedTime;
}

function historicalHistoryAssessment(decision: DecisionRecord): { missingTypes: string[]; inconsistentTypes: string[] } {
  const expected = ["request.submitted"];
  if (decision.policyOutcome) expected.push("policy.evaluated");
  if (decision.humanDecision === "approve") expected.push("authorization.approved");
  if (decision.humanDecision === "reject") expected.push("authorization.rejected");
  const byType = new Map<string, DecisionEvent[]>();
  for (const event of decision.events) byType.set(event.type, [...(byType.get(event.type) ?? []), event]);
  const missingTypes = expected.filter((type) => !byType.has(type));
  const inconsistentTypes: string[] = [];
  for (const type of expected) if ((byType.get(type)?.length ?? 0) > 1) inconsistentTypes.push(`${type}:duplicate`);

  const ordered = expected.map((type) => decision.events.findIndex((event) => event.type === type));
  if (ordered.some((index, position) => index >= 0 && ordered.slice(position + 1).some((next) => next >= 0 && next < index))) inconsistentTypes.push("event_order");

  const submitted = byType.get("request.submitted")?.[0];
  if (submitted) {
    const details = submitted.details;
    const actorMatches = decision.submissionSource === "human"
      ? submitted.actorUserId === decision.submittedByUserId && submitted.actorAgentId === null
      : submitted.actorUserId === null && submitted.actorAgentId === decision.submittedByAgentId;
    if (!actorMatches || details.status !== "submitted" || details.submissionSource !== decision.submissionSource) inconsistentTypes.push("request.submitted:attribution");
  }

  const evaluated = byType.get("policy.evaluated")?.[0];
  if (evaluated) {
    const details = evaluated.details;
    if (details.outcome !== decision.policyOutcome
      || details.policyVersionId !== decision.policyVersionId
      || stableReplayJson(details.reasonCodes) !== stableReplayJson(decision.reasonCodes)
      || stableReplayJson(details.limitComparisons) !== stableReplayJson(decision.limitComparisons)
      || details.evaluatorVersion !== decision.evaluatorVersion
      || !sameHistoricalTimestamp(details.evaluatedAt, decision.evaluatedAt)) inconsistentTypes.push("policy.evaluated:details");
  }

  if (decision.status === "authorized" && decision.humanDecision !== "approve") inconsistentTypes.push("authorization.record");
  if (decision.status === "human_rejected" && decision.humanDecision !== "reject") inconsistentTypes.push("authorization.record");
  if (decision.humanDecision && (!decision.humanAuthorizedBy || decision.policyOutcome !== "human_review_required")) inconsistentTypes.push("authorization.record");
  if (decision.humanDecision === "approve" && decision.authorizedAmountMinor !== decision.amountMinor) inconsistentTypes.push("authorization.record");
  if (decision.humanDecision === "reject" && decision.authorizedAmountMinor !== "0") inconsistentTypes.push("authorization.record");

  const authorization = byType.get(decision.humanDecision === "approve" ? "authorization.approved" : "authorization.rejected")?.[0];
  if (authorization && decision.humanDecision) {
    const details = authorization.details;
    if (authorization.actorUserId !== decision.humanAuthorizedBy || authorization.actorAgentId !== null
      || authorization.reason !== decision.humanReason || details.decision !== decision.humanDecision
      || String(details.authorizedAmountMinor) !== String(decision.authorizedAmountMinor)
      || !sameHistoricalTimestamp(details.authorizedAt, decision.humanAuthorizedAt)) inconsistentTypes.push("authorization.details");
  }

  if (!decision.policyOutcome && (decision.policyVersionId || decision.policyVersion !== null || decision.evaluatorVersion || decision.evaluatedAt)) inconsistentTypes.push("policy.record");
  return { missingTypes, inconsistentTypes: [...new Set(inconsistentTypes)] };
}

export function replayHistoricalDecision(decision: DecisionRecord): HistoricalReplayResult {
  const historyAssessment = historicalHistoryAssessment(decision);
  const missingTypes = historyAssessment.missingTypes;
  const inconsistentTypes = historyAssessment.inconsistentTypes;
  const evidenceComplete = historicalEvidenceComplete(decision);
  const base = {
    decisionId: decision.id,
    policyVersionId: decision.policyVersionId,
    policyVersion: decision.policyVersion,
    evaluatorVersion: decision.evaluatorVersion,
    recorded: { decisionStatus: decision.status, policyOutcome: decision.policyOutcome, reasonCodes: decision.reasonCodes, limitComparisons: decision.limitComparisons },
    evidence: { count: decision.evidence.length, complete: evidenceComplete },
    history: { eventCount: decision.events.length, complete: missingTypes.length === 0 && inconsistentTypes.length === 0, missingTypes, inconsistentTypes },
    attribution: { submissionSource: decision.submissionSource, authorized: decision.status === "authorized", createdAt: decision.createdAt, evaluatedAt: decision.evaluatedAt },
  } as const;

  if (!decision.policyVersionId || decision.policyVersion === null || !decision.policyCriteria || !decision.policyOutcome
    || !decision.evaluatedAt || !evidenceComplete || missingTypes.length > 0 || inconsistentTypes.length > 0) {
    return { ...base, status: "incomplete_evidence", deterministic: false, reconstructed: null,
      explanation: "Historical replay cannot be completed because required policy, evaluation, evidence, or history data is incomplete." };
  }
  if (decision.evaluatorVersion !== HISTORICAL_EVALUATOR_VERSION) {
    return { ...base, status: "unsupported_evaluator", deterministic: false, reconstructed: null,
      explanation: "Historical replay cannot claim deterministic behavior for the recorded evaluator version." };
  }
  let reconstructed: ReturnType<typeof evaluatePolicy>;
  try {
    if (!validHistoricalCriteria(decision.policyCriteria) || !MINOR_UNITS.test(decision.amountMinor) || BigInt(decision.amountMinor) <= BigInt(0)) throw new Error("invalid historical input");
    reconstructed = evaluatePolicy(decision.policyCriteria, decision);
  } catch {
    return { ...base, status: "incomplete_evidence", deterministic: false, reconstructed: null,
      explanation: "Historical replay cannot be completed because recorded policy or request inputs are invalid." };
  }
  const matches = reconstructed.outcome === decision.policyOutcome
    && stableReplayJson(reconstructed.reasons) === stableReplayJson(decision.reasonCodes)
    && stableReplayJson(reconstructed.comparisons) === stableReplayJson(decision.limitComparisons);
  return { ...base, status: matches ? "matched" : "mismatch", deterministic: true,
    reconstructed: { outcome: reconstructed.outcome, reasonCodes: reconstructed.reasons, limitComparisons: reconstructed.comparisons },
    explanation: matches ? "The recorded evaluation matches the historical replay." : "The recorded evaluation differs from the historical replay." };
}

export function simulateCurrentPolicy(policy: SpendingPolicy | null, input: PolicySimulationInput, evaluatorVersion = POLICY_EVALUATOR_VERSION): PolicySimulationResult {
  const request = { ...input };
  const base = {
    hypothetical: true as const,
    evaluatorVersion,
    policy: policy ? { id: policy.id, versionId: policy.versionId, version: policy.version, name: policy.name } : null,
    request,
    reasonCodes: [] as readonly string[],
    limitComparisons: {} as Readonly<Record<string, unknown>>,
  };
  if (!policy || !policy.isActive) return { ...base, status: "no_active_policy", outcome: null, explanation: "No active workspace policy is available for this hypothetical simulation." };
  if (evaluatorVersion !== POLICY_EVALUATOR_VERSION) return { ...base, status: "unsupported_evaluator", outcome: null, explanation: "The configured policy evaluator is not supported for this simulation." };
  try {
    if (!UUID.test(input.agentId) || !MINOR_UNITS.test(input.amountMinor) || BigInt(input.amountMinor) <= BigInt(0)
      || !CURRENCY.test(input.currency) || !ACTION_CATEGORIES.includes(input.actionCategory) || !validHistoricalCriteria(policy.criteria)) throw new Error("invalid simulation input");
    const evaluation = evaluatePolicy(policy.criteria, input);
    return { ...base, status: "simulated", outcome: evaluation.outcome, reasonCodes: evaluation.reasons, limitComparisons: evaluation.comparisons,
      explanation: "Hypothetical result only. This simulation does not create, authorize, or execute a financial decision." };
  } catch {
    return { ...base, status: "invalid_input", outcome: null, explanation: "The hypothetical inputs or active policy criteria are invalid for simulation." };
  }
}

export class PostgresDecisionLedgerRepository {
  constructor(private readonly rateLimiter = new PostgresRateLimiter()) {}

  async getPolicy(principal: WorkspacePrincipal): Promise<SpendingPolicy | null> {
    return withWorkspaceTransaction(principal, async (client) => {
      const result = await client.query<PolicyRow>(`${policySelect} WHERE p.workspace_id = $1`, [principal.workspaceId]);
      return result.rows[0] ? mapPolicy(result.rows[0]) : null;
    });
  }

  async savePolicy(principal: WorkspacePrincipal, input: PolicyInput): Promise<SpendingPolicy> {
    return withWorkspaceTransaction(principal, async (client) => {
      let result = await client.query<PolicyRow>(`${policySelect} WHERE p.workspace_id = $1 FOR UPDATE OF p`, [principal.workspaceId]);
      const current = result.rows[0];
      if (!current) {
        const policyId = randomUUID();
        await client.query("INSERT INTO axiom.spending_policies (id, workspace_id, name, created_by, is_active) VALUES ($1, $2, $3, $4, false)",
          [policyId, principal.workspaceId, input.name, principal.userId]);
        const versionId = randomUUID();
        await client.query("INSERT INTO axiom.spending_policy_versions (id, workspace_id, policy_id, version, policy_name, criteria, created_by) VALUES ($1, $2, $3, 1, $4, $5::jsonb, $6)",
          [versionId, principal.workspaceId, policyId, input.name, JSON.stringify(input.criteria), principal.userId]);
        await client.query("UPDATE axiom.spending_policies SET name = $1, current_version_id = $2, is_active = true WHERE id = $3 AND workspace_id = $4",
          [input.name, versionId, policyId, principal.workspaceId]);
        await appendPolicyAudit(client, principal, "policy.version.activated", versionId);
        result = await client.query<PolicyRow>(`${policySelect} WHERE p.workspace_id = $1`, [principal.workspaceId]);
        return mapPolicy(result.rows[0]);
      }
      const sameRules = stableJson(criteriaFromJson(current.criteria)) === stableJson(input.criteria);
      if (sameRules && current.name === input.name && current.is_active) return mapPolicy(current);
      if (sameRules && current.name === input.name && !current.is_active) {
        await client.query("UPDATE axiom.spending_policies SET is_active = true WHERE id = $1 AND workspace_id = $2", [current.id, principal.workspaceId]);
        await appendPolicyAudit(client, principal, "policy.version.activated", current.version_id);
        return mapPolicy({ ...current, is_active: true });
      }
      const versionId = randomUUID();
      const nextVersion = current.version + 1;
      await client.query("INSERT INTO axiom.spending_policy_versions (id, workspace_id, policy_id, version, policy_name, criteria, created_by) VALUES ($1, $2, $3, $4, $5, $6::jsonb, $7)",
        [versionId, principal.workspaceId, current.id, nextVersion, input.name, JSON.stringify(input.criteria), principal.userId]);
      await client.query("UPDATE axiom.spending_policies SET name = $1, current_version_id = $2, is_active = true WHERE id = $3 AND workspace_id = $4",
        [input.name, versionId, current.id, principal.workspaceId]);
      await appendPolicyAudit(client, principal, "policy.version.activated", versionId);
      result = await client.query<PolicyRow>(`${policySelect} WHERE p.workspace_id = $1`, [principal.workspaceId]);
      return mapPolicy(result.rows[0]);
    });
  }

  async setPolicyActive(principal: WorkspacePrincipal, active: boolean): Promise<SpendingPolicy | null> {
    return withWorkspaceTransaction(principal, async (client) => {
      const result = await client.query<PolicyRow>(`${policySelect} WHERE p.workspace_id = $1 FOR UPDATE OF p`, [principal.workspaceId]);
      const policy = result.rows[0];
      if (!policy) return null;
      if (policy.is_active === active) return mapPolicy(policy);
      await client.query("UPDATE axiom.spending_policies SET is_active = $1 WHERE id = $2 AND workspace_id = $3", [active, policy.id, principal.workspaceId]);
      await appendPolicyAudit(client, principal, active ? "policy.version.activated" : "policy.deactivated", active ? policy.version_id : policy.id);
      return mapPolicy({ ...policy, is_active: active });
    });
  }

  async listDecisions(principal: WorkspacePrincipal): Promise<readonly DecisionRecord[]> {
    return withWorkspaceTransaction(principal, async (client) => {
      const result = await client.query<DecisionRow>(`${decisionSelect} WHERE d.workspace_id = $1 ORDER BY d.created_at DESC, d.id LIMIT 100`, [principal.workspaceId]);
      return result.rows.map((row) => mapDecision(row));
    });
  }

  async getDecision(principal: WorkspacePrincipal, decisionId: string): Promise<DecisionRecord | null> {
    return withWorkspaceTransaction(principal, (client) => readDecision(client, principal.workspaceId, decisionId));
  }

  async replayDecision(principal: WorkspacePrincipal, decisionId: string): Promise<HistoricalReplayResult | null> {
    return withWorkspaceTransaction(principal, async (client) => {
      const decision = await readDecision(client, principal.workspaceId, decisionId);
      return decision ? replayHistoricalDecision(decision) : null;
    });
  }

  async simulatePolicy(principal: WorkspacePrincipal, input: PolicySimulationInput): Promise<PolicySimulationResult | null> {
    return withWorkspaceTransaction(principal, async (client) => {
      const agent = await client.query("SELECT id FROM axiom.agents WHERE workspace_id = $1 AND id = $2 AND status = 'active'", [principal.workspaceId, input.agentId]);
      if (agent.rowCount !== 1) return null;
      const result = await client.query<PolicyRow>(`${policySelect} WHERE p.workspace_id = $1 AND p.is_active FOR SHARE OF p`, [principal.workspaceId]);
      return simulateCurrentPolicy(result.rows[0] ? mapPolicy(result.rows[0]) : null, input);
    });
  }

  async createDecision(principal: WorkspacePrincipal, input: CreateDecisionInput): Promise<{ decision: DecisionRecord; replayed: boolean }> {
    return withWorkspaceTransaction(principal, async (client) => {
      const keyDigest = sha256("AXIOM:DECISION-IDEMPOTENCY:v1", input.idempotencyKey);
      const requestShape = { submissionSource: "human", agentId: input.agentId, amountMinor: input.amountMinor, currency: input.currency,
        actionCategory: input.actionCategory, purpose: input.purpose, metadata: input.metadata, evidence: input.evidence };
      const requestDigest = sha256("AXIOM:DECISION-REQUEST:v1", stableJson(requestShape));
      const lockKey = `${principal.workspaceId}:${input.agentId}:${keyDigest}`;
      await client.query("SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))", [principal.workspaceId, lockKey]);
      const existing = await client.query<{ request_digest: string; decision_id: string; expired: boolean }>(
        "SELECT request_digest, decision_id, expires_at <= now() AS expired FROM axiom.decision_idempotency WHERE workspace_id = $1 AND agent_id = $2 AND key_digest = $3",
        [principal.workspaceId, input.agentId, keyDigest]);
      if (existing.rows[0]) {
        if (existing.rows[0].expired) {
          await client.query("DELETE FROM axiom.decision_idempotency WHERE workspace_id = $1 AND agent_id = $2 AND key_digest = $3", [principal.workspaceId, input.agentId, keyDigest]);
        } else {
          if (existing.rows[0].request_digest !== requestDigest) throw new WorkspaceConflictError();
          const previous = await readDecision(client, principal.workspaceId, existing.rows[0].decision_id);
          if (!previous) throw new Error("Idempotent decision record is unavailable.");
          return { decision: previous, replayed: true };
        }
      }
      const agent = await client.query("SELECT id FROM axiom.agents WHERE workspace_id = $1 AND id = $2 AND status = 'active' FOR SHARE", [principal.workspaceId, input.agentId]);
      if (agent.rowCount !== 1) throw new WorkspaceConflictError();
      const id = randomUUID();
      await client.query(`INSERT INTO axiom.decision_requests
        (id, workspace_id, agent_id, submitted_by_user_id, submission_source, amount_minor, currency, action_category, purpose, metadata)
        VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::jsonb)`,
        [id, principal.workspaceId, input.agentId, principal.userId, "human", input.amountMinor, input.currency,
          input.actionCategory, input.purpose, JSON.stringify(input.metadata)]);
      for (const item of input.evidence) {
        await client.query(`INSERT INTO axiom.decision_evidence
          (id, workspace_id, decision_id, reference_kind, reference_key, label, content_sha256, created_by)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [randomUUID(), principal.workspaceId, id, item.kind, item.referenceKey, item.label, item.contentSha256, principal.userId]);
      }
      await client.query(`INSERT INTO axiom.decision_idempotency
        (workspace_id, agent_id, key_digest, request_digest, decision_id, expires_at) VALUES ($1, $2, $3, $4, $5, now() + interval '24 hours')`,
        [principal.workspaceId, input.agentId, keyDigest, requestDigest, id]);
      const decision = await readDecision(client, principal.workspaceId, id);
      if (!decision) throw new Error("Created decision record is unavailable.");
      return { decision, replayed: false };
    });
  }

  async createAgentDecision(token: string | null, input: CreateDecisionInput): Promise<{ decision: DecisionRecord; replayed: boolean }> {
    return withAgentCredentialTransaction(token, async (client, agentPrincipal) => {
      const rate = await this.rateLimiter.consumeOnClient(client, "agent_decision", agentPrincipal.credentialId, 30, 60);
      if (!rate.allowed) throw new RateLimitExceededError(rate.retryAfterSeconds);
      const keyDigest = sha256("AXIOM:DECISION-IDEMPOTENCY:v1", input.idempotencyKey);
      const requestShape = { submissionSource: "agent", agentId: agentPrincipal.agentId, amountMinor: input.amountMinor, currency: input.currency,
        actionCategory: input.actionCategory, purpose: input.purpose, metadata: input.metadata, evidence: input.evidence };
      const requestDigest = sha256("AXIOM:DECISION-REQUEST:v1", stableJson(requestShape));
      await client.query("SELECT pg_advisory_xact_lock(hashtext($1), hashtext($2))", [agentPrincipal.workspaceId, `${agentPrincipal.agentId}:${keyDigest}`]);
      const existing = await client.query<{ request_digest: string; decision_id: string; expired: boolean }>(
        "SELECT request_digest, decision_id, expires_at <= now() AS expired FROM axiom.decision_idempotency WHERE workspace_id = $1 AND agent_id = $2 AND key_digest = $3",
        [agentPrincipal.workspaceId, agentPrincipal.agentId, keyDigest]);
      if (existing.rows[0]) {
        if (existing.rows[0].expired) {
          await client.query("DELETE FROM axiom.decision_idempotency WHERE workspace_id = $1 AND agent_id = $2 AND key_digest = $3", [agentPrincipal.workspaceId, agentPrincipal.agentId, keyDigest]);
        } else {
          if (existing.rows[0].request_digest !== requestDigest) throw new WorkspaceConflictError();
          const previous = await readDecision(client, agentPrincipal.workspaceId, existing.rows[0].decision_id);
          if (!previous) throw new Error("Idempotent decision record is unavailable.");
          return { decision: previous, replayed: true };
        }
      }
      const id = randomUUID();
      await client.query(`INSERT INTO axiom.decision_requests
        (id, workspace_id, agent_id, submitted_by_agent_id, submission_source, amount_minor, currency, action_category, purpose, metadata)
        VALUES ($1, $2, $3, $4, 'agent', $5, $6, $7, $8, $9::jsonb)`,
        [id, agentPrincipal.workspaceId, agentPrincipal.agentId, agentPrincipal.agentId, input.amountMinor, input.currency,
          input.actionCategory, input.purpose, JSON.stringify(input.metadata)]);
      for (const item of input.evidence) {
        await client.query(`INSERT INTO axiom.decision_evidence
          (id, workspace_id, decision_id, reference_kind, reference_key, label, content_sha256, created_by_agent_id)
          VALUES ($1, $2, $3, $4, $5, $6, $7, $8)`,
          [randomUUID(), agentPrincipal.workspaceId, id, item.kind, item.referenceKey, item.label, item.contentSha256, agentPrincipal.agentId]);
      }
      await client.query(`INSERT INTO axiom.decision_idempotency
        (workspace_id, agent_id, key_digest, request_digest, decision_id, expires_at) VALUES ($1, $2, $3, $4, $5, now() + interval '24 hours')`,
        [agentPrincipal.workspaceId, agentPrincipal.agentId, keyDigest, requestDigest, id]);
      const decision = await readDecision(client, agentPrincipal.workspaceId, id);
      if (!decision) throw new Error("Created agent decision record is unavailable.");
      return { decision, replayed: false };
    });
  }

  async evaluateDecision(principal: WorkspacePrincipal, decisionId: string): Promise<DecisionRecord | null> {
    return withWorkspaceTransaction(principal, async (client) => {
      const decision = await readDecision(client, principal.workspaceId, decisionId, true);
      if (!decision) return null;
      if (decision.status !== "submitted") return decision;
      const policyResult = await client.query<PolicyRow>(`${policySelect} WHERE p.workspace_id = $1 AND p.is_active FOR SHARE OF p`, [principal.workspaceId]);
      const activePolicy = policyResult.rows[0];
      if (!activePolicy) throw new WorkspaceConflictError();
      const evaluation = evaluatePolicy(criteriaFromJson(activePolicy.criteria), decision);
      const authorizedAmount = evaluation.outcome === "policy_allowed" ? decision.amountMinor : evaluation.outcome === "policy_denied" ? "0" : null;
      await client.query(`UPDATE axiom.decision_requests SET status = $1, policy_version_id = $2, policy_outcome = $1,
        reason_codes = $3, limit_comparisons = $4::jsonb, evaluator_version = 'axiom-policy-evaluator/1',
        evaluated_at = now(), authorized_amount_minor = $5 WHERE workspace_id = $6 AND id = $7`,
        [evaluation.outcome, activePolicy.version_id, evaluation.reasons, JSON.stringify(evaluation.comparisons), authorizedAmount,
          principal.workspaceId, decisionId]);
      const updated = await readDecision(client, principal.workspaceId, decisionId);
      if (!updated) throw new Error("Evaluated decision record is unavailable.");
      return updated;
    });
  }

  async authorizeDecision(principal: WorkspacePrincipal, decisionId: string, decision: "approve" | "reject", reason: string): Promise<DecisionRecord | null> {
    return withWorkspaceTransaction(principal, async (client) => {
      const current = await readDecision(client, principal.workspaceId, decisionId, true);
      if (!current) return null;
      if (current.status !== "human_review_required") throw new WorkspaceConflictError();
      const status = decision === "approve" ? "authorized" : "human_rejected";
      const amount = decision === "approve" ? current.amountMinor : "0";
      await client.query(`UPDATE axiom.decision_requests SET status = $1, authorized_amount_minor = $2,
        human_decision = $3, human_reason = $4, human_authorized_by = $5, human_authorized_at = now()
        WHERE workspace_id = $6 AND id = $7`,
        [status, amount, decision, reason, principal.userId, principal.workspaceId, decisionId]);
      const updated = await readDecision(client, principal.workspaceId, decisionId);
      if (!updated) throw new Error("Authorized decision record is unavailable.");
      return updated;
    });
  }
}
