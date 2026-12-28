import { PrismaMariaDb } from "@prisma/adapter-mariadb";
import { PrismaClient } from "@/generated/prisma/client";
import { parseDatabaseUrl } from "@/lib/db-url";

type MariaAdapter = Awaited<ReturnType<PrismaMariaDb["connect"]>>;
type MariaPool = ReturnType<MariaAdapter["underlyingDriver"]> & {
  closed?: boolean;
  __nativeEnd?: () => Promise<void>;
};

type PrismaStore = {
  client?: PrismaClient;
  adapter?: MariaAdapter;
  /** Same client without the retry, so a retry can never retry itself. */
  base?: PrismaClient;
};

const globalForPrisma = globalThis as typeof globalThis & {
  __tartoPrisma?: PrismaStore;
};
const store: PrismaStore = (globalForPrisma.__tartoPrisma ??= {});

function envInt(name: string, fallback: number) {
  const value = Number(process.env[name]);
  return Number.isFinite(value) && value > 0 ? value : fallback;
}

function poolOptions() {
  const db = parseDatabaseUrl();
  const isProd = process.env.NODE_ENV === "production";

  return {
    host: db.host,
    port: db.port,
    user: db.user,
    password: db.password,
    database: db.database,
    ssl: db.ssl,
    connectionLimit: envInt("DATABASE_CONNECTION_LIMIT", isProd ? 10 : 5),
    acquireTimeout: envInt("DATABASE_ACQUIRE_TIMEOUT_MS", 5_000),
    connectTimeout: envInt("DATABASE_CONNECT_TIMEOUT_MS", 4_000),
    initializationTimeout: envInt("DATABASE_INIT_TIMEOUT_MS", 5_000),
    // TiDB Cloud drops connections after 340 idle seconds, so close them first.
    idleTimeout: envInt("DATABASE_IDLE_TIMEOUT_S", 240),
    minimumIdle: 0,
    allowPublicKeyRetrieval: true,
    resetAfterUse: false,
    keepAliveDelay: 5_000,
  };
}

function isPoolOpen(pool: MariaPool) {
  return pool.closed !== true;
}

function isPoolError(error: unknown) {
  const code =
    error && typeof error === "object" && "code" in error
      ? String((error as { code?: unknown }).code)
      : "";
  const message = error instanceof Error ? error.message : String(error);
  return (
    code === "P2039" ||
    code === "45028" ||
    /pool timeout|pool is already closed|pool closed|Pool fails to create connection|Error during pool initialization|ECONNRESET|ECONNABORTED|EPIPE|ECONNREFUSED|PROTOCOL_CONNECTION_LOST|Connection lost|Can't add new command when connection is not exists/i.test(
      message
    )
  );
}

/** No connection became free in time, usually because the database is down. */
function isPoolTimeout(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /pool timeout|\b45028\b/i.test(message);
}

function discardAdapter(adapter: MariaAdapter | undefined) {
  if (!adapter) return;
  const pool = adapter.underlyingDriver() as MariaPool;
  const nativeEnd = pool.__nativeEnd;
  if (!nativeEnd) return;
  void Promise.race([
    nativeEnd().catch(() => undefined),
    new Promise((resolve) => setTimeout(resolve, 200)),
  ]);
}

function pinAdapter(adapter: MariaAdapter) {
  const pool = adapter.underlyingDriver() as MariaPool;
  if (!pool.__nativeEnd) {
    pool.__nativeEnd = pool.end.bind(pool);
  }
  pool.end = async () => {};
  adapter.dispose = async () => {};
  return adapter;
}

/**
 * Next.js HMR and Prisma `$disconnect()` call `pool.end()`. That marks the
 * pool closed immediately (`active=0 idle=0`). Keep one adapter for the
 * process and reopen it if it ever dies, including in production.
 */
class PersistentMariaDb extends PrismaMariaDb {
  async connect() {
    if (store.adapter && isPoolOpen(store.adapter.underlyingDriver() as MariaPool)) {
      return store.adapter;
    }

    discardAdapter(store.adapter);
    store.adapter = pinAdapter(await super.connect());
    return store.adapter;
  }
}

function modelKey(model: string) {
  return model.charAt(0).toLowerCase() + model.slice(1);
}

/** Running these twice changes nothing, so they are safe to repeat. */
const READ_OPERATIONS = new Set([
  "findUnique",
  "findUniqueOrThrow",
  "findFirst",
  "findFirstOrThrow",
  "findMany",
  "count",
  "aggregate",
  "groupBy",
]);

/**
 * Repeats a read once when its connection drops. Writes are never repeated:
 * the database may have saved the first attempt before the connection was
 * lost, and a repeat would run outside any transaction it belonged to.
 */
function withPoolRetry(client: PrismaClient) {
  return client.$extends({
    query: {
      $allModels: {
        async $allOperations({ model, operation, args, query }) {
          try {
            return await query(args);
          } catch (error) {
            if (!READ_OPERATIONS.has(operation) || !isPoolError(error)) throw error;
            // This request already waited the full timeout, so don't wait again.
            if (isPoolTimeout(error)) throw error;

            // The pool replaces dropped connections itself. getClient() only
            // builds a new one if the pool was closed.
            getClient();
            const base = store.base as unknown as Record<
              string,
              Record<string, (queryArgs: typeof args) => Promise<unknown>>
            >;
            return await base[modelKey(model)][operation](args);
          }
        },
      },
    },
  }) as unknown as PrismaClient;
}

function createPrismaClient() {
  const client = new PrismaClient({
    adapter: new PersistentMariaDb(poolOptions()),
  });
  client.$disconnect = async () => {};
  store.base = client;
  return withPoolRetry(client);
}

function resetPrisma() {
  discardAdapter(store.adapter);
  store.adapter = undefined;
  store.client = undefined;
  store.base = undefined;
}

function getClient() {
  if (store.client) {
    if (!store.adapter || isPoolOpen(store.adapter.underlyingDriver() as MariaPool)) {
      return store.client;
    }
  }

  resetPrisma();
  store.client = createPrismaClient();
  return store.client;
}

export const prisma: PrismaClient = new Proxy({} as PrismaClient, {
  get(_target, prop) {
    const client = getClient();
    const value = Reflect.get(client, prop, client);
    return typeof value === "function" ? value.bind(client) : value;
  },
  has(_target, prop) {
    return prop in getClient();
  },
});
