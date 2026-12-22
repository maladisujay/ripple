import { test } from "node:test";
import assert from "node:assert/strict";
import { fitHeight, plan, sample } from "./model.js";
test("Fit to screen reaches the exact last pixel with the current offer", () => {
  for (const id of ["trip", "event"]) {
    const r = sample(id);
    for (const offer of [
      null,
      {
        height: id === "trip" ? 72 : 48,
        background: "#ffd23f",
        color: "#172b4d",
      },
    ]) {
      for (const pictureHeight of [220, 300, 380, 800]) {
        const { blocks } = plan(r, { pictureHeight, offer });
        const fit = fitHeight(blocks, r.design, 640);
        assert.equal(fit, (id === "trip" ? 324 : 288) - (offer?.height ?? 0));
        assert.equal(plan(r, { pictureHeight: fit, offer }).over, 0);
        assert.equal(plan(r, { pictureHeight: fit + 1, offer }).over, 1);
      }
    }
  }
});
test("No fake fit when the picture is after the button or outside its resize bounds", () => {
  const d = sample().design;
  for (const limit of [100, 2000])
    assert.equal(fitHeight(d.blocks, d, limit), null);
  assert.equal(fitHeight([...d.blocks].reverse(), d, 640), null);
});
