import assert from "node:assert/strict";
export async function checkFrames(page) {
  const cases = await page.locator(".phone").evaluateAll((elements) =>
    elements.map((phone) => {
      const size = (el) => {
        const r = el.getBoundingClientRect();
        return [r.width, r.height];
      };
      const glass = phone.querySelector(".glass");
      const page = phone.querySelector(".screen, .pass");
      const toolbar = phone.querySelector(".browserTools");
      return [
        ...size(phone),
        ...size(glass),
        page.getBoundingClientRect().bottom -
          toolbar.getBoundingClientRect().top,
      ];
    }),
  );
  assert.ok(cases.length > 0);
  for (const [w, h, gw, gh, overlap] of cases) {
    assert.ok(
      Math.abs(h - (w * 1476) / 716) < 0.25,
      "iPhone body ratio " + w + "×" + h,
    );
    assert.ok(
      Math.abs(gh - (gw * 2556) / 1179) < 0.25,
      "iPhone display ratio " + gw + "×" + gh,
    );
    assert.ok(overlap < 0.25, "Content overlaps the browser toolbar");
  }
}
