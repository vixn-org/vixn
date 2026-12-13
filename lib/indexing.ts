/**
 * IndexNow push (Bing, Yandex, and everything they share with: DuckDuckGo/Yahoo via
 * Bing, Naver, Seznam, Yep). Google does not support IndexNow and retired its sitemap
 * ping; Google discovers pages through the sitemap submitted in Search Console.
 *
 * The key is public by design: search engines verify it by fetching
 * https://<host>/<key>.txt (served from /public). This key is verified for vixn.fun.
 */

import { SITE_HOST, SITE_URL } from "@/lib/site";

export const INDEXNOW_KEY = "a56dd7571fdf49c294154aaaec83acb0";

/** Protocol limit per request. */
const BATCH_SIZE = 10_000;

/**
 * Each engine shares submissions with all other IndexNow engines; we send to two
 * directly so one engine being down or slow never loses a push.
 */
const ENGINES = [
  { name: "Bing", endpoint: "https://www.bing.com/indexnow" },
  { name: "Yandex", endpoint: "https://yandex.com/indexnow" },
] as const;

export type EngineResult = {
  engine: string;
  ok: boolean;
  status?: number;
  message: string;
};

export type IndexingResult = {
  submitted: number;
  skipped: number;
  ok: boolean;
  engines: EngineResult[];
};

function describeStatus(status: number): string {
  switch (status) {
    case 200:
      return "Accepted";
    case 202:
      return "Accepted (key check pending)";
    case 400:
      return "Rejected: bad request";
    case 403:
      return "Rejected: key not valid for this site";
    case 422:
      return "Rejected: URLs don't match the site or key";
    case 429:
      return "Rate limited: too many submissions, try again later";
    default:
      return status >= 500 ? `Engine error (${status}), try again later` : `Unexpected response (${status})`;
  }
}

/** Keep only absolute https URLs on our own host (anything else makes engines reject the whole batch). */
export function ownUrlsOnly(urls: string[]): string[] {
  const out = new Set<string>();
  for (const raw of urls) {
    try {
      const u = new URL(raw);
      if (u.host === SITE_HOST && /^https?:$/.test(u.protocol)) out.add(u.toString());
    } catch {
      /* ignore malformed */
    }
  }
  return Array.from(out);
}

async function submitToEngine(
  engine: (typeof ENGINES)[number],
  urls: string[],
): Promise<EngineResult> {
  let lastStatus: number | undefined;
  try {
    for (let i = 0; i < urls.length; i += BATCH_SIZE) {
      const res = await fetch(engine.endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json; charset=utf-8" },
        body: JSON.stringify({
          host: new URL(SITE_URL).hostname,
          key: INDEXNOW_KEY,
          keyLocation: `${SITE_URL}/${INDEXNOW_KEY}.txt`,
          urlList: urls.slice(i, i + BATCH_SIZE),
        }),
        signal: AbortSignal.timeout(20_000),
        cache: "no-store",
      });
      lastStatus = res.status;
      if (res.status !== 200 && res.status !== 202) {
        return { engine: engine.name, ok: false, status: res.status, message: describeStatus(res.status) };
      }
    }
    return { engine: engine.name, ok: true, status: lastStatus, message: describeStatus(lastStatus ?? 200) };
  } catch (err) {
    const timedOut = err instanceof Error && err.name === "TimeoutError";
    return {
      engine: engine.name,
      ok: false,
      status: lastStatus,
      message: timedOut ? "No response (timed out), try again later" : "Could not reach engine",
    };
  }
}

export async function autoIndexUrls(urls: string[]): Promise<IndexingResult> {
  const clean = ownUrlsOnly(urls || []);
  const skipped = (urls?.length || 0) - clean.length;
  if (clean.length === 0) {
    return { submitted: 0, skipped, ok: false, engines: [] };
  }

  const engines = await Promise.all(ENGINES.map((e) => submitToEngine(e, clean)));
  if (engines.some((e) => !e.ok)) {
    console.error("[IndexNow]", JSON.stringify(engines));
  }
  return { submitted: clean.length, skipped, ok: engines.some((e) => e.ok), engines };
}

export const triggerIndexingPipeline = autoIndexUrls;

/**
 * URLs worth re-crawling after a single model changes: its profile and media hubs.
 * (Tag and individual media pages are picked up from the sitemap; pushing them on
 * every save would spam engines with mostly-unchanged pages.)
 */
export function buildModelAffectedUrls(slug: string, opts: { photos?: boolean; videos?: boolean } = {}): string[] {
  const urls = [`${SITE_URL}/model/${slug}`];
  if (opts.photos !== false) urls.push(`${SITE_URL}/model/${slug}/photos`);
  if (opts.videos !== false) urls.push(`${SITE_URL}/model/${slug}/videos`);
  return urls;
}
