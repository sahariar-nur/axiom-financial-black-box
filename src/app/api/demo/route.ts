import { readPublicDemo } from "@/server/demo/public-demo";

export const dynamic = "force-dynamic";

export async function GET(): Promise<Response> {
  try {
    const demo = await readPublicDemo();
    if (!demo) return Response.json({ error: "demo_unavailable" }, { status: 404, headers: { "cache-control": "no-store" } });
    return Response.json(demo, { headers: { "cache-control": "no-store", "x-content-type-options": "nosniff" } });
  } catch {
    return Response.json({ error: "demo_unavailable" }, { status: 404, headers: { "cache-control": "no-store" } });
  }
}
