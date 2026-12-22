import { useState, useMemo } from "react";
import { findCuts, place } from "../src/engine";
import { defaults } from "../src/model";
import { Slice, drag } from "./phone";
function detect(img, height) {
  const canvas = document.createElement("canvas");
  canvas.width = 390;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  ctx.drawImage(img, 0, 0, 390, height);
  return findCuts(
    ctx.getImageData(0, 0, 390, height).data,
    390,
    height,
    1,
  ).slice(0, 31);
}
export function Editor({
  img,
  file,
  old,
  rules = defaults,
  save,
  cancel,
  replace,
}) {
  const height = Math.round((img.height * 390) / img.width);
  const auto = useMemo(
    () =>
      old
        ? place(old.blocks)
            .slice(1)
            .map((b) => b.top)
        : detect(img, height),
    [img],
  );
  const [cuts, change] = useState(auto),
    [index, select] = useState(0);
  const [key, K] = useState(
      old ? old.blocks.findIndex((b) => b.id === old.keyId) : -1,
    ),
    [pic, P] = useState(
      old ? old.blocks.findIndex((b) => b.id === old.pictureId) : -1,
    );
  const [mode, M] = useState("button"),
    [names, N] = useState([
      old?.blocks[key]?.name || "Book this trip",
      old?.blocks[pic]?.name || "Photo",
    ]);
  const bounds = [0, ...cuts, height],
    rows = bounds
      .slice(1)
      .map((y, i) => ({
        top: bounds[i],
        height: y - bounds[i],
        id:
          old?.blocks.length === bounds.length - 1
            ? old.blocks[i].id
            : "part" + i,
        name:
          i === key
            ? names[0]
            : i === pic
              ? names[1]
              : (old?.blocks.length === bounds.length - 1 &&
                  ![old.keyId, old.pictureId].includes(old.blocks[i].id) &&
                  old.blocks[i].name) ||
                "Section " + (i + 1),
      }));
  function replaceCuts(list, i) {
    change(list);
    select(Math.max(0, i));
    K(-1);
    P(-1);
    M("button");
  }
  function add() {
    const longest = rows.reduce((a, b) => (a.height > b.height ? a : b)),
      i = rows.indexOf(longest);
    replaceCuts(
      cuts.toSpliced(i, 0, longest.top + Math.floor(longest.height / 2)),
      i,
    );
  }
  function move(i, v) {
    select(i);
    change(
      cuts.with(i, Math.max(bounds[i] + 4, Math.min(bounds[i + 2] - 4, v))),
    );
  }
  function submit(e) {
    e.preventDefault();
    const f = new FormData(e.target);
    rows[pic].min = +f.get("min");
    save({
      design: {
        blocks: rows,
        keyId: rows[key].id,
        pictureId: rows[pic].id,
        height,
        attachmentId: file.id,
      },
      rules: {
        firstScreen: { limit: +f.get("limit"), why: f.get("why") },
        readable: { min: +f.get("contrast"), why: f.get("read") },
      },
    });
  }
  return (
    <main>
      <div className="stage editor">
        <div className="paper">
          {rows.map((b, i) => (
            <button
              key={i}
              className="part"
              style={{ height: (b.height / 390) * 100 + "cqw" }}
              aria-label={"Section " + (i + 1)}
              onClick={() => {
                if (mode === "button") {
                  K(i);
                  M("picture");
                } else P(i);
              }}
            >
              <Slice img={img} b={b} />
              {(i === key || i === pic) && (
                <b>{i === key ? "Button" : "Picture"}</b>
              )}
            </button>
          ))}
          {cuts.map((v, i) => (
            <button
              key={i}
              className={
                "cut " +
                (i % 2 ? "right " : "") +
                (index === i ? "selected" : "")
              }
              style={{ top: (v / 390) * 100 + "cqw" }}
              aria-label={"Line " + (i + 1)}
              onClick={() => select(i)}
              onFocus={() => select(i)}
              {...drag(v, (x) => move(i, x))}
            >
              {i + 1}
            </button>
          ))}
        </div>
      </div>
      <form onSubmit={submit}>
        <h1>Set up your design</h1>
        <p>{file.filename}</p>
        {!auto.length && (
          <p>I couldn’t find the sections. Draw the lines yourself.</p>
        )}
        <h3>1. Check the sections</h3>
        <p>
          Drag a numbered line or use the arrow keys. Add a line to split the
          tallest section.
        </p>
        <div className="wrap">
          <button
            type="button"
            disabled={cuts.length >= 31 || rows.every((b) => b.height < 8)}
            onClick={add}
          >
            Add line
          </button>
          <button
            type="button"
            disabled={!cuts.length}
            onClick={() => replaceCuts(cuts.toSpliced(index, 1), index - 1)}
          >
            Remove line {cuts.length ? index + 1 : ""}
          </button>
        </div>
        <h3>2. Tap the button, then the picture</h3>
        {["button", "picture"].map((x, i) => (
          <div key={i} className="row">
            <button
              type="button"
              aria-pressed={mode === x}
              onClick={() => M(x)}
            >
              Pick {x} {[key, pic][i] >= 0 && "✓"}
            </button>
            <input
              required
              aria-label={x + " name"}
              maxLength={48}
              value={names[i]}
              onChange={(e) => N(names.with(i, e.target.value))}
            />
          </div>
        ))}
        {pic >= 0 && (
          <label>
            Minimum picture height (px)
            <input
              name="min"
              key={pic + "-" + rows[pic].height}
              required
              type="number"
              min="1"
              max={rows[pic].height}
              defaultValue={
                old?.blocks[pic]?.height === rows[pic].height
                  ? (old.blocks[pic].min ?? Math.round(0.6 * rows[pic].height))
                  : Math.round(0.6 * rows[pic].height)
              }
            />
          </label>
        )}
        <h3>3. Set the rules</h3>
        <label>
          First screen height (px)
          <input
            type="number"
            required
            min="80"
            max="2000"
            name="limit"
            defaultValue={rules.firstScreen.limit}
          />
        </label>
        <label>
          Why keep the button visible?
          <input
            required
            name="why"
            maxLength="200"
            defaultValue={rules.firstScreen.why}
          />
        </label>
        <label>
          Minimum offer contrast (to 1)
          <input
            required
            type="number"
            min="4.5"
            max="21"
            step="0.1"
            name="contrast"
            defaultValue={rules.readable.min}
          />
        </label>
        <label>
          Why keep the offer readable?
          <input
            required
            name="read"
            maxLength="200"
            defaultValue={rules.readable.why}
          />
        </label>
        {key === pic && pic >= 0 && <p>Pick two different sections.</p>}
        <button
          disabled={pic < 0 || key < 0 || pic === key}
          className="primary"
        >
          Save design
        </button>
        <div className="wrap">
          {replace && (
            <button type="button" onClick={replace}>
              Choose another
            </button>
          )}
          <button type="button" onClick={cancel}>
            Cancel
          </button>
        </div>
      </form>
    </main>
  );
}
