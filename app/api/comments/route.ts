import { NextResponse } from "next/server";
import mongoose from "mongoose";
import connectDB from "@/lib/db";
import Comment from "@/lib/models/comment";
import Model from "@/lib/models/model";
import { clientIp, isBot } from "@/lib/analytics";
import { PAGE_SIZE, cleanName, ipHash, isObjectId, rateLimited, toPublic, validateText } from "@/lib/comments";
import { SITE_HOST } from "@/lib/site";

export const dynamic = "force-dynamic";

/**
 * GET /api/comments?m=<modelId>[&before=<commentId>]
 * Newest first, 20 per page, cursor-paginated on _id (index {m, st, _id}) so page
 * 50,000 is as fast as page 1. Responses are CDN-cached for 30s, so a popular
 * thread costs the database about two queries a minute, no matter the traffic.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  const m = url.searchParams.get("m");
  const before = url.searchParams.get("before");
  if (!isObjectId(m) || (before && !isObjectId(before))) {
    return NextResponse.json({ error: "Bad request" }, { status: 400 });
  }
  try {
    await connectDB();
    const mid = new mongoose.Types.ObjectId(m);
    const filter: Record<string, unknown> = { m: mid, st: 0 };
    if (before) filter._id = { $lt: new mongoose.Types.ObjectId(before) };

    const [rows, total] = await Promise.all([
      Comment.find(filter).sort({ _id: -1 }).limit(PAGE_SIZE + 1).select("n t").lean(),
      before ? Promise.resolve(undefined) : Comment.countDocuments({ m: mid, st: 0 }),
    ]);
    const items = rows.slice(0, PAGE_SIZE).map(toPublic);
    const next = rows.length > PAGE_SIZE ? items[items.length - 1].id : null;

    return NextResponse.json(
      { items, next, total },
      {
        headers: {
          "Cache-Control": "public, max-age=0, must-revalidate",
          "Netlify-CDN-Cache-Control": "public, s-maxage=30, stale-while-revalidate=120",
          "CDN-Cache-Control": "public, s-maxage=30, stale-while-revalidate=120",
        },
      },
    );
  } catch (e) {
    console.error("GET /api/comments error:", (e as Error).message);
    return NextResponse.json({ error: "Could not load comments" }, { status: 503, headers: { "Cache-Control": "no-store" } });
  }
}

/** POST { m, n, t, pg, hp (honeypot), el (ms the form was open) } */
export async function POST(req: Request) {
  const noStore = { "Cache-Control": "no-store" };
  try {
    const origin = req.headers.get("origin") || "";
    const ownOrigin = origin.includes(SITE_HOST.replace(/^www\./, "")) || origin.includes("localhost") || origin.includes("netlify.app");
    const ua = req.headers.get("user-agent") || "";
    if (!ownOrigin || isBot(ua)) return NextResponse.json({ error: "Not allowed" }, { status: 403, headers: noStore });

    const raw = await req.text();
    if (raw.length > 4096) return NextResponse.json({ error: "Too large" }, { status: 413, headers: noStore });
    const body = JSON.parse(raw || "{}") as { m?: unknown; n?: unknown; t?: unknown; pg?: unknown; hp?: unknown; el?: unknown };

    if (!isObjectId(body.m)) return NextResponse.json({ error: "Bad request" }, { status: 400, headers: noStore });
    const v = validateText(body.t);
    if (!v.ok) return NextResponse.json({ error: v.error }, { status: 400, headers: noStore });
    const name = cleanName(body.n);
    const fake = { comment: { id: new mongoose.Types.ObjectId().toString(), n: name, t: v.text, at: new Date().toISOString() } };

    // Bots fill the hidden field or submit instantly: pretend success, store nothing.
    if ((typeof body.hp === "string" && body.hp) || typeof body.el !== "number" || body.el < 2500) {
      return NextResponse.json(fake, { status: 201, headers: noStore });
    }

    await connectDB();
    const h = ipHash(clientIp(req.headers));
    if (await rateLimited(h)) {
      return NextResponse.json({ error: "You're commenting too fast. Please wait a few minutes." }, { status: 429, headers: noStore });
    }

    const mid = new mongoose.Types.ObjectId(body.m);
    if (!(await Model.exists({ _id: mid, status: "published" }))) {
      return NextResponse.json({ error: "Not found" }, { status: 404, headers: noStore });
    }

    const pg = typeof body.pg === "string" && body.pg.startsWith("/model/") ? body.pg.split(/[?#]/)[0].slice(0, 160) : undefined;
    const doc = await Comment.create({ m: mid, n: name, t: v.text, pg, h, st: 0 });
    return NextResponse.json({ comment: toPublic(doc) }, { status: 201, headers: noStore });
  } catch (e) {
    console.error("POST /api/comments error:", (e as Error).message);
    return NextResponse.json({ error: "Could not post comment. Please try again." }, { status: 500, headers: noStore });
  }
}
