import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage();
  p.setDefaultTimeout(4500);
  await p.goto("http://127.0.0.1:8791/");
  await p.locator(".fit").click();
  await p.getByText("Fits exactly").waitFor();
  await p.getByRole("switch").click();
  await p.locator(".card").nth(1).hover();
  await p.getByText("Preview · Version 2").waitFor();
  await p.mouse.move(12, 12);
  await p.getByText("Live preview").waitFor();
  assert.equal(
    await p.getByRole("slider").getAttribute("aria-valuenow"),
    "324",
  );
  await p.locator(".fit").click();
  assert.equal(
    await p.getByRole("slider").getAttribute("aria-valuenow"),
    "252",
  );
  console.log("Fit and non-destructive preview passed");
} finally {
  await b.close();
}
