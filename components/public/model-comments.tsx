"use client";

import { useEffect, useRef, useState } from "react";

type C = { id: string; n: string; t: string; at: string };

const NAME_KEY = "vixn:cname";
const MAX = 500;

function ago(iso: string): string {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  const units: [number, string][] = [
    [31_536_000, "y"],
    [2_592_000, "mo"],
    [604_800, "w"],
    [86_400, "d"],
    [3_600, "h"],
    [60, "m"],
  ];
  for (const [sec, u] of units) if (s >= sec) return `${Math.floor(s / sec)}${u} ago`;
  return "just now";
}

function initials(n: string) {
  return n.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase() || "?";
}

/**
 * One comment thread per model, shown on every page of that model. Nothing is
 * fetched until the section is about to scroll into view, and the list comes from
 * a CDN-cached endpoint — so it adds no weight to the initial page load.
 */
export default function ModelComments({ modelId, modelName }: { modelId: string; modelName: string }) {
  const ref = useRef<HTMLElement>(null);
  const openedAt = useRef(0);
  const [visible, setVisible] = useState(false);
  const [items, setItems] = useState<C[]>([]);
  const [total, setTotal] = useState<number | null>(null);
  const [next, setNext] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState(false);

  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [hp, setHp] = useState("");
  const [posting, setPosting] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  // Load only when the section approaches the viewport (called from IO / timer callbacks).
  function activate() {
    setVisible(true);
    openedAt.current = Date.now();
    try {
      const saved = localStorage.getItem(NAME_KEY);
      if (saved) setName(saved);
    } catch {
      /* private mode */
    }
    load(null);
  }

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (!("IntersectionObserver" in window)) {
      const t = setTimeout(activate, 0);
      return () => clearTimeout(t);
    }
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          io.disconnect();
          activate();
        }
      },
      { rootMargin: "600px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [modelId]);

  async function load(before: string | null) {
    setLoading(true);
    setLoadError(false);
    try {
      const res = await fetch(`/api/comments?m=${modelId}${before ? `&before=${before}` : ""}`);
      if (!res.ok) throw new Error();
      const d: { items: C[]; next: string | null; total?: number } = await res.json();
      setItems((prev) => {
        const seen = new Set(prev.map((c) => c.id));
        return before ? [...prev, ...d.items.filter((c) => !seen.has(c.id))] : [...prev.filter((c) => !d.items.some((x) => x.id === c.id)), ...d.items];
      });
      setNext(d.next);
      if (typeof d.total === "number") setTotal(d.total);
    } catch {
      setLoadError(true);
    } finally {
      setLoading(false);
    }
  }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (posting) return;
    const t = text.trim();
    if (t.length < 2) return setMsg({ ok: false, text: "Comment is too short." });
    setPosting(true);
    setMsg(null);
    try {
      const res = await fetch("/api/comments", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          m: modelId,
          n: name,
          t,
          pg: window.location.pathname,
          hp,
          el: Date.now() - openedAt.current,
        }),
      });
      const d = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(d.error || "Could not post comment.");
      setItems((prev) => [d.comment as C, ...prev]);
      setTotal((n) => (n ?? 0) + 1);
      setText("");
      setMsg({ ok: true, text: "Comment posted." });
      try {
        if (name.trim()) localStorage.setItem(NAME_KEY, name.trim());
      } catch {
        /* ignore */
      }
    } catch (err) {
      setMsg({ ok: false, text: (err as Error).message });
    } finally {
      setPosting(false);
    }
  }

  return (
    <section ref={ref} id="comments" aria-label={`Comments about ${modelName}`} className="bg-[#121826]/75 rounded-md p-5 sm:p-7 shadow-xl space-y-5 border-none">
      <div className="flex items-baseline justify-between gap-3 flex-wrap">
        <h2 className="text-lg sm:text-xl font-black text-white tracking-tight">
          Comments{total ? <span className="text-slate-400 font-bold"> ({total.toLocaleString("en-US")})</span> : null}
        </h2>
        <p className="text-xs text-slate-400">Talk about {modelName} — shared across all of {modelName}&apos;s pages.</p>
      </div>

      <form onSubmit={submit} className="space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-[200px_1fr] gap-3">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={40}
            placeholder="Name (optional)"
            aria-label="Your name"
            autoComplete="nickname"
            className="h-10 rounded-md bg-white/[0.06] px-3 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:ring-2 focus:ring-rose-500/60 border-none"
          />
          <textarea
            value={text}
            onChange={(e) => setText(e.target.value.slice(0, MAX))}
            rows={2}
            maxLength={MAX}
            required
            placeholder={`Write a comment about ${modelName}…`}
            aria-label="Your comment"
            className="min-h-10 rounded-md bg-white/[0.06] px-3 py-2.5 text-sm text-slate-100 placeholder:text-slate-500 outline-none focus:ring-2 focus:ring-rose-500/60 resize-y border-none"
          />
        </div>
        {/* Honeypot: invisible to people, filled in by bots. */}
        <input
          value={hp}
          onChange={(e) => setHp(e.target.value)}
          tabIndex={-1}
          autoComplete="off"
          aria-hidden="true"
          name="website"
          className="absolute -left-[9999px] h-0 w-0 opacity-0"
        />
        <div className="flex items-center justify-between gap-3">
          <span className={`text-xs ${msg ? (msg.ok ? "text-emerald-400" : "text-rose-400") : "text-slate-500"}`}>
            {msg ? msg.text : `${text.length}/${MAX} · No links. Be respectful.`}
          </span>
          <button
            type="submit"
            disabled={posting || text.trim().length < 2}
            className="px-5 py-2 rounded-md text-xs font-bold bg-rose-600 hover:bg-rose-500 disabled:opacity-40 disabled:cursor-not-allowed text-white transition-colors border-none shrink-0"
          >
            {posting ? "Posting…" : "Post comment"}
          </button>
        </div>
      </form>

      <div className="space-y-4">
        {!visible || (loading && items.length === 0) ? (
          <p className="text-sm text-slate-500">Loading comments…</p>
        ) : loadError && items.length === 0 ? (
          <button onClick={() => load(null)} className="text-sm text-rose-400 hover:text-rose-300">
            Couldn&apos;t load comments. Tap to retry.
          </button>
        ) : items.length === 0 ? (
          <p className="text-sm text-slate-400">No comments yet. Be the first to comment on {modelName}.</p>
        ) : (
          <ul className="space-y-4">
            {items.map((c) => (
              <li key={c.id} className="flex gap-3">
                <span className="mt-0.5 h-8 w-8 shrink-0 rounded-full bg-rose-500/15 text-rose-300 text-[11px] font-black flex items-center justify-center">
                  {initials(c.n)}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-baseline gap-2">
                    <span className="text-sm font-bold text-slate-100 truncate">{c.n}</span>
                    <time dateTime={c.at} className="text-[11px] text-slate-500 shrink-0">
                      {ago(c.at)}
                    </time>
                  </div>
                  <p className="text-sm text-slate-300 whitespace-pre-line break-words leading-relaxed">{c.t}</p>
                </div>
              </li>
            ))}
          </ul>
        )}
        {next && (
          <button
            onClick={() => load(next)}
            disabled={loading}
            className="w-full py-2 rounded-md text-xs font-bold bg-white/[0.06] hover:bg-white/[0.12] text-slate-200 transition-colors border-none disabled:opacity-50"
          >
            {loading ? "Loading…" : "Load more comments"}
          </button>
        )}
      </div>
    </section>
  );
}
