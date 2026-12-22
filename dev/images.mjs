import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" }),
  p = await b.newPage();
p.setDefaultTimeout(7000);
p.on("pageerror", console.error);
const url = "http://127.0.0.1:8791/?";
const click = (name) => p.getByRole("button", { name, exact: true }).click();
for (const [w, h, blank] of [320, 390, 750, 780, 1170, 1290]
  .map((w) => [w, w * 2])
  .concat([
    [390, 8000],
    [20, 30],
    [1440, 800],
    [390, 844, true],
  ])) {
  await p.goto(url + "home");
  const buffer = Buffer.from(
    await p.evaluate(
      ([w, h, blank]) => {
        let c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        let g = c.getContext("2d");
        g.fillStyle = "white";
        g.fillRect(0, 0, w, h);
        if (!blank) {
          g.fillStyle = "teal";
          g.fillRect(0, w * 0.17, w, w * 0.7);
          g.fillStyle = "navy";
          g.fillRect(0, w * 1.3, w, 70);
        }
        return c.toDataURL().split(",")[1];
      },
      [w, h, blank],
    ),
    "base64",
  );
  await p
    .locator("input[type=file]")
    .setInputFiles({ name: "Test.png", mimeType: "image/png", buffer });
  if (w < 160 || w > h) await p.getByRole("alert").waitFor();
  else {
    await p.locator(".paper").waitFor();
    if (blank) {
      await click("Add line");
      await click("Add line");
      await p.getByRole("button", { name: /Remove line/ }).click();
      await click("Add line");
      await p.locator(".cut").first().press("ArrowDown");
    }
    await click("Section 2");
    await click("Section 1");
    await click("Save design");
    await p.locator(".live").waitFor();
  }
  console.log(w, h, "ok");
}
await p.goto(url + "ticket");
await click("Ridge.png");
await p.locator(".paper").waitFor();
console.log(
  "slices",
  await p.locator(".part").evaluateAll((es) => es.map((e) => e.style.height)),
);
await p.screenshot({ path: "shots/editor.png", fullPage: true });
for (const i of [12, 11, 10, 9, 6, 5, 3, 2]) {
  await click("Line " + i);
  await click("Remove line " + i);
}
const line = (i) => p.getByRole("button", { name: "Line " + i, exact: true });
await line(4).press("ArrowDown");
await click("Section 4");
await click("Section 2");
await click("Save design");
await p.locator(".live").waitFor();
await p.getByText(/ends at 614/).waitFor();
for (let i = 0; i < 5; i++)
  await p.getByRole("slider").press("Shift+ArrowDown");
await p.locator(".card").first().click();
await click("Edit design");
await p.locator("[name=limit]").fill("600");
await click("Save design");
await p.getByText(/40 px too low/).waitFor();
await p.screenshot({ path: "shots/stale.png" });
await click("Try it on the new design");
await p.locator(".live").waitFor();
await b.close();
