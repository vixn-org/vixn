"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { Box, Card, Typography, ToggleButton, ToggleButtonGroup, CircularProgress } from "@mui/material";
import { useAdminTheme } from "@/components/admin/mui-theme-provider";

type Row = { key: string; count: number };
interface Live {
  total: number;
  countries: Row[];
  pages: Row[];
  devices: Row[];
}
interface Summary {
  live: Live;
  range: { from: string; to: string; days: number };
  totals: { pageviews: number; visitors: number };
  series: { day: string; pageviews: number; visitors: number }[];
  hours: { hour: string; pageviews: number }[];
  countries: Row[];
  pages: Row[];
  referrers: Row[];
  devices: Row[];
}

const RANGES = [
  { label: "Today", days: 1 },
  { label: "7 days", days: 7 },
  { label: "30 days", days: 30 },
  { label: "90 days", days: 90 },
];

const regionNames = typeof Intl !== "undefined" && "DisplayNames" in Intl ? new Intl.DisplayNames(["en"], { type: "region" }) : null;

function flag(code: string) {
  if (!/^[A-Z]{2}$/.test(code) || code === "XX") return "🌐";
  return String.fromCodePoint(...code.split("").map((c) => 127397 + c.charCodeAt(0)));
}
function countryName(code: string) {
  if (code === "XX") return "Unknown";
  try {
    return regionNames?.of(code) || code;
  } catch {
    return code;
  }
}
const fmt = (n: number) => n.toLocaleString("en-US");

type Colors = { card: string; border: string; text: string; muted: string; bar: string };

