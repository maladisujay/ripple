// Works out what a requested change does to a phone screen, and which versions
// of it would still keep the team's rules. Plain arithmetic, no AI.
//
// A screen is a list of blocks from top to bottom. Each block is one horizontal
// slice of an ordinary screenshot, so this works for any design tool.
//   block: { id, name, height, min? }
//   offer: { id, name, height, after }          a block the person wants to add
//   rule:  { type: 'first-screen', block, limit, why }

export function place(blocks) {
  let y = 0;
  return blocks.map((b) => ({ ...b, top: y, bottom: (y += b.height) }));
}

export function insertAfter(blocks, block, afterId) {
  const at = blocks.findIndex((b) => b.id === afterId);
  if (at < 0) throw new Error(`No block called ${afterId}`);
  return [...blocks.slice(0, at + 1), block, ...blocks.slice(at + 1)];
}

export function resize(blocks, id, height) {
  return blocks.map((b) => (b.id === id ? { ...b, height } : b));
}

export function move(blocks, id, afterId) {
  const block = blocks.find((b) => b.id === id);
  return insertAfter(
    blocks.filter((b) => b.id !== id),
    block,
    afterId,
  );
}

// How far a block's bottom edge passes the limit. 0 or less means it fits.
export function overBy(blocks, rule) {
  const b = place(blocks).find((x) => x.id === rule.block);
  return b ? b.bottom - rule.limit : Infinity;
}

export function apply(original, ask) {
  let blocks = original;
  if (ask.resize) blocks = resize(blocks, ask.resize.id, ask.resize.height);
  if (ask.add) blocks = insertAfter(blocks, ask.add, ask.add.after);
  return blocks;
}

// Tries every mix of three compromises (smaller, moved up, extra block lower)
// and keeps the ones that pass, fewest concessions first.
export function options(original, ask, rule) {
  if (overBy(apply(original, ask), rule) <= 0) return [];
  const target = ask.resize || null;
  const flexible = target && original.find((b) => b.id === target.id);
  const found = [];
  const places = ask.add ? ["asked", "below"] : ["none"];
  for (const keyBlockMoves of [false, true]) {
    if (keyBlockMoves && original[0].id === rule.block) continue; // already at the top
    for (const spot of places) {
      let blocks = target
        ? resize(original, target.id, target.height)
        : original;
      if (keyBlockMoves) blocks = move(blocks, rule.block, original[0].id);
      if (spot === "asked")
        blocks = insertAfter(blocks, ask.add, ask.add.after);
      if (spot === "below") blocks = insertAfter(blocks, ask.add, rule.block);
      const gives = [];
      const over = overBy(blocks, rule);
      if (over > 0) {
        if (!flexible) continue;
        const height = target.height - over;
        if (height < (flexible.min ?? flexible.height * 0.6)) continue;
        blocks = resize(blocks, target.id, height);
        gives.push({
          kind: "smaller",
          id: target.id,
          from: target.height,
          to: height,
        });
      }
      if (keyBlockMoves) gives.push({ kind: "moved-up", id: rule.block });
      if (spot === "below") gives.push({ kind: "lower", id: ask.add.id });
      if (overBy(blocks, rule) > 0) continue;
      found.push({ blocks, gives });
    }
  }
  // Drop a version if another gives up only some of the same things.
  const kinds = (o) => o.gives.map((g) => g.kind + g.id);
  return found
    .filter(
      (o) =>
        !found.some(
          (p) =>
            p !== o &&
            p.gives.length < o.gives.length &&
            kinds(p).every((k) => kinds(o).includes(k)) &&
            !(
              o.gives.find((g) => g.kind === "smaller") &&
              p.gives.find((g) => g.kind === "smaller") &&
              o.gives.find((g) => g.kind === "smaller").to >
                p.gives.find((g) => g.kind === "smaller").to
            ),
        ),
    )
    .sort((a, b) => a.gives.length - b.gives.length);
}

// WCAG 2.2 contrast ratio between two #rrggbb colours.
export function contrast(a, b) {
  const lum = (hex) => {
    const c = [1, 3, 5]
      .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
      .map((v) => (v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
    return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  };
  const [hi, lo] = [lum(a), lum(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

// Dark or white text, whichever is easier to read. One of them always reaches 4.5.
export function readableText(background) {
  return contrast(background, "#ffffff") >= 4.5 ? "#ffffff" : "#000000";
}

// Suggests where one section ends and the next begins, from the pixels alone.
// data is RGBA, scale is image pixels per screen pixel.
export function findCuts(data, width, height, scale) {
  const step = Math.max(1, Math.round(width / 130));
  const cols = Math.floor(width / step);
  const at = (x, y, c) => data[(y * width + x * step) * 4 + c];
  const diff = (x1, y1, x2, y2) =>
    Math.abs(at(x1, y1, 0) - at(x2, y2, 0)) +
    Math.abs(at(x1, y1, 1) - at(x2, y2, 1)) +
    Math.abs(at(x1, y1, 2) - at(x2, y2, 2));
  const flat = [];
  const edges = [];
  for (let y = 0; y < height; y++) {
    let same = 0;
    let jump = 0;
    for (let x = 0; x < cols; x++) {
      if (diff(x, y, 0, y) < 12) same++;
      if (y && diff(x, y, x, y - 1) > 24) jump++;
    }
    flat.push(same / cols > 0.985);
    if (jump / cols > 0.7) edges.push(y);
  }
  const cuts = edges.map((y) => ({ y, strong: true }));
  let start = -1;
  for (let y = 0; y <= height; y++) {
    if (flat[y] && start < 0) start = y;
    if ((!flat[y] || y === height) && start >= 0) {
      const run = y - start;
      if (run >= 14 * scale && start > 0 && y < height)
        cuts.push({ y: Math.round((start + y) / 2), strong: false });
      start = -1;
    }
  }
  cuts.sort((a, b) => a.y - b.y);
  const kept = [];
  for (const c of cuts) {
    const last = kept[kept.length - 1];
    if (last && c.y - last.y < 28 * scale) {
      if (c.strong && !last.strong) kept[kept.length - 1] = c;
    } else if (c.y > 20 * scale && c.y < height - 12 * scale) kept.push(c);
  }
  return kept.map((c) => Math.round(c.y / scale));
}
