/**
 * Single source of truth for the public site origin.
 *
 * Every canonical, sitemap, robots and JSON-LD URL must be built from SITE_URL
 * so a misconfigured env var (http://, www., trailing slash) can never leak
 * into what search engines see.
 */

function normalizeOrigin(raw: string | undefined): string {
  const fallback = "https://vixn.fun";
  let value = (raw || fallback).trim();
  if (!/^https?:\/\//i.test(value)) value = `https://${value}`;

  try {
    const u = new URL(value);
    const isLocal =
      u.hostname === "localhost" || u.hostname === "127.0.0.1" || u.hostname.endsWith(".local");
    // Production must always be https and non-www (matches the Netlify primary domain).
    if (!isLocal) {
      u.protocol = "https:";
      u.hostname = u.hostname.replace(/^www\./i, "");
    }
    return `${u.protocol}//${u.host}`;
  } catch {
    return fallback;
  }
}

export const SITE_URL = normalizeOrigin(process.env.NEXT_PUBLIC_SITE_URL);
export const SITE_NAME = process.env.NEXT_PUBLIC_SITE_NAME || "VIXN";
export const SITE_HOST = new URL(SITE_URL).host;

/** Absolute URL on this site for a path ("/model/x" -> "https://vixn.fun/model/x"). */
export function absoluteUrl(path = "/"): string {
  if (!path || path === "/") return SITE_URL;
  return `${SITE_URL}${path.startsWith("/") ? path : `/${path}`}`;
}

/** True when a URL points at this site (any scheme, with or without www). */
export function isOwnUrl(url: string | undefined | null): boolean {
  if (!url) return false;
  try {
    const u = new URL(url.trim());
    return u.hostname.replace(/^www\./i, "") === SITE_HOST.replace(/^www\./i, "");
  } catch {
    return false;
  }
}

/**
 * Canonical resolver. A stored canonical is honoured ONLY if it points at this
 * site (useful to consolidate duplicates). Anything else — scraped source pages,
 * image URLs, other domains — is ignored and the page canonicalises to itself.
 */
export function resolveCanonical(stored: string | undefined | null, selfPath: string): string {
  if (stored && isOwnUrl(stored)) {
    const u = new URL(stored.trim());
    return absoluteUrl(`${u.pathname.replace(/\/+$/, "") || "/"}${u.search}`);
  }
  return absoluteUrl(selfPath);
}

/** Keep a stored canonical only if it is on this site; otherwise store nothing. */
export function sanitizeStoredCanonical(value: unknown): string {
  if (typeof value !== "string") return "";
  const v = value.trim();
  return v && isOwnUrl(v) ? v : "";
}

const ROBOT_TOKENS = new Set([
  "index",
  "noindex",
  "follow",
  "nofollow",
  "noarchive",
  "nosnippet",
  "noimageindex",
]);

/** Normalise a free-text robots directive to valid tokens; default "index, follow". */
export function sanitizeRobots(value: unknown): string {
  if (typeof value !== "string") return "index, follow";
  const tokens = value
    .toLowerCase()
    .split(/[\s,]+/)
    .filter((t) => ROBOT_TOKENS.has(t));
  const index = tokens.includes("noindex") ? "noindex" : "index";
  const follow = tokens.includes("nofollow") ? "nofollow" : "follow";
  const extras = tokens.filter((t) => !["index", "noindex", "follow", "nofollow"].includes(t));
  return [index, follow, ...Array.from(new Set(extras))].join(", ");
}
