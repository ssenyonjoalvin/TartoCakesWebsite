export type RequestCake = { cakeName: string; size: string; flavor: string; quantity: number; wording: string };
export function parseRequestItems(raw: string): RequestCake[] {
  const data: unknown = JSON.parse(raw);
  if (!Array.isArray(data) || !data.length || data.length > 20) throw new Error("Choose between 1 and 20 cake selections.");
  return data.map((v: unknown) => {
    if (!v || typeof v !== "object") throw new Error("Invalid cake selection.");
    const x = v as Record<string, unknown>;
    for (const [key, max] of [["cakeName",191],["size",100],["flavor",100],["wording",120]] as const) {
      if (typeof x[key] !== "string" || (x[key] as string).length > max || (key !== "wording" && !(x[key] as string).trim())) throw new Error("Please complete each cake's type, size and flavor.");
    }
    if (!Number.isInteger(x.quantity) || Number(x.quantity) < 1 || Number(x.quantity) > 100) throw new Error("Cake quantities must be whole numbers from 1 to 100.");
    return {cakeName: String(x.cakeName).trim(),size:String(x.size).trim(),flavor:String(x.flavor).trim(),wording:String(x.wording).trim(),quantity:Number(x.quantity)};
  });
}
export function requestItemsSummary(items: RequestCake[]) {
  return items.map(i => `${i.quantity} x ${i.cakeName} / ${i.size} / ${i.flavor}${i.wording ? ` / Wording: ${i.wording}` : ""}`).join("; ");
}
