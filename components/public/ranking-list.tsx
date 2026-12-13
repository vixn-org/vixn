import Link from "next/link";
import type { RankedModel } from "@/lib/rankings";
import { countrySlug } from "@/lib/rankings";

/** Ordered, crawlable ranking list. Each entry links to the profile and its hubs. */
export default function RankingList({ models, showCountry = true }: { models: RankedModel[]; showCountry?: boolean }) {
  return (
    <ol className="space-y-4">
      {models.map((m, i) => (
        <li
          key={m.slug}
          className="flex gap-4 sm:gap-5 items-start bg-[#121826]/90 rounded-md p-4 sm:p-5 shadow-xl"
        >
          <span className="shrink-0 w-10 text-center text-2xl font-black text-rose-400 tabular-nums pt-1">
            {i + 1}
          </span>
          <Link
            href={`/model/${m.slug}`}
            className="shrink-0 w-20 h-24 sm:w-24 sm:h-28 rounded-md overflow-hidden bg-[#182238] block"
          >
            {m.image ? (
              <img
                src={m.image}
                alt={`${m.name} profile photo`}
                className="w-full h-full object-cover"
                loading={i < 3 ? "eager" : "lazy"}
                decoding="async"
              />
            ) : (
              <span className="w-full h-full flex items-center justify-center text-2xl font-bold text-slate-500">
                {m.name.charAt(0)}
              </span>
            )}
          </Link>
          <div className="min-w-0 flex-1 space-y-1.5">
            <h3 className="text-base sm:text-lg font-bold text-white leading-tight">
              <Link href={`/model/${m.slug}`} className="hover:text-rose-400 transition-colors">
                {m.name}
              </Link>
            </h3>
            <p className="text-xs text-slate-400 flex flex-wrap gap-x-3 gap-y-1">
              {m.category && <span>{m.category}</span>}
              {showCountry && m.country && (
                <Link href={`/rankings/country/${countrySlug(m.country)}`} className="hover:text-rose-400">
                  {m.country}
                </Link>
              )}
              <span>
                {m.photos} photos · {m.videos} videos
              </span>
            </p>
            {m.summary && <p className="text-sm text-slate-300 leading-relaxed">{m.summary}</p>}
            <p className="text-xs flex flex-wrap gap-3 pt-1">
              <Link href={`/model/${m.slug}`} className="text-rose-400 hover:text-rose-300 font-semibold">
                Profile →
              </Link>
              {m.photos > 0 && (
                <Link href={`/model/${m.slug}/photos`} className="text-slate-300 hover:text-white">
                  Photos
                </Link>
              )}
              {m.videos > 0 && (
                <Link href={`/model/${m.slug}/videos`} className="text-slate-300 hover:text-white">
                  Videos
                </Link>
              )}
            </p>
          </div>
        </li>
      ))}
    </ol>
  );
}

/** Shared page header for ranking pages. */
export function RankingHeader({
  crumbs,
  title,
  intro,
}: {
  crumbs: { name: string; href?: string }[];
  title: string;
  intro: string;
}) {
  return (
    <header className="space-y-4 pt-10 pb-8">
      <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs font-semibold text-slate-400">
        {crumbs.map((c, i) => (
          <span key={c.name} className="flex items-center gap-2">
            {i > 0 && <span aria-hidden>›</span>}
            {c.href ? (
              <Link href={c.href} className="hover:text-rose-400">
                {c.name}
              </Link>
            ) : (
              <span className="text-white">{c.name}</span>
            )}
          </span>
        ))}
      </nav>
      <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">{title}</h1>
      <p className="text-slate-300 leading-relaxed max-w-3xl">{intro}</p>
    </header>
  );
}

export const RANKING_METHOD_NOTE =
  "How this list is ranked: by the depth of each creator's VIXN profile — number of photos and videos, profile completeness, editor-featured status and how recently the profile was updated. It reflects our catalogue, not follower counts or earnings.";
