import type { WorkspacePrincipal, WorkspaceRole } from "./principal";

export class AuthorizationError extends Error {
  constructor(readonly code: "UNAUTHENTICATED" | "FORBIDDEN" | "UNAVAILABLE") {
    super(code === "UNAUTHENTICATED" ? "Authentication required." : code === "FORBIDDEN" ? "Access denied." : "Authentication service unavailable.");
    this.name = "AuthorizationError";
  }
}

const permissions = {
  admin: new Set(["workspace:read", "workspace:manage", "agent:read", "agent:manage", "agent:operate", "agent:credentials:manage", "workspace:members:read", "policy:write", "decision:review", "ledger:read", "integrity:prepare", "integrity:read"]),
  operator: new Set(["workspace:read", "agent:read", "agent:operate", "decision:review", "decision:authorize", "ledger:read", "integrity:prepare", "integrity:read"]),
  auditor: new Set(["workspace:read", "agent:read", "workspace:members:read", "ledger:read", "integrity:read"]),
} satisfies Record<WorkspaceRole, ReadonlySet<string>>;

export function requirePermission(principal: WorkspacePrincipal | null, permission: string): WorkspacePrincipal {
  if (!principal) throw new AuthorizationError("UNAUTHENTICATED");
  if (!permissions[principal.role]?.has(permission)) throw new AuthorizationError("FORBIDDEN");
  return principal;
}
