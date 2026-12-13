import connectDB from "@/lib/db";
import Model from "@/lib/models/model";
import BlogPost from "@/lib/models/blog";
import SearchTag from "@/lib/models/search-tag";
import { getMediaSlug, isThinModel } from "@/lib/seo";
import { getUniqueSitemapTags } from "@/lib/sitemap-tags";
import { getDuplicateVideoTitles, isGenericMediaTitle, mediaTitleKey } from "@/lib/data";
import { SITE_URL } from "@/lib/site";
import { getRankingCountries } from "@/lib/rankings";
import {
  MODELS_PER_CHUNK,
  URL_CHUNK_SIZE,
  toIso,
  urlEntry,
  urlsetXml,
  xmlResponse,
} from "@/lib/sitemap";

export const dynamic = "force-dynamic";

// ─── Static pages ───
async function buildStaticSitemap(): Promise<string[]> {
  await connectDB();
  const [latestModel, latestBlog] = await Promise.all([
    Model.findOne({ status: "published" }).sort({ updatedAt: -1 }).select("updatedAt").lean<{ updatedAt?: Date }>(),
    BlogPost.findOne({ status: "published" }).sort({ updatedAt: -1 }).select("updatedAt").lean<{ updatedAt?: Date }>(),
  ]);
  const contentLastmod = toIso(latestModel?.updatedAt);

  return [
    urlEntry(SITE_URL, contentLastmod, [`${SITE_URL}/logo.jpg`]),
    urlEntry(`${SITE_URL}/models`, contentLastmod),
    urlEntry(`${SITE_URL}/tag`, contentLastmod),
    urlEntry(`${SITE_URL}/rankings`, contentLastmod),
    urlEntry(`${SITE_URL}/rankings/top-creators`, contentLastmod),
    ...(await getRankingCountries().catch(() => [])).map((c) =>
      urlEntry(`${SITE_URL}/rankings/country/${c.slug}`, contentLastmod),
    ),
    urlEntry(`${SITE_URL}/link-to-us`),
    urlEntry(`${SITE_URL}/blog`, toIso(latestBlog?.updatedAt)),
    // Legal/info pages: no lastmod rather than a fake one.
    urlEntry(`${SITE_URL}/faq`),
    urlEntry(`${SITE_URL}/about`),
    urlEntry(`${SITE_URL}/privacy`),
    urlEntry(`${SITE_URL}/terms`),
    urlEntry(`${SITE_URL}/dmca`),
    urlEntry(`${SITE_URL}/impressum`),
    urlEntry(`${SITE_URL}/2257`),
    urlEntry(`${SITE_URL}/cookies`),
  ];
}

// ─── Model profiles + /photos + /videos hubs (with image extension) ───
async function buildModelsSitemap(chunk: number): Promise<string[]> {
  const models = await Model.find({ status: "published", robotsDirective: { $not: /noindex/i } })
    .select("slug updatedAt profileImage coverImage bio aboutContent media.type media.url")
    .sort({ createdAt: -1, _id: 1 })
    .skip((chunk - 1) * MODELS_PER_CHUNK)
    .limit(MODELS_PER_CHUNK)
    .lean();

  const entries: string[] = [];
  for (const m of models as any[]) {
    if (isThinModel(m)) continue; // noindex profiles don't belong in the sitemap
    const lastmod = toIso(m.updatedAt);
    const media: { type: string; url: string }[] = m.media || [];
    const photoUrls = media.filter((x) => x.type === "photo").map((x) => x.url);
    const hasVideos = media.some((x) => x.type === "video");

    entries.push(urlEntry(`${SITE_URL}/model/${m.slug}`, lastmod, [m.profileImage, m.coverImage]));
    if (photoUrls.length) {
      entries.push(urlEntry(`${SITE_URL}/model/${m.slug}/photos`, lastmod, photoUrls));
    }
    if (hasVideos) {
      entries.push(urlEntry(`${SITE_URL}/model/${m.slug}/videos`, lastmod));
    }
  }
  return entries;
}

