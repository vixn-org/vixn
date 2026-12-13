import { unstable_cache } from "next/cache";
import connectDB from "@/lib/db";
import Model from "@/lib/models/model";
import { slugify } from "@/lib/seo";

export interface SitemapTag {
  slug: string;
  /** ISO date of the most recently updated model using this tag. */
  lastmod: string;
  /** Number of distinct published models carrying this tag/keyword. */
  count: number;
}

/**
 * A tag hub is only worth indexing when it aggregates several models. A tag that
 * covers one model is a near-duplicate of that model's profile (thin content), so
 * it stays reachable for users (noindex, follow) but is kept out of the index and
 * sitemap. Raise this as the catalogue grows.
 */
export const MIN_INDEXABLE_TAG_MODELS = 3;

/** Tags listed on the /tag hub (slightly looser than the index threshold). */
export const MIN_LISTED_TAG_MODELS = 2;

function extractKeywords(val: unknown): string[] {
  if (!val) return [];
  if (Array.isArray(val)) return val.flatMap((v) => extractKeywords(v));
  if (typeof val === "string") {
    return val
      .split(/[\n,]+/)
      .map((k) => k.trim())
      .filter(Boolean);
  }
  return [];
}

async function computeTags(): Promise<SitemapTag[]> {
  await connectDB();

  const models = await Model.find({ status: "published" })
    .select(
      "tags metaKeywords photosSeo.metaKeywords videosSeo.metaKeywords media.keywords updatedAt createdAt",
    )
    .lean();

  const tagMap = new Map<string, { lastmod: number; count: number }>();

  type TagSourceDoc = {
    tags?: unknown;
    metaKeywords?: unknown;
    photosSeo?: { metaKeywords?: unknown };
    videosSeo?: { metaKeywords?: unknown };
    media?: { keywords?: unknown }[];
    updatedAt?: Date;
    createdAt?: Date;
  };

  for (const m of models as unknown as TagSourceDoc[]) {
    const lastmod = new Date(m.updatedAt || m.createdAt || Date.now()).getTime();

    const keywords = [
      ...extractKeywords(m.tags),
      ...extractKeywords(m.metaKeywords),
      ...extractKeywords(m.photosSeo?.metaKeywords),
      ...extractKeywords(m.videosSeo?.metaKeywords),
      ...(m.media || []).flatMap((item) => extractKeywords(item.keywords)),
    ];

    // Count each tag once per model.
    const modelSlugs = new Set(keywords.map((k) => slugify(k)).filter(Boolean));
    for (const slug of modelSlugs) {
      const prev = tagMap.get(slug);
      if (!prev) tagMap.set(slug, { lastmod, count: 1 });
      else {
        prev.count += 1;
        if (lastmod > prev.lastmod) prev.lastmod = lastmod;
      }
    }
  }

  return Array.from(tagMap.entries())
    .map(([slug, v]) => ({ slug, lastmod: new Date(v.lastmod).toISOString(), count: v.count }))
    .sort((a, b) => b.count - a.count || a.slug.localeCompare(b.slug));
}

const getAllTagsCached = unstable_cache(computeTags, ["sitemap-tags-v2"], {
  revalidate: 3600,
  tags: ["models"],
});

/** Every tag/keyword across published models, most-used first. */
export async function getAllTags(): Promise<SitemapTag[]> {
  return getAllTagsCached();
}

/** Tags strong enough to be indexed and listed in the sitemap. */
export async function getUniqueSitemapTags(): Promise<SitemapTag[]> {
  const tags = await getAllTags();
  return tags.filter((t) => t.count >= MIN_INDEXABLE_TAG_MODELS);
}

/** How many published models carry a tag (0 if unknown). */
export async function getTagModelCount(slug: string): Promise<number> {
  const clean = slugify(decodeURIComponent(slug || ""));
  const tags = await getAllTags();
  return tags.find((t) => t.slug === clean)?.count ?? 0;
}
