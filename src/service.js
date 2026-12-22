import { compare } from "./details.js";
import { sample, plan, palettes } from "./model.js";
export const pause = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
export const check = (ok, message = "invalid") => {
  if (!ok) throw Error(message);
};
const number = (x, a, b) => Number.isInteger(x) && x >= a && x <= b;
const clean = (x, n = 200) =>
  typeof x === "string" ? x.trim().slice(0, n) : "";
export const valid = (f) =>
  f &&
  ["image/png", "image/jpeg"].includes(f.mimeType) &&
  number(f.size, 1, 3000000);
export async function request(send, sleep = pause) {
  for (let i = 0; i < 3; i++) {
    const r = await send();
    if (r.ok) return r;
    check(r.status === 429 || r.status >= 500, "denied");
    if (i < 2)
      await sleep(
        Math.min(
          5000,
          Number(r.headers.get("Retry-After")) * 1000 || 500 * (i + 1),
        ),
      );
  }
  throw Error("busy");
}
// Compare content only. Storage may return object keys in a different order.
function designSignature({ design: d, rules: r }) {
  if (!d) return null;
  return JSON.stringify([
    d.attachmentId,
    d.keyId,
    d.pictureId,
    d.height,
    d.blocks.map((b) => [b.id, b.name, b.height, b.min]),
    r.firstScreen.limit,
    r.firstScreen.why,
    r.readable.min,
    r.readable.why,
  ]);
}
function designFrom(p, file, rev, author) {
  const { blocks, keyId, pictureId, height, attachmentId } = p.design || {};
  check(
    number(height, 80, 16000) &&
      Array.isArray(blocks) &&
      number(blocks.length, 2, 32),
  );
  const ids = new Set(),
    rows = blocks.map((b) => {
      check(
        b &&
          typeof b.id === "string" &&
          /^[a-z][a-z0-9]{0,20}$/.test(b.id) &&
          b.id !== "offer" &&
          !ids.has(b.id) &&
          number(b.height, 4, height) &&
          clean(b.name, 48),
      );
      ids.add(b.id);
      const row = { name: clean(b.name, 48), id: b.id, height: b.height };
      if (b.id === pictureId) {
        row.min = b.min ?? Math.round(0.6 * b.height);
        check(number(row.min, 1, b.height));
      }
      return row;
    });
  check(
    rows.reduce((s, b) => s + b.height, 0) === height &&
      ids.has(keyId) &&
      ids.has(pictureId) &&
      keyId !== pictureId,
  );
  const { firstScreen: f, readable: r } = p.rules || {};
  check(
    number(f?.limit, 80, 2000) &&
      r?.min >= 4.5 &&
      r.min <= 21 &&
      typeof r.min === "number" &&
      clean(f.why) &&
      clean(r.why),
  );
  return {
    design: {
      ...author,
      rev,
      width: 390,
      height,
      attachmentId,
      fileName: clean(file.filename, 120),
      blocks: rows,
      keyId,
      pictureId,
    },
    rules: {
      firstScreen: { limit: f.limit, why: clean(f.why) },
      readable: { min: r.min, why: clean(r.why) },
    },
  };
}
function choose(r, p, author) {
  const { design: d, rules } = r,
    { pictureHeight, offer: o } = p.ask || {},
    pic = d.blocks.find((b) => b.id === d.pictureId);
  check(p.designRev === d.rev, "changed");
  check(number(pictureHeight, pic.min, Math.max(1000, pic.height * 2)));
  const ask = { pictureHeight, offer: null };
  if (o !== null && o !== undefined) {
    check(typeof o === "object" && !Array.isArray(o));
    check(
      clean(o.text, 40) &&
        o.height === (d.attachmentId === "event" ? 48 : 72) &&
        palettes.some(([fg, bg]) => o.color === fg && o.background === bg),
    );
    ask.offer = {
      height: o.height,
      text: clean(o.text, 40),
      color: o.color,
      background: o.background,
    };
  }
  const { blocks, over, versions, ratio } = plan(r, ask),
    pick = p.pick;
  check(
    ratio >= rules.readable.min &&
      (pick === "talk" ||
        (pick === "as-asked" && over <= 0) ||
        number(pick, 0, versions.length - 1)),
  );
  return {
    ...author,
    ask,
    pick,
    why: clean(p.why),
    designRev: d.rev,
    ...(versions[pick] || { blocks, gives: [] }),
  };
}
export async function service(
  { store, jira, user, issue, sleep = pause, preview = false },
  op,
  p = {},
) {
  check(user, "denied");
  const mode = p.sample === "event" ? "event" : "trip";
  const key = issue ? "ticket:" + issue : "sample:" + user + ":" + mode;
  const { files, edit, comment, summary, by } = issue
    ? await jira.open(issue)
    : { files: [], edit: true, comment: true, by: "Dana" };
  const file = (id) => {
    const f = files.find((x) => x.id === id);
    check(valid(f), "picture");
    return f;
  };
  if (op === "pictures")
    return files
      .filter((f) => ["image/png", "image/jpeg"].includes(f.mimeType))
      .sort((a, b) => Date.parse(b.created) - Date.parse(a.created))
      .map(({ filename, id, size }) => ({ filename, id, size }));
  if (op === "picture") return jira.picture(file(p.id));
  const read = async () =>
    (await store.get(key)) ??
    (issue ? { rev: 0, history: [], choice: null } : sample(mode));
  const r = await read(),
    author = { by: clean(by, 80) || user, owner: user, at: Date.now() };
  const view = (record, conflict = false) => ({
    record: {
      rev: record.rev,
      design: record.design,
      rules: record.rules,
      choice: record.choice,
      details: record.details,
    },
    summary,
    edit,
    comment,
    conflict,
    undo: edit || record.choice?.owner === user,
    missing: !!(
      issue &&
      record.design &&
      !files.some((f) => f.id === record.design.attachmentId)
    ),
  });
  if (op === "open") return view(r);
  check(number(p.rev, 0, Number.MAX_SAFE_INTEGER));
  if (r.rev !== p.rev) return view(r, true);
  const next = { ...r, rev: r.rev + 1 };
  if (op === "resetSample") {
    check(!issue);
    delete next.details;
    Object.assign(next, sample(mode), { rev: r.rev + 1 });
  } else if (op === "saveDetails") {
    check(comment, "denied");
    check(
      r.design && !view(r).missing && p.designRev === r.design.rev,
      "changed",
    );
    const result = compare(p.kind, p.values);
    check(
      result &&
        !result.errors.length &&
        Object.hasOwn({ venue: true, offer: true }, p.kind),
    );
    const previous = r.details?.[p.kind];
    check(!previous || edit || previous.owner === user, "denied");
    next.details = {
      ...r.details,
      [p.kind]: { ...author, values: result.values, designRev: r.design.rev },
    };
  } else if (op === "saveDesign") {
    check(edit, "denied");
    const f = issue
      ? file(p.design?.attachmentId)
      : { filename: r.design?.fileName || "Local preview" };
    check(issue || p.design?.attachmentId === (preview ? "local" : mode));
    Object.assign(next, designFrom(p, f, (r.design?.rev || 0) + 1, author));
    if (designSignature(r) === designSignature(next)) return view(r);
  } else {
    check(r.design && !view(r).missing, "changed");
    if (op === "saveChoice") {
      check(comment, "denied");
      next.choice = choose(r, p, author);
    } else {
      check(op === "undoChoice" && view(r).undo, "denied");
      next.choice = null;
    }
    if (r.choice) next.history = [r.choice, ...r.history].slice(0, 20);
  }
  while (
    new TextEncoder().encode(JSON.stringify(next)).length > 235000 &&
    next.history.length
  )
    next.history.pop();
  // A timed-out writer and its contenders all advance to the same recovery key.
  let claim = "claim:" + key + ":" + next.rev;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      await store.set(
        claim,
        { at: Date.now() },
        { keyPolicy: "FAIL_IF_EXISTS", ttl: { value: 1, unit: "HOURS" } },
      );
    } catch (e) {
      if (e.name === "NEEDS_AUTHENTICATION_ERR") throw e;
      const lock = await store.get(claim);
      if (!lock) throw e;
      if (Date.now() - lock.at > 30000) {
        claim += ":retry";
        continue;
      }
      for (let i = 0; i < 8; i++) {
        const latest = await read();
        if (latest.rev !== r.rev) return view(latest, true);
        await sleep(150);
      }
      throw Error("busy");
    }
    const latest = await read();
    if (latest.rev !== r.rev) return view(latest, true);
    await store.set(key, next);
    return view(next);
  }
  throw Error("busy");
}
