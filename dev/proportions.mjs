import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({
    viewport: { width: 1280, height: 1400 },
    deviceScaleFactor: 2,
  });
  const url = "http://127.0.0.1:8791/";
  await p.goto(url);
  const s = p.getByRole("slider");
  await s.waitFor();
  const allPhotos =
    ".slice[data-id=photo] canvas, .slice[data-id=poster] canvas, .passPhoto canvas";
  const assertCrop = async (label) => {
    const results = await p.locator(allPhotos).evaluateAll((nodes) =>
      nodes.map((c) => {
        const style = getComputedStyle(c);
        return [
          style.objectFit,
          style.objectPosition,
          c.width,
          c.height,
          c.clientWidth,
          c.clientHeight,
        ];
      }),
    );
    assert.ok(results.length > 0, label);
    for (const [fit, center] of results) {
      assert.equal(fit, "cover", label);
      assert.equal(center, "50% 50%", label);
    }
    console.log(label, JSON.stringify(results));
  };
  const snap = async (height) => {
    await p
      .locator(".live [data-id=photo] canvas")
      .screenshot({
        path: "shots/ratio-" + height + ".png",
        animations: "disabled",
      });
    await assertCrop(height);
  };
  await snap(300);
  for (let i = 0; i < 5; i++) await s.press("Shift+ArrowDown");
  await snap(380);
  await p.getByRole("switch").click();
  const cards = p.locator(".card");
  for (let i = 0; i < 3; i++) {
    await cards.nth(i).hover();
    await snap([252, 380, 324][i]);
  }
  await cards.nth(1).click();
  await p.getByText("Ready for the designer").waitFor();
  await assertCrop("before and after");
  await p.locator("select").selectOption("event");
  await p.getByText("Make the poster bigger").waitFor();
  await assertCrop("poster");
  await p.getByRole("button", { name: "Check details" }).click();
  await p.locator(".passPhoto canvas").waitFor();
  await assertCrop("venue");
  await p.locator("select").selectOption("offer");
  await assertCrop("offer");
} finally {
  await b.close();
}
