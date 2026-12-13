"use client";

import { useEffect, useState } from "react";
import { VIEWS_EVENT } from "@/components/public/analytics-beacon";

const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

/**
 * Unique-view counter. Renders a fixed-size pill (no layout shift); the number is
 * filled in from the page's single analytics ping — it never makes its own request.
 */
export default function ViewCount({ k, className = "" }: { k?: string | null; className?: string }) {
  const [views, setViews] = useState<number | null>(null);

  useEffect(() => {
    if (!k) return;
    const on = (e: Event) => {
      const d = (e as CustomEvent<{ k: string; v: number }>).detail;
      if (d?.k === k) setViews(d.v);
    };
    window.addEventListener(VIEWS_EVENT, on);
    return () => window.removeEventListener(VIEWS_EVENT, on);
  }, [k]);

  if (!k) return null;
  return (
    <span
      data-vk={k}
      className={`inline-flex items-center gap-1.5 text-xs font-semibold text-slate-300 tabular-nums ${className}`}
      title={views === null ? "Unique views" : `${views.toLocaleString("en-US")} unique view${views === 1 ? "" : "s"}`}
    >
      <svg viewBox="0 0 24 24" width="15" height="15" aria-hidden="true" fill="#f43f5e">
        <path d="M12 4.5C7 4.5 2.73 7.61 1 12c1.73 4.39 6 7.5 11 7.5s9.27-3.11 11-7.5c-1.73-4.39-6-7.5-11-7.5M12 17c-2.76 0-5-2.24-5-5s2.24-5 5-5 5 2.24 5 5-2.24 5-5 5m0-8c-1.66 0-3 1.34-3 3s1.34 3 3 3 3-1.34 3-3-1.34-3-3-3" />
      </svg>
      <span className="inline-block min-w-[2.5ch]">{views === null ? "–" : compact.format(views)}</span>
      <span className="text-slate-400 font-medium">{views === 1 ? "view" : "views"}</span>
    </span>
  );
}
