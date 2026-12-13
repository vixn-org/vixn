import { cache } from "react";
import { unstable_cache } from "next/cache";
import connectDB from "@/lib/db";
import Model from "@/lib/models/model";

/**
 * Fetch a published model by slug.
 * React cache() deduplicates this call across generateMetadata and Page render
 * within the same request pass so MongoDB is queried only ONCE instead of TWICE.
 */
export const getPublishedModelBySlug = cache(async (slug: string) => {
  if (!slug) return null;
  await connectDB();
  const cleanSlug = decodeURIComponent(slug).toLowerCase().trim();

  // Exact match on the unique, indexed, always-lowercase slug (schema enforces lowercase),
  // so a single B-tree lookup is enough. No regex fallback: it forced a collection scan
  // on every 404 and interpolated user input into a RegExp.
  return Model.findOne({ slug: cleanSlug, status: "published" }).lean();
});

/**
 * Cached fetch for other models' photos for "Explore Other Models" section.
 * Cached with next/cache unstable_cache so subsequent page loads do not hit MongoDB repeatedly.
 */
export const getExploreOtherModelsPhotos = unstable_cache(
  async () => {
    await connectDB();
    return Model.find({
      status: "published",
      "media.type": "photo",
    })
      .select(
        "name slug profileImage coverImage category media._id media.type media.url media.thumbnail media.title media.alt media.order"
      )
      .sort({ featured: -1, updatedAt: -1 })
      .limit(13)
      .lean();
  },
  ["explore-other-models-photos-v3"],
  { revalidate: 3600, tags: ["models", "explore-photos"] }
);

/**
 * Cached fetch for other models' videos for "Explore Other Models" section.
 * Cached with next/cache unstable_cache so subsequent page loads do not hit MongoDB repeatedly.
 */
export const getExploreOtherModelsVideos = unstable_cache(
  async () => {
    await connectDB();
    return Model.find({
      status: "published",
      "media.type": "video",
    })
      .select(
        "name slug profileImage coverImage category media._id media.type media.url media.title media.alt media.thumbnail media.order"
      )
      .sort({ featured: -1, updatedAt: -1 })
      .limit(13)
      .lean();
  },
  ["explore-other-models-videos-v2"],
  { revalidate: 3600, tags: ["models", "explore-videos"] }
);

/**
 * Site-wide trending tags (by number of published models). Shared by model pages
 * and the footer; cached so it is not re-aggregated on every request.
 */
export const getTrendingTags = unstable_cache(
  async (limit: number = 16): Promise<{ tag: string; count: number }[]> => {
    await connectDB();
    const rows = await Model.aggregate([
      { $match: { status: "published" } },
      { $project: { tags: 1 } },
      { $unwind: "$tags" },
      { $match: { tags: { $ne: "", $type: "string" } } },
      { $group: { _id: "$tags", count: { $sum: 1 } } },
      { $sort: { count: -1, _id: 1 } },
      { $limit: limit },
    ]);
    return rows.map((r: { _id: string; count: number }) => ({ tag: r._id, count: r.count }));
  },
  ["trending-tags-v1"],
  { revalidate: 3600, tags: ["models"] }
);

/**
 * Popular models for site-wide internal linking (footer). Featured first, then the
 * largest galleries. Only lightweight fields.
 */
export const getPopularModelLinks = unstable_cache(
  async (limit: number = 12): Promise<{ name: string; slug: string }[]> => {
    await connectDB();
    const rows = await Model.aggregate([
      { $match: { status: "published" } },
      {
        $project: {
          name: 1,
          slug: 1,
          featured: 1,
          mediaCount: { $size: { $ifNull: ["$media", []] } },
        },
      },
      { $sort: { featured: -1, mediaCount: -1, name: 1 } },
      { $limit: limit },
      { $project: { _id: 0, name: 1, slug: 1 } },
    ]);
    return rows as { name: string; slug: string }[];
  },
  ["popular-model-links-v1"],
  { revalidate: 3600, tags: ["models"] }
);
