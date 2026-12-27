export function validAmountMinor(value: unknown): value is string { return typeof value === "string" && /^[0-9]{1,38}$/.test(value) && BigInt(value) > BigInt("0"); }

export const ACTION_CATEGORIES = ["transfer", "purchase", "investment", "withdrawal", "other"] as const;
export type ActionCategory = (typeof ACTION_CATEGORIES)[number];
export type PolicyOutcome = "policy_allowed" | "policy_denied" | "human_review_required";

export interface PolicyCriteria {
  readonly maxAmountMinor: string;
  readonly reviewThresholdMinor: string | null;
  readonly allowedCurrencies: readonly string[];
  readonly allowedCategories: readonly ActionCategory[];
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
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
export const MINOR_UNITS = /^[0-9]{1,38}$/;
const CURRENCY = /^[A-Z]{3}$/;

export function validHistoricalCriteria(criteria: PolicyCriteria | null): boolean {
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


export function simulateCurrentPolicy(policy: Omit<SpendingPolicy, "createdBy" | "createdAt"> | null, input: PolicySimulationInput, evaluatorVersion = POLICY_EVALUATOR_VERSION): PolicySimulationResult {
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
    if (!UUID.test(input.agentId) || !validAmountMinor(input.amountMinor)
      || !CURRENCY.test(input.currency) || !ACTION_CATEGORIES.includes(input.actionCategory) || !validHistoricalCriteria(policy.criteria)) throw new Error("invalid simulation input");
    const evaluation = evaluatePolicy(policy.criteria, input);
    return { ...base, status: "simulated", outcome: evaluation.outcome, reasonCodes: evaluation.reasons, limitComparisons: evaluation.comparisons,
      explanation: "Hypothetical result only. This simulation does not create, authorize, or execute a financial decision." };
  } catch {
    return { ...base, status: "invalid_input", outcome: null, explanation: "The hypothetical inputs or active policy criteria are invalid for simulation." };
  }
}
