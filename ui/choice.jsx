import { useState } from "react";
import { Phone, percent } from "./phone";
import { overBy, contrast } from "../src/engine";
export function Choices({
  phone,
  versions,
  over,
  pic,
  choose,
  disabled,
  reset,
  show,
}) {
  return (
    <>
      {over > 0 ? (
        versions.length ? (
          <>
            <h2>Choose a layout that fits</h2>
            <div className="cards">
              {versions.map(({ blocks, gives }, i) => (
                <button
                  className="card"
                  onMouseEnter={() => show(i)}
                  onMouseLeave={() => show(null)}
                  onFocus={() => show(i)}
                  onBlur={() => show(null)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") show(null);
                  }}
                  key={i}
                  disabled={disabled}
                  onClick={() => choose(i)}
                >
                  <div className="thumbnail">
                    <Phone {...phone} blocks={blocks} />
                  </div>
                  <div className="cost">
                    {gives.map((g) => (
                      <div key={g.kind}>
                        {g.kind === "smaller" ? (
                          <>
                            <b>Smaller {pic.name.toLowerCase()}</b>
                            {g.to} px instead of {g.from}.{" "}
                            {percent(g.to, pic.height)}.
                          </>
                        ) : g.kind === "lower" ? (
                          <>
                            <b>Move the offer</b>Below the button.
                          </>
                        ) : (
                          <>
                            <b>Move the button up</b>Place after{" "}
                            {blocks[
                              blocks.findIndex((b) => b.id === g.id) - 1
                            ]?.name.toLowerCase()}
                            .
                          </>
                        )}
                      </div>
                    ))}
                  </div>
                  <span className="pick">Choose version {i + 1} →</span>
                </button>
              ))}
            </div>
          </>
        ) : (
          <>
            <h2>This can’t fit without breaking a rule.</h2>
            <button onClick={reset}>Try a smaller change</button>
          </>
        )
      ) : (
        <button
          className="primary"
          disabled={disabled}
          onClick={() => choose("as-asked")}
        >
          Save this version
        </button>
      )}
      <button
        className="talk"
        disabled={disabled}
        onClick={() => choose("talk")}
      >
        {over > 0 && !versions.length
          ? "Ask the designer"
          : "Discuss with the designer"}
      </button>
    </>
  );
}
export function Note({ phone, c, undo, rules }) {
  const { d, limit } = phone,
    [copied, copy] = useState(""),
    stale = c.designRev !== d.rev,
    talk = c.pick === "talk",
    offer = c.ask.offer;
  const delta = overBy(c.blocks, { block: d.keyId, limit });
  const lines = c.blocks.map((b, i) => {
    const old = d.blocks.find((x) => x.id === b.id);
    return (
      b.name +
      " · " +
      b.height +
      " px" +
      (!old
        ? " (added)"
        : old.height !== b.height
          ? " (was " + old.height + " px, center crop)"
          : c.gives.some((g) => g.id === b.id)
            ? " (moved)"
            : "")
    );
  });
  const title = talk ? "Let’s talk it through" : "Ready for the designer";
  const note = [
    title,
    (c.owner === c.by && phone.d.owner === c.owner
      ? "Decision by " + c.by
      : c.by) +
      " · " +
      new Date(c.at).toLocaleString(),
    c.why,
    ...lines,
    offer &&
      "“" +
        offer.text +
        "” · " +
        offer.color +
        " on " +
        offer.background +
        " · minimum contrast " +
        rules.readable.min +
        " to 1",
    !talk &&
      "Done when the " +
        d.blocks.find((b) => b.id === d.keyId)?.name +
        " button ends within the first " +
        limit +
        " px on a 390 px wide phone.",
  ].filter(Boolean);
  return (
    <main className={stale ? "stale" : ""}>
      {!stale && (
        <div className="stage cards">
          {[d.blocks, c.blocks].map((blocks, i) => (
            <div key={i}>
              <h3>{i ? (talk ? "Requested" : "After") : "Before"}</h3>
              <Phone {...phone} blocks={blocks} />
            </div>
          ))}
        </div>
      )}
      <section>
        {stale ? (
          <div className="notice warn">
            <h2>Review this decision</h2>
            <b>
              The design changed after {c.by} chose this. Don’t build from it
              yet.
            </b>
            <p>
              {Number.isFinite(delta)
                ? "The old layout " +
                  (delta > 0
                    ? "would now be " + delta + " px too low."
                    : "still fits the screen limit.")
                : "Check the new button position."}{" "}
              {offer &&
                contrast(offer.color, offer.background) < rules.readable.min &&
                "The offer now fails the contrast rule."}
            </p>
          </div>
        ) : (
          <>
            <span className="eyebrow">
              {talk ? "Discussion" : "Design handoff"}
            </span>
            <h1>{title}</h1>
            <p>{note[1]}</p>
            {c.why && <blockquote>{c.why}</blockquote>}
            {talk && (
              <p>This request needs discussion before anyone builds it.</p>
            )}
            {lines.map((x, i) => (
              <div className="spec" key={c.blocks[i].id}>
                <span>{c.blocks[i].name}</span>
                <strong>{x.slice(c.blocks[i].name.length + 3)}</strong>
              </div>
            ))}
            <p className="criteria">
              {note.slice(2 + Number(!!c.why) + lines.length).join("\n\n")}
            </p>
            <button
              className="primary"
              onClick={async () => {
                try {
                  await navigator.clipboard.writeText(note.join("\n"));
                  copy("Copied");
                } catch {
                  copy("Select and copy the note below");
                }
              }}
            >
              Copy for the designer
            </button>
            <div role="status">{copied}</div>
            {copied.startsWith("Select") && (
              <textarea readOnly value={note.join("\n")} />
            )}
          </>
        )}
        {undo && (
          <button className="talk" onClick={undo}>
            {stale ? "Try it on the new design" : "Change my choice"}
          </button>
        )}
      </section>
    </main>
  );
}
