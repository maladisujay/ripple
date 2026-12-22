import test from "node:test";
import assert from "node:assert/strict";
import { compare } from "./details.js";
import { service } from "./service.js";
import { sample } from "./model.js";
test("venue review catches one or both stale messages, tolerates whitespace", () => {
  const a = compare("venue", ["River Room", "Hall A", "Hall A"]);
  assert.deepEqual(a.errors, [1, 2]);
  assert.deepEqual(
    compare("venue", ["River Room", "river   room", "Hall A"]).errors,
    [2],
  );
  assert.deepEqual(compare("venue", a.fix).errors, []);
});
test("offer uses integer cents and rounds a half cent up", () => {
  const a = compare("offer", ["120", "25", "96"]);
  assert.equal(a.message, "Checkout is $6.00 too high.");
  assert.equal(a.target, "$90.00");
  assert.deepEqual(compare("offer", a.fix).errors, []);
  assert.equal(compare("offer", ["0.05", "50", "0.02"]).target, "$0.03");
  for (const n of ["100", "1.2", "9%", "-1", "NaN", ""])
    assert.equal(compare("offer", ["120", n, "96"]), null);
  for (const k of ["__proto__", ["venue"], "constructor", null])
    assert.equal(compare(k, ["1", "0", "1"]), null);
});
test("saved reviews require permission, correct values and a current design and revision", async () => {
  const data = new Map(),
    r = sample("trip");
  data.set("ticket:1", r);
  let comment = false;
  const ctx = {
    user: "u",
    issue: "1",
    jira: {
      open: async () => ({
        files: [{ id: r.design.attachmentId }],
        comment,
        edit: false,
      }),
    },
    store: { get: (k) => data.get(k), set: (k, v) => data.set(k, v) },
  };
  const save = (p = {}) =>
    service(ctx, "saveDetails", {
      kind: "offer",
      values: ["120", "25", "90"],
      rev: r.rev,
      designRev: r.design.rev,
      ...p,
    });
  await assert.rejects(save(), /denied/);
  comment = true;
  await assert.rejects(save({ values: ["120", "25", "96"] }), /invalid/);
  await assert.rejects(save({ designRev: r.design.rev + 1 }), /changed/);
  const a = await save();
  assert.equal(a.record.details.offer.owner, "u");
  assert.equal((await save()).conflict, true);
  ctx.user = "another";
  await assert.rejects(save({ rev: a.record.rev }), /denied/);
});
