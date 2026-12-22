import { checkFrames } from "./frame-check.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chrome" });
for (const [prefix, width, colorScheme] of [
  ["", 1280, "light"],
  ["dark-", 1280, "dark"],
  ["mobile-", 390, "light"],
]) {
  const errors = [];
  const page = await browser.newPage({
    colorScheme,
    viewport: { width, height: 920 },
  });
  page.setDefaultTimeout(15000);
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text());
  });
  await page.goto("http://127.0.0.1:8791/?home");
  await page.waitForSelector(".hero canvas");
  await shot("welcome");
  await page.locator(".primary").click();
  await page.waitForSelector(".workspace-stage");
  const handle = page.getByRole("slider"),
    box = await handle.boundingBox(),
    s = await page.locator(".screen").evaluate((e) => e.clientWidth / 390);
  async function shot(name) {
    await page.waitForTimeout(470);
    assert.ok(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    await checkFrames(page);
    await page.screenshot({
      path: "shots/" + prefix + name + ".png",
      fullPage: true,
    });
  }
  await shot("start");
  await page.evaluate(() => {
    window.times = [];
    document.addEventListener("pointermove", (e) => {
      if (e.buttons) {
        const t = performance.now();
        requestAnimationFrame(() => times.push(performance.now() - t));
      }
    });
  });
  for (const sign of [1, -1]) {
    const b = await handle.boundingBox(),
      x = b.x + 22,
      y = b.y + 22;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x, y + sign * 80 * s, { steps: 12 });
    await page.mouse.up();
    assert.equal(await page.locator(".low").count(), sign === 1 ? 1 : 0);
    if (sign === 1) await shot("drop");
  }
  for (const key of ["Down", "Up", "Down"]) {
    for (let i = 0; i < 5; i++) await handle.press("Shift+Arrow" + key);
    assert.equal(await page.locator(".low").count(), key === "Down" ? 1 : 0);
  }
  const toggle = page.getByRole("switch"),
    cards = page.locator(".card");
  async function sizes(expected) {
    assert.deepEqual(
      await cards
        .locator("[data-id=photo]")
        .evaluateAll((els) =>
          els.map((e) =>
            Math.round(
              (390 * e.getBoundingClientRect().height) /
                e.parentElement.getBoundingClientRect().width,
            ),
          ),
        ),
      expected,
    );
  }
  await sizes([324, 380]);
  await toggle.press("Space");
  await sizes([252, 380, 324]);
  await shot("versions");
  await page.locator("textarea").fill("Show more of the coastline.");
  await cards.nth(1).press("Enter");
  await page.getByText("Ready for the designer").waitFor();
  await shot("handoff");
  await page.locator(".talk").press("Enter");
  await toggle.press("Space");
  await sizes([252, 300, 300]);
  await page.getByText("White on yellow").press("Enter");
  await page.getByText(/hard to read/).waitFor();
  await shot("contrast");
  await page.getByText("Use dark text").press("Enter");
  await sizes([252, 300, 300]);
  await page.locator("select").selectOption("event");
  await page.getByText("Make the poster bigger").waitFor();
  await toggle.press("Space");
  await page.getByText("20 px too low", { exact: true }).first().waitFor();
  await shot("event");
  console.log(
    prefix,
    "longest pointer to animation frame",
    await page.evaluate(() => Math.max(...times)),
    errors,
  );
  assert.equal(errors.length, 0);
  await page.close();
}
await browser.close();
