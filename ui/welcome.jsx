import { useState, useEffect } from "react";
import { decode } from "./app";
import { Phone } from "./phone";
import { sample, plan } from "../src/model";
const trip = sample();
export function Welcome({ open, choose }) {
  const [img, image] = useState(null),
    [h, set] = useState(300);
  useEffect(() => {
    let active = true;
    decode(SAMPLES.trip).then((b) => (active ? image(b) : b.close()));
    return () => {
      active = false;
    };
  }, []);
  const { blocks, over } = plan(trip, { pictureHeight: h });
  return (
    <main className="welcome">
      <section>
        <b className="brand">
          <i />
          Ripple
        </b>
        <h1>
          See the impact
          <br />
          <em>before you build.</em>
        </h1>
        <p>
          Try feedback on a phone screenshot. See what moves, compare layouts
          and save a decision in Jira.
        </p>
        <button className="primary" onClick={open}>
          Open the sample design <span aria-hidden="true">→</span>
        </button>
        <label className="upload">
          Try your own screenshot
          <input
            type="file"
            accept="image/png,image/jpeg"
            onChange={(e) => {
              const f = e.target.files[0];
              if (f) choose(f, true);
              e.target.value = "";
            }}
          />
        </label>
        <small>
          PNG or JPG up to 3 MB. Local previews stay in your browser.
        </small>
        <details>
          <summary>How do I use this on a Jira ticket?</summary>
          <ol>
            <li>Attach a phone screenshot to the ticket.</li>
            <li>Open View app actions → Ripple.</li>
            <li>Check the sections, pick the button and picture, then save.</li>
          </ol>
        </details>
      </section>
      <div className="stage hero">
        <span className="eyebrow">Try changing the photo</span>
        {img && (
          <Phone
            img={img}
            d={trip.design}
            blocks={blocks}
            set={(v) => set(Math.min(500, Math.max(180, v)))}
            maximum={500}
            limit={640}
            over={over}
          />
        )}
        <button
          className="preview-btn"
          onClick={() => set(h > 324 ? 300 : 380)}
        >
          {h > 324 ? "Restore original size" : "Grow the photo by 80 px"}
        </button>
      </div>
    </main>
  );
}
