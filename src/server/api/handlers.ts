import { validAmountMinor } from "../../shared/policy";
import "server-only";
import { AuthorizationError } from "../auth/authorize";
import { authorizeWorkspaceRequest, isVerifiedIdentity, type WorkspaceAuthorizationDependencies } from "../auth/request-authorization";
import type { RequestIdentityVerifier } from "../auth/request-authorization";
import type { PostgresWorkspaceRepository } from "../db/postgres-workspace-repository";
import type { AgentStatus } from "../db/postgres-workspace-repository";
import { ACTION_CATEGORIES, type EvidenceReference, type PolicyInput, type PolicySimulationInput, type PostgresDecisionLedgerRepository } from "../db/postgres-decision-ledger-repository";
import { WorkspaceConflictError } from "../db/workspace-transaction";
import type { PostgresAgentCredentialRepository } from "../db/postgres-agent-credential-repository";
import { AgentAuthenticationError } from "../db/workspace-transaction";
import type { PostgresRateLimiter } from "../db/postgres-rate-limiter";
import { RateLimitExceededError } from "../db/postgres-rate-limiter";
import type { PostgresCommitmentRepository } from "../db/postgres-commitment-repository";
import type { AnchorOutboxWorker } from "../db/postgres-outbox-worker";
import { ONE_TIME_OUTBOX_RECOVERY, SECOND_OUTBOX_RECOVERY, OutboxRecoveryBlockedError, OutboxRecoveryConflictError } from "../db/outbox-recovery";

const JSON_HEADERS = { "content-type": "application/json; charset=utf-8", "cache-control": "no-store, max-age=0" };
const MAX_BODY_BYTES = 4096;
const MAX_DECISION_BODY_BYTES = 12_288;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export interface ApiHandlerDependencies extends WorkspaceAuthorizationDependencies {
  readonly identityVerifier: RequestIdentityVerifier;
  readonly workspaceRepository: Pick<PostgresWorkspaceRepository, "getSummary" | "getAuditPreview" | "updateWorkspaceName" | "listAgents" | "getAgent" | "createAgent" | "updateAgent" | "listMembers" | "listWorkspacesForUser">;
  readonly decisionLedgerRepository: Pick<PostgresDecisionLedgerRepository, "getPolicy" | "savePolicy" | "setPolicyActive" | "listDecisions" | "getDecision" | "replayDecision" | "simulatePolicy" | "createDecision" | "evaluateDecision" | "authorizeDecision">;
  readonly agentCredentialRepository: Pick<PostgresAgentCredentialRepository, "list" | "issue" | "revoke" | "rotate">;
  readonly agentSubmissionRepository: Pick<PostgresDecisionLedgerRepository, "createAgentDecision">;
  readonly commitmentRepository: Pick<PostgresCommitmentRepository, "create" | "get" | "getForDecision" | "listOutbox" | "getOutbox" | "getSecurityIntegritySummary"> & Partial<Pick<PostgresCommitmentRepository, "getPrivateProofBundle">>;
  readonly anchorWorker: Pick<AnchorOutboxWorker, "processNext" | "reconcileNext"> & Partial<Pick<AnchorOutboxWorker, "recoverFailed" | "recoverSecondGeneration">>;
  readonly rateLimiter?: Pick<PostgresRateLimiter, "consume">;
  readonly appOrigin: string;
}

function json(status: number, body: unknown): Response {
  return Response.json(body, { status, headers: JSON_HEADERS });
}

function rateLimited(retryAfterSeconds: number): Response {
  const retry = Math.max(1, Math.min(3600, Math.ceil(retryAfterSeconds)));
  return new Response(JSON.stringify({ error: "rate_limited", retryAfterSeconds: retry }), {
    status: 429,
    headers: { ...JSON_HEADERS, "retry-after": String(retry) },
  });
}

function failure(error: unknown): Response {
  if (error instanceof WorkspaceConflictError) return json(409, { error: "conflict" });
  if (error instanceof OutboxRecoveryConflictError) return json(409, { error: "recovery_not_eligible" });
  if (error instanceof OutboxRecoveryBlockedError) return json(503, { error: "recovery_unavailable" });
  if (error instanceof AgentAuthenticationError) return json(401, { error: "agent_authentication_required" });
  if (error instanceof RateLimitExceededError) return rateLimited(error.retryAfterSeconds);
  if (error instanceof AuthorizationError) {
    if (error.code === "UNAUTHENTICATED") return json(401, { error: "authentication_required" });
    if (error.code === "FORBIDDEN") return json(403, { error: "access_denied" });
  }
  return json(503, { error: "service_unavailable" });
}

