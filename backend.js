import express from "express";
import session from "express-session";
import { rateLimit } from "express-rate-limit";
import helmet from "helmet";
import {
  randomBytes,
  randomUUID,
  scrypt,
  timingSafeEqual,
  createHash,
} from "node:crypto";
import { promisify } from "node:util";
const token = () => randomBytes(24).toString("base64url"),
  digest = (s) => createHash("sha256").update(s).digest("hex");

export function buildApp({
  run,
  one,
  all,
  secure,
  secret,
  local = false,
  activated = () => {},
  transaction,
}) {
  class Store extends session.Store {
    get(id, cb) {
      Promise.resolve()
        .then(() =>
          one(
            "select data from sessions where id=? and expires>?",
            id,
            Date.now(),
          ),
        )
        .then((r) => cb(null, r ? JSON.parse(r.data) : null))
        .catch(cb);
    }
    set(id, s, cb) {
      Promise.resolve()
        .then(async () => {
          await run("delete from sessions where expires<=?", Date.now());
          await run(
            "insert into sessions(id,data,expires) values(?,?,?) on conflict(id) do update set data=excluded.data,expires=excluded.expires",
            id,
            JSON.stringify(s),
            new Date(s.cookie.expires).getTime(),
          );
        })
        .then(() => cb(), cb);
    }
    destroy(id, cb) {
      Promise.resolve()
        .then(() => run("delete from sessions where id=?", id))
        .then(() => cb(), cb);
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
      secret,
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
  const entry = async (id, lookup = one) =>
    JSON.parse(
      (await lookup("select data from entries where id=?", id))?.data || "null",
    );
  async function authorized(a) {
    if (!a?.password) return false;
    if (a.id === "owner") return true;
    const w = await entry(a.id);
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
      if (typeof code !== "string" || password.length < 8)
        return fail(res, "Use at least 12 characters for your password.");
      const hash = digest(code.trim());
      const a = await one(
        "select * from accounts where code=? and expires>?",
        hash,
        Date.now(),
      );
      if (
        !a ||
        (a.id !== "owner" && a.login.toLowerCase() !== login.toLowerCase())
      )
        return fail(res, "Invalid or expired activation details.");
      if (password.length < 12 && a.id !== "owner")
        return fail(res, "Use at least 12 characters for your password.");
      const salt = token(),
        key = await derive(password, salt);
      try {
        if (
          !(
            await run(
              "update accounts set login=?,password=?,code=null,version=version+1 where code=?",
              login,
              salt + ":" + key.toString("hex"),
              hash,
            )
          ).changes
        )
          return fail(res);
      } catch {
        return fail(res, "Username unavailable.");
      }
      if (a.id === "owner") activated();
    } else {
      const a = await one(
        "select * from accounts where lower(login)=lower(?)",
        login,
      );
      const [salt, stored] = a?.password?.split(":") || [token(), ""];
      const key = await derive(password, salt);
      if (
        !(await authorized(a)) ||
        !timingSafeEqual(key, Buffer.from(stored, "hex"))
      )
        return fail(res, "Invalid login or inactive account.");
      if (
        (await one("select version from accounts where id=?", a.id))
          ?.version !== a.version
      )
        return fail(res);
    }
    const a = await one(
      "select * from accounts where lower(login)=lower(?)",
      login,
    );
    if (!(await authorized(a))) return fail(res);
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
  app.use("/api", async (req, res, next) => {
    const a = await one(
      "select * from accounts where id=?",
      req.session.uid || "",
    );
    if (!(await authorized(a)) || req.session.version !== a.version)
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
  app.get("/api/me", async (req, res) => {
    const { id, login } = req.account;
    if (req.owner)
      return res.json({
        owner: true,
        login,
        rows: (await all("select data from entries order by rowid desc")).map(
          (r) => JSON.parse(r.data),
        ),
        accounts: await all(
          "select id,login,password is not null as active from accounts where id!='owner'",
        ),
      });
    const w = await entry(id);
    const rows = (
      await all(
        "select data from entries where json_extract(data,'$.worker')=? order by rowid desc",
        id,
      )
    )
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
  app.post("/api/report", async (req, res) => {
    if (req.owner) return fail(res);
    const w = await entry(req.account.id),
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
      const j = typeof job === "string" && (await entry(job));
      if (j?.kind !== "Job" || j.worker !== w.id || j.b !== w.b)
        return fail(res);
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
      await run(
        "insert into entries(id,data) values(?,?)",
        id,
        JSON.stringify(report),
      );
    } catch (e) {
      if (e.code !== "23505" && !e.message.includes("UNIQUE")) throw e;
      return fail(res, "A report has already been submitted today.", 409);
    }
    res.json({ ok: true });
  });
  app.use("/api", (req, res, next) => (req.owner ? next() : fail(res)));
  app.post("/api/password", limit, async (req, res) => {
    const { current, password } = req.body;
    if (
      typeof current !== "string" ||
      current.length > 256 ||
      typeof password !== "string" ||
      password.length < 12 ||
      password.length > 256 ||
      password === current
    )
      return fail(
        res,
        "Choose a different password of 12 to 256 characters.",
        400,
      );
    const [salt, stored] = req.account.password.split(":");
    if (
      !timingSafeEqual(await derive(current, salt), Buffer.from(stored, "hex"))
    )
      return fail(res, "Current password is incorrect.");
    const nextSalt = token();
    const encoded =
      nextSalt + ":" + (await derive(password, nextSalt)).toString("hex");
    const updated = await run(
      "update accounts set password=?, version=version+1 where id=? and version=?",
      encoded,
      req.account.id,
      req.account.version,
    );
    if (!updated.changes) return fail(res, "Please sign in again.", 401);
    req.session.version = (
      await one("select version from accounts where id=?", req.account.id)
    ).version;
    res.json({ ok: true });
  });
  app.post("/api/access", async (req, res) => {
    const { id, login, revoke } = req.body;
    if (
      typeof id !== "string" ||
      id === "owner" ||
      (await entry(id))?.kind !== "Worker"
    )
      return fail(res);
    if (revoke) {
      await run("delete from accounts where id=?", id);
      return res.json({ ok: true });
    }
    if (
      (await entry(id)).status !== "Active" ||
      typeof login !== "string" ||
      !/^[a-zA-Z0-9@._+-]{3,100}$/.test(login)
    )
      return fail(
        res,
        "Use an active worker and a username of 3–100 letters, numbers or email characters.",
      );
    const code = token();
    try {
      await run(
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
  app.post("/api/records", async (req, res) => {
    const { updates = [], remove } = req.body;
    if (!Array.isArray(updates)) return fail(res);
    try {
      await transaction(async ({ one, run }) => {
        if (remove) {
          if (typeof remove !== "string" || remove === "owner") throw Error();
          await run("delete from entries where id=?", remove);
          await run("delete from accounts where id=?", remove);
        }
        for (const r of updates) {
          if (
            !/^[0-9a-f-]{36}$/.test(r.id) ||
            ![0, 1, 2].includes(r.b) ||
            typeof r.title !== "string"
          )
            throw Error();
          const old = await entry(r.id, one);
          if (
            old &&
            (old.b !== r.b ||
              old.kind !== r.kind ||
              (old.submittedBy &&
                (r.worker !== old.worker || r.submittedBy !== old.submittedBy)))
          )
            throw Error();
          if (r.worker) {
            const w = await entry(r.worker, one);
            if (w?.kind !== "Worker" || w.b !== r.b) throw Error();
          }
          if (r.kind === "Worker" && r.status !== "Active")
            await run("delete from accounts where id=?", r.id);
          await run(
            "insert into entries(id,data) values(?,?) on conflict(id) do update set data=excluded.data",
            r.id,
            JSON.stringify(r),
          );
        }
      });
      res.json({ ok: true });
    } catch {
      fail(res, "Check the business, worker and record details.", 400);
    }
  });
  if (local) app.use(express.static("dist"));
  app.use((err, req, res, next) =>
    fail(res, "Unable to complete this request.", 500),
  );
  return app;
}
