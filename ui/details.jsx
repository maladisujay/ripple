import { useState } from "react";
import { Device, Slice } from "./phone";
import { place } from "../src/engine";
import { compare, fields, examples } from "../src/details";
export function Details({ kind, setKind, img, r, close, save, canSave }) {
  const { design: d } = r,
    photo = place(d.blocks).find((b) => b.id === d.pictureId);
  const stored = r.details?.[kind],
    stale = stored && stored.designRev !== d.rev;
  const [values, update] = useState(stored?.values || examples[kind]),
    [done, finish] = useState(!!stored && !stale),
    [copied, copy] = useState(false);
  const check = compare(kind, values),
    venue = kind === "venue",
    names = fields[kind],
    invalid = !check || check.errors.length > 0;
  const name = d.fileName.replace(/\.(png|jpe?g)$/i, "");
  const note = [
    name + " · " + (venue ? "Venue" : "Offer") + " review",
    ...values.map((v, i) => names[i] + " — " + v),
    check?.message,
  ].join("\n");
  return (
    <>
      <header>
        <b>
          <i />
          Ripple
        </b>
        <div>
          <button onClick={close}>Back to layout</button>
          <select
            aria-label="Check type"
            value={kind}
            onChange={(e) => setKind(e.target.value)}
          >
            <option value="venue">Venue change</option>
            <option value="offer">Offer check</option>
          </select>
        </div>
      </header>
      <main className="review">
        <div className="stage">
          <div className="stage-title">
            <b>Guest preview</b>
            <span>{name}</span>
          </div>
          <Device live title={name}>
            <div className={"pass " + kind}>
              <div className="passHead">
                {name}
                <span>{venue ? "ADMIT ONE" : "BOOKING"}</span>
              </div>
              <div className="passPhoto">
                <Slice img={img} b={photo} />
              </div>
              <div className="passMeta">
                {venue ? "EVENT PAGE" : "ADVERTISED OFFER"}
              </div>
              <div className="passHero">
                {venue ? values[0] || "—" : values[1] + "% off"}
              </div>
              <div className="passList">
                {[1, 2].map((i) => (
                  <div
                    key={i}
                    className={
                      (!venue && i === 1 ? false : check?.errors.includes(i))
                        ? "mismatch"
                        : ""
                    }
                  >
                    <span>
                      {venue ? names[i] : i === 1 ? "List price" : "Checkout"}
                    </span>
                    <b>
                      {venue ? values[i] || "—" : "$" + values[i === 1 ? 0 : 2]}
                    </b>
                  </div>
                ))}
              </div>
              <div className="passFoot">
                {venue ? "Entry details" : "Expected total"}
                <b>{check?.target || "—"}</b>
              </div>
            </div>
          </Device>
          <div className="hint">Preview based on the details you enter</div>
        </div>
        <section>
          <span className="eyebrow">
            {done ? "Team handoff" : "Check details"}
          </span>
          <h1>
            {done
              ? venue
                ? "Venue confirmed"
                : "Offer verified"
              : venue
                ? "Where will guests go?"
                : "Does the price add up?"}
          </h1>
          {done ? (
            <>
              <p>
                Saved for {name} by {stored.by}
              </p>
              {names.map((n, i) => (
                <div className="spec" key={i}>
                  <span>{n}</span>
                  <strong>{values[i]}</strong>
                </div>
              ))}
              <div className="notice">{check.message}</div>
              <button
                className="primary"
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(note);
                    copy("Copied");
                  } catch {
                    copy("manual");
                  }
                }}
              >
                Copy handoff
              </button>
              {copied === "manual" ? (
                <textarea readOnly value={note} />
              ) : (
                <div role="status">{copied}</div>
              )}
              <button
                className="talk"
                onClick={() => {
                  finish(false);
                  copy(false);
                }}
              >
                Review again
              </button>
            </>
          ) : (
            <>
              <p>
                {venue
                  ? "Compare the announced venue with the pass and reminder."
                  : "Compare the advertised discount with the price at checkout, before taxes and fees."}
              </p>
              {stale && (
                <div className="notice warn">
                  The design changed. Recheck these details before sharing.
                </div>
              )}
              {names.map((n, i) => (
                <label className="row" key={i}>
                  {n}
                  <input
                    value={values[i]}
                    maxLength={venue ? 36 : 9}
                    inputMode={venue ? "text" : "decimal"}
                    onChange={(e) => update(values.with(i, e.target.value))}
                  />
                </label>
              ))}
              <div
                className={"notice " + (invalid ? "warn" : "")}
                aria-live="polite"
              >
                <strong>
                  {check?.message ||
                    (venue
                      ? "Enter all three locations."
                      : "Use dollar amounts and a whole discount from 0 to 99%.")}
                </strong>
                {check && invalid && (
                  <div>
                    {venue
                      ? "Guests may follow outdated directions."
                      : "Expected checkout · " + check.target}
                  </div>
                )}
              </div>
              {check && invalid ? (
                <button className="primary" onClick={() => update(check.fix)}>
                  {venue
                    ? "Match the event page"
                    : "Use " + check.target + " in preview"}
                </button>
              ) : (
                <button
                  className="primary"
                  disabled={!canSave || invalid}
                  onClick={() => save({ kind, values, designRev: d.rev })}
                >
                  Save review
                </button>
              )}
              <small>
                Changes here update the preview only. Saving records the review
                in Ripple.
              </small>
            </>
          )}
        </section>
      </main>
    </>
  );
}
