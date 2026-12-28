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
  await p.setViewportSize({ width: 390, height: 844 });
  await p.screenshot({ path: "owner-phone.png" });
  await p.setViewportSize({ width: 1500, height: 965 });
  for (const btn of await p.locator("aside div button").all()) {
    await btn.click();
    await p.locator("main").waitFor();
  }
  await p.getByLabel("Business workspace").selectOption("0");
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
