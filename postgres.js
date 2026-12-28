import { buildApp } from "./backend.js";
import { randomBytes, createHash } from "node:crypto";
const schema = [
  "CREATE SCHEMA IF NOT EXISTS directorcrix",
  "REVOKE ALL ON SCHEMA directorcrix FROM PUBLIC",
  "CREATE TABLE IF NOT EXISTS directorcrix.accounts(id text PRIMARY KEY,login text,password text,code text,expires bigint,version bigint DEFAULT 1)",
  "CREATE UNIQUE INDEX IF NOT EXISTS name_unique ON directorcrix.accounts(lower(login))",
  "CREATE TABLE IF NOT EXISTS directorcrix.entries(id text PRIMARY KEY,data text NOT NULL,rowid bigserial)",
  "CREATE TABLE IF NOT EXISTS directorcrix.sessions(id text PRIMARY KEY,data text,expires bigint)",
  "CREATE TABLE IF NOT EXISTS directorcrix.config(id text PRIMARY KEY,value text NOT NULL)",
  "CREATE INDEX IF NOT EXISTS worker_entries ON directorcrix.entries ((data::jsonb ->> 'worker'))",
  "CREATE UNIQUE INDEX IF NOT EXISTS daily_report ON directorcrix.entries ((data::jsonb ->> 'worker'),(data::jsonb ->> 'date')) WHERE data::jsonb ->> 'kind'='Report' AND data::jsonb ->> 'submittedBy' IS NOT NULL",
];
function adapter(client) {
  const query = (sql, args) => {
    let i = 0;
    const q = sql
      .replaceAll("json_extract(data,'$.worker')", "(data::jsonb ->> 'worker')")
      .replace(/\b(accounts|sessions|entries)\b/g, "directorcrix.$1")
      .replace(/\?/g, () => "$" + ++i);
    return client.query(q, args);
  };
  return {
    one: async (q, ...a) => (await query(q, a)).rows[0],
    all: async (q, ...a) => (await query(q, a)).rows,
    run: async (q, ...a) => {
      const r = await query(q, a);
      return { changes: r.rowCount ?? r.affectedRows };
    },
  };
}
export async function postgresApp(pool, secure = true) {
  async function transaction(fn) {
    const client = await pool.connect();
    try {
      await client.query("BEGIN");
      const result = await fn(adapter(client), client);
      await client.query("COMMIT");
      return result;
    } catch (e) {
      await client.query("ROLLBACK");
      throw e;
    } finally {
      client.release();
    }
  }
  const secret = await transaction(async (_, client) => {
    await client.query("SELECT pg_advisory_xact_lock(724913872)");
    const ready = (await client.query("SELECT to_regnamespace('directorcrix') IS NOT NULL AS present")).rows[0].present;
    for (const q of schema.slice(ready ? 2 : 0)) await client.query(q);
    await client.query(
      "INSERT INTO directorcrix.config VALUES ('session',$1) ON CONFLICT DO NOTHING",
      [randomBytes(48).toString("hex")],
    );
    const activation = process.env.OWNER_SETUP_CODE?.trim();
    if (activation?.length >= 24) {
      await client.query(
        "INSERT INTO directorcrix.accounts(id,code,expires) VALUES ('owner',$1,$2) ON CONFLICT(id) DO UPDATE SET code=excluded.code,expires=excluded.expires WHERE directorcrix.accounts.password IS NULL AND directorcrix.accounts.code IS DISTINCT FROM excluded.code",
        [
          createHash("sha256").update(activation).digest("hex"),
          Date.now() + 86400000,
        ],
      );
    }
    return (
      await client.query(
        "SELECT value FROM directorcrix.config WHERE id='session'",
      )
    ).rows[0].value;
  });
  const db = adapter(pool);
  if (
    !(await db.one(
      "SELECT id FROM accounts WHERE id='owner' AND (password IS NOT NULL OR expires>?)",
      Date.now(),
    ))
  )
    throw Object.assign(Error("Activation setup required"), { setup: true });
  return buildApp({ ...db, transaction, secret, secure, local: !secure });
}
