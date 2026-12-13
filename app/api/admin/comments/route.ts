import { NextResponse } from "next/server";
import mongoose from "mongoose";
import { auth } from "@/lib/auth";
import connectDB from "@/lib/db";
import Comment from "@/lib/models/comment";
import Model from "@/lib/models/model";
import { isObjectId } from "@/lib/comments";

export const dynamic = "force-dynamic";

const H = { "Cache-Control": "private, no-store" };
const LIMIT = 50;

async function guard() {
  const session = await auth();
  return session?.user && (session.user as { role?: string }).role === "admin";
}

const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Resolve "model" filter (id, slug or name fragment) to model ids. */
async function modelIds(q: string): Promise<mongoose.Types.ObjectId[]> {
  if (/^[a-f0-9]{24}$/.test(q)) return [new mongoose.Types.ObjectId(q)];
  const rx = new RegExp(esc(q), "i");
  const ms = await Model.find({ $or: [{ slug: q.toLowerCase() }, { name: rx }] }).select("_id").limit(50).lean();
  return ms.map((m) => m._id as mongoose.Types.ObjectId);
}

/** Label page_views keys: <modelId>[:p|:v] or <mediaId>. */
async function topViews(limit: number) {
  const db = mongoose.connection.db!;
  const col = db.collection<{ _id: string; v: number }>("page_views");
  await col.createIndex({ v: -1 }).catch(() => undefined);
  const rows = await col.find({}).sort({ v: -1 }).limit(limit).toArray();
  const ids = [...new Set(rows.map((r) => r._id.split(":")[0]))].filter(isObjectId).map((i) => new mongoose.Types.ObjectId(i));
  const [models, media] = await Promise.all([
    Model.find({ _id: { $in: ids } }).select("name slug").lean(),
    Model.aggregate([
      { $match: { "media._id": { $in: ids } } },
      { $unwind: "$media" },
      { $match: { "media._id": { $in: ids } } },
      { $project: { name: 1, slug: 1, "media._id": 1, "media.type": 1, "media.title": 1 } },
    ]),
  ]);
  const byModel = new Map(models.map((m) => [String(m._id), m]));
  const byMedia = new Map(media.map((m) => [String(m.media._id), m]));
  return rows.map((r) => {
    const [id, kind] = r._id.split(":");
    const m = byModel.get(id);
    if (m) {
      const page = kind === "p" ? "Photos" : kind === "v" ? "Videos" : "Profile";
      return { key: r._id, views: r.v, model: m.name, page, href: `/model/${m.slug}${kind === "p" ? "/photos" : kind === "v" ? "/videos" : ""}` };
    }
    const x = byMedia.get(id);
    if (x) {
      return { key: r._id, views: r.v, model: x.name, page: `${x.media.type === "video" ? "Video" : "Photo"}: ${x.media.title || "untitled"}`, href: `/model/${x.slug}` };
    }
    return { key: r._id, views: r.v, model: "(deleted)", page: "", href: "" };
  });
}

/**
 * GET /api/admin/comments
 *   ?q=text  &model=<id|slug|name>  &st=all|visible|hidden  &h=<poster hash>  &before=<id>
 *   ?views=1  -> top viewed pages
 */
export async function GET(req: Request) {
  if (!(await guard())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  try {
    await connectDB();
    const sp = new URL(req.url).searchParams;
    if (sp.get("views")) return NextResponse.json({ views: await topViews(50) }, { headers: H });

    const filter: Record<string, unknown> = {};
    const st = sp.get("st");
    if (st === "visible") filter.st = 0;
    if (st === "hidden") filter.st = 1;
    const model = (sp.get("model") || "").trim();
    if (model) filter.m = { $in: await modelIds(model) };
    const h = sp.get("h");
    if (h && /^[a-f0-9]{16}$/.test(h)) filter.h = h;
    const q = (sp.get("q") || "").trim().slice(0, 100);
    if (q) filter.$or = [{ t: new RegExp(esc(q), "i") }, { n: new RegExp(esc(q), "i") }];
    const before = sp.get("before");
    if (isObjectId(before)) filter._id = { $lt: new mongoose.Types.ObjectId(before) };

    const startOfDay = new Date();
    startOfDay.setHours(0, 0, 0, 0);
    const [rows, total, hidden, today] = await Promise.all([
      Comment.find(filter).sort({ _id: -1 }).limit(LIMIT + 1).maxTimeMS(10_000).lean(),
      Comment.estimatedDocumentCount(),
      Comment.countDocuments({ st: 1 }),
      Comment.countDocuments({ _id: { $gte: mongoose.Types.ObjectId.createFromTime(Math.floor(startOfDay.getTime() / 1000)) } }),
    ]);
    const page = rows.slice(0, LIMIT);
    const models = await Model.find({ _id: { $in: [...new Set(page.map((c) => String(c.m)))] } }).select("name slug").lean();
    const byId = new Map(models.map((m) => [String(m._id), { name: m.name, slug: m.slug }]));

    return NextResponse.json(
      {
        items: page.map((c) => ({
          id: String(c._id),
          at: c._id.getTimestamp().toISOString(),
          n: c.n,
          t: c.t,
          st: c.st,
          pg: c.pg || null,
          h: c.h || null,
          model: byId.get(String(c.m)) || { name: "(deleted model)", slug: "" },
          modelId: String(c.m),
        })),
        next: rows.length > LIMIT ? String(page[page.length - 1]._id) : null,
        stats: { total, hidden, today },
      },
      { headers: H },
    );
  } catch (e) {
    console.error("GET /api/admin/comments error:", e);
    return NextResponse.json({ error: "Failed to load comments (try a narrower filter)" }, { status: 500 });
  }
}

/** PATCH { ids: string[], st: 0 | 1 }  — show / hide */
export async function PATCH(req: Request) {
  if (!(await guard())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { ids, st } = (await req.json().catch(() => ({}))) as { ids?: unknown; st?: unknown };
  const list = Array.isArray(ids) ? ids.filter(isObjectId).slice(0, 500) : [];
  if (!list.length || (st !== 0 && st !== 1)) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  await connectDB();
  const r = await Comment.updateMany({ _id: { $in: list.map((i) => new mongoose.Types.ObjectId(i)) } }, { $set: { st } });
  return NextResponse.json({ updated: r.modifiedCount }, { headers: H });
}

/** DELETE { ids: string[] }  or  { h: "<poster hash>" } (everything from one poster) */
export async function DELETE(req: Request) {
  if (!(await guard())) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  const { ids, h } = (await req.json().catch(() => ({}))) as { ids?: unknown; h?: unknown };
  await connectDB();
  if (typeof h === "string" && /^[a-f0-9]{16}$/.test(h)) {
    const r = await Comment.deleteMany({ h });
    return NextResponse.json({ deleted: r.deletedCount }, { headers: H });
  }
  const list = Array.isArray(ids) ? ids.filter(isObjectId).slice(0, 500) : [];
  if (!list.length) return NextResponse.json({ error: "Bad request" }, { status: 400 });
  const r = await Comment.deleteMany({ _id: { $in: list.map((i) => new mongoose.Types.ObjectId(i)) } });
  return NextResponse.json({ deleted: r.deletedCount }, { headers: H });
}
