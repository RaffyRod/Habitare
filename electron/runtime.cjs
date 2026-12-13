const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const { pathToFileURL } = require("url");

const PG_USER = "habitare";
const PG_PASSWORD = "habitare_local";
const PG_DB = "habitare";
const DEFAULT_PG_PORT = 55432;
const DEFAULT_API_PORT = 8787;
const PORT_TRIES = 40;

/**
 * @param {import('electron').App} app
 */
function resolvePaths(app) {
  const appRoot = app.isPackaged
    ? path.join(process.resourcesPath, "app")
    : path.join(__dirname, "..");
  return {
    appRoot,
    userData: app.getPath("userData"),
    migrationsFolder: path.join(appRoot, "server", "drizzle"),
    serverDist: path.join(appRoot, "server", "dist"),
    configPath: path.join(app.getPath("userData"), "runtime.json"),
    databaseDir: path.join(app.getPath("userData"), "pgdata"),
  };
}

/**
 * @param {string} configPath
 */
function loadOrCreateRuntimeConfig(configPath) {
  if (fs.existsSync(configPath)) {
    const raw = JSON.parse(fs.readFileSync(configPath, "utf8"));
    const hadValidSecret =
      typeof raw.jwtSecret === "string" && raw.jwtSecret.length >= 32;
    const config = {
      jwtSecret: hadValidSecret
        ? raw.jwtSecret
        : crypto.randomBytes(48).toString("hex"),
      preferredApiPort:
        Number(raw.preferredApiPort) > 0
          ? Number(raw.preferredApiPort)
          : DEFAULT_API_PORT,
      preferredPgPort:
        Number(raw.preferredPgPort) > 0
          ? Number(raw.preferredPgPort)
          : DEFAULT_PG_PORT,
      createdAt: raw.createdAt ?? new Date().toISOString(),
    };
    // Persist regenerated secret so the next wake/restart does not invalidate sessions.
    if (!hadValidSecret) {
      saveRuntimeConfig(configPath, config);
    }
    return config;
  }
  return {
    jwtSecret: crypto.randomBytes(48).toString("hex"),
    preferredApiPort: DEFAULT_API_PORT,
    preferredPgPort: DEFAULT_PG_PORT,
    createdAt: new Date().toISOString(),
  };
}

/**
 * @param {string} configPath
 * @param {Record<string, unknown>} config
 */
function saveRuntimeConfig(configPath, config) {
  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  fs.writeFileSync(configPath, JSON.stringify(config, null, 2), "utf8");
}

/**
 * @param {unknown} error
 */
function isAddrInUse(error) {
  if (!error || typeof error !== "object") return false;
  const code = "code" in error ? String(error.code) : "";
  if (code === "EADDRINUSE") return true;
  const message = error instanceof Error ? error.message : String(error);
  return /EADDRINUSE|address already in use|bind.*already/i.test(message);
}

/**
 * @param {string} databaseDir
 */
function isPostgresClusterReady(databaseDir) {
  return fs.existsSync(path.join(databaseDir, "PG_VERSION"));
}

/**
 * Remove a half-created data dir so initdb can run cleanly.
 * @param {string} databaseDir
 */
function resetIncompleteCluster(databaseDir) {
  if (!fs.existsSync(databaseDir)) return;
  if (isPostgresClusterReady(databaseDir)) return;
  fs.rmSync(databaseDir, { recursive: true, force: true });
}

/**
 * Start embedded Postgres by binding a real port (retry on conflict).
 * initdb runs only once; later launches / port retries only call start().
 * @param {string} databaseDir
 * @param {number} preferredPort
 */
