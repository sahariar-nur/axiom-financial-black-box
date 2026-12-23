import { getApiHandlers } from "@/server/api/runtime";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
type Context = { params: Promise<{ workspaceId: string; agentId: string; credentialId: string }> };

export async function POST(request: Request, context: Context): Promise<Response> {
  try { const params = await context.params; return await getApiHandlers().rotateAgentCredential(request, params.workspaceId, params.agentId, params.credentialId); }
  catch { return Response.json({ error: "service_unavailable" }, { status: 503, headers: { "cache-control": "no-store" } }); }
}
