import test from "node:test";
import assert from "node:assert/strict";
import { service, request } from "./service.js";
import { plan, sample } from "./model.js";
const offer = {
  height: 72,
  text: "<script>",
  color: "#172b4d",
  background: "#ffd23f",
};
const input = {
  rev: 0,
  designRev: 1,
  ask: { pictureHeight: 380, offer },
  pick: 0,
  why: "<script>",
};
function mock() {
  const map = new Map(),
    store = {
      get: (k) => map.get(k),
      set(k, v, o) {
        if (o && map.has(k)) throw Error("locked");
        map.set(k, v);
      },
    };
  const access = {
    edit: true,
    comment: true,
    files: ["1", "2", "3", "4", "5", "6"].map((id, i) => ({
      id,
      filename: id,
      size: [100, 200, 0, 3000001, 1, 1][i],
      mimeType: [
        "image/png",
        "image/jpeg",
        "image/png",
        "image/png",
        "application/pdf",
        "image/svg+xml",
      ][i],
    })),
  };
  const jira = { open: () => access, picture: (f) => f.id };
  const call = (op, p, user = "a", issue) =>
    service({ store, user, jira, issue, sleep: async () => {} }, op, p);
  return {
    call,
    access,
    jira,
    map,
    ticket: (op, p, user) => call(op, p, user, "12"),
  };
}
for (const [height, add, over, sizes] of [
  [380, null, 56, [324, 380]],
  [300, offer, 48, [252, 300, 300]],
  [380, offer, 128, [252, 380, 324]],
]) {
  test("request over by " + over, async () => {
    const ask = { pictureHeight: height, offer: add };
    assert.equal(plan(sample(), ask).over, over);
    for (const [pick, h] of sizes.entries()) {
      const { record } = await mock().call("saveChoice", {
        ...input,
        ask,
        pick,
      });
      assert.equal(
        record.choice.blocks.find((b) => b.id === "photo").height,
        h,
      );
    }
  });
}
const design = { ...sample().design, attachmentId: "1" },
  rules = sample().rules;
async function setup() {
  const m = mock();
  await m.ticket("saveDesign", { rev: 0, design, rules });
  return m;
}
test("concurrent authors see one winner", async () => {
  const { ticket } = await setup();
  const results = await Promise.all(
    ["a", "b"].map((u) => ticket("saveChoice", { ...input, rev: 1 }, u)),
  );
  assert.equal(results.filter((x) => x.conflict).length, 1);
  assert.deepEqual(results[0].record, results[1].record);
});
for (const change of ["file", "line", "limit"])
  test("stale after " + change, async () => {
    const { ticket } = await setup();
    await ticket("saveChoice", { ...input, rev: 1 });
    const p = structuredClone({ design, rules, rev: 2 });
    if (change === "file") p.design.attachmentId = "2";
    if (change === "line") {
      p.design.blocks[0].height++;
      p.design.blocks[1].height--;
    }
    if (change === "limit") p.rules.firstScreen.limit = 600;
    const { record } = await ticket("saveDesign", p);
    assert.ok(record.choice.designRev < record.design.rev);
    await assert.rejects(ticket("saveChoice", { ...input, rev: 3 }), /changed/);
  });
test("reject fabricated choices", async () => {
  for (const patch of [
    { pick: 4 },
    { pick: "as-asked" },
    { ask: { pictureHeight: -1 } },
    { ask: { pictureHeight: 50000 } },
    { ask: { ...input.ask, offer: { ...offer, color: "#ffffff" } } },
  ])
    await assert.rejects(mock().call("saveChoice", { ...input, ...patch }));
});
test("access precedes every read", async () => {
  const { ticket, jira, access } = await setup();
  access.comment = false;
  assert.equal((await ticket("open")).comment, false);
  await assert.rejects(ticket("saveChoice", { ...input, rev: 1 }));
  jira.open = () => {
    throw Error("denied");
  };
  for (const op of ["open", "pictures", "picture"])
    await assert.rejects(ticket(op, { id: "1" }), /denied/);
});
test("file ownership, size and type", async () => {
  const { ticket } = mock();
  for (const id of ["3", "4", "5", "6", "7"])
    await assert.rejects(ticket("picture", { id }));
  assert.equal(await ticket("picture", { id: "2" }), "2");
});
test("literal text and separate samples", async () => {
  const { call } = mock();
  const { record } = await call("saveChoice", input);
  assert.equal(record.choice.why, "<script>");
  assert.equal(record.choice.ask.offer.text, "<script>");
  assert.equal((await call("open", {}, "b")).record.choice, null);
});
test("retry transient failures, preserve authentication", async () => {
  let n = 0;
  const busy = { status: 429, headers: new Headers({ "Retry-After": "10" }) },
    sleep = async (ms) => assert.equal(ms, 5000);
  await request(() => (++n < 3 ? busy : { ok: true }), sleep);
  assert.equal(n, 3);
  await assert.rejects(
    request(() => busy, sleep),
    /busy/,
  );
  await assert.rejects(
    request(() => {
      throw Object.assign(Error(), { name: "NEEDS_AUTHENTICATION_ERR" });
    }),
    { name: "NEEDS_AUTHENTICATION_ERR" },
  );
});

