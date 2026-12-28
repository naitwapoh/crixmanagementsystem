import { createServer } from "node:http";
import { readFileSync, writeFileSync, existsSync, renameSync } from "node:fs";
import { homedir, networkInterfaces } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import { day } from "./data.js";
const file = join(homedir(), ".directorcrix-portal.json");
const data = existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
function persist() {
  writeFileSync(file + ".tmp", JSON.stringify(data), { mode: 0o600 });
  renameSync(file + ".tmp", file);
}
let lan, address;
function respond(res, obj, status = 200) {
  res.writeHead(status, {
    "Content-Type": "application/json",
    "Cache-Control": "no-store",
  });
  res.end(JSON.stringify(obj));
}
async function body(req) {
  if (
    req.method !== "POST" ||
    req.headers["content-type"] !== "application/json"
  )
    throw Error();
  let s = "";
  for await (const chunk of req) {
    s += chunk;
    if (s.length > 500000) throw Error();
  }
  return JSON.parse(s);
}
async function portal(req, res) {
  if (req.method === "GET" && req.url === "/") {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.end(readFileSync("portal.html"));
    return;
  }
  try {
    const { key, report } = await body(req);
    const record = Object.values(data).find((x) => x.key === key && key);
    if (!record) throw Error();
    if (report) {
      if (
        record.client ||
        !report.title.trim() ||
        report.title.length > 200 ||
        report.notes.length > 4000 ||
        !(report.hours >= 0 && report.hours <= 24) ||
        record.queue.length >= 100
      )
        throw Error();
      const job = record.jobs.find((j) => j.id === report.job);
      record.queue.push({
        id: randomUUID(),
        kind: "Report",
        b: record.b,
        worker: record.id,
        author: record.name,
        date: day(),
        time: new Date().toTimeString().slice(0, 5),
        status: "Submitted",
        title: String(report.title),
        notes: String(report.notes),
        hours: Number(report.hours),
        job: job?.id,
        issue: !!report.issue,
      });
      persist();
    }
    respond(res, {
      name: record.name,
      business: record.business,
      jobs: record.jobs,
      client: record.client,
    });
  } catch {
    respond(res, {}, 403);
  }
}
createServer(async (req, res) => {
  if (req.headers.host !== "localhost:5177") return respond(res, {}, 403);
  if (req.url === "/portal") {
    if (req.method === "GET") req.url = "/";
    return portal(req, res);
  }
  if (req.url !== "/owner" || req.headers.origin !== "http://localhost:5176")
    return respond(res, {}, 403);
  res.setHeader("Access-Control-Allow-Origin", "http://localhost:5176");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Allow-Methods", "POST");
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }
  try {
    const { action, id, profile, ack } = await body(req);
    if (action === "start" && !lan) {
      const ip = Object.values(networkInterfaces())
        .flat()
        .find(
          (x) =>
            x.family === "IPv4" &&
            !x.internal &&
            /^(192\.168\.|10\.|172\.(1[6-9]|2\d|3[01])\.)/.test(x.address) &&
            !x.address.endsWith(".1"),
        )?.address;
      if (!ip) throw Error();
      const app = createServer(portal);
      await new Promise((ok, fail) =>
        app.once("error", fail).listen(5178, ip, ok),
      );
      address = "http://" + ip + ":5178/";
      lan = app;
    }
    if (action === "stop") {
      lan?.close();
      lan = null;
      address = null;
    }
    if (id && !/^[a-f0-9-]{36}$/.test(id)) throw Error();
    if (action === "publish") {
      data[id] = {
        ...profile,
        id,
        key: data[id]?.key || randomUUID(),
        queue: data[id]?.queue || [],
      };
      persist();
    }
    if (action === "revoke" && data[id]) {
      if (data[id].queue.length) throw Error();
      delete data[id];
      persist();
    }
    if (ack?.length) {
      for (const r of Object.values(data))
        r.queue = r.queue.filter((x) => !ack.includes(x.id));
      persist();
    }
    respond(res, {
      address,
      links: Object.values(data).map(({ id, key }) => ({ id, key })),
      reports: Object.values(data).flatMap((r) => r.queue),
    });
  } catch {
    respond(res, {}, 400);
  }
}).listen(5177, "localhost");
