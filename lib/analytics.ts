import { createHash } from "crypto";
import mongoose, { type mongo } from "mongoose";
import connectDB from "@/lib/db";

/**
 * Lightweight, privacy-friendly analytics (no cookies, no raw event log).
 *
 * Storage stays small and self-cleaning:
 *  - analytics_stats     one counter doc per (day, dimension, key), $inc'd.
 *                        Auto-deleted by TTL (high-cardinality dims sooner).
 *  - analytics_visitors  one doc per (day, visitor-hash) to count uniques. TTL 2 days.
 *  - analytics_live      one doc per active visitor. TTL 5 minutes -> "live now".
 *  - page_views          one counter doc per model page (unique views, kept forever).
 *
 * Visitor identity = sha256(secret + day + ip + user-agent), truncated. It rotates
 * daily and can't be reversed, so no personal data or cookie banner is needed.
 */

const TZ = process.env.ANALYTICS_TZ || "Asia/Kolkata";
const SALT = process.env.AUTH_SECRET || process.env.NEXTAUTH_SECRET || "vixn-analytics";

export const LIVE_WINDOW_SECONDS = 300;
const RETENTION_DAYS: Record<string, number> = {
  pv: 400,
  uv: 400,
  hour: 35,
  country: 400,
  device: 400,
  path: 60,
  ref: 90,
};

const BOT_RE =
  /bot|crawl|spider|slurp|bingpreview|facebookexternalhit|embedly|quora link|whatsapp|telegram|discord|headless|lighthouse|pagespeed|gtmetrix|pingdom|uptime|curl|wget|python|axios|node-fetch|go-http|java\/|httpclient|semrush|ahrefs|mj12|dotbot|petal|bytespider|gptbot|claudebot|perplexity|yandex(?!browser)|baidu|sogou|duckduck|applebot/i;

export function isBot(ua: string): boolean {
  return !ua || ua.length < 20 || BOT_RE.test(ua);
}

function dayAndHour(d = new Date()): { day: string; hour: string } {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    hourCycle: "h23",
  }).formatToParts(d);
  const get = (t: string) => parts.find((p) => p.type === t)?.value || "00";
  return { day: `${get("year")}-${get("month")}-${get("day")}`, hour: get("hour") };
}

export function todayKey(): string {
  return dayAndHour().day;
}

export function dayKeyDaysAgo(n: number): string {
  return dayAndHour(new Date(Date.now() - n * 86_400_000)).day;
}

/** Country from host-provided geo headers (Netlify, Cloudflare, Vercel). */
export function countryFromHeaders(h: Headers): string {
  const nfGeo = h.get("x-nf-geo");
  if (nfGeo) {
    try {
      const geo = JSON.parse(Buffer.from(nfGeo, "base64").toString("utf8"));
      if (geo?.country?.code) return String(geo.country.code).toUpperCase();
    } catch {
      /* fall through */
    }
  }
  const c = h.get("x-country") || h.get("cf-ipcountry") || h.get("x-vercel-ip-country") || "";
  return /^[A-Za-z]{2}$/.test(c) ? c.toUpperCase() : "XX";
}

export function clientIp(h: Headers): string {
  return (
    h.get("x-nf-client-connection-ip") ||
    h.get("cf-connecting-ip") ||
    (h.get("x-forwarded-for") || "").split(",")[0].trim() ||
    h.get("x-real-ip") ||
    ""
  );
}

function deviceFromUa(ua: string): "mobile" | "tablet" | "desktop" {
  if (/ipad|tablet|kindle|silk|playbook/i.test(ua) || (/android/i.test(ua) && !/mobile/i.test(ua))) return "tablet";
  if (/mobi|iphone|ipod|android|blackberry|opera mini|iemobile/i.test(ua)) return "mobile";
  return "desktop";
}