test("edit and undo authority is checked on every write", async () => {
  const { ticket, access, map } = await setup();
  await ticket("saveChoice", { ...input, rev: 1 }, "owner");
  access.edit = false;
  await assert.rejects(
    ticket("saveDesign", { rev: 2, design, rules }),
    /denied/,
  );
  await assert.rejects(ticket("undoChoice", { rev: 2 }, "other"), /denied/);
  const { record } = await ticket("undoChoice", { rev: 2 }, "owner");
  assert.equal(record.choice, null);
  assert.equal(map.get("ticket:12").history.length, 1);
  assert.equal(record.history, undefined);
});
test("removed screenshot blocks a new choice", async () => {
  const { ticket, access } = await setup();
  access.files = [];
  assert.equal((await ticket("open")).missing, true);
  await assert.rejects(ticket("saveChoice", { ...input, rev: 1 }), /changed/);
});
test("abandoned claim allows a retry after thirty seconds", async () => {
  const { ticket, map } = await setup();
  map.set("claim:ticket:12:2", { at: Date.now() - 31000 });
  assert.equal(
    (await ticket("saveChoice", { ...input, rev: 1 })).record.rev,
    2,
  );
});
test("reject corrupt sections and invalid thresholds", async () => {
  for (const patch of [
    { keyId: "photo" },
    { height: 900 },
    { blocks: [...design.blocks, design.blocks[0]] },
  ]) {
    await assert.rejects(
      mock().ticket("saveDesign", {
        rev: 0,
        design: { ...design, ...patch },
        rules,
      }),
      /invalid/,
    );
  }
  await assert.rejects(
    mock().ticket("saveDesign", {
      rev: 0,
      design,
      rules: { ...rules, readable: { min: 1, why: "low" } },
    }),
    /invalid/,
  );
});
test("saving the same design preserves an approved choice", async () => {
  const { ticket } = await setup();
  await ticket("saveChoice", { ...input, rev: 1 });
  const { record } = await ticket("saveDesign", { rev: 2, design, rules });
  assert.equal(record.rev, 2);
  assert.equal(record.design.rev, record.choice.designRev);
});
test("a corrected offer rule invalidates the old choice", async () => {
  const { ticket } = await setup();
  await ticket("saveChoice", { ...input, rev: 1 });
  const { record } = await ticket("saveDesign", {
    rev: 2,
    design,
    rules: { ...rules, readable: { ...rules.readable, min: 7 } },
  });
  assert.ok(record.design.rev > record.choice.designRev);
});
test("malformed requests never acquire a claim", async () => {
  const { map, call } = mock();
  for (const patch of [
    { rev: null },
    { ask: { ...input.ask, offer: false } },
    { ask: { ...input.ask, offer: { ...offer, text: "   " } } },
  ])
    await assert.rejects(call("saveChoice", { ...input, ...patch }), /invalid/);
  assert.equal(map.size, 0);
});
test("oversized text is bounded before saving", async () => {
  const { call } = mock();
  const { record } = await call("saveChoice", {
    ...input,
    why: "x".repeat(300),
    ask: { ...input.ask, offer: { ...offer, text: "a".repeat(55) } },
  });
  assert.equal(record.choice.why.length, 200);
  assert.equal(record.choice.ask.offer.text.length, 40);
});
