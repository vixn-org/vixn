import connectDB from "@/lib/db";
import Model from "@/lib/models/model";
import BlogPost from "@/lib/models/blog";
import SearchTag from "@/lib/models/search-tag";
import { getUniqueSitemapTags } from "@/lib/sitemap-tags";
import { SITE_URL } from "@/lib/site";
import {
  MODELS_PER_CHUNK,
  URL_CHUNK_SIZE,
  sitemapIndexXml,
  toIso,
  xmlResponse,
} from "@/lib/sitemap";

export const dynamic = "force-dynamic";

/**
 * Sitemap index. Lists only sitemaps of indexable URLs, each with the real date of
 * its newest content (a constantly-changing "now" teaches Google to ignore lastmod).
 *
 * Individual photo pages are intentionally excluded: they are noindex (thin,
 * templated). Their images are submitted through the image extension on the
 * model /photos hub URLs instead.
 */
export async function GET() {
  try {
    await connectDB();

    const published = { status: "published" as const };

    const [modelCount, latestModel, videoAgg, blogCount, latestBlog, tags, searchCount, latestSearch] =
      await Promise.all([
        Model.countDocuments(published),
        Model.findOne(published).sort({ updatedAt: -1 }).select("updatedAt").lean<{ updatedAt?: Date }>(),
        Model.aggregate([
          { $match: published },
          {
            $project: {
              updatedAt: 1,
              videos: {
                $size: {
                  $filter: { input: { $ifNull: ["$media", []] }, cond: { $eq: ["$$this.type", "video"] } },
                },
              },
            },
          },
          { $group: { _id: null, videos: { $sum: "$videos" } } },
        ]),
        BlogPost.countDocuments(published),
        BlogPost.findOne(published).sort({ updatedAt: -1 }).select("updatedAt").lean<{ updatedAt?: Date }>(),
        getUniqueSitemapTags(),
        SearchTag.countDocuments({ active: true }),
        SearchTag.findOne({ active: true }).sort({ updatedAt: -1 }).select("updatedAt").lean<{ updatedAt?: Date }>(),
      ]);

    const modelsLastmod = toIso(latestModel?.updatedAt);
    const videoCount = videoAgg[0]?.videos || 0;
    const tagsLastmod = tags.reduce<string | null>((max, t) => (!max || t.lastmod > max ? t.lastmod : max), null);

    const items: { loc: string; lastmod?: string | null }[] = [
      { loc: `${SITE_URL}/sitemaps/static.xml`, lastmod: modelsLastmod },
    ];

    const push = (prefix: string, total: number, perChunk: number, lastmod: string | null) => {
      const chunks = Math.ceil(total / perChunk);
      for (let i = 1; i <= chunks; i++) items.push({ loc: `${SITE_URL}/sitemaps/${prefix}-${i}.xml`, lastmod });
    };

    push("models", modelCount, MODELS_PER_CHUNK, modelsLastmod);
    push("videos", videoCount, URL_CHUNK_SIZE, modelsLastmod);
    push("blogs", blogCount, URL_CHUNK_SIZE, toIso(latestBlog?.updatedAt));
    push("tags", tags.length, URL_CHUNK_SIZE, tagsLastmod);
    push("search", searchCount, URL_CHUNK_SIZE, toIso(latestSearch?.updatedAt));

    return xmlResponse(sitemapIndexXml(items));
  } catch (error) {
    console.error("Sitemap index generation error:", error);
    // 503 tells crawlers to retry later instead of dropping URLs from a partial index.
    return xmlResponse(sitemapIndexXml([{ loc: `${SITE_URL}/sitemaps/static.xml` }]), 503);
  }
}
