import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import postgres from "postgres";
import { ensureAdminSeedData } from "./admin.mjs";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export function loadEnvFile() {
  const envPath = path.join(__dirname, ".env");
  if (!fs.existsSync(envPath)) return;
  const lines = fs.readFileSync(envPath, "utf8").split(/\r?\n/);
  for (const raw of lines) {
    const line = raw.trim();
    if (!line || line.startsWith("#")) continue;
    const eq = line.indexOf("=");
    if (eq <= 0) continue;
    const key = line.slice(0, eq).trim();
    let val = line.slice(eq + 1).trim();
    if ((val.startsWith('"') && val.endsWith('"')) || (val.startsWith("'") && val.endsWith("'"))) {
      val = val.slice(1, -1);
    }
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFile();

export function getDbConfig() {
  const url = process.env.DATABASE_URL?.trim();
  if (url) {
    return { url };
  }
  return {
    host: process.env.PGHOST || "127.0.0.1",
    port: Number(process.env.PGPORT || 5432),
    user: process.env.PGUSER || "postgres",
    password: process.env.PGPASSWORD || "",
    database: process.env.PGDATABASE || "workbee",
  };
}

let sqlInstance = null;
let schemaReadyPromise = null;

export function getSql() {
  if (sqlInstance) return sqlInstance;
  const cfg = getDbConfig();
  const max = Number(process.env.PGPOOL_MAX || (process.env.VERCEL ? 3 : 10));
  if (cfg.url) {
    const lower = cfg.url.toLowerCase();
    const isLocal = lower.includes("127.0.0.1") || lower.includes("localhost") || lower.includes(".railway.internal");
    const opts = { max };
    if (lower.includes("-pooler.") || process.env.VERCEL) {
      opts.prepare = false;
    }
    if (!lower.includes("sslmode=") && !isLocal && process.env.PGSSL !== "false") {
      opts.ssl = "prefer";
    }
    sqlInstance = postgres(cfg.url, opts);
  } else {
    sqlInstance = postgres({
      host: cfg.host,
      port: cfg.port,
      username: cfg.user,
      password: cfg.password,
      database: cfg.database,
      max,
    });
  }
  return sqlInstance;
}

export async function ensureDatabaseAndSchema() {
  if (schemaReadyPromise) return schemaReadyPromise;
  schemaReadyPromise = (async () => {
    const cfg = getDbConfig();
    if (!cfg.url && !cfg.password) {
      throw new Error("Missing PGPASSWORD (or DATABASE_URL) in d:\\working apk\\server\\.env");
    }

    let sql = getSql();
    try {
      await sql`SELECT 1`;
    } catch (err) {
      const code = err && typeof err === "object" ? err.code : undefined;
      if (!cfg.url && code === "3D000") {
        const adminSql = postgres({
          host: cfg.host,
          port: cfg.port,
          username: cfg.user,
          password: cfg.password,
          database: "postgres",
          max: 2,
        });
        try {
          await adminSql.unsafe(`CREATE DATABASE "${cfg.database.replace(/"/g, "")}"`);
          console.log(`Created PostgreSQL database: ${cfg.database}`);
        } finally {
          await adminSql.end();
        }
        sql = getSql();
      } else {
        throw err;
      }
    }

    const schemaPath = path.join(__dirname, "schema.sql");
    const schemaSql = fs.readFileSync(schemaPath, "utf8");
    await sql.unsafe(schemaSql);
    await ensureAdminSeedData(sql);
  })().catch((err) => {
    schemaReadyPromise = null;
    throw err;
  });
  return schemaReadyPromise;
}
