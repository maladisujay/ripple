import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
const page = await browser.newPage({ reducedMotion: "reduce" });
const press = (k) => page.keyboard.press(k);
async function tabTo(selector) {
  for (let i = 0; i < 30; i++) {
    await press("Tab");
    if (await page.locator(selector + ":focus").count()) return;
  }
  throw Error("Cannot reach " + selector);
}
try {
  await page.goto("http://127.0.0.1:8791/?home");
  await page.waitForSelector(".primary");
  await tabTo(".primary");
  await press("Enter");
  await page.waitForSelector(".workspace-stage");
  await tabTo("[role=slider]");
  for (let i = 0; i < 5; i++) await press("Shift+ArrowDown");
  assert.equal(
    await page
      .locator(".low")
      .evaluate((e) => getComputedStyle(e).transitionDuration),
    "0s",
  );
  await tabTo("[role=switch]");
  await press("Space");
  await tabTo("button[aria-pressed=false]");
  await press("Enter");
  await page.getByText(/hard to read/).waitFor();
  await tabTo(".warn button");
  await press("Enter");
  await tabTo("textarea");
  await page.keyboard.type("<script>Keep the horizon</script>");
  await tabTo(".card");
  await press("Enter");
  await page.waitForSelector("blockquote");
  assert.equal(
    await page.locator("blockquote").innerText(),
    "<script>Keep the horizon</script>",
  );
  await tabTo(".talk");
  await press("Enter");
  await page.waitForSelector(".workspace-stage");
  console.log("Keyboard-only journey, reduced motion and literal text passed");
} finally {
  await browser.close();
}
