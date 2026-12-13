import Link from "next/link";
import type { Metadata } from "next";
import { SITE_URL, SITE_NAME } from "@/lib/site";
import { currentYear, demonym, getRankingCountries, getTopCreators } from "@/lib/rankings";
import { rankingJsonLd } from "@/lib/ranking-schema";
import RankingList, { RankingHeader, RANKING_METHOD_NOTE } from "@/components/public/ranking-list";

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const year = currentYear();
  const title = `Top 50 Creators of ${year} – Best Model Profiles | ${SITE_NAME}`;
  const description = `The top 50 creators on ${SITE_NAME} in ${year}: complete profiles with HD photo galleries and video collections, ranked and updated regularly.`;
  const url = `${SITE_URL}/rankings/top-creators`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: SITE_NAME, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function TopCreatorsPage() {
  const year = currentYear();
  const [models, countries] = await Promise.all([getTopCreators(50), getRankingCountries()]);
  const name = `Top 50 Creators of ${year}`;
  const ld = rankingJsonLd("/rankings/top-creators", name, models, [
    { name: "Home", path: "" },
    { name: "Rankings", path: "/rankings" },
    { name, path: "/rankings/top-creators" },
  ]);
  const totalPhotos = models.reduce((s, m) => s + m.photos, 0);
  const totalVideos = models.reduce((s, m) => s + m.videos, 0);

  return (
    <article className="min-h-screen bg-[#090d16] text-slate-100 pb-20">
      {ld.map((o, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(o) }} />
      ))}
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <RankingHeader
          crumbs={[{ name: "Home", href: "/" }, { name: "Rankings", href: "/rankings" }, { name: `Top 50 (${year})` }]}
          title={name}
          intro={`These are the ${models.length} strongest creator profiles on ${SITE_NAME} in ${year}, together featuring ${totalPhotos.toLocaleString("en-US")} photos and ${totalVideos.toLocaleString("en-US")} videos. Each entry opens a full profile with a biography, a photo gallery and a video collection.`}
        />
        <p className="text-xs text-slate-500 mb-6 max-w-3xl">{RANKING_METHOD_NOTE}</p>
        <RankingList models={models} />

        {countries.length > 0 && (
          <section className="mt-12">
            <h2 className="text-xl font-black text-white mb-3">Rankings by Country</h2>
            <div className="flex flex-wrap gap-2">
              {countries.map((c) => (
                <Link
                  key={c.slug}
                  href={`/rankings/country/${c.slug}`}
                  className="text-xs font-semibold text-slate-300 bg-white/[0.05] hover:bg-white/[0.1] px-3.5 py-1.5 rounded-full"
                >
                  {demonym(c.country) ? `Best ${demonym(c.country)} Creators` : c.country} ({c.count})
                </Link>
              ))}
            </div>
          </section>
        )}
      </div>
    </article>
  );
}
