"use client";

import { useCallback, useEffect, useState } from "react";
import {
  Box,
  Button,
  Card,
  Checkbox,
  Chip,
  CircularProgress,
  MenuItem,
  TextField,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { useAdminTheme } from "@/components/admin/mui-theme-provider";

interface Item {
  id: string;
  at: string;
  n: string;
  t: string;
  st: number;
  pg: string | null;
  h: string | null;
  model: { name: string; slug: string };
  modelId: string;
}
interface ViewRow {
  key: string;
  views: number;
  model: string;
  page: string;
  href: string;
}

const fmt = (n: number) => n.toLocaleString("en-US");
const when = (iso: string) =>
  new Date(iso).toLocaleString("en-IN", { day: "2-digit", month: "short", hour: "2-digit", minute: "2-digit" });

export default function AdminCommentsPage() {
  const { mode } = useAdminTheme();
  const isDark = mode === "dark";
  const c = {
    card: isDark ? "#0f1422" : "#ffffff",
    border: isDark ? "rgba(255,255,255,0.08)" : "#e2e8f0",
    text: isDark ? "#f8fafc" : "#0f172a",
    muted: isDark ? "#94a3b8" : "#64748b",
    accent: "#f43f5e",
    rowHover: isDark ? "rgba(255,255,255,0.03)" : "#f8fafc",
  };

  const [tab, setTab] = useState<"comments" | "views">("comments");
  const [q, setQ] = useState("");
  const [model, setModel] = useState("");
  const [st, setSt] = useState("all");
  const [poster, setPoster] = useState<string | null>(null);
  const [applied, setApplied] = useState({ q: "", model: "", st: "all", h: "" });

  const [items, setItems] = useState<Item[]>([]);
  const [next, setNext] = useState<string | null>(null);
  const [stats, setStats] = useState<{ total: number; hidden: number; today: number } | null>(null);
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [views, setViews] = useState<ViewRow[] | null>(null);

  const load = useCallback(
    async (before: string | null) => {
      setLoading(true);
      setError("");
      try {
        const sp = new URLSearchParams();
        if (applied.q) sp.set("q", applied.q);
        if (applied.model) sp.set("model", applied.model);
        if (applied.st !== "all") sp.set("st", applied.st);
        if (applied.h) sp.set("h", applied.h);
        if (before) sp.set("before", before);
        const res = await fetch(`/api/admin/comments?${sp}`, { cache: "no-store" });
        const d = await res.json();
        if (!res.ok) throw new Error(d.error || "Failed to load");
        setItems((prev) => (before ? [...prev, ...d.items] : d.items));
        setNext(d.next);
        setStats(d.stats);
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setLoading(false);
      }
    },
    [applied],
  );

  useEffect(() => {
    if (tab !== "comments") return;
    const t = setTimeout(() => load(null), 0);
    return () => clearTimeout(t);
  }, [load, tab]);

  useEffect(() => {
    if (tab !== "views" || views) return;
    fetch("/api/admin/comments?views=1", { cache: "no-store" })
      .then((r) => r.json())
      .then((d) => setViews(d.views || []))
      .catch(() => setViews([]));
  }, [tab, views]);

  function apply(h: string | null = poster) {
    setSelected(new Set());
    setApplied({ q: q.trim(), model: model.trim(), st, h: h || "" });
  }

  async function act(method: "PATCH" | "DELETE", body: Record<string, unknown>, confirmText?: string) {
    if (confirmText && !window.confirm(confirmText)) return;
    const res = await fetch("/api/admin/comments", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (!res.ok) {
      setError((await res.json().catch(() => ({}))).error || "Action failed");
      return;
    }
    setSelected(new Set());
    load(null);
  }

  const toggle = (id: string) =>
    setSelected((s) => {
      const n = new Set(s);
      if (n.has(id)) n.delete(id);
      else n.add(id);
      return n;
    });
  const allSelected = items.length > 0 && items.every((i) => selected.has(i.id));
  const ids = [...selected];

  const label = { fontWeight: 600, color: c.muted, fontSize: "0.72rem", textTransform: "uppercase", letterSpacing: "0.04em" } as const;
  const cardSx = { p: 2, borderRadius: 1.5, border: "1px solid", borderColor: c.border, bgcolor: c.card } as const;

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 2.5 }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 2 }}>
        <Box>
          <Typography sx={{ fontWeight: 800, fontSize: "1.35rem", color: c.text }}>Comments & Views</Typography>
          <Typography sx={{ color: c.muted, fontSize: "0.85rem" }}>
            One comment thread per model, shown on all of its pages. Views are unique per visitor per day.
          </Typography>
        </Box>
        <ToggleButtonGroup size="small" exclusive value={tab} onChange={(_, v) => v && setTab(v)}>
          <ToggleButton value="comments" sx={{ px: 2, fontSize: "0.78rem" }}>Comments</ToggleButton>
          <ToggleButton value="views" sx={{ px: 2, fontSize: "0.78rem" }}>Top views</ToggleButton>
        </ToggleButtonGroup>
      </Box>

      {tab === "views" ? (
        <Card elevation={0} sx={cardSx}>
          <Typography sx={{ ...label, mb: 1.5 }}>Most viewed pages (all time, unique)</Typography>
          {!views ? (
            <CircularProgress size={22} />
          ) : views.length === 0 ? (
            <Typography sx={{ color: c.muted, fontSize: "0.85rem" }}>No views recorded yet.</Typography>
          ) : (
            <Box sx={{ display: "flex", flexDirection: "column" }}>
              {views.map((v, i) => (
                <Box key={v.key} sx={{ display: "flex", gap: 2, alignItems: "center", py: 0.9, borderTop: i ? "1px solid" : "none", borderColor: c.border, fontSize: "0.85rem", color: c.text }}>
                  <Box sx={{ width: 28, color: c.muted, fontVariantNumeric: "tabular-nums" }}>{i + 1}</Box>
                  <Box sx={{ flex: 1, minWidth: 0, overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                    <Box component="span" sx={{ fontWeight: 700 }}>{v.model}</Box>
                    <Box component="span" sx={{ color: c.muted }}> · {v.page}</Box>
                  </Box>
                  {v.href && (
                    <Box component="a" href={v.href} target="_blank" rel="noopener" sx={{ color: c.accent, fontSize: "0.78rem", textDecoration: "none" }}>
                      Open
                    </Box>
                  )}
                  <Box sx={{ fontWeight: 700, fontVariantNumeric: "tabular-nums", minWidth: 60, textAlign: "right" }}>{fmt(v.views)}</Box>
                </Box>
              ))}
            </Box>
          )}
        </Card>
      ) : (
        <>
          <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr 1fr" }, gap: 2 }}>
            {[
              { t: "Total comments", v: stats?.total },
              { t: "Today", v: stats?.today },
              { t: "Hidden", v: stats?.hidden },
            ].map((k) => (
              <Card key={k.t} elevation={0} sx={cardSx}>
                <Typography sx={label}>{k.t}</Typography>
                <Typography sx={{ fontWeight: 800, fontSize: "1.5rem", color: c.text, mt: 0.5 }}>{k.v === undefined ? "–" : fmt(k.v)}</Typography>
              </Card>
            ))}
          </Box>

          <Card elevation={0} sx={{ ...cardSx, display: "flex", gap: 1.5, flexWrap: "wrap", alignItems: "center" }}>
            <TextField size="small" label="Search text or name" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={(e) => e.key === "Enter" && apply()} sx={{ minWidth: 220, flex: 1 }} />
            <TextField size="small" label="Model (name or slug)" value={model} onChange={(e) => setModel(e.target.value)} onKeyDown={(e) => e.key === "Enter" && apply()} sx={{ minWidth: 200, flex: 1 }} />
            <TextField select size="small" label="Status" value={st} onChange={(e) => setSt(e.target.value)} sx={{ minWidth: 130 }}>
              <MenuItem value="all">All</MenuItem>
              <MenuItem value="visible">Visible</MenuItem>
              <MenuItem value="hidden">Hidden</MenuItem>
            </TextField>
            <Button variant="contained" disableElevation onClick={() => apply()} sx={{ bgcolor: c.accent, "&:hover": { bgcolor: "#e11d48" } }}>
              Filter
            </Button>
            <Button
              onClick={() => {
                setQ("");
                setModel("");
                setSt("all");
                setPoster(null);
                setSelected(new Set());
                setApplied({ q: "", model: "", st: "all", h: "" });
              }}
              sx={{ color: c.muted }}
            >
              Clear
            </Button>
            {poster && (
              <Chip
                label={`Poster ${poster.slice(0, 6)}…`}
                onDelete={() => {
                  setPoster(null);
                  apply(null);
                }}
                size="small"
              />
            )}
          </Card>

          {selected.size > 0 && (
            <Card elevation={0} sx={{ ...cardSx, display: "flex", gap: 1, alignItems: "center", flexWrap: "wrap" }}>
              <Typography sx={{ color: c.text, fontSize: "0.85rem", fontWeight: 600, mr: 1 }}>{selected.size} selected</Typography>
              <Button size="small" variant="outlined" onClick={() => act("PATCH", { ids, st: 1 })}>Hide</Button>
              <Button size="small" variant="outlined" onClick={() => act("PATCH", { ids, st: 0 })}>Show</Button>
              <Button size="small" variant="outlined" color="error" onClick={() => act("DELETE", { ids }, `Permanently delete ${selected.size} comment(s)? This can't be undone.`)}>
                Delete
              </Button>
            </Card>
          )}

          {error && <Typography sx={{ color: c.accent, fontSize: "0.85rem" }}>{error}</Typography>}

          <Card elevation={0} sx={{ ...cardSx, p: 0, overflow: "hidden" }}>
            <Box sx={{ display: "flex", alignItems: "center", px: 1, py: 0.5, borderBottom: "1px solid", borderColor: c.border }}>
              <Checkbox size="small" checked={allSelected} onChange={() => setSelected(allSelected ? new Set() : new Set(items.map((i) => i.id)))} />
              <Typography sx={label}>{items.length ? `Showing ${fmt(items.length)}${next ? "+" : ""}` : loading ? "Loading…" : "No comments match"}</Typography>
            </Box>
            {items.map((it) => (
              <Box key={it.id} sx={{ display: "flex", gap: 1, px: 1, py: 1.25, borderBottom: "1px solid", borderColor: c.border, opacity: it.st === 1 ? 0.6 : 1, "&:hover": { bgcolor: c.rowHover } }}>
                <Checkbox size="small" checked={selected.has(it.id)} onChange={() => toggle(it.id)} sx={{ alignSelf: "flex-start" }} />
                <Box sx={{ flex: 1, minWidth: 0 }}>
                  <Box sx={{ display: "flex", gap: 1, alignItems: "baseline", flexWrap: "wrap" }}>
                    <Typography sx={{ fontWeight: 700, fontSize: "0.88rem", color: c.text }}>{it.n}</Typography>
                    <Typography sx={{ fontSize: "0.75rem", color: c.muted }}>
                      on{" "}
                      {it.model.slug ? (
                        <Box component="a" href={it.pg || `/model/${it.model.slug}`} target="_blank" rel="noopener" sx={{ color: c.accent, textDecoration: "none" }}>
                          {it.model.name}
                        </Box>
                      ) : (
                        it.model.name
                      )}
                      {" · "}
                      {when(it.at)}
                    </Typography>
                    {it.st === 1 && <Chip label="Hidden" size="small" sx={{ height: 18, fontSize: "0.65rem" }} />}
                  </Box>
                  <Typography sx={{ fontSize: "0.86rem", color: c.text, whiteSpace: "pre-line", wordBreak: "break-word", mt: 0.25 }}>{it.t}</Typography>
                  {it.pg && <Typography sx={{ fontSize: "0.7rem", color: c.muted, mt: 0.25 }}>{it.pg}</Typography>}
                  <Box sx={{ display: "flex", gap: 0.5, mt: 0.5, flexWrap: "wrap" }}>
                    <Button size="small" sx={{ fontSize: "0.72rem", minWidth: 0, color: c.muted }} onClick={() => act("PATCH", { ids: [it.id], st: it.st === 1 ? 0 : 1 })}>
                      {it.st === 1 ? "Show" : "Hide"}
                    </Button>
                    <Button size="small" color="error" sx={{ fontSize: "0.72rem", minWidth: 0 }} onClick={() => act("DELETE", { ids: [it.id] }, "Permanently delete this comment? This can't be undone.")}>
                      Delete
                    </Button>
                    <Button size="small" sx={{ fontSize: "0.72rem", minWidth: 0, color: c.muted }} onClick={() => { setModel(it.modelId); setApplied((a) => ({ ...a, model: it.modelId })); }}>
                      This model
                    </Button>
                    {it.h && (
                      <>
                        <Button size="small" sx={{ fontSize: "0.72rem", minWidth: 0, color: c.muted }} onClick={() => { setPoster(it.h); apply(it.h); }}>
                          All by poster
                        </Button>
                        <Button size="small" color="error" sx={{ fontSize: "0.72rem", minWidth: 0 }} onClick={() => act("DELETE", { h: it.h }, "Permanently delete EVERY comment from this poster (same network)? This can't be undone.")}>
                          Delete all by poster
                        </Button>
                      </>
                    )}
                  </Box>
                </Box>
              </Box>
            ))}
            {next && (
              <Box sx={{ p: 1.5, textAlign: "center" }}>
                <Button onClick={() => load(next)} disabled={loading} sx={{ color: c.accent }}>
                  {loading ? "Loading…" : "Load more"}
                </Button>
              </Box>
            )}
          </Card>
        </>
      )}
    </Box>
  );
}
