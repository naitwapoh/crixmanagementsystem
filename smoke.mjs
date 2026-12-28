import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
try {
  const p = await browser.newPage({
    viewport: { width: 1440, height: 920 },
    deviceScaleFactor: 0.65,
  });
  p.setDefaultTimeout(6000);
  p.on("pageerror", console.error);
  await p.goto("http://localhost:5176");
  const click = (t) => p.getByText(t, { exact: true }).first().click();
  await p.locator(".row").first().waitFor();
  await p.evaluate(() => document.fonts.ready);
  await p.screenshot({ path: "preview.png" });
  await click("Settings");
  await click("Local business records");
  await click("New record");
  await p.locator("form select").first().selectOption("Income");
  await p.getByLabel("Title").fill("Test rental");
  await p.getByLabel("Amount").fill("42000");
  await click("Save record");
  await p.getByText("Test rental").waitFor();
  await p.reload();
  await p.getByText("Test rental").waitFor();
  assert.equal(await p.locator(".split h1").innerText(), "TZS 42,000");
  await click("Test rental");
  await p.getByLabel("Amount").fill("52000");
  await click("Save record");
  await p.getByText("TZS 52,000", { exact: true }).first().waitFor();
  await p.setViewportSize({ width: 390, height: 844 });
  assert(await p.evaluate(() => document.documentElement.scrollWidth <= 390));
  await click("Test rental");
  p.on("dialog", (d) => d.accept());
  await click("Delete");
  await p.getByText("Test rental").waitFor({ state: "hidden" });
  console.log("Passed");
} finally {
  await browser.close();
}
