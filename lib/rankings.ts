import { unstable_cache } from "next/cache";
import connectDB from "@/lib/db";
import Model from "@/lib/models/model";
import { isThinModel } from "@/lib/seo";

/**
 * Data behind the /rankings pages. Rankings are computed only from data VIXN
 * actually has (no invented popularity claims):
 *   gallery size, videos, profile completeness, featured flag, recent updates.
 */

export interface RankedModel {
  name: string;
  slug: string;
  image: string;
  category: string;
  country: string | null;
  photos: number;
  videos: number;
  summary: string;
  featured: boolean;
  updatedAt: string;
  score: number;
}

export { normalizeCountry, countrySlug, demonym } from "@/lib/country";
import { normalizeCountry, countrySlug } from "@/lib/country";

/** Countries need at least this many models for their own ranking page. */
export const MIN_COUNTRY_MODELS = 3;

function firstSentence(text: string, max = 180): string {
  const t = (text || "").replace(/\s+/g, " ").trim();
  if (!t) return "";
  const s = t.split(/(?<=[.!?])\s/)[0];
  return s.length > max ? `${s.slice(0, max).replace(/\s+\S*$/, "")}…` : s;
}

async function computeRankings(): Promise<RankedModel[]> {
  await connectDB();
  const docs = await Model.find({ status: "published", robotsDirective: { $not: /noindex/i } })
    .select("name slug profileImage coverImage category country featured bio aboutContent media.type updatedAt")
    .lean();

  const now = Date.now();
  const ranked: RankedModel[] = [];

  for (const m of docs as any[]) {
    if (isThinModel(m)) continue;
    const photos = (m.media || []).filter((x: any) => x.type === "photo").length;
    const videos = (m.media || []).filter((x: any) => x.type === "video").length;
    const textLen = `${m.bio || ""}${m.aboutContent || ""}`.length;
    const ageDays = (now - new Date(m.updatedAt || 0).getTime()) / 86_400_000;

    // Transparent score: content depth first, then completeness, featured and freshness.
    const score =
      Math.min(photos, 200) * 1 +
      Math.min(videos, 100) * 2 +
      Math.min(textLen / 100, 30) +
      (m.featured ? 40 : 0) +
      Math.max(0, 30 - ageDays) * 0.5;

    ranked.push({
      name: m.name,
      slug: m.slug,
      image: m.profileImage || m.coverImage || "",
      category: (m.category || "").trim(),
      country: normalizeCountry(m.country),
      photos,
      videos,
      summary: firstSentence(m.bio || m.aboutContent || ""),
      featured: Boolean(m.featured),
      updatedAt: new Date(m.updatedAt || now).toISOString(),
      score: Math.round(score * 10) / 10,
    });
  }

  return ranked.sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
}

/** All indexable models, best first. Cached for an hour (and refreshed on admin saves). */
export const getRankedModels = unstable_cache(computeRankings, ["rankings-v1"], {
  revalidate: 3600,
  tags: ["models"],
});

export async function getTopCreators(limit = 50): Promise<RankedModel[]> {
  return (await getRankedModels()).slice(0, limit);
}

export interface CountryGroup {
  country: string;
  slug: string;
  count: number;
}

/** Countries with enough models for a ranking page, largest first. */
export async function getRankingCountries(): Promise<CountryGroup[]> {
  const counts = new Map<string, number>();
  for (const m of await getRankedModels()) {
    if (m.country) counts.set(m.country, (counts.get(m.country) || 0) + 1);
  }
  return Array.from(counts.entries())
    .filter(([, n]) => n >= MIN_COUNTRY_MODELS)
    .map(([country, count]) => ({ country, slug: countrySlug(country), count }))
    .sort((a, b) => b.count - a.count || a.country.localeCompare(b.country));
}

export async function getCountryRanking(slug: string): Promise<{ country: string; models: RankedModel[] } | null> {
  const all = await getRankedModels();
  const models = all.filter((m) => m.country && countrySlug(m.country) === slug);
  if (models.length < MIN_COUNTRY_MODELS) return null;
  return { country: models[0].country as string, models };
}

export function currentYear(): number {
  return new Date().getFullYear();
}
