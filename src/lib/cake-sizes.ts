// The shape of Prisma's cuid() ids, e.g. "cmb2x0k3p0000v8l4h2r9t6qz".
const CUID = /^c[a-z0-9]{24}$/;

/** Servings by size name, for sizes where the admin has entered them. */
export function servingsBySize(
  sizes: { name: string; servings: number | null }[]
): Record<string, number> {
  return Object.fromEntries(
    sizes.flatMap(({ name, servings }) =>
      servings && servings > 0 ? [[name, servings]] : []
    )
  );
}

/**
 * Cakes store size ids (older ones store plain names). Returns the names to
 * show, leaving out ids whose size was deleted in the admin so customers
 * never see a raw database id.
 */
export function resolveSizeNames(
  stored: string[],
  nameById: ReadonlyMap<string, string>
): string[] {
  return stored.flatMap((value) => {
    const name = nameById.get(value);
    if (name) return [name];
    return CUID.test(value) ? [] : [value];
  });
}
