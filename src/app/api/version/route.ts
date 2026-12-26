export const dynamic = "force-dynamic";

export function GET(): Response {
  const sha = process.env.RAILWAY_GIT_COMMIT_SHA;
  const revision = sha && /^(?:[0-9a-f]{40}|[0-9a-f]{64})$/.test(sha) ? sha : null;
  return Response.json({ revision }, { headers: { "cache-control": "no-store" } });
}
