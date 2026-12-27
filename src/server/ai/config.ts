import "server-only";
import { studioModels } from "../../shared/studio";

type Environment = Readonly<Record<string, string | undefined>>;

/** Account billing must be verified externally before this explicit opt-in. */
export function readStudioConfig(env: Environment = process.env) {
  if (env.AXIOM_AI_ENABLED !== "true" || env.AXIOM_AI_FREE_TIER_CONFIRMED !== "true"
      || (env.AXIOM_AI_DISABLED ?? "false") !== "false") return null;

  const provider = env.AXIOM_AI_PROVIDER ?? "groq";
  if (provider !== "groq" && provider !== "gemini") return null;
  const groq = provider === "groq";
  const key = (groq ? env.GROQ_API_KEY : env.GEMINI_API_KEY)?.trim();
  const model = (groq ? env.GROQ_MODEL : env.GEMINI_MODEL) || studioModels[provider][0];
  if (!key || /\s/.test(key) || !studioModels[provider].some((id) => id === model)) return null;

  function limit(name: string, maximum: number) {
    const raw = env[name] ?? String(maximum);
    return /^[1-9]\d*$/.test(raw) && Number(raw) <= maximum ? Number(raw) : null;
  }
  const minute = limit("AXIOM_AI_CLIENT_PER_MINUTE", 5);
  const daily = limit("AXIOM_AI_USER_PER_DAY", 20);
  const globalDaily = limit("AXIOM_AI_GLOBAL_PER_DAY", groq ? 100 : 200);
  const inputChars = limit("AXIOM_AI_MAX_INPUT_CHARS", 1000);
  const outputTokens = limit("AXIOM_AI_MAX_OUTPUT_TOKENS", 512);
  const timeoutMs = limit("AXIOM_AI_TIMEOUT_MS", 15000);
  if (!minute || !daily || !globalDaily || !inputChars || !outputTokens || !timeoutMs) return null;

  return { provider, key, model, minute, daily, globalDaily, inputChars, outputTokens, timeoutMs } as const;
}

export type StudioConfig = NonNullable<ReturnType<typeof readStudioConfig>>;
