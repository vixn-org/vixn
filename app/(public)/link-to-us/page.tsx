import Link from "next/link";
import type { Metadata } from "next";
import { SITE_URL, SITE_NAME } from "@/lib/site";
import CopyCode from "@/components/public/copy-code";

export const revalidate = 86400;

const title = `Link to ${SITE_NAME} – Banners, Text Links & Partnerships`;
const description = `Free banners and ready-to-paste HTML to link to ${SITE_NAME}, the model photo and video directory. Partnership and link-exchange details for webmasters.`;

export const metadata: Metadata = {
  title: { absolute: title },
  description,
  alternates: { canonical: `${SITE_URL}/link-to-us` },
  openGraph: { title, description, url: `${SITE_URL}/link-to-us`, siteName: SITE_NAME, type: "website" },
  twitter: { card: "summary_large_image", title, description },
};

const BANNERS: { w: number; h: number; name: string }[] = [
  { w: 728, h: 90, name: "Leaderboard" },
  { w: 468, h: 60, name: "Full banner" },
  { w: 300, h: 250, name: "Medium rectangle" },
  { w: 160, h: 600, name: "Wide skyscraper" },
  { w: 88, h: 31, name: "Micro button" },
];

const ALT = `${SITE_NAME} – Model Photo & Video Directory`;

export default function LinkToUsPage() {
  const textLink = `<a href="${SITE_URL}/" title="${ALT}">${SITE_NAME} – Model Photo &amp; Video Directory</a>`;
  const breadcrumb = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Home", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Link to Us", item: `${SITE_URL}/link-to-us` },
    ],
  };

  return (
    <article className="min-h-screen bg-[#090d16] text-slate-100 pb-20">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumb) }} />
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8 space-y-10">
        <header className="space-y-4 pt-10">
          <nav aria-label="Breadcrumb" className="flex items-center gap-2 text-xs font-semibold text-slate-400">
            <Link href="/" className="hover:text-rose-400">Home</Link>
            <span aria-hidden>›</span>
            <span className="text-white">Link to Us</span>
          </nav>
          <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">Link to {SITE_NAME}</h1>
          <p className="text-slate-300 leading-relaxed">
            Run an adult directory, review site, forum or gallery? Linking to {SITE_NAME} is free. Copy a text link or
            banner below — images are hosted by us, so there&apos;s nothing to upload. Every banner links to our
            homepage; you can also link straight to a{" "}
            <Link href="/rankings" className="text-rose-400 hover:text-rose-300 underline">ranking page</Link> or any
            creator profile.
          </p>
        </header>

        <section className="space-y-3">
          <h2 className="text-xl font-bold text-white">Text link</h2>
          <p className="text-sm text-slate-400">Works anywhere — sidebars, footers, link lists and forum signatures.</p>
          <CopyCode label="Text link HTML" code={textLink} />
        </section>

        <section className="space-y-8">
          <h2 className="text-xl font-bold text-white">Banners</h2>
          {BANNERS.map(({ w, h, name }) => {
            const src = `${SITE_URL}/banners/vixn-${w}x${h}.png`;
            const code = `<a href="${SITE_URL}/" title="${ALT}"><img src="${src}" width="${w}" height="${h}" alt="${ALT}" loading="lazy"></a>`;
            return (
              <div key={`${w}x${h}`} className="space-y-3">
                <h3 className="text-sm font-semibold text-slate-200">
                  {name} – {w}×{h}
                </h3>
                <img
                  src={`/banners/vixn-${w}x${h}.png`}
                  width={w}
                  height={h}
                  alt={`${ALT} banner ${w}x${h}`}
                  loading="lazy"
                  decoding="async"
                  className="max-w-full h-auto"
                />
                <CopyCode label={`${w}x${h} banner HTML`} code={code} />
              </div>
            );
          })}
        </section>

        <section className="space-y-3 bg-[#121826]/90 rounded-md p-6">
          <h2 className="text-xl font-bold text-white">Partnerships &amp; link exchange</h2>
          <p className="text-sm text-slate-300 leading-relaxed">
            We work with relevant adult sites on featured listings, banner swaps and cross-links between matching
            creator pages. Tell us your site URL, what you&apos;d like to exchange and where our link would appear.
          </p>
          <p className="text-sm text-slate-300">
            Contact:{" "}
            <a href="mailto:legal@vixn.fun?subject=Partnership%20request" className="text-rose-400 hover:text-rose-300 underline">
              legal@vixn.fun
            </a>{" "}
            (subject: &quot;Partnership request&quot;).
          </p>
          <p className="text-xs text-slate-500">
            Guidelines: we only partner with 18+ sites that respect copyright and DMCA requests. Please don&apos;t
            modify the banners or use our name in misleading anchor text.
          </p>
        </section>
      </div>
    </article>
  );
}
