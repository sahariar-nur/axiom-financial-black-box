import "server-only";
import { AuthorizationError, requirePermission } from "./authorize";
import type { WorkspacePrincipal, WorkspaceRole } from "./principal";

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

/** Claims may only be returned by an adapter after validating the OIDC response/session. */
export interface VerifiedIdentity {
  readonly userId: string;
  readonly issuer: string;
  readonly subject: string;
}

export interface RequestIdentityVerifier {
  verify(request: Request): Promise<VerifiedIdentity | null>;
}

export interface ActiveMembershipLookup {
  findRole(userId: string, workspaceId: string): Promise<WorkspaceRole | null>;
}

export interface WorkspaceAuthorizationDependencies {
  readonly identityVerifier: RequestIdentityVerifier | null;
  readonly memberships: ActiveMembershipLookup;
}

export function isVerifiedIdentity(value: VerifiedIdentity | null): value is VerifiedIdentity {
  if (!value || !UUID.test(value.userId) || typeof value.subject !== "string" || value.subject.length < 1 || value.subject.length > 500) return false;
  try {
    const issuer = new URL(value.issuer);
    return issuer.protocol === "https:" && issuer.username === "" && issuer.password === "" && issuer.search === "" && issuer.hash === "";
  } catch {
    return false;
  }
}

/**
 * Server-only route boundary. A workspace ID from a path/body is only a lookup key;
 * active membership and the role are always reloaded from the server-side repository.
 * The production identity adapter must verify issuer, audience, signature, state/nonce,
 * expiry, and session validity before returning claims. Production uses the official
 * Auth0 SDK session verifier plus the PostgreSQL identity and membership repositories.
 */
export async function authorizeWorkspaceRequest(
  request: Request,
  workspaceId: string,
  permission: string,
  dependencies: WorkspaceAuthorizationDependencies,
): Promise<WorkspacePrincipal> {
  if (!dependencies.identityVerifier || !UUID.test(workspaceId)) throw new AuthorizationError("UNAUTHENTICATED");

  let identity: VerifiedIdentity | null;
  try {
    identity = await dependencies.identityVerifier.verify(request);
  } catch {
    throw new AuthorizationError("UNAVAILABLE");
  }
  if (!isVerifiedIdentity(identity)) throw new AuthorizationError("UNAUTHENTICATED");

  let role: WorkspaceRole | null;
  try {
    role = await dependencies.memberships.findRole(identity.userId, workspaceId);
  } catch {
    throw new AuthorizationError("UNAVAILABLE");
  }
  if (role !== "admin" && role !== "operator" && role !== "auditor") throw new AuthorizationError("FORBIDDEN");

  const principal: WorkspacePrincipal = { ...identity, workspaceId, role };
  return requirePermission(principal, permission);
}
