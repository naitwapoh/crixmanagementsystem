import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 1500, height: 965 },
    deviceScaleFactor: 0.65,
  });
  p.setDefaultTimeout(8500);
  p.on("pageerror", (e) => {
    throw e;
  });
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  const nav = (t) =>
    p.locator("aside button").filter({ hasText: t }).first().click();
  const field = (t) => p.locator(".modal").getByLabel(t);
  await p.goto("http://localhost:5176");
  await p.locator(".row").first().waitFor();
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: "preview.png" });
  for (const btn of await p.locator("aside div button").all()) {
    await btn.click();
    await p.locator("main").waitFor();
  }
  await p.getByLabel("Business workspace").selectOption("0");
  await nav("Automations");
  await p
    .getByRole("switch", { name: "Instant reply to WhatsApp enquiries" })
    .click();
  await click("Run log");
  await p
    .locator(".row")
    .filter({ hasText: "Instant reply to WhatsApp enquiries" })
    .waitFor();
  await nav("Opportunities");
  await click("Make a quote");
  await nav("Quotes");
  await p.locator(".row").first().waitFor();
  await nav("Business setup");
  await click("Local business records");
  await p.getByLabel("Business workspace").selectOption("1");
  await nav("Team");
  await click("New worker");
  await field("Full name").fill("Test worker");
  await field("Role").fill("Supervisor");
  await click("Save record");
  await click("New job");
  await field("Title").fill("Inspect site");
  await field(/^Worker/).selectOption({ label: "Test worker" });
  await click("Save record");
  await click("Copy link");
  const url = await p.getByLabel("Private link").inputValue();
  assert(url.startsWith("http://localhost:5177/portal#"));
  const w = await browser.newPage();
  w.setDefaultTimeout(8000);
  await w.goto(url);
  await w.locator("article").waitFor();
  await w.getByLabel("Work completed").fill("Finished inspection");
  await w.getByLabel("Hours worked").fill("5");
  await w.getByLabel("Results and next steps").fill("Report test");
  await w.getByLabel("Needs owner attention").check();
  await w.getByText("Submit report").click();
  await w.getByText("Report submitted to the owner.").waitFor();
  await nav("Daily reports");
  await p.locator(".row").filter({ hasText: "Finished inspection" }).click();
  await field(/^Status/).selectOption("Reviewed");
  await click("Save record");
  await nav("Team");
  await click("Revoke");
  await p.getByText("Revoke", { exact: true }).waitFor({ state: "hidden" });
  await w.reload();
  await w.getByText(/Could not connect/).waitFor();
  await nav("Finances");
  await click("New income");
  await field("Title").fill("Test sale");
  await field("Amount").fill("42000");
  await click("Save record");
  await p.reload();
  await p.getByText("TZS 42,000 net profit").waitFor();
  await p.getByLabel("Business workspace").selectOption("0");
  await nav("Jobs");
  assert.equal(await p.locator(".row").count(), 0);
  await nav("Home");
  await p.setViewportSize({ width: 390, height: 844 });
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= 390));
  console.log("Passed");
} finally {
  await browser.close();
}
