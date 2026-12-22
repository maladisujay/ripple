import test from "node:test";
import assert from "node:assert/strict";
import {
  apply,
  overBy,
  options,
  contrast,
  readableText,
  place,
} from "./engine.js";

const trip = [
  { id: "nav", height: 64 },
  { id: "photo", height: 300, min: 180 },
  { id: "copy", height: 172 },
  { id: "book", height: 80 },
  { id: "more", height: 260 },
];
const offer = { id: "offer", height: 72, after: "nav" };
const rule = { type: "first-screen", block: "book", limit: 640 };
const both = { resize: { id: "photo", height: 380 }, add: offer };

test("the original fits and the full request does not", () => {
  assert.equal(overBy(trip, rule), 616 - 640);
  assert.equal(overBy(apply(trip, both), rule), 768 - 640);
});

test("every suggested version really passes the rule", () => {
  const found = options(trip, both, rule);
  assert.ok(found.length >= 2);
  for (const o of found) assert.ok(overBy(o.blocks, rule) <= 0);
});

test("the simplest versions come first and give up one thing", () => {
  const found = options(trip, both, rule);
  assert.deepEqual(found[0].gives, [
    { kind: "smaller", id: "photo", from: 380, to: 252 },
  ]);
  assert.deepEqual(found[1].gives, [{ kind: "moved-up", id: "book" }]);
});

test("no argument is invented when the request already fits", () => {
  assert.deepEqual(options(trip, both, { ...rule, limit: 800 }), []);
});

test("a smaller phone makes an earlier choice out of date", () => {
  const chosen = options(trip, both, rule)[0].blocks;
  assert.equal(overBy(chosen, { ...rule, limit: 600 }), 40);
});

test("a different design gives a different answer", () => {
  const event = [
    { id: "nav", height: 56 },
    { id: "sponsors", height: 64 },
    { id: "poster", height: 260, min: 160 },
    { id: "copy", height: 160 },
    { id: "register", height: 72 },
  ];
  const r = { type: "first-screen", block: "register", limit: 640 };
  const ask = {
    resize: { id: "poster", height: 260 },
    add: { id: "offer", height: 48, after: "nav" },
  };
  assert.equal(overBy(apply(event, ask), r), 20);
  assert.equal(options(event, ask, r)[0].gives[0].to, 240);
});

test("nothing is offered when no version can work", () => {
  const tight = { ...rule, limit: 120 };
  assert.deepEqual(options(trip, both, tight), []);
});

test("all heights and limits: suggestions never break the rule", () => {
  let n = 0;
  for (let photo = 180; photo <= 520; photo += 20)
    for (let limit = 420; limit <= 860; limit += 20)
      for (const add of [null, offer]) {
        const ask = {
          resize: { id: "photo", height: photo },
          ...(add ? { add } : {}),
        };
        for (const o of options(trip, ask, { ...rule, limit })) {
          assert.ok(overBy(o.blocks, { ...rule, limit }) <= 0);
          n++;
        }
      }
  assert.ok(n > 100, `checked ${n}`);
});

test("contrast matches the published reference values", () => {
  assert.equal(contrast("#000000", "#ffffff").toFixed(2), "21.00");
  assert.equal(contrast("#777777", "#ffffff").toFixed(2), "4.48");
  assert.ok(contrast("#ffffff", "#ffd23f") < 2);
});

test("blocks stay in order without gaps", () => {
  const p = place(apply(trip, both));
  for (let i = 1; i < p.length; i++) assert.equal(p[i].top, p[i - 1].bottom);
});

test("a key button that is already the first section never crashes", () => {
  const sticky = [
    { id: "book", height: 80 },
    { id: "photo", height: 300 },
    { id: "copy", height: 172 },
  ];
  const tooTall = { type: "first-screen", block: "book", limit: 60 };
  assert.deepEqual(
    options(sticky, { resize: { id: "photo", height: 380 } }, tooTall),
    [],
  );
});

test("5,000 made-up designs: suggestions keep the rule, lose nothing and differ from each other", () => {
  let seed = 7;
  const pick = (a, b) => {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return a + Math.floor((seed / 2147483648) * (b - a + 1));
  };
  let checked = 0;
  for (let t = 0; t < 5000; t++) {
    const blocks = Array.from({ length: pick(3, 9) }, (_, i) => ({
      id: "b" + i,
      height: pick(24, 420),
    }));
    const key = pick(0, blocks.length - 1),
      photo = (key + pick(1, blocks.length - 1)) % blocks.length;
    const ask = {
      resize: {
        id: "b" + photo,
        height: Math.round((blocks[photo].height * pick(80, 170)) / 100),
      },
    };
    if (pick(0, 1))
      ask.add = {
        id: "offer",
        height: pick(32, 120),
        after: "b" + pick(0, blocks.length - 1),
      };
    const r = { type: "first-screen", block: "b" + key, limit: pick(300, 900) },
      wanted = apply(blocks, ask);
    const found = options(blocks, ask, r);
    if (overBy(wanted, r) <= 0) {
      assert.deepEqual(found, []);
      continue;
    }
    const shapes = found.map((o) =>
      o.blocks.map((b) => b.id + ":" + b.height).join(),
    );
    assert.equal(new Set(shapes).size, shapes.length);
    for (const o of found) {
      assert.ok(overBy(o.blocks, r) <= 0);
      assert.ok(o.gives.length > 0);
      assert.deepEqual(
        o.blocks.map((b) => b.id).sort(),
        wanted.map((b) => b.id).sort(),
      );
      checked++;
    }
  }
  assert.ok(checked > 500, `checked ${checked}`);
});

test("there is always a readable text colour", () => {
  for (let r = 0; r < 256; r += 15)
    for (let g = 0; g < 256; g += 15)
      for (let b = 0; b < 256; b += 15) {
        const bg =
          "#" + [r, g, b].map((v) => v.toString(16).padStart(2, "0")).join("");
        assert.ok(contrast(bg, readableText(bg)) >= 4.5, bg);
      }
});
