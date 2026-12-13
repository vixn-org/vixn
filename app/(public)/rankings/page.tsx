import Link from "next/link";
import type { Metadata } from "next";
import { SITE_URL, SITE_NAME } from "@/lib/site";
import { currentYear, demonym, getRankingCountries, getTopCreators } from "@/lib/rankings";
import RankingList, { RankingHeader } from "@/components/public/ranking-list";

export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const year = currentYear();
  const title = `Creator Rankings ${year} – Top Models by Country | ${SITE_NAME}`;
  const description = `Browse ${SITE_NAME}'s ${year} creator rankings: the top 50 creators overall plus the best creators from India, the United States and more, ranked by profile depth.`;
  const url = `${SITE_URL}/rankings`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: SITE_NAME, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function RankingsHubPage() {
  const year = currentYear();
  const [top, countries] = await Promise.all([getTopCreators(10), getRankingCountries()]);
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Rankings", item: `${SITE_URL}/rankings` },
    ],
  };

  return (
    <article className="min-h-screen bg-[#090d16] text-slate-100 pb-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <RankingHeader
          crumbs={[{ name: "Home", href: "/" }, { name: "Rankings" }]}
          title={`Creator Rankings ${year}`}
          intro={`Curated lists of the strongest creator profiles on ${SITE_NAME}. Start with the overall top 50, or jump to a country list below. Every entry links to a full profile with photo and video galleries.`}
        />

        <section className="grid gap-4 sm:grid-cols-2 mb-12">
          <Link href="/rankings/top-creators" className="block bg-[#121826]/90 rounded-md p-6 hover:bg-[#162035] transition-colors">
            <h2 className="text-xl font-bold text-white">Top 50 Creators of {year}</h2>
            <p className="text-sm text-slate-400 mt-1">The 50 most complete creator profiles on {SITE_NAME} right now.</p>
          </Link>
          {countries.map((c) => {
            const d = demonym(c.country);
            return (
              <Link
                key={c.slug}
                href={`/rankings/country/${c.slug}`}
                className="block bg-[#121826]/90 rounded-md p-6 hover:bg-[#162035] transition-colors"
              >
                <h2 className="text-xl font-bold text-white">
                  {d ? `Best ${d} Creators ${year}` : `Top Creators from ${c.country} ${year}`}
                </h2>
                <p className="text-sm text-slate-400 mt-1">
                  {c.count} creators from {c.country}, ranked.
                </p>
              </Link>
            );
          })}
        </section>

        <h2 className="text-2xl font-black text-white mb-4">This Week&apos;s Top 10</h2>
        <RankingList models={top} />
        <p className="text-center mt-8">
          <Link href="/rankings/top-creators" className="text-rose-400 hover:text-rose-300 font-semibold">
            See the full top 50 →
          </Link>
        </p>
      </div>
    </article>
  );
}
