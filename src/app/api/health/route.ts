export const dynamic = "force-dynamic";

/**
 * Tells the host that the website process is answering. It leaves the database
 * out on purpose: restarting the site cannot repair a database outage.
 */
export function GET() {
  return Response.json(
    { status: "ok" },
    { headers: { "Cache-Control": "no-store" } }
  );
}
