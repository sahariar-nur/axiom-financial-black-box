import { simulateCurrentPolicy, validAmountMinor, type ActionCategory, type SpendingPolicy } from "./policy";
import { canonicalizeJcs, commitmentBytes } from "./commitment";
import { validBundle } from "./public-vector";

export const examples = [
  { name: "Within policy", amount: "1250" },
  { name: "Over limit", amount: "6400" },
  { name: "Human review", amount: "3800" },
];

export const policy = {
  id: "50000000-0000-4000-8000-000000000001",
  versionId: "51000000-0000-4000-8000-000000000001",
  version: 1, name: "Procurement", isActive: true,
  criteria: { maxAmountMinor: "500000", reviewThresholdMinor: "300000", allowedCurrencies: ["USD"], allowedCategories: ["purchase"] },
} satisfies Omit<SpendingPolicy, "createdAt" | "createdBy">;

export const proposal = {
  purpose: "Annual design software subscription",
  metadata: { synthetic: true },
  evidence: [{ kind: "document_reference", referenceKey: "QUOTE-042", label: "Software renewal quote" }],
} as const;

export function runLab(amount: string, currency: string, actionCategory: ActionCategory) {
  if (typeof amount !== "string" || !/^(?:0|[1-9]\d{0,4})(?:\.\d{1,2})?$/.test(amount)
    || !["USD", "EUR"].includes(currency) || !["purchase", "transfer"].includes(actionCategory)) return null;
  const [units, cents = ""] = amount.split(".");
  const amountMinor = BigInt(units + cents.padEnd(2, "0")).toString();
  if (!validAmountMinor(amountMinor) || BigInt(amountMinor) > BigInt(1000000)) return null;
  const result = simulateCurrentPolicy(policy, {
    agentId: "40000000-0000-4000-8000-000000000001", amountMinor, currency, actionCategory,
  });
  return result.status === "simulated" ? result : null;
}

export const originalPurpose = "café";

export async function inspectEvidence(purpose: string) {
  if (typeof purpose !== "string" || !/^[\p{L}\p{N} ._'-]{1,48}$/u.test(purpose) || purpose.trim() !== purpose) {
    throw new Error("Use 1–48 letters, numbers, spaces or simple punctuation.");
  }
  const vector = validBundle();
  const record = JSON.parse(vector.canonicalRecord);
  record.request.purpose = purpose;
  const canonical = canonicalizeJcs(record);
  const salt = Uint8Array.from(atob(vector.saltBase64Url.replaceAll("-", "+").replaceAll("_", "/")), c => c.charCodeAt(0));
  const bytes = commitmentBytes(new TextEncoder().encode(canonical), salt);
  const digest = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  const actual = Array.from(digest, b => b.toString(16).padStart(2, "0")).join("");
  return { actual, canonical, matches: actual === vector.commitment };
}

/** The public form caps input at 10,000. Convert only these bounded values for rendering. */
export function thresholdScale(result: NonNullable<ReturnType<typeof runLab>>, fixedCeilingMinor?: number) {
  const { requestedAmountMinor, reviewThresholdMinor, maximumAmountMinor } = result.limitComparisons;
  const ceiling = Math.max(Number(maximumAmountMinor) * 1.5, Number(requestedAmountMinor), fixedCeilingMinor ?? 0);
  const position = (minor: unknown) => Number(minor) * 100 / ceiling;
  return { point: position(requestedAmountMinor), review: position(reviewThresholdMinor), limit: position(maximumAmountMinor) };
}

export function compareBytes(reference: string, digest: string) {
  if (![reference, digest].every(x => /^[0-9a-f]{64}$/.test(x))) throw new Error("Expected SHA-256 hex");
  return Array.from({length:32},(_,i)=>{
    const start=i*2;
    const original=reference.slice(start,start+2);
    const value=digest.slice(start,start+2);
    return {original,value,changed:original!==value};
  });
}
