export type WorkspaceRole = "admin" | "operator" | "auditor";

export interface AuthenticatedPrincipal {
  readonly userId: string;
  readonly issuer: string;
  readonly subject: string;
}

export interface WorkspacePrincipal extends AuthenticatedPrincipal {
  readonly workspaceId: string;
  readonly role: WorkspaceRole;
}

export interface AgentPrincipal {
  readonly workspaceId: string;
  readonly agentId: string;
  readonly credentialId: string;
}

// Identity is intentionally supplied by a future reviewed OIDC adapter. No development login is implied.
