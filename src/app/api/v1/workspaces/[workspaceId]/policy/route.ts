import { getApiHandlers } from "@/server/api/runtime";

type Context = { params: Promise<{ workspaceId: string }> };

export async function GET(request: Request, context: Context): Promise<Response> {
  try { return await getApiHandlers().spendingPolicy(request, (await context.params).workspaceId); }
  catch { return Response.json({ error: "service_unavailable" }, { status: 503, headers: { "cache-control": "no-store" } }); }
}

export async function PUT(request: Request, context: Context): Promise<Response> {
  try { return await getApiHandlers().saveSpendingPolicy(request, (await context.params).workspaceId); }
  catch { return Response.json({ error: "service_unavailable" }, { status: 503, headers: { "cache-control": "no-store" } }); }
}

export async function PATCH(request: Request, context: Context): Promise<Response> {
  try { return await getApiHandlers().setSpendingPolicyActive(request, (await context.params).workspaceId); }
  catch { return Response.json({ error: "service_unavailable" }, { status: 503, headers: { "cache-control": "no-store" } }); }
}
