import { todayInKampala } from "@/lib/quote-form";

/**
 * Customers type most exported values. A spreadsheet runs a cell that starts
 * with = + - or @ as a formula, so those get a leading apostrophe. Phone
 * numbers such as +256 700 000 000 and plain amounts such as -5000 are left alone.
 */
export function csvCell(value: string) {
  const text = value.replace(/\s+/g, " ").trim();
  const risky = /^[=+\-@]/.test(text) && !/^(\+[\d\s()-]+|-\d+)$/.test(text);
  return `"${(risky ? `'${text}` : text).replace(/"/g, '""')}"`;
}

export function csvLine(values: string[]) {
  return `${values.map(csvCell).join(",")}\r\n`;
}

/** Sends a CSV download batch by batch, so it is never all in memory. */
export function csvDownload<Row>(
  name: string,
  header: string[],
  batches: AsyncGenerator<Row[], void, undefined>,
  toValues: (row: Row) => string[]
) {
  const encoder = new TextEncoder();

  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      // The marker tells Excel that the file is UTF-8.
      controller.enqueue(encoder.encode(`\uFEFF${csvLine(header)}`));
    },
    async pull(controller) {
      const { value, done } = await batches.next();
      if (done) {
        controller.close();
        return;
      }
      controller.enqueue(
        encoder.encode(value.map((row) => csvLine(toValues(row))).join(""))
      );
    },
    async cancel() {
      await batches.return();
    },
  });

  return new Response(body, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="tarto-${name}-${todayInKampala()}.csv"`,
      "Cache-Control": "private, no-store",
    },
  });
}
