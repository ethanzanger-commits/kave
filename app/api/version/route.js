export const dynamic = "force-dynamic";
export function GET() {
  return Response.json({
    commit: (process.env.VERCEL_GIT_COMMIT_SHA || "local").slice(0, 7),
    env: process.env.VERCEL_ENV || "local",
    branch: process.env.VERCEL_GIT_COMMIT_REF || null,
  });
}