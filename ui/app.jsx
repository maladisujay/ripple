import { contrast } from "../src/engine";
import { Choices, Note } from "./choice";
import "./samples";
import "./inter.css";
import "./main.css";
import { useState } from "react";
import { Phone } from "./phone";
import { plan, palettes, fitHeight } from "../src/model";
export async function decode(data) {
  const bytes = Uint8Array.from(atob(data.split(",").pop()), (c) =>
    c.charCodeAt(0),
  );
  return createImageBitmap(new Blob([bytes]));
}
export function Workspace({
  r,
  img,
  home,
  reset,
  save,
  edit,
  undo,
  summary,
  canSave = true,
  openCheck,
}) {
  const { design: d, rules, choice: c } = r,
    id = d.attachmentId,
    event = id === "event";
  const pic = d.blocks.find((b) => b.id === d.pictureId),
    key = d.blocks.find((b) => b.id === d.keyId);
  const [h, height] = useState(pic.height),
    [on, toggle] = useState(false),
    [text, type] = useState(
      event ? "Early bird tickets" : "Save 20% this summer",
    ),
    [palette, color] = useState(0),
    [why, reason] = useState("");
  const [fg, bg] = palettes[palette],
    ask = {
      pictureHeight: h,
      offer: on
        ? { text, height: event ? 48 : 72, color: fg, background: bg }
        : null,
    };
  const { blocks, over, versions, ratio } = plan(r, ask),
    limit = rules.firstScreen.limit,
    bad = ratio < rules.readable.min;
  const set = (v) =>
    height(Math.min(Math.max(1000, pic.height * 2), Math.max(pic.min, v)));
  const phone = { img, d, limit };
  const maxHeight = Math.max(1000, pic.height * 2);
  const total = limit + over;
  const fit = fitHeight(blocks, d, limit);
  const [preview, show] = useState(null);
  const alternative = bad ? null : versions[preview];
  const contrastFix = palettes.findIndex(
    ([color, bg]) => contrast(color, bg) >= rules.readable.min,
  );
  return (
    <>
      <header>
        <b>
          <i /> Ripple
        </b>
        <div>
          {home && <button onClick={home}>Designs</button>}
          {reset && (
            <>
              <select
                aria-label="Sample design"
                value={id}
                onChange={(e) => reset(e.target.value)}
              >
                <option value="trip">Saltline Trips</option>
                <option value="event">Campus Design Day</option>
              </select>
              <button onClick={() => reset(id)}>
                <span aria-hidden="true">↺ </span>Start over
              </button>
            </>
          )}
          {openCheck && (
            <button onClick={() => openCheck(event ? "venue" : "offer")}>
              Check details
            </button>
          )}
          {edit && <button onClick={edit}>Edit design</button>}
        </div>
      </header>
      {c ? (
        <Note phone={phone} rules={rules} c={c} undo={undo} />
      ) : (
        <main>
          <div className="stage workspace-stage">
            <div className="stage-title">
              <b>
                {alternative
                  ? "Preview · Version " + (preview + 1)
                  : "Live preview"}
              </b>
              <span>390 × {limit} px</span>
            </div>
            {alternative ? (
              <Phone {...phone} blocks={alternative.blocks} preview />
            ) : (
              <Phone {...phone} blocks={blocks} set={set} over={over} />
            )}
            <div className="hint">
              {alternative
                ? "Preview only · Select the card to save"
                : "Scroll inside the phone to see more"}
            </div>
          </div>
          <section>
            <h1>
              {summary ||
                (event ? "Make the poster bigger" : "Make the photo bigger")}
            </h1>
            <p>Keep “{key.name}” visible before scrolling.</p>
            {!canSave && (
              <p>
                You can try changes here, but you can’t save them on this
                ticket.
              </p>
            )}
            <div className="row">
              <div>
                <strong>{pic.name} height</strong>
                <small className="orig">
                  {h === pic.height
                    ? "Drag or use + and −. Photos crop to fit."
                    : (h > pic.height ? "+" : "") +
                      (h - pic.height) +
                      " px from original"}
                </small>
              </div>
              <div className="step">
                <button
                  aria-label="Decrease height"
                  disabled={h === pic.min}
                  onClick={() => set(h - 16)}
                >
                  −
                </button>
                <b>{h} px</b>
                <button
                  aria-label="Increase height"
                  disabled={h === maxHeight}
                  onClick={() => set(h + 16)}
                >
                  +
                </button>
              </div>
            </div>
            <label className="row">
              <strong>Add an offer at the top</strong>
              <input
                type="checkbox"
                role="switch"
                checked={on}
                onChange={() => toggle(!on)}
              />
            </label>
            {on && (
              <>
                <input
                  aria-label="Offer text"
                  value={text}
                  maxLength={40}
                  onChange={(e) => type(e.target.value)}
                />
                <div className="wrap swatches">
                  {["Dark on yellow", "White on yellow", "White on green"].map(
                    (v, i) => (
                      <button
                        key={v}
                        aria-pressed={i === palette}
                        onClick={() => color(i)}
                      >
                        <span
                          aria-hidden="true"
                          style={{
                            background: palettes[i][1],
                            color: palettes[i][0],
                          }}
                        >
                          Aa
                        </span>
                        {v}
                      </button>
                    ),
                  )}
                </div>
              </>
            )}
            <div aria-live="polite">
              {bad && (
                <div className="notice warn">
                  {
                    ["Dark on yellow", "White on yellow", "White on green"][
                      palette
                    ]
                  }{" "}
                  is hard to read ({ratio.toFixed(1)} to 1, it needs{" "}
                  {rules.readable.min}). {rules.readable.why}{" "}
                  {contrastFix >= 0 ? (
                    <button onClick={() => color(contrastFix)}>
                      {contrastFix === 0
                        ? "Use dark text"
                        : "Use a readable color"}
                    </button>
                  ) : (
                    <button onClick={() => toggle(false)}>Remove offer</button>
                  )}
                </div>
              )}
              <div className={"notice gauge " + (over > 0 ? "warn" : "")}>
                <div className="metrics">
                  <strong>
                    {over > 0
                      ? over + " px too low"
                      : over === 0
                        ? "Fits exactly"
                        : "Fits on the first screen"}
                  </strong>
                  <b>
                    {total} / {limit} px
                  </b>
                </div>
                <div
                  className="ruler"
                  aria-hidden="true"
                  style={{
                    "--share": (100 * limit) / total + "%",
                    "--limit":
                      (100 * limit) / Math.max(total, limit * 1.16) + "%",
                    "--end":
                      (100 * total) / Math.max(total, limit * 1.16) + "%",
                  }}
                >
                  <span />
                </div>
                <div>
                  The “{key.name}” button{" "}
                  {over > 0
                    ? "extends past the first screen. " + rules.firstScreen.why
                    : "ends at " +
                      total +
                      " px. " +
                      (over < 0 ? -over + " px to spare." : "")}
                </div>
                {fit !== null && (
                  <button
                    className="fit"
                    disabled={h === fit}
                    onClick={() => set(fit)}
                  >
                    {h === fit ? "At maximum fit" : "Fit to screen"} · {fit} px
                  </button>
                )}
              </div>
            </div>
            {on && !text.trim() && (
              <p role="alert">
                Enter a message for the offer or switch it off.
              </p>
            )}
            <label>
              Decision note <small> (optional)</small>
              <textarea
                rows="1"
                placeholder="What should the designer keep in mind?"
                maxLength={200}
                value={why}
                onChange={(e) => reason(e.target.value)}
              />
            </label>
            {!bad && (
              <Choices
                {...{ phone, versions, over, pic, show }}
                disabled={!canSave || (on && !text.trim())}
                choose={(pick) => save({ ask, pick, why })}
                reset={() => {
                  set(pic.min);
                  toggle(false);
                }}
              />
            )}
          </section>
        </main>
      )}
    </>
  );
}
