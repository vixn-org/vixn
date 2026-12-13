"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

export const VIEWS_EVENT = "vixn:views";

/**
 * One tiny page-view ping per navigation, sent after the browser is idle — never
 * blocks rendering, no cookies, no third-party script.
 *
 * On pages that show a view counter (an element with data-vk), the same request
 * also records the unique view and returns the count, broadcast via VIEWS_EVENT.
 */
export default function AnalyticsBeacon() {
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") return;
    if (navigator.webdriver) return; // automated browsers

    const referrer = first.current ? document.referrer : "";
    first.current = false;

    const send = () => {
      try {
        // Read the key when sending, so the new page's DOM is in place.
        const k = document.querySelector("[data-vk]")?.getAttribute("data-vk") || undefined;
        // The external referrer only matters for the landing page of a visit.
        const payload = JSON.stringify({ p: pathname, r: referrer, k });
        if (k) {
          fetch("/api/collect", { method: "POST", body: payload, keepalive: true })
            .then((r) => (r.status === 200 ? r.json() : null))
            .then((d) => {
              if (d && typeof d.v === "number") {
                window.dispatchEvent(new CustomEvent(VIEWS_EVENT, { detail: { k, v: d.v } }));
              }
            })
            .catch(() => {});
          return;
        }
        const blob = new Blob([payload], { type: "text/plain" });
        if (!navigator.sendBeacon?.("/api/collect", blob)) {
          fetch("/api/collect", { method: "POST", body: payload, keepalive: true }).catch(() => {});
        }
      } catch {
        /* never break the page */
      }
    };

    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(send, { timeout: 2000 });
    else setTimeout(send, 1000);
  }, [pathname]);

  return null;
}
