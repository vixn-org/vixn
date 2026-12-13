import Link from "next/link";
import { slugify } from "@/lib/seo";
import { getPopularModelLinks, getTrendingTags } from "@/lib/data";
import { VerifiedUserRounded as VerifiedUserRoundedIcon, LocalOfferRounded as LocalOfferRoundedIcon } from "@/components/public/icons";

/**
 * Site-wide footer. Besides navigation it is the main internal-linking surface:
 * every page links to the most popular model profiles and tag hubs, so crawlers
 * reach them in one hop and link equity flows to the pages that should rank.
 * Both lists come from cached queries (no per-request aggregation).
 */
export default async function PublicFooter() {
  let topTags: string[] = [];
  let popularModels: { name: string; slug: string }[] = [];
  try {
    const [tags, models] = await Promise.all([getTrendingTags(16), getPopularModelLinks(12)]);
    topTags = tags.map((t) => t.tag);
    popularModels = models;
  } catch {
    // Non-critical fallback
  }

  return (
    <footer className="bg-[#070a11] text-slate-400 mt-20 border-none">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 md:grid-cols-4 gap-8 pb-10">
          <div className="space-y-4 md:col-span-2">
            <div>
              <img
                src="/logo.jpg"
                alt="VIXN.fun"
                className="h-8 w-auto object-contain rounded-lg"
              />
            </div>
            <p className="text-sm text-slate-400 max-w-md leading-relaxed">
              The premier model discovery platform featuring high-definition
              photo galleries, exclusive videos, biographical data, and
              structured creator portfolios.
            </p>
            <div className="flex items-center gap-3 text-xs text-slate-400 pt-1">
              <span className="flex items-center gap-1.5 text-emerald-400 font-semibold">
                <VerifiedUserRoundedIcon sx={{ fontSize: 16 }} /> Verified Profiles
              </span>
              <span>•</span>
              <span>Fast CDN Delivery</span>
              <span>•</span>
              <span>Updated Regularly</span>
            </div>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-4">
              Explore &amp; Media
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li>
                <Link
                  href="/models"
                  className="hover:text-rose-400 transition-colors"
                >
                  All Models Directory
                </Link>
              </li>
              <li>
                <Link
                  href="/rankings/top-creators"
                  className="hover:text-rose-400 transition-colors font-semibold text-rose-400"
                >
                  Top 50 Creators
                </Link>
              </li>
              <li>
                <Link
                  href="/rankings"
                  className="hover:text-rose-400 transition-colors"
                >
                  Rankings by Country
                </Link>
              </li>
              <li>
                <Link
                  href="/tag"
                  className="hover:text-rose-400 transition-colors"
                >
                  All Tags &amp; Categories
                </Link>
              </li>
              <li>
                <Link
                  href="/search"
                  className="hover:text-rose-400 transition-colors"
                >
                  4K Video Search
                </Link>
              </li>
              <li>
                <Link
                  href="/blog"
                  className="hover:text-rose-400 transition-colors font-semibold text-rose-400"
                >
                  Blog &amp; Insights
                </Link>
              </li>
              <li>
                <Link
                  href="/#featured-models"
                  className="hover:text-rose-400 transition-colors"
                >
                  Featured Creators
                </Link>
              </li>
              <li>
                <Link
                  href="/faq"
                  className="hover:text-rose-400 transition-colors"
                >
                  Platform FAQ
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h4 className="text-xs font-bold uppercase tracking-wider text-white mb-4">
              Legal &amp; 18+ Compliance
            </h4>
            <ul className="space-y-2.5 text-sm text-slate-400">
              <li>
                <Link
                  href="/about"
                  className="hover:text-rose-400 transition-colors"
                >
                  About VIXN
                </Link>
              </li>
              <li>
                <Link
                  href="/privacy"
                  className="hover:text-rose-400 transition-colors"
                >
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link
                  href="/terms"
                  className="hover:text-rose-400 transition-colors"
                >
                  Terms of Service
                </Link>
              </li>
              <li>
                <Link
                  href="/dmca"
                  className="hover:text-rose-400 transition-colors"
                >
                  DMCA Copyright
                </Link>
              </li>
              <li>
                <Link
                  href="/2257"
                  className="hover:text-rose-400 transition-colors"
                >
                  18 U.S.C. 2257
                </Link>
              </li>
              <li>
                <Link
                  href="/impressum"
                  className="hover:text-rose-400 transition-colors"
                >
                  Impressum
                </Link>
              </li>
              <li>
                <Link
                  href="/cookies"
                  className="hover:text-rose-400 transition-colors"
                >
                  Cookie Policy
                </Link>
              </li>
            </ul>
          </div>
        </div>

        {/* Popular model profiles — site-wide internal links to the pages that should rank */}
        {popularModels.length > 0 && (
          <div className="py-8 bg-white/[0.02] rounded-3xl p-6 sm:p-8 mb-4 border-none">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3.5">
              Popular Models
            </h4>
            <div className="flex flex-wrap gap-2">
              {popularModels.map((m) => (
                <Link
                  key={m.slug}
                  href={`/model/${m.slug}`}
                  className="text-xs font-medium text-slate-300 bg-white/[0.05] hover:bg-white/[0.1] hover:text-white px-3.5 py-1.5 rounded-full transition-colors"
                >
                  {m.name}
                </Link>
              ))}
              <Link
                href="/models"
                className="text-xs font-semibold text-rose-400 hover:text-rose-300 px-3.5 py-1.5"
              >
                All models →
              </Link>
            </div>
          </div>
        )}

        {/* Global Popular Keyword Hubs for Internal Linking */}
        {topTags.length > 0 && (
          <div className="py-8 bg-white/[0.02] rounded-3xl p-6 sm:p-8 mb-8 border-none">
            <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400 mb-3.5 flex items-center gap-1.5">
              <LocalOfferRoundedIcon sx={{ fontSize: 14, color: "#f43f5e" }} />
              Popular Search Tags &amp; Collections
            </h4>
            <div className="flex flex-wrap gap-2">
              {topTags.map((tag) => {
                const tagSlug = slugify(tag);
                return (
                  <Link
                    key={tag}
                    href={`/tag/${tagSlug}`}
                    className="text-xs font-medium text-slate-300 bg-white/[0.05] hover:bg-white/[0.1] hover:text-white px-3.5 py-1.5 rounded-full transition-colors shadow-sm border-none"
                  >
                    #{tag}
                  </Link>
                );
              })}
            </div>
          </div>
        )}

        <div className="pt-4 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-slate-500 border-t border-white/[0.04]">
          <p>© {new Date().getFullYear()} VIXN.fun. All rights reserved. Strictly 18+ Adult Entertainment.</p>
          <div className="flex flex-wrap items-center gap-4">
            <Link href="/link-to-us" className="hover:text-rose-400 transition-colors">
              Link to Us
            </Link>
            <span>•</span>
            <Link href="/sitemap.xml" className="hover:text-rose-400 transition-colors">
              XML Sitemap
            </Link>
            <span>•</span>
            <Link href="/2257" className="hover:text-rose-400 transition-colors">
              18 U.S.C. 2257
            </Link>
            <span>•</span>
            <Link href="/dmca" className="hover:text-rose-400 transition-colors">
              DMCA
            </Link>
            <span>•</span>
            <span>Anonymous CDN Streaming</span>
          </div>
        </div>
      </div>
    </footer>
  );
}
