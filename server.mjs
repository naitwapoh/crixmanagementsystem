import express from "express";
import session from "express-session";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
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
class Store extends session.Store {
  get(id, cb) {
    const r = one(
      "select data from sessions where id=? and expires>?",
      id,
      Date.now(),
    );
    cb(null, r ? JSON.parse(r.data) : null);
  }
  set(id, s, cb) {
    run("delete from sessions where expires<=?", Date.now());
    run(
      "insert or replace into sessions values(?,?,?)",
      id,
      JSON.stringify(s),
      new Date(s.cookie.expires).getTime(),
    );
    cb();
  }
  destroy(id, cb) {
    run("delete from sessions where id=?", id);
    cb();
  }
}
const app = express();
if (secure) app.set("trust proxy", 1);
app.use(
  helmet({
    strictTransportSecurity: secure ? undefined : false,
    contentSecurityPolicy: {
      directives: { "upgrade-insecure-requests": secure ? [] : null },
    },
  }),
);
app.use(
  "/api",
  express.json({ limit: "256kb" }),
  (req, res, next) => {
    res.set("Cache-Control", "no-store");
    if (
      req.method !== "GET" &&
      (!req.is("application/json") || req.get("X-Directorcrix") !== "1")
    )
      return res.sendStatus(403);
    next();
  },
  session({
    store: new Store(),
    secret: process.env.SESSION_SECRET || token(),
    name: "directorcrix.sid",
    resave: false,
    saveUninitialized: false,
    cookie: { httpOnly: true, sameSite: "lax", secure, maxAge: 12 * 3600000 },
  }),
);
const fail = (res, msg = "Access denied", status = 403) =>
  res.status(status).json({ error: msg });
const limit = rateLimit({
  windowMs: 15 * 60000,
  limit: 25,
  skipSuccessfulRequests: true,
  message: { error: "Too many attempts. Try later." },
});
const derive = (password, salt) =>
  promisify(scrypt)(password, salt, 64, {
    N: 32768,
    r: 8,
    p: 3,
    maxmem: 64 * 1024 * 1024,
  });
const entry = (id) =>
  JSON.parse(one("select data from entries where id=?", id)?.data || "null");
