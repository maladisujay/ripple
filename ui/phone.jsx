import { memo, useLayoutEffect, useRef } from "react";
import { place } from "../src/engine";
export const percent = (h, base) =>
  h === base
    ? "Original size"
    : Math.round(Math.abs(h / base - 1) * 100) +
      "% " +
      (h > base ? "taller" : "shorter") +
      " than now";
export function drag(value, set) {
  return {
    onPointerDown: (e) => {
      let t = e.currentTarget;
      t.setPointerCapture(e.pointerId);
      t.origin = [value, e.clientY, 390 / t.parentElement.clientWidth];
    },
    onPointerMove: (e) => {
      let t = e.currentTarget;
      if (t.hasPointerCapture(e.pointerId) && t.origin) {
        let [v, y, s] = t.origin;
        set(Math.round(v + (e.clientY - y) * s));
      }
    },
    onKeyDown: (e) => {
      if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(e.key)) {
        e.preventDefault();
        set(value + (/Up|Left/.test(e.key) ? -1 : 1) * (e.shiftKey ? 16 : 4));
      }
    },
  };
}
export const Slice = memo(
  function Slice({ img, b }) {
    const ref = useRef();
    useLayoutEffect(() => {
      const c = ref.current,
        s = img.width / 390;
      c.width = img.width;
      c.height = Math.round(b.height * s);
      c.getContext("2d").drawImage(
        img,
        0,
        b.top * s,
        img.width,
        b.height * s,
        0,
        0,
        c.width,
        c.height,
      );
    }, [img, b.top, b.height]);
    return <canvas aria-label={b.name} ref={ref} />;
  },
  (a, b) =>
    a.img === b.img &&
    a.b.top === b.b.top &&
    a.b.height === b.b.height &&
    a.b.name === b.b.name,
);
export function Phone({
  img,
  d,
  blocks,
  limit,
  set,
  over = 0,
  maximum,
  preview = false,
}) {
  const orig = place(d.blocks),
    layout = place(blocks),
    pic = layout.find((b) => b.id === d.pictureId),
    key = layout.find((b) => b.id === d.keyId),
    base = orig.find((b) => b.id === pic.id);
  const low = over > 0;
  const viewport = useRef(null);
  useLayoutEffect(() => {
    viewport.current.scrollTop = 0;
  }, [limit, blocks]);
  const y = (v) => (v / 390) * 100 + "cqw";
  return (
    <Device
      live={set || preview}
      limit={limit}
      title={d.fileName.replace(/\.(png|jpe?g)$/i, "")}
    >
      <div ref={viewport} className="screen" style={{ height: y(limit) }}>
        {layout.map((b) => (
          <div
            data-id={b.id}
            key={b.id}
            className={
              "slice " + (b === key ? "key " + (low ? "low" : "") : "")
            }
            style={{
              height: y(b.height),
              top: y(b.top),

              background: b.background,
              color: b.color,
            }}
          >
            {b.id === "offer" ? (
              b.text
            ) : (
              <Slice img={img} b={orig.find((x) => x.id === b.id)} />
            )}
          </div>
        ))}

        {set && (
          <div className="edge" style={{ top: y(pic.bottom) }}>
            <button
              role="slider"
              aria-label="Picture height"
              aria-valuenow={pic.height}
              aria-valuemin={base.min}
              aria-orientation="vertical"
              aria-valuemax={maximum ?? Math.max(1000, base.height * 2)}
              {...drag(pic.height, set)}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 20 20"
                aria-hidden="true"
              >
                <path
                  d="m6 7 4-4 4 4M6 13l4 4 4-4"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                />
              </svg>
              <span key={String(low)} aria-hidden="true" className="wave" />
            </button>
          </div>
        )}
      </div>
    </Device>
  );
}
export function Device({ children, live = false, limit = 640, title }) {
  return (
    <div className={"phone " + (live ? "live" : "mini")}>
      <div className="glass">
        <div aria-hidden="true" className="statusbar">
          <span>9:41</span>
          <span className="island" />
          <svg width="48" height="13" viewBox="0 0 48 13" fill="currentColor">
            <path d="M0 11V8h2v3zm4 0V6h2v5zm4 0V4h2v7zm4 0V2h2v9zM16 5Q22 -1 28 5l-6 6Z" />
            <rect
              x="31"
              y="2"
              width="15"
              height="9"
              rx="2"
              fill="none"
              stroke="currentColor"
            />
            <rect x="33" y="4" width="11" height="5" rx="1" />
          </svg>
        </div>

        <div className="address" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <rect x="3" y="4" width="18" height="9" rx="2" />
            <path d="M3 17h18M3 21h13" />
          </svg>
          <span>{title}</span>
          <svg viewBox="0 0 24 24">
            <path d="M19 9a8 8 0 1 0 1 6M19 3v6h-6" />
          </svg>
        </div>
        <div
          className="webview"
          style={{ width: Math.min(100, 64000 / limit) + "%" }}
        >
          {children}
        </div>
        <div className="browserTools" aria-hidden="true">
          <svg viewBox="0 0 24 24">
            <path d="m15 3-9 9 9 9" />
          </svg>
          <svg viewBox="0 0 24 24" style={{ opacity: 0.32 }}>
            <path d="m9 3 9 9-9 9" />
          </svg>
          <svg viewBox="0 0 24 24">
            <path d="M8 9H4v13h16V9h-4M12 15V2m-5 5 5-5 5 5" />
          </svg>
          <svg viewBox="0 0 24 24">
            <path d="M12 6Q8 3 2 5v15q6-2 10 1 4-3 10-1V5q-6-2-10 1v15" />
          </svg>
          <svg viewBox="0 0 24 24">
            <rect x="3" y="7" width="14" height="14" rx="3" />
            <path d="M7 7V5q0-2 3-2h9q2 0 2 2v10q0 2-2 2h-2" />
          </svg>
        </div>
        <div className="chin" aria-hidden="true">
          <span />
        </div>
      </div>
    </div>
  );
}
