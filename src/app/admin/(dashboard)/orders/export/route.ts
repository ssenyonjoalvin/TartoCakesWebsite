import { getAdminSession } from "@/lib/auth";
import { orderBatches, parseOrderFilter } from "@/lib/admin-orders";
import { searchParam, textParam } from "@/lib/admin-table-query";
import { ordersCsvHeader, ordersCsvLines } from "@/lib/orders-csv";
import { todayInKampala } from "@/lib/quote-form";

export async function GET(request: Request) {
  // A layout does not protect a route handler, so it checks for itself.
  if (!(await getAdminSession())) {
    return new Response("Please sign in.", { status: 401 });
  }

  const params = Object.fromEntries(new URL(request.url).searchParams);
  const batches = orderBatches(
    parseOrderFilter(textParam(params, "status")),
    searchParam(params)
  );
  const encoder = new TextEncoder();

  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      // The marker tells Excel that the file is UTF-8.
      controller.enqueue(encoder.encode(`\uFEFF${ordersCsvHeader()}`));
    },
    async pull(controller) {
      const { value, done } = await batches.next();
      if (done) controller.close();
      else controller.enqueue(encoder.encode(ordersCsvLines(value)));
    },
    async cancel() {
      await batches.return(undefined);
    },
  });

  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="tarto-orders-${todayInKampala()}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
