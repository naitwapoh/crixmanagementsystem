import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { mkdtempSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { randomUUID } from "node:crypto";
import assert from "node:assert/strict";
import { day } from "./data.js";
const dir = mkdtempSync(join(tmpdir(), "crix-")),
  url = "http://localhost:5193";
const server = spawn(
  process.execPath,
  [process.argv.includes("--postgres") ? "pg-test.mjs" : "server.mjs"],
  {
    env: { ...process.env, PORT: "5193", DATA_DIR: dir, NODE_ENV: "test" },
    windowsHide: true,
    stdio: ["ignore", "pipe", "inherit"],
  },
);
const ready = new Promise((resolve, reject) => {
  server.stdout.once("data", resolve);
  server.once("exit", () => reject(Error("Server exited")));
});
const browser = await chromium.launch({ channel: "chrome" });
const page = async () => {
  const p = await browser.newPage({ viewport: { width: 390, height: 844 } });
  p.setDefaultTimeout(5500);
  p.on("pageerror", (e) => {
    throw e;
  });
  await p.goto(url);
  return p;
};
const post = (p, path, data) =>
  p.request.post(url + "/api/" + path, {
    data,
    headers: { "X-Directorcrix": "1" },
  });
const get = async (p) => (await p.request.get(url + "/api/me")).json();
const activate = async (p, login, code) => {
  await p.getByText(/First time/).click();
  await p.getByLabel("Username").fill(login);
  await p.getByLabel("Activation code").fill(code);
  await p.getByLabel("Choose password").fill(randomUUID());
  await p.getByText("Activate and sign in").click();
  await p.locator(".dock").waitFor();
};
try {
  await ready;
  const owner = await page();
  await activate(
    owner,
    "owner",
    readFileSync(join(dir, "owner-setup.txt"), "utf8"),
  );
  const workers = ["Asha", "John", "Neema"].map((title, b) => ({
    id: randomUUID(),
    title,
    b,
    kind: "Worker",
    date: day(),
    status: "Active",
    role: "Supervisor",
  }));
  const jobs = workers.map((w, b) => ({
    id: randomUUID(),
    title: ["Studio shoot", "Site survey", "Stock check"][b],
    worker: w.id,
    b,
    kind: "Job",
    date: day(),
    time: "09:00",
    status: "Scheduled",
  }));
  assert(
    (await post(owner, "records", { updates: [...workers, ...jobs] })).ok(),
  );
  await owner.reload();
  await owner.locator(".dock").waitFor();
  await owner.locator(".dock").getByText("Team").click();
  await owner.getByLabel("Username for John").fill("john");
  await owner
    .locator("form")
    .filter({ hasText: "John" })
    .getByText("Create login")
    .click();
  const code = await owner.getByLabel("Activation code").inputValue();
  await owner.getByText("Done", { exact: true }).click();
  const staff = await page();
  await activate(staff, "john", code);
  await staff.getByText("Site survey").waitFor();
  assert.deepEqual(
    (await get(staff)).rows.map((r) => r.title),
    ["Site survey"],
  );
  assert.equal((await post(staff, "records", { updates: [] })).status(), 403);
  const report = { title: "Inspection", notes: "Done", hours: 7 };
  assert.equal(
    (await post(staff, "report", { ...report, job: jobs[0].id })).status(),
    403,
  );
  await staff.getByText("Write report").click();
  await staff.getByLabel("Work completed").fill("Survey finished");
  await staff.getByLabel("Hours worked").fill("7");
  await staff
    .getByLabel("Results and next steps")
    .fill("Delivered survey notes");
  await staff.getByLabel("Needs owner attention").check();
  await staff.waitForTimeout(400);
  await staff.screenshot({ path: "worker-phone.png" });
  await staff.getByText("Submit report").click();
  await staff.getByText("Daily report submitted.").waitFor();
  assert.equal((await post(staff, "report", report)).status(), 409);
  await owner.locator(".dock").getByText("Home").click();
  await owner
    .getByText(/Survey finished/)
    .first()
    .waitFor({ timeout: 14000 });
  assert.equal((await get(owner)).rows.find((r) => r.kind === "Report").b, 1);
  await owner.locator(".dock").getByText("More").click();
  await owner.locator("aside").getByText("Finances").click();
  await owner.getByRole("heading", { name: "Finances" }).waitFor();
  for (const p of [owner, staff])
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
  await post(owner, "access", { id: workers[1].id, revoke: true });
  assert.equal((await staff.request.get(url + "/api/me")).status(), 401);
  console.log(
    "Passed owner, worker, reporting, isolation, mobile and revocation tests",
  );
} finally {
  await browser.close();
  server.kill();
}
