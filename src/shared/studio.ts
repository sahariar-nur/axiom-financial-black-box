import { validAmountMinor } from "./policy";

export const studioExamples = [
  "Spend $1,250 on annual design software",
  "Purchase software licenses for $3,800",
  "Buy cloud hosting for $6,400",
] as const;

export interface StudioProposal {
  amountMinor: string;
  currency: "USD" | "EUR";
  actionCategory: "purchase" | "transfer";
  purpose: string;
  metadata: { synthetic: true };
}

export interface StudioResponse {
  provider: "groq" | "gemini";
  model: string;
  latencyMs: number;
  proposal: StudioProposal;
}

export const studioModels = {
  groq: ["openai/gpt-oss-20b", "openai/gpt-oss-120b"],
  gemini: ["gemini-3.1-flash-lite"],
} as const;

// No names, addresses, identifiers or free-form suffixes may reach a provider.
export const studioPurposes: ReadonlySet<string> = new Set([
  "annual design software", "annual design software subscription", "design software",
  "software", "software licenses", "software renewal", "software subscription",
  "cloud hosting", "cloud storage", "cloud infrastructure", "hosting", "web hosting",
  "office supplies", "office equipment", "equipment", "laptops", "a laptop",
  "team training", "travel", "marketing", "advertising", "consulting", "test vendor",
  "synthetic vendor", "demo vendor", "vendor invoice", "design tools", "subscriptions",
]);

const amount = /^(?:(usd|eur|[$€]) ?([0-9.,]+)|([0-9.,]+) (usd|eur|dollars|euros))$/;

/** Independent checks for a single synthetic instruction, never a live AI response. */
export function validateStudioInstruction(input: unknown): StudioProposal | null {
  if (typeof input !== "string" || input.length > 1000 || /[^A-Za-z0-9 $€,.]/.test(input)) return null;
  const text = input.trim().toLowerCase().replace(/ +/g, " ")
    .replace(/^(?:please |i want to |i need to )/, "").replace(/\.$/, "");
  const first = /^(spend|pay|purchase|buy|transfer|send) (.+?) (?:on|for|to) (.+)$/.exec(text);
  const last = /^(purchase|buy|renew|pay for) (.+?) (?:for|at|costing) (.+)$/.exec(text);
  const match = first && studioPurposes.has(first[3]) ? first : last;
  if (!match) return null;
  const purpose = match === first ? match[3] : match[2];
  const money = amount.exec(match === first ? match[2] : match[3]);
  if (!money || !studioPurposes.has(purpose)) return null;

  const value = money[2] ?? money[3];
  if (!/^(?:0|[1-9]\d{0,4}|[1-9]\d?,\d{3})(?:\.\d{1,2})?$/.test(value)) return null;
  const [units, cents = ""] = value.replace(",", "").split(".");
  const amountMinor = BigInt(units + cents.padEnd(2, "0")).toString();
  if (!validAmountMinor(amountMinor) || BigInt(amountMinor) > BigInt(1000000)) return null;

  return {
    amountMinor,
    currency: ["€", "eur", "euros"].includes(money[1] ?? money[4]) ? "EUR" : "USD",
    actionCategory: ["transfer", "send"].includes(match[1]) ? "transfer" : "purchase",
    purpose,
    metadata: { synthetic: true },
  };
}

function record(value: unknown): value is Record<string, unknown> {
  return !!value && typeof value === "object" && !Array.isArray(value);
}

export function isStudioExtraction(value: unknown, expected: StudioProposal): value is Omit<StudioProposal, "metadata"> {
  return record(value) && Object.keys(value).length === 4 && value.amountMinor === expected.amountMinor
    && value.currency === expected.currency && value.actionCategory === expected.actionCategory
    && value.purpose === expected.purpose;
}

export function validateStudioResponse(input: unknown, instruction: string): StudioResponse | null {
  const expected = validateStudioInstruction(instruction);
  if (!expected || !record(input) || Object.keys(input).length !== 4) return null;
  const { provider, model, latencyMs, proposal } = input;
  if ((provider !== "groq" && provider !== "gemini") || !studioModels[provider].some((id) => id === model)
    || typeof model !== "string" || typeof latencyMs !== "number" || !Number.isSafeInteger(latencyMs)
    || latencyMs < 0 || latencyMs > 15000 || !record(proposal)) return null;
  const { metadata, ...fields } = proposal;
  if (!record(metadata) || Object.keys(metadata).length !== 1 || metadata.synthetic !== true
    || !isStudioExtraction(fields, expected)) return null;
  return { provider, model, latencyMs, proposal: { ...fields, metadata: { synthetic: true } } };
}
