function sslOptionsFor(url: URL) {
  const mode = (
    url.searchParams.get("ssl-mode") ??
    url.searchParams.get("sslmode") ??
    url.searchParams.get("ssl") ??
    ""
  ).toUpperCase();

  if (!mode || mode === "DISABLED" || mode === "FALSE") return undefined;

  // Explicit verification modes must never silently disable certificate checks.
  return { rejectUnauthorized: mode === "VERIFY_CA" || mode === "VERIFY_IDENTITY" };
}

/** True only for a database on this computer. */
export function isLocalDatabase(host: string) {
  return ["localhost", "127.0.0.1", "::1", "[::1]"].includes(host);
}

export function parseDatabaseUrl(raw = process.env.DATABASE_URL) {
  if (!raw) {
    throw new Error("DATABASE_URL is not set");
  }

  const url = new URL(raw);
  const hostname = url.hostname === "localhost" ? "127.0.0.1" : url.hostname;

  return {
    host: hostname,
    port: url.port ? Number(url.port) : 3306,
    user: decodeURIComponent(url.username),
    password: decodeURIComponent(url.password),
    database: url.pathname.replace(/^\//, "").split("?")[0],
    ssl: sslOptionsFor(url),
  };
}
