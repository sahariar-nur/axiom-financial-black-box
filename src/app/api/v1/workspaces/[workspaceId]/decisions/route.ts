import { getApiHandlers } from "@/server/api/runtime";

type Context = { params: Promise<{ workspaceId: string }> };

export async function GET(request: Request, context: Context): Promise<Response> {
  try { return await getApiHandlers().listDecisions(request, (await context.params).workspaceId); }
  catch { return Response.json({ error: "service_unavailable" }, { status: 503, headers: { "cache-control": "no-store" } }); }
}

export async function POST(request: Request, context: Context): Promise<Response> {
  try { return await getApiHandlers().createDecision(request, (await context.params).workspaceId); }
  catch { return Response.json({ error: "service_unavailable" }, { status: 503, headers: { "cache-control": "no-store" } }); }
}
