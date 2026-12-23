import { getApiHandlers } from "@/server/api/runtime";

type Context = { params: Promise<{ workspaceId: string; outboxId: string }> };

export async function POST(request: Request, context: Context): Promise<Response> {
  try {
    const params = await context.params;
    return await getApiHandlers().recoverOutbox(request, params.workspaceId, params.outboxId);
  } catch { return Response.json({ error: "service_unavailable" }, { status: 503, headers: { "cache-control": "no-store" } }); }
}
