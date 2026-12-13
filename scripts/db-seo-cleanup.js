#!/usr/bin/env node
/**
 * One-off SEO / data-hygiene cleanup for the models & blogposts collections.
 *
 *   node scripts/db-seo-cleanup.js           # dry run: report only, writes nothing
 *   node scripts/db-seo-cleanup.js --apply   # apply changes
 *
 * What it does (no content is deleted):
 *   1. canonicalUrl pointing anywhere other than this site  -> ""   (page self-canonicalises)
 *   2. robotsDirective normalised to valid tokens            ("index, follow" default)
 *   3. duplicate media entries (same URL within one model)   -> keep first occurrence
 *   4. creates the { status, updatedAt } index used by sitemaps / tag hubs
 *
 * Take a backup first (mongodump, or the JSON export in vixn-db-backups/).
 */
const fs = require("fs");
const path = require("path");
const mongoose = require("mongoose");

const envPath = path.join(__dirname, "..", ".env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
  }
}

const APPLY = process.argv.includes("--apply");
const MONGODB_URI = process.env.MONGODB_URI;
if (!MONGODB_URI) throw new Error("MONGODB_URI is not set");

const SITE_HOST = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SITE_URL || "https://vixn.fun").hostname.replace(/^www\./, "");
  } catch {
    return "vixn.fun";
  }
})();

const OWN_HOSTS = new Set(["vixn.fun", SITE_HOST]);
function isOwnUrl(u) {
  try {
    return OWN_HOSTS.has(new URL(String(u).trim()).hostname.replace(/^www\./, ""));
  } catch {
    return false;
  }
}

const ROBOT_TOKENS = new Set(["index", "noindex", "follow", "nofollow", "noarchive", "nosnippet", "noimageindex"]);
function sanitizeRobots(v) {
  if (typeof v !== "string") return "index, follow";
  const t = v.toLowerCase().split(/[\s,]+/).filter((x) => ROBOT_TOKENS.has(x));
  const extras = [...new Set(t.filter((x) => !["index", "noindex", "follow", "nofollow"].includes(x)))];
  return [t.includes("noindex") ? "noindex" : "index", t.includes("nofollow") ? "nofollow" : "follow", ...extras].join(", ");
}

(async () => {
  await mongoose.connect(MONGODB_URI);
  const db = mongoose.connection.db;
  console.log(`${APPLY ? "APPLYING" : "DRY RUN"} — own hosts: ${[...OWN_HOSTS].join(", ")}\n`);

  const report = { canonicalCleared: [], robotsFixed: [], mediaDeduped: [], blogCanonicalCleared: [] };

  // ── Models ──
  const models = db.collection("models");
  const cursor = models.find({}, { projection: { slug: 1, canonicalUrl: 1, robotsDirective: 1, media: 1 } });
  for await (const doc of cursor) {
    const $set = {};

    if (doc.canonicalUrl && !isOwnUrl(doc.canonicalUrl)) {
      $set.canonicalUrl = "";
      report.canonicalCleared.push(`${doc.slug}  (was ${String(doc.canonicalUrl).slice(0, 80)})`);
    }

    const robots = sanitizeRobots(doc.robotsDirective);
    if (robots !== doc.robotsDirective) {
      $set.robotsDirective = robots;
      report.robotsFixed.push(`${doc.slug}: "${doc.robotsDirective}" -> "${robots}"`);
    }

    if (Array.isArray(doc.media) && doc.media.length) {
      const seen = new Set();
      const deduped = doc.media.filter((m) => {
        const key = (m && m.url ? String(m.url) : "").trim();
        if (!key || seen.has(key)) return false;
        seen.add(key);
        return true;
      });
      if (deduped.length !== doc.media.length) {
        $set.media = deduped;
        report.mediaDeduped.push(`${doc.slug}: ${doc.media.length} -> ${deduped.length}`);
      }
    }

    if (APPLY && Object.keys($set).length) {
      await models.updateOne({ _id: doc._id }, { $set });
    }
  }

  // ── Blog posts ──
  const blogs = db.collection("blogposts");
  for await (const b of blogs.find({ canonicalUrl: { $nin: ["", null] } }, { projection: { slug: 1, canonicalUrl: 1 } })) {
    if (!isOwnUrl(b.canonicalUrl)) {
      report.blogCanonicalCleared.push(`${b.slug}  (was ${String(b.canonicalUrl).slice(0, 80)})`);
      if (APPLY) await blogs.updateOne({ _id: b._id }, { $set: { canonicalUrl: "" } });
    }
  }

  // ── Indexes ──
  if (APPLY) {
    await models.createIndex({ status: 1, updatedAt: -1 });
  }

  for (const [k, list] of Object.entries(report)) {
    console.log(`${k}: ${list.length}`);
    list.forEach((l) => console.log(`   - ${l}`));
  }
  console.log(APPLY ? "\nDone." : "\nDry run only. Re-run with --apply to write these changes.");
  await mongoose.disconnect();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
