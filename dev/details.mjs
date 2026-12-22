import { checkFrames } from "./frame-check.mjs";
import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  for (const [width, colorScheme] of [
    [1280, "light"],
    [390, "light"],
    [1280, "dark"],
  ]) {
    const p = await b.newPage({
      viewport: { width, height: 920 },
      colorScheme,
      permissions: ["clipboard-read", "clipboard-write"],
    });
    p.setDefaultTimeout(18000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    const click = (name) =>
      p.getByRole("button", { name, exact: true }).click();
    const field = (i) => p.locator(".review input").nth(i);
    async function observe(name) {
      await p.waitForTimeout(150);
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      );
      await checkFrames(p);
      await p.screenshot({
        path: "shots/" + name + "-" + width + colorScheme + ".png",
        fullPage: true,
      });
    }
    await p.goto("http://127.0.0.1:8791/");
    const key = () =>
      p
        .locator(".screen")
        .first()
        .evaluate((s) => {
          const k = s.querySelector(".key").getBoundingClientRect(),
            sr = s.getBoundingClientRect();
          return [
            Math.round(((k.bottom - sr.bottom) * 390) / sr.width),
            getComputedStyle(s).overflowY,
            s.scrollTop,
          ];
        });
    await p.locator(".live").waitFor();
    assert.deepEqual(await key(), [-24, "auto", 0]);
    for (let i = 0; i < 5; i++)
      await p.getByRole("slider").press("Shift+ArrowDown");
    assert.deepEqual(await key(), [56, "auto", 0]);
    await p
      .locator(".screen")
      .first()
      .evaluate((s) => (s.scrollTop = 120));
    assert.ok((await key())[0] < 0);
    await click("Check details");
    await field(1).fill("25");
    await p.getByText("Checkout is $6.00 too high.").waitFor();
    await observe("checkout");
    await click("Use $90.00 in preview");
    assert.equal(await field(2).inputValue(), "90.00");
    await click("Save review");
    await p.getByText("Offer verified").waitFor();
    await click("Back to layout");
    await p.locator("select").selectOption("event");
    await p.getByText("Make the poster bigger").waitFor();
    await click("Check details");
    await field(0).fill("River Room");
    assert.equal(await p.locator(".mismatch").count(), 2);
    await observe("venue");
    await field(1).fill("River Room");
    assert.equal(await p.locator(".mismatch").count(), 1);
    await click("Match the event page");
    await click("Save review");
    await click("Copy handoff");
    assert.equal(
      (await p.evaluate(() => navigator.clipboard.readText())).split(
        "River Room",
      ).length,
      4,
    );
    await click("Back to layout");
    await click("Edit design");
    await p.locator("[name=limit]").fill("600");
    await click("Save design");
    await click("Check details");
    await p.getByText(/Recheck these details/).waitFor();
    assert.equal(await field(2).inputValue(), "River Room");
    await click("Save review");
    await p.getByText("Venue confirmed").waitFor();
    assert.deepEqual(errors, []);
    console.log("PASS", width, colorScheme);
    await p.close();
  }
} finally {
  await b.close();
}
