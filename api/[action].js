import pg from "pg";
import { postgresApp } from "../postgres.js";
let app, pool;
export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL;
  if (!connectionString)
    return res
      .status(503)
      .json({
        error:
          "The account database is not connected. Connect Neon to this Vercel project and redeploy.",
      });
  try {
    pool ??= new pg.Pool({
      connectionString,
      max: 4,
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
