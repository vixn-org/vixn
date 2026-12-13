import Link from "next/link";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { SITE_URL, SITE_NAME } from "@/lib/site";
import { currentYear, demonym, getCountryRanking, getRankingCountries } from "@/lib/rankings";
import { rankingJsonLd } from "@/lib/ranking-schema";
import RankingList, { RankingHeader, RANKING_METHOD_NOTE } from "@/components/public/ranking-list";

export const revalidate = 3600;

interface Props {
  params: Promise<{ country: string }>;
}

export async function generateStaticParams() {
  try {
    return (await getRankingCountries()).map((c) => ({ country: c.slug }));
  } catch {
    return [];
  }
}

function pageTitle(country: string, year: number) {
  const d = demonym(country);
  return d ? `Best ${d} Creators ${year}` : `Top Creators from ${country} ${year}`;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { country: slug } = await params;
  const data = await getCountryRanking(slug);
  if (!data) return { title: { absolute: `Rankings | ${SITE_NAME}` }, robots: { index: false, follow: true } };
  const year = currentYear();
  const h = pageTitle(data.country, year);
  const title = `${h} – Top ${data.models.length} Profiles | ${SITE_NAME}`;
  const description = `${h}: ${data.models.length} creators from ${data.country} ranked by profile depth, with HD photo galleries and video collections on ${SITE_NAME}.`;
  const url = `${SITE_URL}/rankings/country/${slug}`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: SITE_NAME, type: "website" },
    twitter: { card: "summary_large_image", title, description },
  };
}

export default async function CountryRankingPage({ params }: Props) {
  const { country: slug } = await params;
  const [data, countries] = await Promise.all([getCountryRanking(slug), getRankingCountries()]);
  if (!data) notFound();

  const year = currentYear();
  const h = pageTitle(data.country, year);
  const d = demonym(data.country);
  const categories = Array.from(new Set(data.models.map((m) => m.category).filter(Boolean))).slice(0, 4);
  const totalPhotos = data.models.reduce((s, m) => s + m.photos, 0);
  const totalVideos = data.models.reduce((s, m) => s + m.videos, 0);
  const ld = rankingJsonLd(`/rankings/country/${slug}`, h, data.models, [
    { name: "Home", path: "" },
    { name: "Rankings", path: "/rankings" },
    { name: h, path: `/rankings/country/${slug}` },
  ]);

  const intro = `${d ? `${data.models.length} ${d} creators on ${SITE_NAME}` : `${data.models.length} creators from ${data.country} on ${SITE_NAME}`}, ranked for ${year}. Together their profiles feature ${totalPhotos.toLocaleString("en-US")} photos and ${totalVideos.toLocaleString("en-US")} videos${categories.length ? `, spanning ${categories.join(", ")}` : ""}. Open any profile for the full biography and galleries.`.replace(/\s+/g, " ");

  return (
    <article className="min-h-screen bg-[#090d16] text-slate-100 pb-20">
      {ld.map((o, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(o) }} />
      ))}
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <RankingHeader
          crumbs={[{ name: "Home", href: "/" }, { name: "Rankings", href: "/rankings" }, { name: data.country }]}
          title={h}
          intro={intro}
        />
        <p className="text-xs text-slate-500 mb-6 max-w-3xl">{RANKING_METHOD_NOTE}</p>
        <RankingList models={data.models} showCountry={false} />

        <section className="mt-12">
          <h2 className="text-xl font-black text-white mb-3">More Rankings</h2>
          <div className="flex flex-wrap gap-2">
            <Link href="/rankings/top-creators" className="text-xs font-semibold text-rose-400 bg-white/[0.05] hover:bg-white/[0.1] px-3.5 py-1.5 rounded-full">
              Top 50 Overall
            </Link>
            {countries
              .filter((c) => c.slug !== slug)
              .map((c) => (
                <Link
                  key={c.slug}
                  href={`/rankings/country/${c.slug}`}
                  className="text-xs font-semibold text-slate-300 bg-white/[0.05] hover:bg-white/[0.1] px-3.5 py-1.5 rounded-full"
                >
                  {pageTitle(c.country, year).replace(` ${year}`, "")} ({c.count})
                </Link>
              ))}
          </div>
        </section>
      </div>
    </article>
  );
}
