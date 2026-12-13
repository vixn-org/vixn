import { after } from "next/server";
import { hitFromRequest, recordHit } from "@/lib/analytics";
import { SITE_HOST } from "@/lib/site";

export const dynamic = "force-dynamic";

const NO_CONTENT = () =>
  new Response(null, { status: 204, headers: { "Cache-Control": "no-store" } });

/**
 * Page-view beacon. Responds 204 immediately; the DB write happens after the
 * response (after()), so visitors never wait on MongoDB. Never errors to the client.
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
    const body = JSON.parse(text) as { p?: unknown; r?: unknown };
    const hit = hitFromRequest(req, body, SITE_HOST);
    if (hit) after(() => recordHit(hit).catch((e) => console.error("analytics write failed:", e?.message)));
  } catch {
    /* ignore */
  }
  return NO_CONTENT();
}