function authorized(a) {
  if (!a?.password) return false;
  if (a.id === "owner") return true;
  const w = entry(a.id);
  return w?.kind === "Worker" && w.status === "Active";
}
app.post("/api/login", limit, async (req, res) => {
  const { login, password, code } = req.body;
  if (
    typeof password !== "string" ||
    password.length > 256 ||
    typeof login !== "string" ||
    !/^[a-zA-Z0-9@._+-]{3,100}$/.test(login)
  )
    return fail(res, "Enter a valid username and password.");
  if (code) {
    if (typeof code !== "string" || password.length < 12)
      return fail(res, "Use at least 12 characters for your password.");
    const hash = digest(code.trim());
    const a = one(
      "select * from accounts where code=? and expires>?",
      hash,
      Date.now(),
    );
    if (
      !a ||
      (a.id !== "owner" && a.login.toLowerCase() !== login.toLowerCase())
    )
      return fail(res, "Invalid or expired activation details.");
    const salt = token(),
      key = await derive(password, salt);
    try {
      if (
        !run(
          "update accounts set login=?,password=?,code=null,version=version+1 where code=?",
          login,
          salt + ":" + key.toString("hex"),
          hash,
        ).changes
      )
        return fail(res);
    } catch {
      return fail(res, "Username unavailable.");
    }
    if (a.id === "owner" && existsSync(ownerFile)) unlinkSync(ownerFile);
  } else {
    const a = one("select * from accounts where login=?", login);
    const [salt, stored] = a?.password?.split(":") || [token(), ""];
    const key = await derive(password, salt);
    if (!authorized(a) || !timingSafeEqual(key, Buffer.from(stored, "hex")))
      return fail(res, "Invalid login or inactive account.");
    if (
      one("select version from accounts where id=?", a.id)?.version !==
      a.version
    )
      return fail(res);
  }
  const a = one("select * from accounts where login=?", login);
  if (!authorized(a)) return fail(res);
  req.session.regenerate((err) => {
    if (err) return fail(res);
    req.session.uid = a.id;
    req.session.version = a.version;
    res.json({ ok: true });
  });
});
app.post("/api/logout", (req, res) =>
  req.session.destroy(() => res.json({ ok: true })),
);
app.use("/api", (req, res, next) => {
  const a = one("select * from accounts where id=?", req.session.uid || "");
  if (!authorized(a) || req.session.version !== a.version)
    return fail(res, "Please sign in.", 401);
  req.account = a;
  req.owner = a.id === "owner";
  next();
});
function today() {
  return new Date().toLocaleDateString("sv-SE", {
    timeZone: "Africa/Dar_es_Salaam",
  });
}
app.get("/api/me", (req, res) => {
  const { id, login } = req.account;
  if (req.owner)
    return res.json({
      owner: true,
      login,
      rows: db
        .prepare("select data from entries order by rowid desc")
        .all()
        .map((r) => JSON.parse(r.data)),
      accounts: db
        .prepare(
          "select id,login,password is not null as active from accounts where id!='owner'",
        )
        .all(),
    });
  const w = entry(id);
  const rows = db
    .prepare(
      "select data from entries where json_extract(data,'$.worker')=? order by rowid desc",
    )
    .all(id)
    .map((r) => JSON.parse(r.data))
    .filter((r) => r.b === w.b && ["Job", "Report"].includes(r.kind))
    .map(
      ({
        id,
        kind,
        title,
        status,
        date,
        time,
        location,
        hours,
        issue,
        notes,
      }) => ({
        id,
        kind,
        title,
        status,
        date,
        time,
        location,
        hours,
        issue,
        notes: kind === "Report" ? notes : undefined,
      }),
    );
  res.json({ login, name: w.title, b: w.b, rows, today: today() });
});
app.post("/api/report", (req, res) => {
  if (req.owner) return fail(res);
  const w = entry(req.account.id),
    { title, notes, hours, job, issue } = req.body;
  if (
    typeof title !== "string" ||
    !title.trim() ||
    title.length > 180 ||
    typeof notes !== "string" ||
    !notes.trim() ||
    notes.length > 4000 ||
    typeof hours !== "number" ||
    !(hours >= 0 && hours <= 24)
  )
    return fail(res, "Complete all report fields.", 400);
  if (job) {
    const j = typeof job === "string" && entry(job);
    if (j?.kind !== "Job" || j.worker !== w.id || j.b !== w.b) return fail(res);
  }
  const id = randomUUID();
  const report = {
    id,
    kind: "Report",
    worker: w.id,
    submittedBy: w.id,
    b: w.b,
    author: w.title,
    date: today(),
    time: new Date()
      .toLocaleTimeString("en-GB", { timeZone: "Africa/Dar_es_Salaam" })
      .slice(0, 5),
    title: title.trim(),
    notes: notes.trim(),
    hours,
    issue: issue === true,
    job: job || "",
    status: "Submitted",
  };
  try {
    run("insert into entries values(?,?)", id, JSON.stringify(report));
  } catch {
    return fail(res, "A report has already been submitted today.", 409);
  }
  res.json({ ok: true });
});
app.use("/api", (req, res, next) => (req.owner ? next() : fail(res)));
app.post("/api/access", (req, res) => {
  const { id, login, revoke } = req.body;
  if (typeof id !== "string" || id === "owner" || entry(id)?.kind !== "Worker")
    return fail(res);
  if (revoke) {
    run("delete from accounts where id=?", id);
    return res.json({ ok: true });
  }
  if (
    entry(id).status !== "Active" ||
    typeof login !== "string" ||
    !/^[a-zA-Z0-9@._+-]{3,100}$/.test(login)
  )
    return fail(
      res,
      "Use an active worker and a username of 3–100 letters, numbers or email characters.",
    );
  const code = token();
  try {
    run(
      "insert into accounts(id,login,code,expires,version) values(?,?,?,?,?) on conflict(id) do update set login=excluded.login,password=null,code=excluded.code,expires=excluded.expires,version=excluded.version",
      id,
      login,
      digest(code),
      Date.now() + 86400000,
      Date.now(),
    );
  } catch {
    return fail(res, "Username already taken.");
  }
  res.json({ code });
});
app.post("/api/records", (req, res) => {
  const { updates = [], remove } = req.body;
  if (!Array.isArray(updates)) return fail(res);
  db.exec("begin immediate");
  try {
    if (remove) {
      if (typeof remove !== "string" || remove === "owner") throw Error();
      run("delete from entries where id=?", remove);
      run("delete from accounts where id=?", remove);
    }
    for (const r of updates) {
      if (
        !/^[0-9a-f-]{36}$/.test(r.id) ||
        ![0, 1, 2].includes(r.b) ||
        typeof r.title !== "string"
      )
        throw Error();
      const old = entry(r.id);
      if (
        old &&
        (old.b !== r.b ||
          old.kind !== r.kind ||
          (old.submittedBy &&
            (r.worker !== old.worker || r.submittedBy !== old.submittedBy)))
      )
        throw Error();
      if (r.worker) {
        const w = entry(r.worker);
        if (w?.kind !== "Worker" || w.b !== r.b) throw Error();
      }
      if (r.kind === "Worker" && r.status !== "Active")
        run("delete from accounts where id=?", r.id);
      run(
        "insert or replace into entries values(?,?)",
        r.id,
        JSON.stringify(r),
      );
    }
    db.exec("commit");
    res.json({ ok: true });
  } catch {
    db.exec("rollback");
    fail(res, "Check the business, worker and record details.", 400);
  }
});
app.use(express.static("dist"));
app.use((err, req, res, next) =>
  fail(res, "Unable to complete this request.", 500),
);
app.listen(
  Number(process.env.PORT || 5180),
  secure ? "0.0.0.0" : "localhost",
  () => console.log("Directorcrix server ready"),
);
