import "server-only";
import { readStudioConfig } from "@/server/ai/config";
import { handleStudio, studioError } from "@/server/ai/handler";
import { reserveQuota } from "@/server/ai/quota";
import { getAuth0Client } from "@/server/auth/auth0";
import { readAuth0Config } from "@/server/auth/auth0-config";
import { Auth0SessionIdentityVerifier } from "@/server/auth/auth0-session-verifier";
import { PostgresIdentityRepository } from "@/server/db/postgres-identity-repository";

export const runtime = "nodejs";

export async function POST(request: Request): Promise<Response> {
  const config = readStudioConfig();
  if (!config) return studioError(503, "studio_disabled");
  try {
    const auth = readAuth0Config();
    const identity = new Auth0SessionIdentityVerifier(
      getAuth0Client(), new PostgresIdentityRepository(), "https://" + auth.domain + "/",
    );
    return await handleStudio(request, config, { origin: auth.appBaseUrl, identity, reserve: reserveQuota, send: fetch });
  } catch {
    return studioError(503, "service_unavailable");
  }
}