async function readJsonObject(request: Request, allowedKeys: readonly string[], maxBodyBytes = MAX_BODY_BYTES): Promise<Record<string, unknown> | null> {
  const contentType = request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase();
  if (contentType !== "application/json") return null;
  const statedLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(statedLength) && statedLength > maxBodyBytes) return null;
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBodyBytes) { await reader.cancel(); return null; }
      chunks.push(value);
    }
  } finally { reader.releaseLock(); }
  try {
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    const body: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (!body || typeof body !== "object" || Array.isArray(body)) return null;
    const record = body as Record<string, unknown>;
    if (Object.keys(record).length === 0 || Object.keys(record).some((key) => !allowedKeys.includes(key))) return null;
    return record;
  } catch { return null; }
}

function validName(value: unknown): value is string {
  return typeof value === "string" && value.trim().normalize("NFC").length >= 1 && value.trim().normalize("NFC").length <= 100 && !/[\u0000-\u001f\u007f-\u009f]/.test(value);
}
function validDescription(value: unknown): value is string {
  return typeof value === "string" && value.normalize("NFC").length <= 2000 && !/[\u0000\u0008\u000b\u000c\u000e-\u001f\u007f-\u009f]/.test(value);
}
function validStatus(value: unknown): value is AgentStatus { return value === "active" || value === "paused" || value === "archived"; }
const CONTROL_CHARS = /[\u0000-\u001f\u007f-\u009f]/;
function validNonnegativeMinor(value: unknown): value is string { return typeof value === "string" && /^[0-9]{1,38}$/.test(value); }
function validText(value: unknown, maxLength: number): value is string { return typeof value === "string" && value.normalize("NFC").trim().length > 0 && value.normalize("NFC").length <= maxLength && !CONTROL_CHARS.test(value); }
function validMetadata(value: unknown): value is Readonly<Record<string, string | number | boolean>> {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const entries = Object.entries(value as Record<string, unknown>);
  if (entries.length > 12 || new TextEncoder().encode(JSON.stringify(value)).byteLength > 4096) return false;
  return entries.every(([key, item]) => /^[A-Za-z][A-Za-z0-9_.-]{0,47}$/.test(key)
    && !/(token|secret|password|credential|prompt|private|api.?key)/i.test(key)
    && (typeof item === "boolean" || (typeof item === "number" && Number.isSafeInteger(item))
      || (typeof item === "string" && item.length <= 256 && !CONTROL_CHARS.test(item))));
}
const EVIDENCE_KINDS = ["internal_record", "document_reference", "transaction_reference"] as const;
function validEvidence(value: unknown): value is EvidenceReference[] {
  if (!Array.isArray(value) || value.length > 8) return false;
  return value.every((entry) => {
    if (!entry || typeof entry !== "object" || Array.isArray(entry)) return false;
    const item = entry as Record<string, unknown>;
    return Object.keys(item).every((key) => ["kind", "referenceKey", "label", "contentSha256"].includes(key))
      && EVIDENCE_KINDS.includes(item.kind as (typeof EVIDENCE_KINDS)[number])
      && typeof item.referenceKey === "string" && item.referenceKey.trim().length > 0 && item.referenceKey.length <= 200
      && !CONTROL_CHARS.test(item.referenceKey) && !/^[a-z][a-z0-9+.-]*:\/\//i.test(item.referenceKey)
      && !/^https?/i.test(item.referenceKey)
      && validText(item.label, 120)
      && (item.contentSha256 === undefined || item.contentSha256 === null || (typeof item.contentSha256 === "string" && /^[0-9a-f]{64}$/i.test(item.contentSha256)));
  });
}
function validPolicy(value: unknown): value is PolicyInput {
  if (!value || typeof value !== "object" || Array.isArray(value)) return false;
  const body = value as Record<string, unknown>;
  if (Object.keys(body).length !== 2 || !validText(body.name, 120) || !body.criteria || typeof body.criteria !== "object" || Array.isArray(body.criteria)) return false;
  const criteria = body.criteria as Record<string, unknown>;
  if (Object.keys(criteria).length !== 4 || !validAmountMinor(criteria.maxAmountMinor)) return false;
  if (criteria.reviewThresholdMinor !== null && !validNonnegativeMinor(criteria.reviewThresholdMinor)) return false;
  if (criteria.reviewThresholdMinor !== null && BigInt(criteria.reviewThresholdMinor as string) > BigInt(criteria.maxAmountMinor)) return false;
  if (!Array.isArray(criteria.allowedCurrencies) || criteria.allowedCurrencies.length < 1 || criteria.allowedCurrencies.length > 20
    || !criteria.allowedCurrencies.every((currency) => typeof currency === "string" && /^[A-Z]{3}$/.test(currency))
    || new Set(criteria.allowedCurrencies).size !== criteria.allowedCurrencies.length) return false;
  if (!Array.isArray(criteria.allowedCategories) || criteria.allowedCategories.length < 1 || criteria.allowedCategories.length > ACTION_CATEGORIES.length
    || !criteria.allowedCategories.every((category) => ACTION_CATEGORIES.includes(category as (typeof ACTION_CATEGORIES)[number]))
    || new Set(criteria.allowedCategories).size !== criteria.allowedCategories.length) return false;
  return true;
}

