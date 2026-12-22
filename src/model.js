import { apply, options, overBy, contrast } from "./engine.js";
export const palettes = [
  ["#172b4d", "#ffd23f"],
  ["#ffffff", "#ffd23f"],
  ["#ffffff", "#0f5c4a"],
];
export const defaults = {
  firstScreen: { limit: 640, why: "Most people decide before they scroll." },
  readable: { min: 4.5, why: "Everyone should be able to read the offer." },
};
export function sample(id = "trip") {
  const event = id === "event";
  const blocks = (
    event
      ? [
          ["nav", "Menu", 56],
          ["sponsors", "Sponsors", 64],
          ["poster", "Poster", 260],
          ["copy", "Text", 160],
          ["register", "Save my seat", 72],
          ["more", "Details", 264],
        ]
      : [
          ["nav", "Menu", 64],
          ["photo", "Photo", 300],
          ["copy", "Text", 172],
          ["book", "Book this trip", 80],
          ["more", "What’s included", 260],
        ]
  ).map(([id, name, height]) => ({
    id,
    name,
    height,
    ...(["poster", "photo"].includes(id) ? { min: height * 0.6 } : {}),
  }));
  return {
    rev: 0,
    design: {
      rev: 1,
      attachmentId: id,
      fileName: event ? "Campus Design Day" : "Saltline Trips",
      width: 390,
      height: 876,
      blocks,
      keyId: event ? "register" : "book",
      pictureId: event ? "poster" : "photo",
      by: "Priya",
      at: Date.now(),
    },
    rules: defaults,
    choice: null,
    history: [],
  };
}
// Only a picture preceding the protected button can affect its position.
export function fitHeight(blocks, design, limit) {
  const p = blocks.findIndex((b) => b.id === design.pictureId);
  const k = blocks.findIndex((b) => b.id === design.keyId);
  if (p < 0 || k <= p) return null;
  const base = design.blocks.find((b) => b.id === design.pictureId);
  const height =
    blocks[p].height - overBy(blocks, { limit, block: design.keyId });
  return height >= base.min && height <= Math.max(1000, base.height * 2)
    ? height
    : null;
}
export function plan({ design: d, rules }, { pictureHeight, offer }) {
  const rule = { ...rules.firstScreen, block: d.keyId },
    ask = {
      resize: { id: d.pictureId, height: pictureHeight },
      ...(offer
        ? {
            add: {
              ...offer,
              id: "offer",
              name: "Offer",
              after: d.blocks[0].id,
            },
          }
        : {}),
    };
  const blocks = apply(d.blocks, ask);
  return {
    blocks,
    over: overBy(blocks, rule),
    versions: options(d.blocks, ask, rule).slice(0, 3),
    ratio: offer ? contrast(offer.background, offer.color) : 21,
  };
}
