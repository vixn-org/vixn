"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";

/**
 * One tiny page-view ping per navigation, sent with navigator.sendBeacon after the
 * browser is idle — never blocks rendering, no cookies, no third-party script.
 */
export default function AnalyticsBeacon() {
  const pathname = usePathname();
  const first = useRef(true);

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;
    const host = window.location.hostname;
    if (host === "localhost" || host === "127.0.0.1") return;
    if (navigator.webdriver) return; // automated browsers

    const payload = JSON.stringify({
      p: pathname,
      // The external referrer only matters for the landing page of a visit.
      r: first.current ? document.referrer : "",
    });
    first.current = false;

    const send = () => {
      try {
        const blob = new Blob([payload], { type: "text/plain" });
        if (!navigator.sendBeacon?.("/api/collect", blob)) {
          fetch("/api/collect", { method: "POST", body: payload, keepalive: true }).catch(() => {});
        }
      } catch {
        /* never break the page */
      }
    };

    const w = window as Window & { requestIdleCallback?: (cb: () => void, o?: { timeout: number }) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(send, { timeout: 3000 });
    else setTimeout(send, 1500);
  }, [pathname]);

  return null;
}