function isAllowedOrigin(request: Request, configuredOrigin: string): boolean {
  const supplied = request.headers.get("origin");
  if (!supplied) return false;
  try {
    return supplied === configuredOrigin && new URL(supplied).origin === configuredOrigin && new URL(configuredOrigin).origin === configuredOrigin;
  } catch {
    return false;
  }
}

function agentBearerToken(request: Request): string | null {
  const value = request.headers.get("authorization");
  if (!value || !/^Bearer [^ ]+$/.test(value)) return null;
  return value.slice(7);
}

function validCredentialLabel(value: unknown): value is string {
  return validText(value, 120);
}

function validExpiryDays(value: unknown): value is number {
  return typeof value === "number" && Number.isInteger(value) && value >= 1 && value <= 90;
}

async function readWorkspaceName(request: Request): Promise<string | null> {
  const contentType = request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase();
  if (contentType !== "application/json") return null;
  const statedLength = Number(request.headers.get("content-length") ?? 0);
  if (Number.isFinite(statedLength) && statedLength > MAX_BODY_BYTES) return null;
  if (!request.body) return null;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > MAX_BODY_BYTES) {
        await reader.cancel();
        return null;
      }
      chunks.push(value);
    }
  } finally {
    reader.releaseLock();
  }
  try {
    const bytes = new Uint8Array(size);
    let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
    const body: unknown = JSON.parse(new TextDecoder("utf-8", { fatal: true }).decode(bytes));
    if (!body || typeof body !== "object" || Array.isArray(body)) return null;
    const record = body as Record<string, unknown>;
    if (Object.keys(record).length !== 1 || typeof record.name !== "string") return null;
    const name = record.name.trim();
    if (name.length < 1 || name.length > 120 || /[\u0000-\u001f\u007f-\u009f]/.test(name)) return null;
    return name;
  } catch {
    return null;
  }
}