/** Normalise a path: no query/hash, no trailing slash, capped length. */
export function cleanPath(p: unknown): string | null {
  if (typeof p !== "string" || !p.startsWith("/")) return null;
  let path = p.split(/[?#]/)[0].replace(/\/{2,}/g, "/");
  if (path.length > 1) path = path.replace(/\/+$/, "");
  if (path.startsWith("/admin") || path.startsWith("/api")) return null;
  return path.slice(0, 160);
}

/** Referrer host, grouped; own site and empty count as "direct". */
export function cleanReferrer(r: unknown, ownHost: string): string {
  if (typeof r !== "string" || !r) return "direct";
  try {
    const host = new URL(r).hostname.replace(/^www\./, "").toLowerCase();
    if (!host || host === ownHost.replace(/^www\./, "")) return "direct";
    if (/(^|\.)google\./.test(host)) return "google";
    if (/(^|\.)bing\.com$/.test(host)) return "bing";
    if (/(^|\.)yandex\./.test(host) || host === "ya.ru") return "yandex";
    if (/(^|\.)duckduckgo\.com$/.test(host)) return "duckduckgo";
    if (/(^|\.)(reddit\.com|redd\.it)$/.test(host)) return "reddit";
    if (/(^|\.)(t\.co|twitter\.com|x\.com)$/.test(host)) return "x.com";
    return host.slice(0, 80);
  } catch {
    return "direct";
  }
}

let indexesReady: Promise<unknown> | null = null;

function db() {
  return mongoose.connection.db!;
}

async function ensureIndexes() {
  if (!indexesReady) {
    indexesReady = Promise.all([
      db().collection("analytics_stats").createIndex({ expireAt: 1 }, { expireAfterSeconds: 0 }),
      db().collection("analytics_stats").createIndex({ type: 1, day: 1 }),
      db().collection("analytics_visitors").createIndex({ expireAt: 1 }, { expireAfterSeconds: 0 }),
      db().collection("analytics_live").createIndex({ at: 1 }, { expireAfterSeconds: LIVE_WINDOW_SECONDS }),
    ]).catch((e) => {
      indexesReady = null; // retry next time
      throw e;
    });
  }
  return indexesReady;
}

export interface HitInput {
  path: string;
  referrer: string; // already cleaned
  country: string;
  ua: string;
  ip: string;
}

export function hitFromRequest(req: Request, body: { p?: unknown; r?: unknown }, ownHost: string): HitInput | null {
  const ua = req.headers.get("user-agent") || "";
  if (isBot(ua)) return null;
  const path = cleanPath(body.p);
  if (!path) return null;
  return {
    path,
    referrer: cleanReferrer(body.r, ownHost),
    country: countryFromHeaders(req.headers),
    ua,
    ip: clientIp(req.headers),
  };
}

function visitorHash(hit: Pick<HitInput, "ip" | "ua">, day: string): string {
  return createHash("sha256").update(`${SALT}|${day}|${hit.ip}|${hit.ua}`).digest("hex").slice(0, 20);
}

// ─── Unique page views (model profile, hubs, single photo/video) ───
//
// Counters: page_views { _id: key, v: count } — one tiny doc per page, no event log.
// Uniqueness: the key is pushed onto the visitor's daily doc in analytics_visitors
// (already written for analytics, TTL 2 days), so dedupe costs no extra documents.
// A view = one unique visitor per page per day, bots excluded.

/** <modelId> | <modelId>:p (photos hub) | <modelId>:v (videos hub) | <mediaId> */
export const VIEW_KEY_RE = /^[a-f0-9]{24}(:[pv])?$/;
const MAX_KEYS_PER_VISITOR_DAY = 300;

export async function recordUniqueView(
  hit: HitInput,
  key: string,
): Promise<{ views: number; visitorNew: boolean }> {
  await connectDB();
  await ensureIndexes().catch(() => undefined);
  const now = new Date();
  const { day } = dayAndHour(now);
  const visitors = db().collection<{ _id: string }>("analytics_visitors");
  const views = db().collection<{ _id: string; v?: number }>("page_views");

  let isNewView = false;
  let visitorNew = false;
  try {
    // Matches only if this visitor hasn't seen `key` today; inserts on first visit of the day.
    const r = await visitors.updateOne(
      { _id: `${day}|${visitorHash(hit, day)}`, k: { $ne: key } } as mongo.Filter<{ _id: string }>,
      {
        $push: { k: { $each: [key], $slice: -MAX_KEYS_PER_VISITOR_DAY } },
        $setOnInsert: { expireAt: new Date(now.getTime() + 2 * 86_400_000) },
      } as mongo.UpdateFilter<{ _id: string }>,
      { upsert: true },
    );
    visitorNew = r.upsertedCount > 0;
    isNewView = visitorNew || r.modifiedCount > 0;
  } catch (e) {
    // Duplicate _id = doc exists and already holds `key` -> repeat view today.
    if ((e as { code?: number }).code !== 11000) throw e;
  }

  if (isNewView) {
    const doc = await views.findOneAndUpdate(
      { _id: key },
      { $inc: { v: 1 } },
      { upsert: true, returnDocument: "after", projection: { v: 1 } },
    );
    return { views: doc?.v ?? 1, visitorNew };
  }
  const doc = await views.findOne({ _id: key }, { projection: { v: 1 } });
  return { views: doc?.v ?? 0, visitorNew };
}

/** Record one page view: ~3 round trips, all upserts/increments. */
export async function recordHit(hit: HitInput, opts: { visitorNew?: boolean } = {}): Promise<void> {
  await connectDB();
  await ensureIndexes().catch(() => undefined);

  const now = new Date();
  const { day, hour } = dayAndHour(now);
  const visitor = visitorHash(hit, day);
  const device = deviceFromUa(hit.ua);
  const expire = (type: string) => new Date(now.getTime() + (RETENTION_DAYS[type] ?? 90) * 86_400_000);

  type StatDoc = mongo.Document & { _id: string };
  const inc = (type: string, key: string): mongo.AnyBulkWriteOperation<StatDoc> => ({
    updateOne: {
      filter: { _id: `${day}|${type}|${key}` },
      update: { $inc: { count: 1 }, $setOnInsert: { day, type, key, expireAt: expire(type) } },
      upsert: true,
    },
  });

  const stats = db().collection<StatDoc>("analytics_stats");
  const ops = [
    inc("pv", "all"),
    inc("hour", hour),
    inc("path", hit.path),
    inc("country", hit.country),
    inc("device", device),
    inc("ref", hit.referrer),
  ];

  const [, firstVisitToday] = await Promise.all([
    stats.bulkWrite(ops, { ordered: false }),
    // When a unique-view write already upserted the visitor doc, reuse its answer.
    opts.visitorNew !== undefined
      ? opts.visitorNew
      : db()
          .collection<{ _id: string }>("analytics_visitors")
          .updateOne(
            { _id: `${day}|${visitor}` },
            { $setOnInsert: { expireAt: new Date(now.getTime() + 2 * 86_400_000) } },
            { upsert: true },
          )
          .then((r) => r.upsertedCount > 0),
    db()
      .collection<{ _id: string }>("analytics_live")
      .updateOne(
        { _id: visitor },
        { $set: { at: now, path: hit.path, country: hit.country, device } },
        { upsert: true },
      ),
  ]);

  if (firstVisitToday) await stats.bulkWrite([inc("uv", "all")]);
}

// ─── Reading (admin only) ───

export interface AnalyticsSummary {
  live: { total: number; countries: { key: string; count: number }[]; pages: { key: string; count: number }[]; devices: { key: string; count: number }[] };
  range: { from: string; to: string; days: number };
  totals: { pageviews: number; visitors: number };
  series: { day: string; pageviews: number; visitors: number }[];
  hours: { hour: string; pageviews: number }[];
  countries: { key: string; count: number }[];
  pages: { key: string; count: number }[];
  referrers: { key: string; count: number }[];
  devices: { key: string; count: number }[];
}

export async function getLive(): Promise<AnalyticsSummary["live"]> {
  await connectDB();
  const since = new Date(Date.now() - LIVE_WINDOW_SECONDS * 1000);
  const live = db().collection("analytics_live");
  const group = (field: string, limit: number) =>
    live
      .aggregate([
        { $match: { at: { $gte: since } } },
        { $group: { _id: `$${field}`, count: { $sum: 1 } } },
        { $sort: { count: -1 } },
        { $limit: limit },
      ])
      .toArray()
      .then((r) => r.map((x) => ({ key: String(x._id), count: x.count })));
  const [total, countries, pages, devices] = await Promise.all([
    live.countDocuments({ at: { $gte: since } }),
    group("country", 10),
    group("path", 10),
    group("device", 3),
  ]);
  return { total, countries, pages, devices };
}

export async function getSummary(days: number): Promise<AnalyticsSummary> {
  await connectDB();
  const d = Math.min(Math.max(Math.round(days) || 7, 1), 365);
  const from = dayKeyDaysAgo(d - 1);
  const to = todayKey();
  const stats = db().collection("analytics_stats");

  const top = (type: string, limit: number) =>
    stats
      .aggregate([
        { $match: { type, day: { $gte: from } } },
        { $group: { _id: "$key", count: { $sum: "$count" } } },
        { $sort: { count: -1 } },
        { $limit: limit },
      ])
      .toArray()
      .then((r) => r.map((x) => ({ key: String(x._id), count: x.count })));

  const [daily, hours, countries, pages, referrers, devices, live] = await Promise.all([
    stats.find({ type: { $in: ["pv", "uv"] }, day: { $gte: from } }).project({ day: 1, type: 1, count: 1 }).toArray(),
    stats.find({ type: "hour", day: to }).project({ key: 1, count: 1 }).toArray(),
    top("country", 20),
    top("path", 20),
    top("ref", 15),
    top("device", 3),
    getLive(),
  ]);

  const byDay = new Map<string, { pageviews: number; visitors: number }>();
  for (let i = d - 1; i >= 0; i--) byDay.set(dayKeyDaysAgo(i), { pageviews: 0, visitors: 0 });
  for (const r of daily as { day: string; type: string; count: number }[]) {
    const row = byDay.get(r.day);
    if (!row) continue;
    if (r.type === "pv") row.pageviews += r.count;
    else row.visitors += r.count;
  }
  const series = Array.from(byDay.entries()).map(([day, v]) => ({ day, ...v }));
  const hourMap = new Map((hours as { key: string; count: number }[]).map((h) => [h.key, h.count]));

  return {
    live,
    range: { from, to, days: d },
    totals: {
      pageviews: series.reduce((s, x) => s + x.pageviews, 0),
      visitors: series.reduce((s, x) => s + x.visitors, 0),
    },
    series,
    hours: Array.from({ length: 24 }, (_, i) => {
      const hour = String(i).padStart(2, "0");
      return { hour, pageviews: hourMap.get(hour) || 0 };
    }),
    countries,
    pages,
    referrers,
    devices,
  };
}
