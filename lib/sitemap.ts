import { NextResponse } from "next/server";

/** URLs per sitemap file for plain URL sitemaps (protocol max is 50,000). */
export const URL_CHUNK_SIZE = 45000;

/**
 * Models per model-sitemap file. Each model emits up to 3 URLs plus image entries
 * (up to 1,000 per URL), so files are kept small to stay far below the 50 MB limit.
 */
export const MODELS_PER_CHUNK = 2000;

/** Google reads at most 1,000 <image:image> entries per <url>. */
export const MAX_IMAGES_PER_URL = 1000;

export function escapeXml(str: string): string {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function toIso(date: unknown): string | null {
  if (!date) return null;
  const d = new Date(date as string);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

function isHttpUrl(u: unknown): u is string {
  return typeof u === "string" && /^https?:\/\//i.test(u.trim());
}

/**
 * One <url> entry. changefreq/priority are deliberately omitted (Google ignores
 * them); lastmod is only emitted when it is a real content date.
 */
export function urlEntry(loc: string, lastmod?: string | null, images: string[] = []): string {
  const imgs = Array.from(new Set(images.filter(isHttpUrl).map((u) => u.trim())))
    .slice(0, MAX_IMAGES_PER_URL)
    .map((u) => `    <image:image><image:loc>${escapeXml(u)}</image:loc></image:image>`)
    .join("\n");
  return [
    "  <url>",
    `    <loc>${escapeXml(loc)}</loc>`,
    lastmod ? `    <lastmod>${lastmod}</lastmod>` : "",
    imgs,
    "  </url>",
  ]
    .filter(Boolean)
    .join("\n");
}

export function urlsetXml(entries: string[]): string {
  return `<?xml version="1.0" encoding="UTF-8"?>
<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">
${entries.join("\n")}
</urlset>`;
}

export function sitemapIndexXml(items: { loc: string; lastmod?: string | null }[]): string {
  const body = items
    .map(
      (i) =>
        `  <sitemap>\n    <loc>${escapeXml(i.loc)}</loc>${i.lastmod ? `\n    <lastmod>${i.lastmod}</lastmod>` : ""}\n  </sitemap>`,
    )
    .join("\n");
  return `<?xml version="1.0" encoding="UTF-8"?>
<sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">
${body}
</sitemapindex>`;
}

/**
 * Browsers/crawlers always revalidate; the CDN keeps a copy for an hour and serves
 * stale while refreshing, so crawlers never wait on MongoDB aggregations.
 */
export function xmlResponse(xml: string, status = 200): NextResponse {
  if (status !== 200) {
    // Never let the CDN keep an error copy.
    return new NextResponse(xml, {
      status,
      headers: { "Content-Type": "application/xml; charset=utf-8", "Cache-Control": "no-store" },
    });
  }
  return new NextResponse(xml, {
    status,
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
      "CDN-Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      "Netlify-CDN-Cache-Control": "public, s-maxage=3600, stale-while-revalidate=86400",
      "X-Robots-Tag": "noindex",
    },
  });
}
