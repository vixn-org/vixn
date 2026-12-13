/**
 * Write unique intros for /model/<slug>/photos and /videos hubs that have none.
 *
 *   npx tsx scripts/generate-hub-intros.ts                 # draft only -> JSON file, prints samples
 *   npx tsx scripts/generate-hub-intros.ts --apply <file>  # save reviewed drafts (only into still-empty hubs)
 *
 * Uses GROQ_API_KEY / GROQ_MODEL from .env. Drafts are stored outside the repo in
 * ../vixn-db-backups/ so they can be reviewed before anything is written.
 */
import * as fs from "fs";
import * as path from "path";
import mongoose from "mongoose";
import { generateHubIntro, type HubType } from "../lib/hub-intro";

const root = path.join(__dirname, "..");
const envPath = path.join(root, ".env");
if (fs.existsSync(envPath)) {
  for (const line of fs.readFileSync(envPath, "utf8").split("\n")) {
    const m = line.match(/^([A-Z0-9_]+)=(.*)$/);
    if (m && !process.env[m[1]]) process.env[m[1]] = m[2].trim().replace(/^["']|["']$/g, "");
  }
}

interface Draft {
  modelId: string;
  slug: string;
  type: HubType;
  intro: string;
}

const SEO_KEY: Record<HubType, string> = { photos: "photosSeo", videos: "videosSeo" };
const MEDIA_TYPE: Record<HubType, string> = { photos: "photo", videos: "video" };

async function draft() {
  if (!process.env.GROQ_API_KEY) throw new Error("GROQ_API_KEY is not set");
  const col = mongoose.connection.db!.collection("models");
  const models = await col
    .find(
      { status: "published" },
      {
        projection: {
          name: 1, slug: 1, bio: 1, aboutContent: 1, category: 1, country: 1, tags: 1,
          "media.type": 1, "media.title": 1, photosSeo: 1, videosSeo: 1,
        },
      },
    )
    .toArray();

  const jobs: { m: any; type: HubType }[] = [];
  for (const m of models as any[]) {
    for (const type of ["photos", "videos"] as HubType[]) {
      const has = (m.media || []).some((x: any) => x.type === MEDIA_TYPE[type]);
      if (has && !(m[SEO_KEY[type]]?.introText || "").trim()) jobs.push({ m, type });
    }
  }
  console.log(`Hubs missing an intro: ${jobs.length}`);

  const drafts: Draft[] = [];
  const failed: string[] = [];
  const CONCURRENCY = 2;
  let next = 0;
  await Promise.all(
    Array.from({ length: CONCURRENCY }, async () => {
      while (next < jobs.length) {
        const { m, type } = jobs[next++];
        const intro = await generateHubIntro(m, type);
        if (intro) drafts.push({ modelId: String(m._id), slug: m.slug, type, intro });
        else failed.push(`${m.slug}/${type}`);
        process.stdout.write(`\r  drafted ${drafts.length}/${jobs.length} (failed ${failed.length})`);
      }
    }),
  );
  console.log();

  const outDir = path.join(root, "..", "vixn-db-backups");
  fs.mkdirSync(outDir, { recursive: true });
  const file = path.join(outDir, `hub-intro-drafts-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  fs.writeFileSync(file, JSON.stringify(drafts, null, 2));
  console.log(`Drafts saved: ${file}`);
  if (failed.length) console.log(`No usable draft for: ${failed.join(", ")} (fallback intro will show)`);
  for (const d of drafts.slice(0, 3)) console.log(`\n--- ${d.slug} /${d.type} ---\n${d.intro}`);
  console.log(`\nReview, then: npx tsx scripts/generate-hub-intros.ts --apply "${file}"`);
}

async function apply(file: string) {
  const drafts: Draft[] = JSON.parse(fs.readFileSync(file, "utf8"));
  const col = mongoose.connection.db!.collection("models");
  let written = 0;
  for (const d of drafts) {
    const field = `${SEO_KEY[d.type]}.introText`;
    // Only fill hubs that are still empty — never overwrite text written meanwhile.
    const res = await col.updateOne(
      { _id: new mongoose.Types.ObjectId(d.modelId), $or: [{ [field]: { $exists: false } }, { [field]: "" }] },
      { $set: { [field]: d.intro } },
    );
    written += res.modifiedCount;
  }
  console.log(`Saved ${written} of ${drafts.length} intros.`);
}

(async () => {
  const uri = process.env.MONGODB_URI;
  if (!uri) throw new Error("MONGODB_URI is not set");
  await mongoose.connect(uri);
  const i = process.argv.indexOf("--apply");
  if (i !== -1) await apply(process.argv[i + 1]);
  else await draft();
  await mongoose.disconnect();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
