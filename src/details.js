// Compare entered values, never infer terms from screenshot pixels.
export const fields = {
  venue: ["Event page", "Guest pass", "Reminder"],
  offer: ["List price ($)", "Discount (%)", "Checkout ($)"],
};
export const examples = {
  venue: ["Hall A", "Hall A", "Hall A"],
  offer: ["120", "20", "96"],
};
export function compare(kind, values) {
  if (
    typeof kind !== "string" ||
    !Object.hasOwn(fields, kind) ||
    !Array.isArray(values) ||
    values.length !== 3 ||
    !values.every((v) => typeof v === "string" && v.trim() && v.length <= 36)
  )
    return null;
  const v = values.map((x) => x.trim());
  if (kind === "venue") {
    const same = (x) => x.toLowerCase().replace(/\s+/g, " ");
    const errors = [1, 2].filter((i) => same(v[i]) !== same(v[0]));
    return {
      values: v,
      errors,
      fix: v.map(() => v[0]),
      message: errors.length
        ? errors.map((i) => fields.venue[i]).join(" and ") +
          " still show" +
          (errors.length === 1 ? "s" : "") +
          " a different venue."
        : "All three directions match.",
      target: v[0],
    };
  }
  if (
    !/^\d{1,6}(\.\d{1,2})?$/.test(v[0]) ||
    !/^\d{1,6}(\.\d{1,2})?$/.test(v[2]) ||
    !/^\d{1,2}$/.test(v[1]) ||
    Number(v[0]) <= 0
  )
    return null;
  const cents = (x) => Math.round(Number(x) * 100);
  const expected = Math.round((cents(v[0]) * (100 - Number(v[1]))) / 100),
    gap = cents(v[2]) - expected;
  const target = (expected / 100).toFixed(2);
  return {
    values: v,
    errors: gap ? [2] : [],
    fix: [v[0], v[1], target],
    target: "$" + target,
    message: gap
      ? "Checkout is $" +
        (Math.abs(gap) / 100).toFixed(2) +
        (gap > 0 ? " too high." : " too low.")
      : "Checkout matches the advertised discount.",
  };
}