/** Testable HTTP handler boundary; production dependencies are assembled server-side only. */
export function createApiHandlers(dependencies: ApiHandlerDependencies) {
  return {
    async identity(request: Request): Promise<Response> {
      try {
        const identity = await dependencies.identityVerifier.verify(request);
        if (!isVerifiedIdentity(identity)) return json(401, { error: "authentication_required" });
        return json(200, { userId: identity.userId });
      } catch {
        return json(503, { error: "service_unavailable" });
      }
    },

    async workspaces(request: Request): Promise<Response> {
      try {
        const identity = await dependencies.identityVerifier.verify(request);
        if (!isVerifiedIdentity(identity)) return json(401, { error: "authentication_required" });
        return json(200, { workspaces: await dependencies.workspaceRepository.listWorkspacesForUser(identity.userId) });
      } catch { return json(503, { error: "service_unavailable" }); }
    },

    async workspaceSummary(request: Request, workspaceId: string): Promise<Response> {
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "workspace:read", dependencies);
        const summary = await dependencies.workspaceRepository.getSummary(principal);
        return summary ? json(200, { workspace: summary, role: principal.role }) : json(404, { error: "not_found" });
      } catch (error) { return failure(error); }
    },

    async auditPreview(request: Request, workspaceId: string): Promise<Response> {
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "ledger:read", dependencies);
        const events = await dependencies.workspaceRepository.getAuditPreview(principal);
        return json(200, { events });
      } catch (error) { return failure(error); }
    },

    async securityCenter(request: Request, workspaceId: string): Promise<Response> {
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "integrity:read", dependencies);
        const [auditEvents, integrity] = await Promise.all([
          dependencies.workspaceRepository.getAuditPreview(principal),
          dependencies.commitmentRepository.getSecurityIntegritySummary(principal),
        ]);
        const { buildSecurityCenterReport } = await import("../security/security-center");
        return json(200, { security: buildSecurityCenterReport({ auditEvents, integrity }) });
      } catch (error) { return failure(error); }
    },

    async listAgents(request: Request, workspaceId: string): Promise<Response> {
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "agent:read", dependencies);
        return json(200, { agents: await dependencies.workspaceRepository.listAgents(principal), role: principal.role });
      } catch (error) { return failure(error); }
    },

    async getAgent(request: Request, workspaceId: string, agentId: string): Promise<Response> {
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "agent:read", dependencies);
        if (!UUID.test(agentId)) return json(404, { error: "not_found" });
        const agent = await dependencies.workspaceRepository.getAgent(principal, agentId);
        return agent ? json(200, { agent, role: principal.role }) : json(404, { error: "not_found" });
      } catch (error) { return failure(error); }
    },

    async createAgent(request: Request, workspaceId: string): Promise<Response> {
      if (!isAllowedOrigin(request, dependencies.appOrigin)) return json(403, { error: "origin_denied" });
      const body = await readJsonObject(request, ["name", "description"]);
      if (!body || !validName(body.name) || !validDescription(body.description)) return json(400, { error: "invalid_request" });
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "agent:manage", dependencies);
        const agent = await dependencies.workspaceRepository.createAgent(principal, { name: body.name.trim().normalize("NFC"), description: body.description.normalize("NFC").trim() });
        return json(201, { agent, role: principal.role });
      } catch (error) { return failure(error); }
    },

    async updateAgent(request: Request, workspaceId: string, agentId: string): Promise<Response> {
      if (!isAllowedOrigin(request, dependencies.appOrigin)) return json(403, { error: "origin_denied" });
      const body = await readJsonObject(request, ["name", "description", "status"]);
      if (!body || Object.keys(body).some((key) => key === "name" ? !validName(body.name) : key === "description" ? !validDescription(body.description) : !validStatus(body.status))) return json(400, { error: "invalid_request" });
      if (Object.keys(body).length === 0) return json(400, { error: "invalid_request" });
      try {
        const permission = Object.keys(body).every((key) => key === "status") ? "agent:operate" : "agent:manage";
        const principal = await authorizeWorkspaceRequest(request, workspaceId, permission, dependencies);
        if (principal.role === "operator" && body.status === "archived") return json(403, { error: "access_denied" });
        if (!UUID.test(agentId)) return json(404, { error: "not_found" });
        const updated = await dependencies.workspaceRepository.updateAgent(principal, agentId, {
          ...(body.name === undefined ? {} : { name: (body.name as string).trim().normalize("NFC") }),
          ...(body.description === undefined ? {} : { description: (body.description as string).normalize("NFC").trim() }),
          ...(body.status === undefined ? {} : { status: body.status as AgentStatus }),
        });
        return updated ? json(200, { agent: updated, role: principal.role }) : json(404, { error: "not_found" });
      } catch (error) { return failure(error); }
    },

    async workspaceMembers(request: Request, workspaceId: string): Promise<Response> {
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "workspace:members:read", dependencies);
        return json(200, { members: await dependencies.workspaceRepository.listMembers(principal), role: principal.role });
      } catch (error) { return failure(error); }
    },

    async spendingPolicy(request: Request, workspaceId: string): Promise<Response> {
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "ledger:read", dependencies);
        return json(200, { policy: await dependencies.decisionLedgerRepository.getPolicy(principal) });
      } catch (error) { return failure(error); }
    },

    async saveSpendingPolicy(request: Request, workspaceId: string): Promise<Response> {
      if (!isAllowedOrigin(request, dependencies.appOrigin)) return json(403, { error: "origin_denied" });
      const body = await readJsonObject(request, ["name", "criteria"]);
      if (!body || !validPolicy(body)) return json(400, { error: "invalid_request" });
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "policy:write", dependencies);
        return json(200, { policy: await dependencies.decisionLedgerRepository.savePolicy(principal, {
          name: body.name.trim().normalize("NFC"),
          criteria: {
            maxAmountMinor: (body.criteria.maxAmountMinor as string),
            reviewThresholdMinor: body.criteria.reviewThresholdMinor as string | null,
            allowedCurrencies: [...body.criteria.allowedCurrencies as string[]],
            allowedCategories: [...body.criteria.allowedCategories as (typeof ACTION_CATEGORIES)[number][]],
          },
        }) });
      } catch (error) { return failure(error); }
    },

    async setSpendingPolicyActive(request: Request, workspaceId: string): Promise<Response> {
      if (!isAllowedOrigin(request, dependencies.appOrigin)) return json(403, { error: "origin_denied" });
      const body = await readJsonObject(request, ["active"]);
      if (!body || Object.keys(body).length !== 1 || typeof body.active !== "boolean") return json(400, { error: "invalid_request" });
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "policy:write", dependencies);
        const policy = await dependencies.decisionLedgerRepository.setPolicyActive(principal, body.active);
        return policy ? json(200, { policy }) : json(404, { error: "not_found" });
      } catch (error) { return failure(error); }
    },

    async listDecisions(request: Request, workspaceId: string): Promise<Response> {
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "ledger:read", dependencies);
        return json(200, { decisions: await dependencies.decisionLedgerRepository.listDecisions(principal), role: principal.role });
      } catch (error) { return failure(error); }
    },

    async createDecision(request: Request, workspaceId: string): Promise<Response> {
      if (!isAllowedOrigin(request, dependencies.appOrigin)) return json(403, { error: "origin_denied" });
      const body = await readJsonObject(request, ["agentId", "amountMinor", "currency", "actionCategory", "purpose", "metadata", "evidence"], MAX_DECISION_BODY_BYTES);
      const key = request.headers.get("idempotency-key");
      if (!body || !UUID.test(String(body.agentId)) || !validAmountMinor(body.amountMinor)
        || typeof body.currency !== "string" || !/^[A-Z]{3}$/.test(body.currency)
        || !ACTION_CATEGORIES.includes(body.actionCategory as (typeof ACTION_CATEGORIES)[number])
        || !validText(body.purpose, 2000) || !validMetadata(body.metadata) || !validEvidence(body.evidence)
        || !key || key.length < 16 || key.length > 128 || !/^[A-Za-z0-9._~-]+$/.test(key)) return json(400, { error: "invalid_request" });
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "decision:review", dependencies);
        const result = await dependencies.decisionLedgerRepository.createDecision(principal, {
          agentId: body.agentId as string, amountMinor: body.amountMinor, currency: body.currency,
          actionCategory: body.actionCategory as (typeof ACTION_CATEGORIES)[number], purpose: body.purpose.normalize("NFC").trim(),
          metadata: Object.fromEntries(Object.entries(body.metadata as Record<string, string | number | boolean>).sort(([a], [b]) => a.localeCompare(b))),
          evidence: (body.evidence as EvidenceReference[]).map((item) => ({ ...item, referenceKey: item.referenceKey.trim(), label: item.label.normalize("NFC").trim(), contentSha256: item.contentSha256?.toLowerCase() ?? null })),
          idempotencyKey: key,
        });
        return json(result.replayed ? 200 : 201, { decision: result.decision, replayed: result.replayed });
      } catch (error) { return failure(error); }
    },

    async createAgentDecision(request: Request): Promise<Response> {
      const body = await readJsonObject(request, ["amountMinor", "currency", "actionCategory", "purpose", "metadata", "evidence"], MAX_DECISION_BODY_BYTES);
      const key = request.headers.get("idempotency-key");
      if (!body || !validAmountMinor(body.amountMinor)
        || typeof body.currency !== "string" || !/^[A-Z]{3}$/.test(body.currency)
        || !ACTION_CATEGORIES.includes(body.actionCategory as (typeof ACTION_CATEGORIES)[number])
        || !validText(body.purpose, 2000) || !validMetadata(body.metadata) || !validEvidence(body.evidence)
        || !key || key.length < 16 || key.length > 128 || !/^[A-Za-z0-9._~-]+$/.test(key)) return json(400, { error: "invalid_request" });
      try {
        const result = await dependencies.agentSubmissionRepository.createAgentDecision(agentBearerToken(request), {
          agentId: "", amountMinor: body.amountMinor, currency: body.currency,
          actionCategory: body.actionCategory as (typeof ACTION_CATEGORIES)[number], purpose: body.purpose.normalize("NFC").trim(),
          metadata: Object.fromEntries(Object.entries(body.metadata as Record<string, string | number | boolean>).sort(([a], [b]) => a.localeCompare(b))),
          evidence: (body.evidence as EvidenceReference[]).map((item) => ({ ...item, referenceKey: item.referenceKey.trim(), label: item.label.normalize("NFC").trim(), contentSha256: item.contentSha256?.toLowerCase() ?? null })),
          idempotencyKey: key,
        });
        if (result.decision.submissionSource !== "agent") return json(503, { error: "service_unavailable" });
        return json(result.replayed ? 200 : 201, { decision: result.decision, replayed: result.replayed });
      } catch (error) { return failure(error); }
    },

    async listAgentCredentials(request: Request, workspaceId: string, agentId: string): Promise<Response> {
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "agent:credentials:manage", dependencies);
        if (!UUID.test(agentId)) return json(404, { error: "not_found" });
        return json(200, { credentials: await dependencies.agentCredentialRepository.list(principal, agentId) });
      } catch (error) { return failure(error); }
    },

    async issueAgentCredential(request: Request, workspaceId: string, agentId: string): Promise<Response> {
      if (!isAllowedOrigin(request, dependencies.appOrigin)) return json(403, { error: "origin_denied" });
      const body = await readJsonObject(request, ["label", "expiresInDays"]);
      if (!body || !validCredentialLabel(body.label) || !validExpiryDays(body.expiresInDays)) return json(400, { error: "invalid_request" });
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "agent:credentials:manage", dependencies);
        if (!UUID.test(agentId)) return json(404, { error: "not_found" });
        const expiresAt = new Date(Date.now() + (body.expiresInDays as number) * 24 * 60 * 60 * 1000);
        const result = await dependencies.agentCredentialRepository.issue(principal, agentId, body.label.normalize("NFC").trim(), expiresAt);
        return json(201, { credential: result.credential, oneTimeToken: result.oneTimeToken });
      } catch (error) { return failure(error); }
    },

    async revokeAgentCredential(request: Request, workspaceId: string, agentId: string, credentialId: string): Promise<Response> {
      if (!isAllowedOrigin(request, dependencies.appOrigin)) return json(403, { error: "origin_denied" });
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "agent:credentials:manage", dependencies);
        if (!UUID.test(agentId) || !UUID.test(credentialId)) return json(404, { error: "not_found" });
        const credential = await dependencies.agentCredentialRepository.revoke(principal, agentId, credentialId);
        return credential ? json(200, { credential }) : json(404, { error: "not_found" });
      } catch (error) { return failure(error); }
    },

    async rotateAgentCredential(request: Request, workspaceId: string, agentId: string, credentialId: string): Promise<Response> {
      if (!isAllowedOrigin(request, dependencies.appOrigin)) return json(403, { error: "origin_denied" });
      const body = await readJsonObject(request, ["label", "expiresInDays"]);
      if (!body || !validCredentialLabel(body.label) || !validExpiryDays(body.expiresInDays)) return json(400, { error: "invalid_request" });
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "agent:credentials:manage", dependencies);
        if (!UUID.test(agentId) || !UUID.test(credentialId)) return json(404, { error: "not_found" });
        const expiresAt = new Date(Date.now() + (body.expiresInDays as number) * 24 * 60 * 60 * 1000);
        const result = await dependencies.agentCredentialRepository.rotate(principal, agentId, credentialId, body.label.normalize("NFC").trim(), expiresAt);
        return result ? json(201, { credential: result.credential, oneTimeToken: result.oneTimeToken }) : json(404, { error: "not_found" });
      } catch (error) { return failure(error); }
    },

    async createCommitment(request: Request, workspaceId: string, decisionId: string): Promise<Response> {
      if (!isAllowedOrigin(request, dependencies.appOrigin)) return json(403, { error: "origin_denied" });
      const key = request.headers.get("idempotency-key");
      if (!key || key.length < 16 || key.length > 128 || !/^[A-Za-z0-9._~-]+$/.test(key)) return json(400, { error: "invalid_request" });
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "integrity:prepare", dependencies);
        if (!UUID.test(decisionId)) return json(404, { error: "not_found" });
        const result = await dependencies.commitmentRepository.create(principal, decisionId, key);
        return result ? json(result.replayed ? 200 : 201, { commitment: result.commitment, replayed: result.replayed }) : json(404, { error: "not_found" });
      } catch (error) { return failure(error); }
    },

    async getCommitment(request: Request, workspaceId: string, commitmentId: string): Promise<Response> {
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "integrity:read", dependencies);
        if (!UUID.test(commitmentId)) return json(404, { error: "not_found" });
        const commitment = await dependencies.commitmentRepository.get(principal, commitmentId);
        return commitment ? json(200, { commitment }) : json(404, { error: "not_found" });
      } catch (error) { return failure(error); }
    },

    async getDecisionCommitment(request: Request, workspaceId: string, decisionId: string): Promise<Response> {
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "integrity:read", dependencies);
        if (!UUID.test(decisionId)) return json(404, { error: "not_found" });
        const commitment = await dependencies.commitmentRepository.getForDecision(principal, decisionId);
        // The dashboard can distinguish a visible decision awaiting preparation
        // from an unknown decision. Preserve the default resource lookup's 404.
        if (!commitment && new URL(request.url).searchParams.get("optional") === "1"
          && await dependencies.decisionLedgerRepository.getDecision(principal, decisionId)) {
          return json(200, { commitment: null });
        }
        return commitment ? json(200, { commitment }) : json(404, { error: "not_found" });
      } catch (error) { return failure(error); }
    },

    async exportDecisionProof(request: Request, workspaceId: string, decisionId: string): Promise<Response> {
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "integrity:read", dependencies);
        if (!UUID.test(decisionId)) return json(404, { error: "not_found" });
        const commitment = await dependencies.commitmentRepository.getForDecision(principal, decisionId);
        if (!commitment) return json(404, { error: "not_found" });
        if (!dependencies.commitmentRepository.getPrivateProofBundle) return json(503, { error: "service_unavailable" });
        const proofBundle = await dependencies.commitmentRepository.getPrivateProofBundle(principal, commitment.id);
        if (!proofBundle) return json(404, { error: "not_found" });
        if (commitment.outbox.state !== "confirmed" || !commitment.outbox.verifiedEvent) return json(409, { error: "anchor_not_confirmed" });
        return json(200, { proofBundle, chainEvidence: { network: "stellar-testnet", contractId: commitment.outbox.verifiedContractId, transactionHash: commitment.outbox.externalTransactionId, event: commitment.outbox.verifiedEvent } });
      } catch (error) { return failure(error); }
    },

    async listOutbox(request: Request, workspaceId: string): Promise<Response> {
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "integrity:read", dependencies);
        return json(200, { outbox: await dependencies.commitmentRepository.listOutbox(principal) });
      } catch (error) { return failure(error); }
    },

    async getOutbox(request: Request, workspaceId: string, outboxId: string): Promise<Response> {
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "integrity:read", dependencies);
        if (!UUID.test(outboxId)) return json(404, { error: "not_found" });
        const outbox = await dependencies.commitmentRepository.getOutbox(principal, outboxId);
        return outbox ? json(200, { outbox }) : json(404, { error: "not_found" });
      } catch (error) { return failure(error); }
    },

    async processOutbox(request: Request, workspaceId: string, workerId: string): Promise<Response> {
      if (!isAllowedOrigin(request, dependencies.appOrigin)) return json(403, { error: "origin_denied" });
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "integrity:prepare", dependencies);
        if (!/^[A-Za-z0-9._~-]{1,120}$/.test(workerId)) return json(400, { error: "invalid_request" });
        const outbox = await dependencies.anchorWorker.processNext(principal, workerId);
        return outbox ? json(200, { outbox }) : json(404, { error: "not_found" });
      } catch (error) { return failure(error); }
    },

    async reconcileOutbox(request: Request, workspaceId: string, outboxId: string, workerId: string): Promise<Response> {
      if (!isAllowedOrigin(request, dependencies.appOrigin)) return json(403, { error: "origin_denied" });
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "integrity:prepare", dependencies);
        if (!UUID.test(outboxId) || !/^[A-Za-z0-9._~-]{1,120}$/.test(workerId)) return json(400, { error: "invalid_request" });
        const outbox = await dependencies.anchorWorker.reconcileNext(principal, outboxId, workerId);
        return outbox ? json(200, { outbox }) : json(404, { error: "not_found" });
      } catch (error) { return failure(error); }
    },

    async recoverOutbox(request: Request, workspaceId: string, outboxId: string): Promise<Response> {
      if (!isAllowedOrigin(request, dependencies.appOrigin)) return json(403, { error: "origin_denied" });
      const body = await readJsonObject(request, ["confirmation"]);
      if (!body || (body.confirmation !== SECOND_OUTBOX_RECOVERY.confirmation && body.confirmation !== ONE_TIME_OUTBOX_RECOVERY.confirmation)) return json(400, { error: "invalid_request" });
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "integrity:prepare", dependencies);
        if (principal.role !== "admin") return json(403, { error: "access_denied" });
        const outbox = body.confirmation === SECOND_OUTBOX_RECOVERY.confirmation
          ? await dependencies.anchorWorker.recoverSecondGeneration?.(principal, outboxId, SECOND_OUTBOX_RECOVERY.decisionId, body.confirmation as string)
          : await dependencies.anchorWorker.recoverFailed?.(principal, outboxId, ONE_TIME_OUTBOX_RECOVERY.decisionId, body.confirmation as string);
        if (!outbox) throw new Error("Outbox recovery is unavailable.");
        return json(200, { outbox });
      } catch (error) { return failure(error); }
    },

    async getDecision(request: Request, workspaceId: string, decisionId: string): Promise<Response> {
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "ledger:read", dependencies);
        if (!UUID.test(decisionId)) return json(404, { error: "not_found" });
        const decision = await dependencies.decisionLedgerRepository.getDecision(principal, decisionId);
        return decision ? json(200, { decision, role: principal.role }) : json(404, { error: "not_found" });
      } catch (error) { return failure(error); }
    },

    async replayDecision(request: Request, workspaceId: string, decisionId: string): Promise<Response> {
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "ledger:read", dependencies);
        if (!UUID.test(decisionId)) return json(404, { error: "not_found" });
        const replay = await dependencies.decisionLedgerRepository.replayDecision(principal, decisionId);
        return replay ? json(200, { replay }) : json(404, { error: "not_found" });
      } catch (error) { return failure(error); }
    },

    async simulateDecision(request: Request, workspaceId: string): Promise<Response> {
      if (!isAllowedOrigin(request, dependencies.appOrigin)) return json(403, { error: "origin_denied" });
      const body = await readJsonObject(request, ["agentId", "amountMinor", "currency", "actionCategory"]);
      if (!body || !UUID.test(String(body.agentId)) || !validAmountMinor(body.amountMinor)
        || typeof body.currency !== "string" || !/^[A-Z]{3}$/.test(body.currency)
        || !ACTION_CATEGORIES.includes(body.actionCategory as (typeof ACTION_CATEGORIES)[number])) return json(400, { error: "invalid_request" });
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "ledger:read", dependencies);
        const simulation = await dependencies.decisionLedgerRepository.simulatePolicy(principal, {
          agentId: body.agentId as string, amountMinor: body.amountMinor, currency: body.currency, actionCategory: body.actionCategory as (typeof ACTION_CATEGORIES)[number],
        } satisfies PolicySimulationInput);
        return simulation ? json(200, { simulation }) : json(404, { error: "not_found" });
      } catch (error) { return failure(error); }
    },

    async evaluateDecision(request: Request, workspaceId: string, decisionId: string): Promise<Response> {
      if (!isAllowedOrigin(request, dependencies.appOrigin)) return json(403, { error: "origin_denied" });
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "decision:review", dependencies);
        if (!UUID.test(decisionId)) return json(404, { error: "not_found" });
        const decision = await dependencies.decisionLedgerRepository.evaluateDecision(principal, decisionId);
        return decision ? json(200, { decision }) : json(404, { error: "not_found" });
      } catch (error) { return failure(error); }
    },

    async authorizeDecision(request: Request, workspaceId: string, decisionId: string): Promise<Response> {
      if (!isAllowedOrigin(request, dependencies.appOrigin)) return json(403, { error: "origin_denied" });
      const body = await readJsonObject(request, ["decision", "reason"]);
      if (!body || Object.keys(body).length !== 2 || (body.decision !== "approve" && body.decision !== "reject") || !validText(body.reason, 1000)) return json(400, { error: "invalid_request" });
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "decision:authorize", dependencies);
        if (!UUID.test(decisionId)) return json(404, { error: "not_found" });
        if (dependencies.rateLimiter) {
          const limit = await dependencies.rateLimiter.consume("decision_authorization", `${principal.workspaceId}:${principal.userId}`, 30, 60);
          if (!limit.allowed) return rateLimited(limit.retryAfterSeconds);
        }
        const decision = await dependencies.decisionLedgerRepository.authorizeDecision(principal, decisionId, body.decision, body.reason.normalize("NFC").trim());
        return decision ? json(200, { decision }) : json(404, { error: "not_found" });
      } catch (error) { return failure(error); }
    },

    async updateWorkspaceSettings(request: Request, workspaceId: string): Promise<Response> {
      if (!isAllowedOrigin(request, dependencies.appOrigin)) return json(403, { error: "origin_denied" });
      const name = await readWorkspaceName(request);
      if (name === null) return json(400, { error: "invalid_request" });
      try {
        const principal = await authorizeWorkspaceRequest(request, workspaceId, "workspace:manage", dependencies);
        const workspace = await dependencies.workspaceRepository.updateWorkspaceName(principal, name);
        return workspace ? json(200, { workspace }) : json(404, { error: "not_found" });
      } catch (error) { return failure(error); }
    },
  };
}