async function startPostgresReserved(databaseDir, preferredPort) {
  const EmbeddedPostgres = require("embedded-postgres").default;
  const start = Math.max(1, preferredPort || DEFAULT_PG_PORT);
  let lastError = /** @type {unknown} */ (null);

  resetIncompleteCluster(databaseDir);

  if (!isPostgresClusterReady(databaseDir)) {
    const bootstrap = new EmbeddedPostgres({
      databaseDir,
      user: PG_USER,
      password: PG_PASSWORD,
      port: start,
      persistent: true,
      autoRehydrateSymlinks: true,
    });
    await bootstrap.initialise();
  }

  for (let i = 0; i < PORT_TRIES; i++) {
    const port = start + i;
    if (port > 65535) break;

    const pg = new EmbeddedPostgres({
      databaseDir,
      user: PG_USER,
      password: PG_PASSWORD,
      port,
      persistent: true,
      autoRehydrateSymlinks: true,
    });

    try {
      await pg.start();
      try {
        await pg.createDatabase(PG_DB);
      } catch {
        // database already exists
      }
      return { pg, port };
    } catch (error) {
      lastError = error;
      try {
        await pg.stop();
      } catch {
        // ignore stop errors on failed bind
      }
      // Only walk ports when the failure is a bind conflict.
      if (!isAddrInUse(error)) throw error;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("No se pudo reservar un puerto libre para Postgres");
}

/**
 * Listen with Fastify until a port is bound. The listen keeps the port reserved.
 * @param {import('fastify').FastifyInstance} api
 * @param {string} host
 * @param {number} preferredPort
 */
async function listenApiReserved(api, host, preferredPort) {
  const start = Math.max(1, preferredPort || DEFAULT_API_PORT);
  let lastError = /** @type {unknown} */ (null);

  for (let i = 0; i < PORT_TRIES; i++) {
    const port = start + i;
    if (port > 65535) break;
    try {
      await api.listen({ host, port });
      return port;
    } catch (error) {
      lastError = error;
      if (!isAddrInUse(error)) throw error;
    }
  }

  throw lastError instanceof Error
    ? lastError
    : new Error("No se pudo reservar un puerto libre para el API");
}

/**
 * Starts embedded Postgres + Habitare API for packaged/desktop mode.
 * Ports are claimed by the real listeners (Postgres / Fastify), not probed and released.
 * @param {import('electron').App} app
 */
async function startLocalRuntime(app) {
  const paths = resolvePaths(app);
  const config = loadOrCreateRuntimeConfig(paths.configPath);

  const { pg, port: pgPort } = await startPostgresReserved(
    paths.databaseDir,
    config.preferredPgPort,
  );

  const databaseUrl = `postgresql://${PG_USER}:${PG_PASSWORD}@127.0.0.1:${pgPort}/${PG_DB}`;
  process.env.DATABASE_URL = databaseUrl;
  process.env.JWT_SECRET = config.jwtSecret;
  process.env.JWT_EXPIRES_IN = process.env.JWT_EXPIRES_IN || "8h";
  process.env.API_HOST = "127.0.0.1";
  process.env.API_PORT = String(config.preferredApiPort);
  process.env.NODE_ENV = "production";
  process.env.HABITARE_PACKAGED = "1";
  process.env.HABITARE_EXPEDIENTE_DIR = path.join(
    app.getPath("documents"),
    "Habitare",
    "Expedientes",
  );

  const bootstrapUrl = pathToFileURL(
    path.join(paths.serverDist, "infrastructure", "db", "bootstrapDb.js"),
  ).href;
  const { bootstrapDatabase } = await import(bootstrapUrl);
  await bootstrapDatabase({
    databaseUrl,
    migrationsFolder: paths.migrationsFolder,
    includeSampleData: false,
  });

  const buildAppUrl = pathToFileURL(
    path.join(paths.serverDist, "composition", "buildApp.js"),
  ).href;
  const { buildApp } = await import(buildAppUrl);
  const { loadEnv } = await import(
    pathToFileURL(
      path.join(paths.serverDist, "infrastructure", "config", "env.js"),
    ).href
  );

  // Preferred API port may still be stale in env until listen succeeds.
  process.env.API_PORT = String(config.preferredApiPort);
  const env = loadEnv(process.env);
  const { app: api, close } = await buildApp(env);

  const apiPort = await listenApiReserved(
    api,
    env.API_HOST,
    config.preferredApiPort,
  );

  config.preferredPgPort = pgPort;
  config.preferredApiPort = apiPort;
  saveRuntimeConfig(paths.configPath, {
    ...config,
    lastBoundAt: new Date().toISOString(),
  });

  const apiUrl = `http://${env.API_HOST}:${apiPort}`;

  return {
    apiUrl,
    apiPort,
    pgPort,
    async stop() {
      await close();
      await pg.stop();
    },
  };
}

module.exports = {
  startLocalRuntime,
  DEFAULT_API_PORT,
};
