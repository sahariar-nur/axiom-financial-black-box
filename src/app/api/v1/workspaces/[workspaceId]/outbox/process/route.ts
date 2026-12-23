import { getApiHandlers } from "@/server/api/runtime";

type Context = { params: Promise<{ workspaceId: string }> };

export async function POST(request: Request, context: Context): Promise<Response> {
  try {
    const params = await context.params;
    const workerId = request.headers.get("x-axiom-worker-id") ?? "web-worker";
    return await getApiHandlers().processOutbox(request, params.workspaceId, workerId);
  } catch { return Response.json({ error: "service_unavailable" }, { status: 503, headers: { "cache-control": "no-store" } }); }
}
