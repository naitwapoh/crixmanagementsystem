import pg from "pg";
import { readFileSync } from "node:fs";
import { postgresApp } from "../postgres.js";
let app, pool;
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const connectionString = process.env.SUPABASE_DB_URL;
  if (!connectionString)
    return res
      .status(503)
      .json({
        error:
          "The Supabase database connection has not been configured for this deployment.",
      });
  try {
    pool ??= new pg.Pool({
      connectionString,
      ssl: {
        rejectUnauthorized: true,
        ca: readFileSync(new URL("../supabase-ca.crt", import.meta.url), "utf8"),
      },
      max: 2,
      idleTimeoutMillis: 10000,
      connectionTimeoutMillis: 10000,
    });
    app ??= postgresApp(pool);
    const serve = await app;
    return serve(req, res);
  } catch (err) {
    app = null;
    console.error("Account initialization failed", err.code || "configuration");
    return res
      .status(503)
      .json({
        error: err.setup
          ? "Owner activation needs a new setup code. Configure OWNER_SETUP_CODE in Vercel and redeploy."
          : "The account database is temporarily unavailable. Please retry.",
      });
  }
}
