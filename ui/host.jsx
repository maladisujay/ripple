import { Details } from "./details";
import { Welcome } from "./welcome";
import { useState, useEffect } from "react";
import { Workspace, decode } from "./app";
import { Editor } from "./editor";
import { service, valid } from "../src/service";
const messages = {
  busy: "Jira is too busy to answer right now. Nothing was lost. Try again in a minute.",
  picture: "This picture couldn’t be opened. Use a PNG or JPG under 3 MB.",
  invalid: "Check the section heights, names and rules, then try again.",
  denied: "You don’t have access to do that. Ask the ticket owner for help.",
  changed: "This design changed. Open the latest version.",
  shape: "Choose a portrait phone screenshot at least 160 px wide.",
};
export function memory() {
  const map = new Map();
  return {
    get: (k) => map.get(k),
    set(k, v, o) {
      if (o && map.has(k)) throw Error("locked");
      map.set(k, v);
    },
  };
}
export function Host({ invoke, ticket = false, start = false }) {
  const [checkKind, openCheck] = useState(null);
  const [state, set] = useState({ screen: ticket ? "loading" : "home" }),
    [error, fail] = useState(null),
    [busy, pending] = useState(false);
  const { screen, img, file, view = {}, mode, local } = state,
    r = view.record,
    d = r?.design;
  async function run(fn) {
    pending(true);
    fail(null);
    try {
      await fn();
    } catch (e) {
      fail({
        message: messages[e.message] || messages.busy,
        retry: () => run(fn),
      });
    } finally {
      pending(false);
    }
  }
  async function call(op, p = {}, which = mode, store = local) {
    const args = { ...p, sample: which };
    const result = store
      ? await service(
          { store, user: "preview", preview: which === "local" },
          op,
          args,
        )
      : await invoke(op, args);
    if (result?.error) throw Error(result.error);
    return result;
  }
  async function bitmap(load) {
    const data = await load();
    try {
      const image =
        typeof data === "string"
          ? await decode(data)
          : await createImageBitmap(data);
      if (
        image.width < 160 ||
        image.height < image.width ||
        (image.height * 390) / image.width > 16000
      )
        throw Error("shape");
      return image;
    } catch (e) {
      throw Error(e.message === "shape" ? "shape" : "picture");
    }
  }
  async function show(v, which, store) {
    const design = v.record.design;
    if (!design || v.missing) {
      set({
        screen: "files",
        view: v,
        files: await call("pictures", {}, which, store),
      });
      return;
    }
    const id = design.attachmentId;
    const next = {
      view: v,
      mode: which,
      local: store,
      screen: "work",
      file: { id, filename: design.fileName },
    };
    if (file?.id === id && img) next.img = img;
    else
      next.img = await bitmap(() =>
        which ? SAMPLES[which] : call("picture", { id }, which, store),
      );
    set(next);
    window.scrollTo(0, 0);
  }
  const open = (which, store = null) =>
    run(async () => show(await call("open", {}, which, store), which, store));
  useEffect(() => {
    if (ticket) open(null);
    else if (start) open("trip");
  }, []);
  const home = () => {
    fail(null);
    ticket ? open(null) : set({ screen: "home" });
  };
  const write = (op, p = {}) =>
    run(async () =>
      show(
        await call(op, { rev: r.rev, designRev: d?.rev, ...p }),
        mode,
        local,
      ),
    );
  function files() {
    run(async () =>
      set({ ...state, files: await call("pictures"), screen: "files" }),
    );
  }
  function choose(f, browser = false) {
    run(async () => {
      if (browser && !valid({ size: f.size, mimeType: f.type }))
        throw Error("picture");
      const image = await bitmap(() =>
        browser ? f : call("picture", { id: f.id }),
      );
      const next = {
        screen: "edit",
        file: browser ? { id: "local", filename: f.name } : f,
        img: image,
        view,
      };
      if (browser) {
        const store = memory();
        store.set("sample:preview:trip", { rev: 0, choice: null, history: [] });
        next.local = store;
        next.mode = "local";
        next.view = await call("open", {}, "local", store);
      }
      set(next);
      window.scrollTo(0, 0);
    });
  }
  return (
    <>
      {error && (
        <div className="notice warn" role="alert">
          {error.message} <button onClick={error.retry}>Try again</button>{" "}
          <button
            onClick={() => {
              fail(null);
              if (screen === "loading" || (screen === "work" && !mode)) files();
            }}
          >
            Choose another
          </button>
        </div>
      )}
      {busy && (
        <div role="status" className="pending">
          Working…
        </div>
      )}
      <div inert={busy}>
        {view.conflict && (
          <div className="notice" role="status">
            Somebody else just changed this. You’re now looking at the latest
            version.
          </div>
        )}
        {local && (
          <div className="notice">
            This preview stays in your browser. Nothing is saved to Jira.
          </div>
        )}
        {screen === "home" && (
          <Welcome open={() => open("trip")} choose={choose} />
        )}
        {screen === "files" && (
          <div className="home">
            <h1>Ripple</h1>
            {view.missing && (
              <p>
                The original screenshot is missing. Choose another to update
                this design.
              </p>
            )}
            {!view.edit && (
              <p>Ask someone who can edit the ticket to set up the design.</p>
            )}
            {state.files.length ? (
              <>
                <p>Choose a phone screenshot.</p>
                {state.files.map((f) => (
                  <button
                    className="primary"
                    disabled={!view.edit}
                    key={f.id}
                    onClick={() => choose(f)}
                  >
                    {f.filename}
                  </button>
                ))}
              </>
            ) : (
              <p>Add a phone screenshot to this ticket, then look again.</p>
            )}
            <button onClick={files}>Look again</button>{" "}
            <button onClick={() => open("trip", memory())}>
              Use the sample design
            </button>
            {d && !view.missing && <button onClick={home}>Cancel</button>}
          </div>
        )}
        {screen === "edit" && (
          <Editor
            img={img}
            file={file}
            old={d?.attachmentId === file.id ? d : null}
            rules={r.rules}
            save={(p) => write("saveDesign", p)}
            cancel={() => (d ? open(mode, local) : home())}
            replace={!mode && files}
          />
        )}
        {screen === "work" && checkKind && (
          <Details
            key={file.id + r.rev + checkKind}
            kind={checkKind}
            setKind={openCheck}
            img={img}
            r={r}
            canSave={view.comment}
            close={() => openCheck(null)}
            save={(p) => write("saveDetails", p)}
          />
        )}
        {screen === "work" && !checkKind && (
          <Workspace
            key={file.id + r.rev}
            r={r}
            img={img}
            openCheck={openCheck}
            summary={view.summary}
            canSave={view.comment}
            reset={
              mode && mode !== "local"
                ? (id) => (id === mode ? write("resetSample") : open(id, local))
                : null
            }
            home={mode && home}
            edit={view.edit && (() => set({ ...state, screen: "edit" }))}
            undo={view.undo && (() => write("undoChoice"))}
            save={(p) => write("saveChoice", p)}
          />
        )}
      </div>
    </>
  );
}
