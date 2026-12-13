import { after } from "next/server";
import { VIEW_KEY_RE, hitFromRequest, recordHit, recordUniqueView } from "@/lib/analytics";
import { SITE_HOST } from "@/lib/site";

export const dynamic = "force-dynamic";

const NO_CONTENT = () =>
  new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

/**
 * Page-view beacon (one request per page view, sent when the browser is idle).
 *  - Plain pages: 204 immediately; the analytics write happens after the response.
 *  - Model pages (body.k = view key): records the unique view and returns the
 *    current count { v } so the page can show it, still without any extra request.
 * Never errors to the client.
 */
export async function POST(req: Request) {
  try {
    // Same-site only; ignore oversized or malformed payloads.
    const origin = req.headers.get("origin") || "";
    if (origin && !origin.includes(SITE_HOST.replace(/^www\./, "")) && !origin.includes("localhost") && !origin.includes("netlify.app")) {
      return NO_CONTENT();
    }
    const text = await req.text();
    if (!text || text.length > 1024) return NO_CONTENT();
    const body = JSON.parse(text) as { p?: unknown; r?: unknown; k?: unknown };
    const hit = hitFromRequest(req, body, SITE_HOST);
    if (!hit) return NO_CONTENT();

    const key = typeof body.k === "string" && VIEW_KEY_RE.test(body.k) && hit.path.startsWith("/model/") ? body.k : null;
    if (key) {
      try {
        const { views, visitorNew } = await recordUniqueView(hit, key);
        after(() => recordHit(hit, { visitorNew }).catch((e) => console.error("analytics write failed:", e?.message)));
        return Response.json({ v: views }, { headers: { "Cache-Control": "no-store" } });
      } catch (e) {
        console.error("view write failed:", (e as Error)?.message);
      }
    }
    after(() => recordHit(hit).catch((e) => console.error("analytics write failed:", e?.message)));
  } catch {
    /* ignore */
  }
  return NO_CONTENT();
}
