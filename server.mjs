import { buildApp } from "./backend.js";
import { DatabaseSync } from "node:sqlite";
import {
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
import { join, resolve } from "node:path";
import { homedir } from "node:os";
import { mkdirSync, writeFileSync, existsSync, unlinkSync } from "node:fs";
const dir = resolve(process.env.DATA_DIR || join(homedir(), ".directorcrix"));
mkdirSync(dir, { recursive: true, mode: 0o700 });
const db = new DatabaseSync(join(dir, "business.sqlite"));
db.exec(`PRAGMA journal_mode=WAL;
CREATE TABLE IF NOT EXISTS accounts(id TEXT PRIMARY KEY, login TEXT UNIQUE COLLATE NOCASE, password TEXT, code TEXT, expires INTEGER, version INTEGER DEFAULT 1);
CREATE TABLE IF NOT EXISTS entries(id TEXT PRIMARY KEY, data TEXT NOT NULL);
CREATE TABLE IF NOT EXISTS sessions(id TEXT PRIMARY KEY,data TEXT,expires INTEGER);
CREATE INDEX IF NOT EXISTS reports_by_worker ON entries(json_extract(data,'$.worker'));
CREATE UNIQUE INDEX IF NOT EXISTS daily_report ON entries(json_extract(data,'$.worker'),json_extract(data,'$.date')) WHERE json_extract(data,'$.kind')='Report' AND json_extract(data,'$.submittedBy') IS NOT NULL;`);
const run = (q, ...args) => db.prepare(q).run(...args),
  one = (q, ...args) => db.prepare(q).get(...args);
const token = () => randomBytes(24).toString("base64url"),
  digest = (s) => createHash("sha256").update(s).digest("hex");
const ownerFile = join(dir, "owner-setup.txt");
const initial = one("select password,expires from accounts where id='owner'");
if (
  !initial?.password &&
  (!initial || !existsSync(ownerFile) || initial.expires < Date.now())
) {
  const secret = token();
  writeFileSync(ownerFile, secret, { mode: 0o600 });
  run(
    "insert or replace into accounts(id,code,expires) values('owner',?,?)",
    digest(secret),
    Date.now() + 86400000,
  );
}

const secure = process.env.NODE_ENV === "production";
const app = buildApp({
  run,
  one,
  all: (q, ...args) => db.prepare(q).all(...args),
  secure,
  secret: process.env.SESSION_SECRET || token(),
  local: true,
  activated: () => {
    if (existsSync(ownerFile)) unlinkSync(ownerFile);
  },
  transaction: async (work) => {
    db.exec("begin immediate");
    try {
      await work({ run, one });
      db.exec("commit");
    } catch (e) {
      db.exec("rollback");
      throw e;
    }
  },
});
app.listen(
  Number(process.env.PORT || 5180),
  secure ? "0.0.0.0" : "localhost",
  () => console.log("Directorcrix server ready"),
);