// ─── Individual video pages ───
async function buildVideosSitemap(chunk: number): Promise<string[]> {
  const results = await Model.aggregate([
    { $match: { status: "published", robotsDirective: { $not: /noindex/i } } },
    { $project: { slug: 1, updatedAt: 1, media: 1 } },
    { $unwind: { path: "$media", includeArrayIndex: "mediaIndex" } },
    { $match: { "media.type": "video" } },
    { $sort: { _id: 1, mediaIndex: 1 } },
    { $skip: (chunk - 1) * URL_CHUNK_SIZE },
    { $limit: URL_CHUNK_SIZE },
    {
      $project: {
        slug: 1,
        updatedAt: 1,
        mediaIndex: 1,
        "media._id": 1,
        "media.title": 1,
        "media.alt": 1,
        "media.order": 1,
        "media.thumbnail": 1,
      },
    },
  ]);

  // Only videos whose page is indexable (unique, descriptive title).
  const dupTitles = new Set(await getDuplicateVideoTitles().catch(() => [] as string[]));
  const indexable = results.filter(
    (r: any) => !isGenericMediaTitle(r.media?.title) && !dupTitles.has(mediaTitleKey(r.media?.title)),
  );

  return indexable.map((r: any) =>
    urlEntry(
      `${SITE_URL}/model/${r.slug}/video/${getMediaSlug(r.media, "video", r.mediaIndex)}`,
      toIso(r.updatedAt),
      [r.media?.thumbnail],
    ),
  );
}

// ─── Blog posts ───
async function buildBlogsSitemap(chunk: number): Promise<string[]> {
  const blogs = await BlogPost.find({ status: "published" })
    .select("slug updatedAt publishedAt coverImage")
    .sort({ createdAt: -1 })
    .skip((chunk - 1) * URL_CHUNK_SIZE)
    .limit(URL_CHUNK_SIZE)
    .lean();

  return (blogs as any[]).map((b) =>
    urlEntry(`${SITE_URL}/blog/${b.slug}`, toIso(b.updatedAt || b.publishedAt), [b.coverImage]),
  );
}

// ─── Tag hubs (only tags shared by enough models to be indexable) ───
async function buildTagsSitemap(chunk: number): Promise<string[]> {
  const tags = await getUniqueSitemapTags();
  return tags
    .slice((chunk - 1) * URL_CHUNK_SIZE, chunk * URL_CHUNK_SIZE)
    .map((t) => urlEntry(`${SITE_URL}/tag/${t.slug}`, t.lastmod));
}

// ─── Curated search landing pages (admin "Search SEO" keywords) ───
async function buildSearchSitemap(chunk: number): Promise<string[]> {
  const tags = await SearchTag.find({ active: true })
    .select("tag updatedAt createdAt")
    .sort({ createdAt: -1 })
    .skip((chunk - 1) * URL_CHUNK_SIZE)
    .limit(URL_CHUNK_SIZE)
    .lean();

  return (tags as any[]).map((t) =>
    urlEntry(`${SITE_URL}/search?q=${encodeURIComponent(t.tag)}`, toIso(t.updatedAt || t.createdAt)),
  );
}

function chunkOf(id: string, prefix: string): number {
  return Math.max(1, parseInt(id.slice(prefix.length), 10) || 1);
}

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await connectDB();
    const { id } = await ctx.params;
    const cleanId = (id || "").replace(/\.xml$/i, "");

    let entries: string[];

    if (cleanId === "static") entries = await buildStaticSitemap();
    else if (cleanId === "tags") entries = await buildTagsSitemap(1); // legacy alias
    else if (cleanId.startsWith("tags-")) entries = await buildTagsSitemap(chunkOf(cleanId, "tags-"));
    else if (cleanId === "search") entries = await buildSearchSitemap(1); // legacy alias
    else if (cleanId.startsWith("search-")) entries = await buildSearchSitemap(chunkOf(cleanId, "search-"));
    else if (cleanId.startsWith("models-")) entries = await buildModelsSitemap(chunkOf(cleanId, "models-"));
    else if (cleanId.startsWith("videos-")) entries = await buildVideosSitemap(chunkOf(cleanId, "videos-"));
    else if (cleanId.startsWith("blogs-")) entries = await buildBlogsSitemap(chunkOf(cleanId, "blogs-"));
    else if (cleanId.startsWith("photos-")) {
      // Retired: individual photo pages are noindex. Serve an empty, valid sitemap so
      // crawlers that remember the old URL drop it cleanly instead of hitting errors.
      entries = [];
    } else {
      return xmlResponse(urlsetXml([]), 404);
    }

    return xmlResponse(urlsetXml(entries));
  } catch (error) {
    console.error("Sub-sitemap generation error:", error);
    return xmlResponse(urlsetXml([]), 503);
  }
}
