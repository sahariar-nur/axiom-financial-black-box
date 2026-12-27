import "server-only";
import { validateStudioInstruction, type StudioResponse } from "../../shared/studio";
import { isVerifiedIdentity, type RequestIdentityVerifier } from "../auth/request-authorization";
import { BodyTooLarge, readBoundedJson, record } from "./body";
import type { StudioConfig } from "./config";
import { extractProposal } from "./provider";
import type { reserveQuota } from "./quota";

interface StudioDependencies {
  origin: string;
  identity: RequestIdentityVerifier;
  reserve: typeof reserveQuota;
  send: typeof fetch;
}

export function studioError(status: number, error: string, headers: Record<string, string> = {}) {
  return Response.json({ error }, { status, headers: { "cache-control": "no-store", ...headers } });
}

async function parseRequest(
  request: Request, config: StudioConfig, deps: StudioDependencies, signal: AbortSignal,
): Promise<Response> {
  if (request.headers.get("origin") !== deps.origin) return studioError(403, "origin_denied");
  if (request.headers.get("content-type")?.split(";", 1)[0].trim().toLowerCase() !== "application/json"
    || request.headers.has("content-encoding")) return studioError(415, "json_required");

  let body: unknown;
  try {
    body = await readBoundedJson(request, 4096, signal);
  } catch (error) {
    return error instanceof BodyTooLarge ? studioError(413, "input_too_large") : studioError(400, "invalid_request");
  }
  if (!record(body) || Object.keys(body).length !== 1 || typeof body.instruction !== "string") {
    return studioError(400, "invalid_request");
  }
  if (body.instruction.length > config.inputChars) return studioError(413, "input_too_large");
  const instruction = body.instruction.trim().replace(/ +/g, " ");
  const expected = validateStudioInstruction(body.instruction);
  if (!expected) return studioError(422, "unsupported_instruction");

  signal.throwIfAborted();
  const identity = await deps.identity.verify(request);
  if (!isVerifiedIdentity(identity)) return studioError(401, "authentication_required");
  signal.throwIfAborted();
  const retry = await deps.reserve(identity.userId, config, signal);
  if (retry !== 0) return studioError(429, "rate_limited", { "retry-after": String(retry) });

  const start = performance.now();
  try {
    const proposal = await extractProposal(config, instruction, expected, signal, deps.send);
    if (!proposal) return studioError(502, "invalid_provider_response");
    const data: StudioResponse = {
      provider: config.provider, model: config.model,
      latencyMs: Math.round(performance.now() - start), proposal,
    };
    return Response.json(data, { headers: { "cache-control": "no-store" } });
  } catch {
    return studioError(502, "provider_unavailable");
  }
}

export async function handleStudio(request: Request, config: StudioConfig, deps: StudioDependencies) {
  const timer = new AbortController();
  const signal = AbortSignal.any([timer.signal, request.signal]);
  const timeout = setTimeout(() => timer.abort(), config.timeoutMs);
  try {
    const expired = new Promise<Response>((resolve) => {
      const stop = () => resolve(studioError(504, "request_timeout"));
      if (signal.aborted) stop();
      else signal.addEventListener("abort", stop, { once: true });
    });
    return await Promise.race([expired, parseRequest(request, config, deps, signal)]);
  } catch {
    return studioError(503, "service_unavailable");
  } finally {
    clearTimeout(timeout);
  }
}
