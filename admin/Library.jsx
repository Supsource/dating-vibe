import { useState, useEffect, useRef } from "react";
import { categories } from "../utils/onboarding.ts";

export function Library({ rows, loading, api, refresh }) {
  const [q, search] = useState(""),
    [category, filter] = useState(""),
    [status, show] = useState(""),
    [page, go] = useState(0);
  const [action, setAction] = useState(null),
    [notice, say] = useState("");
  const matches = rows.filter(
    (x) =>
      (!status || x.removed === (status === "Removed")) &&
      (!category || x.tags.includes(category)) &&
      x.caption.toLowerCase().includes(q.trim().toLowerCase()),
  );
  const last = Math.max(0, Math.ceil(matches.length / 12) - 1),
    current = Math.min(last, page);
  function open(x, method) {
    say("");
    setAction({ x, method });
  }
  return (
    <div id="library">
      <h2 className="recent">Meme library · {matches.length}</h2>
      <div className="tools" onChange={() => go(0)}>
        <input
          type="search"
          aria-label="Search uploads"
          placeholder="Search by title"
          value={q}
          onChange={(e) => search(e.target.value)}
        />
        <select
          aria-label="Category"
          value={category}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">All categories</option>
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select
          aria-label="Feed status"
          value={status}
          onChange={(e) => show(e.target.value)}
        >
          <option value="">All uploads</option>
          <option>In feed</option>
          <option>Removed</option>
        </select>
      </div>
      <div role="status">{notice}</div>
      {!matches.length && (
        <p>
          {loading
            ? "Loading…"
            : rows.length
              ? "No uploads match these filters."
              : "No uploads yet."}
        </p>
      )}
      <div className="grid">
        {matches.slice(current * 12, current * 12 + 12).map((x) => (
          <article key={x.id}>
            <img
              loading="lazy"
              src={"/memes/" + x.id + "/image"}
              alt={x.caption}
            />
            <b>{x.caption}</b>
            <span>{x.tags.join(" · ")}</span>
            {x.removed && <b className="danger">Removed from feed</b>}
            <button onClick={() => open(x, "PATCH")}>Edit categories</button>
            <button
              className={x.removed ? "link" : "link danger"}
              onClick={() => open(x, x.removed ? "PUT" : "DELETE")}
            >
              {x.removed ? "Restore to feed" : "Delete from feed"}
            </button>
          </article>
        ))}
      </div>
      {last > 0 && (
        <div className="tools pages">
          <button disabled={!current} onClick={() => go(current - 1)}>
            Previous
          </button>
          {current + 1} / {last + 1}
          <button disabled={current === last} onClick={() => go(current + 1)}>
            Next
          </button>
        </div>
      )}
      {action && (
        <Editor
          {...action}
          api={api}
          refresh={refresh}
          close={(msg) => {
            setAction(null);
            say(msg);
          }}
        />
      )}
    </div>
  );
}

function Editor({ x, method, api, refresh, close }) {
  const dialog = useRef(null);
  const [tags, set] = useState(x.tags),
    [busy, lock] = useState(false),
    [error, warn] = useState("");
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  const edit = method === "PATCH",
    remove = method === "DELETE";
  async function save() {
    lock(true);
    try {
      await api("/memes/" + x.id, {
        method,
        headers: {
          "Content-Type": "application/json",
          "X-Giggle-Admin": "publish",
        },
        body: JSON.stringify({ tags, edits: x.edits }),
      });
      await refresh();
      close(
        edit
          ? "Categories updated."
          : remove
            ? "Meme removed from the feed."
            : "Meme restored to the feed.",
      );
    } catch (e) {
      warn(e.message);
      lock(false);
      refresh();
    }
  }
  return (
    <dialog
      ref={dialog}
      aria-labelledby="action"
      onCancel={(e) => {
        e.preventDefault();
        if (!busy) close("");
      }}
    >
      <h2 id="action">
        {edit
          ? "Edit categories"
          : remove
            ? "Delete from feed?"
            : "Restore to feed?"}
      </h2>
      <b>{x.caption}</b>
      {edit ? (
        <>
          <p>Choose two categories · {tags.length} / 2</p>
          <div className="tags">
            {categories.map((t) => {
              const on = tags.includes(t);
              return (
                <button
                  key={t}
                  disabled={busy || (!on && tags.length === 2)}
                  aria-pressed={on}
                  onClick={() =>
                    set(on ? tags.filter((v) => v !== t) : [...tags, t])
                  }
                >
                  {t}
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <p>
          {remove
            ? "This hides the meme from everyone’s feed. You can restore it from the library."
            : "This makes the meme available in the feed again."}
        </p>
      )}
      <div role="alert">{error}</div>
      <div className="tools pages">
        <button disabled={busy} onClick={() => close("")}>
          Cancel
        </button>
        <button
          className="confirm"
          disabled={busy || tags.length !== 2}
          onClick={save}
        >
          {busy
            ? "Saving…"
            : edit
              ? "Save categories"
              : remove
                ? "Confirm deletion"
                : "Confirm restore"}
        </button>
      </div>
    </dialog>
  );
}
