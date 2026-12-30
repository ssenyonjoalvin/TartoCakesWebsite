import { reportDownload } from "@/lib/accounting-report";
import { getAdminSession } from "@/lib/auth";
import { canAccess } from "@/lib/permissions";

export async function GET(request: Request) {
  // A layout does not protect a route handler, so it checks for itself.
  const session = await getAdminSession();
  if (!session) return new Response("Please sign in.", { status: 401 });
  if (!canAccess(session, "accounting.reports")) {
    return new Response("You do not have access to this.", { status: 403 });
  }

  return reportDownload(
    "expenses",
    Object.fromEntries(new URL(request.url).searchParams)
  );
}
