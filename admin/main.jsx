import { Library } from "./Library.jsx";
import { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import { categories } from "../utils/onboarding.ts";

function Face() {
  return (
    <svg viewBox="0 0 64 64" aria-hidden="true">
      <circle cx="32" cy="32" r="31" fill="currentColor" />
      <g fill="white">
        <circle cx="22" cy="25" r="3.5" />
        <circle cx="43" cy="25" r="3.5" />
        <path d="M15 35 Q32 40 49 35 C47 55 18 55 15 35" />
      </g>
    </svg>
  );
}
async function api(path = "/memes", options) {
  const res = await fetch(path, options),
    json = await res.json();
  if (!res.ok) throw Error(json.error);
  return json;
}
function Studio() {
  const [items, set] = useState([]),
    [index, select] = useState(0),
    [published, list] = useState([]),
    [busy, lock] = useState(false),
    [info, notify] = useState(""),
    [error, warn] = useState(""),
    [loading, load] = useState(true);
  const input = useRef(null),
    current = items[index];
  function refresh() {
    return api()
      .then(list)
      .catch((e) => warn(e.message))
      .finally(() => load(false));
  }
  useEffect(() => {
    refresh();
    const timer = setInterval(refresh, 180000);
    return () => clearInterval(timer);
  }, []);
  function add(files) {
    if (busy) return;
    warn("");
    notify("");
    const batch = [];
    for (const file of files) {
      if (
        !["image/jpeg", "image/webp", "image/png"].includes(file.type) ||
        file.size > 12582912
      ) {
        warn("Only JPG, PNG or WebP up to 12 MB per file.");
        continue;
      }
      batch.push({
        file,
        src: URL.createObjectURL(file),
        title: file.name.replace(/\.[^.]+$/, "").slice(0, 100),
        tags: [],
      });
    }
    if (batch.length) {
      select(items.length);
      set([...items, ...batch]);
    }
  }
  function patch(change) {
    set(items.map((x) => (x === current ? { ...x, ...change } : x)));
  }
  function remove() {
    URL.revokeObjectURL(current.src);
    select(Math.max(0, index - 1));
    set(items.filter((x) => x !== current));
  }
  const ready =
    items.length && items.every((x) => x.title.trim() && x.tags.length === 2);
  async function submit() {
    if (!ready || busy) return;
    lock(true);
    warn("");
    notify("");
    const failed = [];
    for (const [i, x] of items.entries()) {
      notify("Publishing " + (i + 1) + " of " + items.length + "…");
      try {
        await api(
          "/memes?" +
            new URLSearchParams({ title: x.title, tags: x.tags.join(",") }),
          {
            method: "POST",
            headers: {
              "Content-Type": "application/octet-stream",
              "X-Giggle-Admin": "publish",
            },
            body: x.file,
          },
        );
        URL.revokeObjectURL(x.src);
      } catch (e) {
        failed.push({ ...x, error: e.message });
      }
    }
    set(failed);
    select(0);
    lock(false);
    refresh();
    const n = items.length - failed.length;
    notify(
      n ? n + " meme" + (n === 1 ? "" : "s") + " published to Giggle." : "",
    );
  }
  return (
    <>
      <header>
        <div>
          <strong>
            <Face />
            giggle
          </strong>
          <span>Admin</span>
          <small>
            <i />
            {loading
              ? "Loading"
              : published.filter((m) => !m.removed).length + " in feed"}
          </small>
        </div>
      </header>
      <main>
        <div className="tools heading">
          <h1>Meme studio</h1>
          <a href="#library">Meme library ↓</a>
        </div>
        <p>Upload a meme, tag its humour and publish it to the feed.</p>
        <div className="studio">
          <section>
            <h2>Upload images</h2>
            <input
              hidden
              ref={input}
              type="file"
              multiple
              accept="image/jpeg,image/png,image/webp"
              onChange={(e) => {
                add(e.target.files);
                e.target.value = "";
              }}
            />
            <button
              disabled={busy}
              className="drop"
              onClick={() => input.current.click()}
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                add(e.dataTransfer.files);
              }}
            >
              <svg
                width="34"
                height="34"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.7"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <path d="M12 16V3m-5 5 5-5 5 5M4 14v4q0 3 3 3h10q3 0 3-3v-4" />
              </svg>
              <b>Choose images or drop them here</b>
              <span>JPG, PNG, WebP · 12 MB each</span>
            </button>
            {current && (
              <fieldset disabled={busy}>
                <div className="strip">
                  {items.map((x, i) => (
                    <button
                      aria-label={"Edit image " + (i + 1)}
                      className={index === i ? "selected" : ""}
                      key={x.src}
                      onClick={() => select(i)}
                    >
                      <img src={x.src} alt="" />
                      {x.tags.length === 2 ? "✓" : i + 1}
                    </button>
                  ))}
                </div>
                <div className="row">
                  <label htmlFor="title">Image description</label>
                  <button className="link" onClick={remove}>
                    Remove
                  </button>
                </div>
                <input
                  id="title"
                  value={current.title}
                  maxLength={100}
                  onChange={(e) => patch({ title: e.target.value })}
                />
              </fieldset>
            )}
            <div className="row">
              <h2>Humour categories</h2>
              <span>{current?.tags.length ?? 0} / 2</span>
            </div>
            <p>Pick two per image to help people match.</p>
            <div className="tags">
              {categories.map((t) => {
                const on = current?.tags.includes(t);
                return (
                  <button
                    key={t}
                    aria-pressed={!!on}
                    disabled={
                      !current || busy || (!on && current.tags.length === 2)
                    }
                    onClick={() =>
                      patch({
                        tags: on
                          ? current.tags.filter((v) => v !== t)
                          : [...current.tags, t],
                      })
                    }
                  >
                    {t}
                  </button>
                );
              })}
            </div>
            {items.length > 1 && (
              <button
                className="link"
                disabled={busy || current.tags.length !== 2}
                onClick={() =>
                  set(items.map((x) => ({ ...x, tags: current.tags })))
                }
              >
                Apply these categories to all
              </button>
            )}
            <button
              className="publish"
              disabled={busy || !ready}
              onClick={submit}
            >
              {busy
                ? "Publishing…"
                : items.length > 1
                  ? "Publish " + items.length + " memes"
                  : "Publish to feed"}
            </button>
            <div role="status">{info}</div>
            <div role="alert">{error || current?.error}</div>
          </section>
          <aside>
            <div className="row">
              <h2>Feed preview</h2>
              <span>4:5</span>
            </div>
            <div className="card">
              {current ? (
                <img src={current.src} alt={current.title} />
              ) : (
                <div className="empty">
                  <Face />
                  <b>Your meme goes here</b>
                  <span>1080 × 1350 px</span>
                </div>
              )}
            </div>
            <p>
              Same proportions as the app. White space keeps the entire image
              visible.
            </p>
          </aside>
        </div>
        <Library
          rows={published}
          loading={loading}
          refresh={refresh}
          api={api}
        />
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(<Studio />);