function RowList({ title, rows, render, empty, c }: { title: string; rows: Row[]; render: (r: Row) => React.ReactNode; empty: string; c: Colors }) {
  const max = Math.max(1, ...rows.map((r) => r.count));
  const label = { fontWeight: 600, color: c.muted, fontSize: "0.72rem", textTransform: "uppercase", letterSpacing: "0.04em" } as const;
  return (
    <Card elevation={0} sx={{ p: 2, borderRadius: 1.5, border: "1px solid", borderColor: c.border, bgcolor: c.card }}>
      <Typography sx={{ ...label, mb: 1.5 }}>{title}</Typography>
      {rows.length === 0 ? (
        <Typography sx={{ color: c.muted, fontSize: "0.85rem" }}>{empty}</Typography>
      ) : (
        <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
          {rows.map((r) => (
            <Box key={r.key} sx={{ position: "relative", borderRadius: 1, overflow: "hidden", px: 1, py: 0.6 }}>
              <Box sx={{ position: "absolute", inset: 0, width: `${(r.count / max) * 100}%`, bgcolor: c.bar }} />
              <Box sx={{ position: "relative", display: "flex", justifyContent: "space-between", gap: 2, fontSize: "0.85rem", color: c.text }}>
                <Box component="span" sx={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap" }}>
                  {render(r)}
                </Box>
                <Box component="span" sx={{ fontWeight: 600, fontVariantNumeric: "tabular-nums" }}>{fmt(r.count)}</Box>
              </Box>
            </Box>
          ))}
        </Box>
      )}
    </Card>
  );
}

export default function AnalyticsPage() {
  const { mode } = useAdminTheme();
  const isDark = mode === "dark";
  const [days, setDays] = useState(7);
  const [data, setData] = useState<Summary | null>(null);
  const [live, setLive] = useState<Live | null>(null);
  const [error, setError] = useState("");
  const [updated, setUpdated] = useState<Date | null>(null);

  const c = {
    card: isDark ? "#0f1422" : "#ffffff",
    border: isDark ? "rgba(255,255,255,0.08)" : "#e2e8f0",
    text: isDark ? "#f8fafc" : "#0f172a",
    muted: isDark ? "#94a3b8" : "#64748b",
    bar: isDark ? "rgba(244,63,94,0.18)" : "rgba(244,63,94,0.12)",
    accent: "#f43f5e",
    green: "#10b981",
  };

  const loadSummary = useCallback(async () => {
    try {
      const res = await fetch(`/api/admin/analytics?days=${days}`, { cache: "no-store" });
      if (!res.ok) throw new Error((await res.json()).error || "Failed to load");
      const json: Summary = await res.json();
      setData(json);
      setLive(json.live);
      setUpdated(new Date());
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }, [days]);

  const loadLive = useCallback(async () => {
    if (document.visibilityState !== "visible") return;
    try {
      const res = await fetch("/api/admin/analytics?live=1", { cache: "no-store" });
      if (res.ok) {
        setLive((await res.json()).live);
        setUpdated(new Date());
      }
    } catch {
      /* keep last value */
    }
  }, []);

  useEffect(() => {
    // Initial load is deferred a tick (state is only set after the fetch resolves).
    const first = setTimeout(loadSummary, 0);
    const s = setInterval(loadSummary, 60_000); // full refresh each minute
    const l = setInterval(loadLive, 15_000); // live counter every 15s (only while tab visible)
    return () => {
      clearTimeout(first);
      clearInterval(s);
      clearInterval(l);
    };
  }, [loadSummary, loadLive]);

  const chart = useMemo(() => {
    if (!data) return [];
    return days === 1
      ? data.hours.map((h) => ({ label: `${h.hour}:00`, value: h.pageviews, sub: 0 }))
      : data.series.map((s) => ({ label: s.day.slice(5), value: s.pageviews, sub: s.visitors }));
  }, [data, days]);

  const cardSx = { p: 2, borderRadius: 1.5, border: "1px solid", borderColor: c.border, bgcolor: c.card } as const;
  const label = { fontWeight: 600, color: c.muted, fontSize: "0.72rem", textTransform: "uppercase", letterSpacing: "0.04em" } as const;

  const maxBar = Math.max(1, ...chart.map((p) => p.value));

  return (
    <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
      {/* Header */}
      <Box
        sx={{
          display: "flex",
          flexDirection: { xs: "column", sm: "row" },
          alignItems: { xs: "flex-start", sm: "center" },
          justifyContent: "space-between",
          gap: 2,
          pb: 1,
          borderBottom: "1px solid",
          borderColor: c.border,
        }}
      >
        <Box>
          <Typography sx={{ fontSize: "1.5rem", fontWeight: 800, color: c.text }}>Analytics</Typography>
          <Typography sx={{ color: c.muted, fontSize: "0.85rem" }}>
            Real-time visitors and traffic. Cookie-free · updated {updated ? updated.toLocaleTimeString() : "…"}
          </Typography>
        </Box>
        <ToggleButtonGroup size="small" exclusive value={days} onChange={(_, v) => {
            if (v) {
              setData(null);
              setDays(v);
            }
          }}>
          {RANGES.map((r) => (
            <ToggleButton key={r.days} value={r.days} sx={{ textTransform: "none", px: 1.5 }}>
              {r.label}
            </ToggleButton>
          ))}
        </ToggleButtonGroup>
      </Box>

      {error && <Typography sx={{ color: "#ef4444", fontSize: "0.85rem" }}>{error}</Typography>}

      {/* KPIs */}
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr 1fr", md: "repeat(4, 1fr)" }, gap: 2 }}>
        <Card elevation={0} sx={cardSx}>
          <Typography sx={label}>Live now</Typography>
          <Box sx={{ display: "flex", alignItems: "center", gap: 1, mt: 1 }}>
            <Box
              sx={{
                width: 10,
                height: 10,
                borderRadius: "50%",
                bgcolor: c.green,
                boxShadow: `0 0 0 0 ${c.green}`,
                animation: "pulse 1.8s infinite",
                "@keyframes pulse": {
                  "0%": { boxShadow: "0 0 0 0 rgba(16,185,129,0.6)" },
                  "70%": { boxShadow: "0 0 0 10px rgba(16,185,129,0)" },
                  "100%": { boxShadow: "0 0 0 0 rgba(16,185,129,0)" },
                },
              }}
            />
            <Typography sx={{ fontSize: "1.9rem", fontWeight: 800, color: c.text, lineHeight: 1 }}>
              {live ? fmt(live.total) : "–"}
            </Typography>
          </Box>
          <Typography sx={{ color: c.muted, fontSize: "0.72rem", mt: 0.75 }}>active in the last 5 min</Typography>
        </Card>
        {[
          { t: "Page views", v: data?.totals.pageviews },
          { t: days === 1 ? "Visitors today" : "Daily visitors (sum)", v: data?.totals.visitors },
          {
            t: "Views / visitor",
            v: data && data.totals.visitors ? Math.round((data.totals.pageviews / data.totals.visitors) * 10) / 10 : undefined,
          },
        ].map((k) => (
          <Card key={k.t} elevation={0} sx={cardSx}>
            <Typography sx={label}>{k.t}</Typography>
            <Typography sx={{ fontSize: "1.9rem", fontWeight: 800, color: c.text, mt: 1, lineHeight: 1 }}>
              {k.v === undefined ? "–" : fmt(k.v)}
            </Typography>
            <Typography sx={{ color: c.muted, fontSize: "0.72rem", mt: 0.75 }}>
              {RANGES.find((r) => r.days === days)?.label}
            </Typography>
          </Card>
        ))}
      </Box>

      {/* Chart */}
      <Card elevation={0} sx={cardSx}>
        <Typography sx={{ ...label, mb: 2 }}>{days === 1 ? "Page views by hour (today)" : "Page views & visitors per day"}</Typography>
        {!data ? (
          <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
            <CircularProgress size={24} />
          </Box>
        ) : (
          <Box sx={{ display: "flex", alignItems: "flex-end", gap: "3px", height: 180 }}>
            {chart.map((p) => (
              <Box
                key={p.label}
                title={`${p.label}: ${fmt(p.value)} views${days === 1 ? "" : ` · ${fmt(p.sub)} visitors`}`}
                sx={{ flex: 1, minWidth: 2, height: "100%", display: "flex", flexDirection: "column", justifyContent: "flex-end", position: "relative" }}
              >
                <Box sx={{ height: `${(p.value / maxBar) * 100}%`, bgcolor: c.accent, opacity: 0.85, borderRadius: "3px 3px 0 0", minHeight: p.value ? 2 : 0 }} />
                {days !== 1 && p.sub > 0 && (
                  <Box sx={{ position: "absolute", left: "20%", right: "20%", bottom: `${(p.sub / maxBar) * 100}%`, height: 2, bgcolor: c.green }} />
                )}
              </Box>
            ))}
          </Box>
        )}
        {data && chart.length > 0 && (
          <Box sx={{ display: "flex", justifyContent: "space-between", mt: 1, color: c.muted, fontSize: "0.7rem" }}>
            <span>{chart[0].label}</span>
            <span>{chart[Math.floor(chart.length / 2)].label}</span>
            <span>{chart[chart.length - 1].label}</span>
          </Box>
        )}
      </Card>

      {/* Live breakdown */}
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 2 }}>
        <RowList
          c={c}
          title="Live · countries"
          rows={live?.countries || []}
          empty="No one online right now."
          render={(r) => (
            <>
              {flag(r.key)} {countryName(r.key)}
            </>
          )}
        />
        <RowList
          c={c}
          title="Live · pages being viewed"
          rows={live?.pages || []}
          empty="No one online right now."
          render={(r) => (
            <a href={r.key} target="_blank" rel="noreferrer" style={{ color: "inherit", textDecoration: "none" }}>
              {r.key}
            </a>
          )}
        />
      </Box>

      {/* Range breakdown */}
      <Box sx={{ display: "grid", gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" }, gap: 2 }}>
        <RowList
          c={c}
          title="Top countries"
          rows={data?.countries || []}
          empty="No data yet."
          render={(r) => (
            <>
              {flag(r.key)} {countryName(r.key)}
            </>
          )}
        />
        <RowList
          c={c}
          title="Top pages"
          rows={data?.pages || []}
          empty="No data yet."
          render={(r) => (
            <a href={r.key} target="_blank" rel="noreferrer" style={{ color: "inherit", textDecoration: "none" }}>
              {r.key}
            </a>
          )}
        />
        <RowList c={c} title="Traffic sources" rows={data?.referrers || []} empty="No data yet." render={(r) => r.key} />
        <RowList
          c={c}
          title="Devices"
          rows={data?.devices || []}
          empty="No data yet."
          render={(r) => r.key.charAt(0).toUpperCase() + r.key.slice(1)}
        />
      </Box>
    </Box>
  );
}
