import "server-only";
import type { RequestIdentityVerifier, VerifiedIdentity } from "./request-authorization";

export interface Auth0SessionReader {
  getSession(): Promise<{ readonly user?: { readonly sub?: unknown } } | null>;
}

export interface ActiveIdentityResolver {
  findActiveUserId(issuer: string, subject: string): Promise<string | null>;
}

/** Resolves an SDK-validated Auth0 session to AXIOM's internal user UUID. */
export class Auth0SessionIdentityVerifier implements RequestIdentityVerifier {
  constructor(
    private readonly sessions: Auth0SessionReader,
    private readonly users: ActiveIdentityResolver,
    private readonly issuer: string,
  ) {}

  async verify(request: Request): Promise<VerifiedIdentity | null> {
    // Auth0's App Router getSession() reads cookies from Next's request context.
    void request;
    const session = await this.sessions.getSession();
    const subject = session?.user?.sub;
    if (typeof subject !== "string" || subject.length < 1 || subject.length > 500) return null;

    const userId = await this.users.findActiveUserId(this.issuer, subject);
    return userId ? { userId, issuer: this.issuer, subject } : null;
  }
}
