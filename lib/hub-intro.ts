/**
 * Intro text for the /model/<slug>/photos and /videos hub pages.
 *
 * Hubs without text are just image grids, which Google files under
 * "Crawled – currently not indexed". Two layers keep every hub substantive:
 *   1. buildFallbackIntro(): deterministic, data-driven paragraph rendered when
 *      no intro is stored (never empty, even for brand-new models).
 *   2. generateHubIntro(): unique AI-written intro (Groq), stored in the DB by the
 *      admin publish flow and by scripts/generate-hub-intros.ts.
 *
 * No "@/..." imports: this file is shared with CLI scripts run through tsx.
 */

export type HubType = "photos" | "videos";

export interface HubIntroInput {
  name: string;
  bio?: string;
  aboutContent?: string;
  category?: string;
  country?: string;
  tags?: string[];
  media?: { type?: string; title?: string }[];
}

const GENERIC_TITLE = /(video|clip|photo|pic|image)\s*#?\d+$/i;

function uniqueTitles(input: HubIntroInput, type: HubType, limit: number): string[] {
  const want = type === "photos" ? "photo" : "video";
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of input.media || []) {
    if (m.type !== want) continue;
    const t = (m.title || "").replace(/\s+/g, " ").trim();
    const key = t.toLowerCase();
    if (!t || GENERIC_TITLE.test(t) || seen.has(key)) continue;
    seen.add(key);
    out.push(t);
    if (out.length >= limit) break;
  }
  return out;
}

function humanTags(tags: string[] = [], limit = 6): string[] {
  return tags
    .map((t) => t.replace(/[-_]+/g, " ").trim())
    .filter((t) => t && t.length > 2)
    .slice(0, limit);
}

/** Deterministic, model-specific intro built only from stored data (no invented facts). */
export function buildFallbackIntro(input: HubIntroInput, type: HubType): string {
  const want = type === "photos" ? "photo" : "video";
  const count = (input.media || []).filter((m) => m.type === want).length;
  const noun = type === "photos" ? (count === 1 ? "photo" : "photos") : count === 1 ? "video" : "videos";
  const titles = uniqueTitles(input, type, 3);
  const tags = humanTags(input.tags, 5);
  const firstSentence = (input.bio || input.aboutContent || "")
    .replace(/\s+/g, " ")
    .trim()
    .split(/(?<=[.!?])\s/)[0];

  const parts: string[] = [];
  parts.push(
    `This page collects ${count} ${noun} of ${input.name}${input.category ? `, listed under ${input.category}` : ""}${input.country ? ` (${input.country})` : ""}.`,
  );
  if (firstSentence && firstSentence.length > 30) parts.push(firstSentence.endsWith(".") ? firstSentence : `${firstSentence}.`);
  if (titles.length) parts.push(`Highlights include ${titles.map((t) => `“${t}”`).join(", ")}.`);
  if (tags.length) parts.push(`Related topics: ${tags.join(", ")}.`);
  parts.push(
    type === "photos"
      ? `Browse the full gallery below, or switch to ${input.name}'s videos and profile for more.`
      : `Browse every clip below, or switch to ${input.name}'s photo gallery and profile for more.`,
  );
  return parts.join(" ");
}

function buildPrompt(input: HubIntroInput, type: HubType): { system: string; user: string } {
  const want = type === "photos" ? "photo" : "video";
  const count = (input.media || []).filter((m) => m.type === want).length;
  const system = `You write short, unique introduction paragraphs for gallery pages on an 18+ model directory.
Rules:
- 90 to 150 words, one or two paragraphs, plain text (no markdown, no headings, no lists, no emojis).
- Use ONLY the facts provided. Never invent ages, dates, measurements, follower counts, prices or claims.
- Tasteful and non-explicit: no graphic sexual descriptions.
- Do not use the words "leak", "leaked", "leaks", "free OnlyFans" or claim content is stolen or private.
- Mention the model's name naturally 1-2 times and the number of ${type}. No keyword stuffing, no clickbait.
- Write for a human reader browsing the ${type} page. Return ONLY the paragraph text.`;
  const user = JSON.stringify(
    {
      page: `${input.name} – ${type} page`,
      name: input.name,
      itemCount: count,
      category: input.category || undefined,
      country: input.country || undefined,
      bio: (input.bio || input.aboutContent || "").slice(0, 900) || undefined,
      tags: humanTags(input.tags, 10),
      sampleTitles: uniqueTitles(input, type, 8),
    },
    null,
    2,
  );
  return { system, user };
}

const BANNED = /\b(leak(ed|s)?|free\s+onlyfans)\b/i;

/** Clean and validate model output; returns null if unusable. */
function sanitizeIntro(text: string | undefined | null): string | null {
  if (!text) return null;
  const t = text
    .replace(/^```[\s\S]*?\n|```$/g, "")
    .replace(/[*#_`>]/g, "")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
  const words = t.split(/\s+/).length;
  if (words < 50 || words > 220 || BANNED.test(t)) return null;
  return t;
}

/**
 * Generate a unique intro with Groq. Returns null on any failure so callers can
 * fall back to buildFallbackIntro() — never throws.
 */
export async function generateHubIntro(
  input: HubIntroInput,
  type: HubType,
  opts: { apiKey?: string; model?: string; timeoutMs?: number } = {},
): Promise<string | null> {
  const apiKey = opts.apiKey ?? process.env.GROQ_API_KEY;
  if (!apiKey) return null;
  const { system, user } = buildPrompt(input, type);
  const candidates = [opts.model, process.env.GROQ_MODEL, "openai/gpt-oss-120b", "openai/gpt-oss-20b"].filter(
    Boolean,
  ) as string[];

  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

  for (const model of Array.from(new Set(candidates))) {
    // Up to 3 attempts per model: retries on rate limits and on unusable output.
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
          method: "POST",
          headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
          body: JSON.stringify({
            model,
            messages: [
              { role: "system", content: system },
              { role: "user", content: user },
            ],
            temperature: 0.7,
            // Reasoning models spend tokens thinking first; leave room for the answer.
            max_tokens: 2048,
            ...(model.startsWith("openai/gpt-oss") ? { reasoning_effort: "low" } : {}),
          }),
          signal: AbortSignal.timeout(opts.timeoutMs ?? 45000),
        });
        if (res.status === 429) {
          const wait = Number(res.headers.get("retry-after")) || 2 ** attempt * 5;
          await sleep(Math.min(wait, 60) * 1000);
          continue;
        }
        if (!res.ok) break; // model unavailable -> next model
        const data = await res.json();
        const clean = sanitizeIntro(data?.choices?.[0]?.message?.content);
        if (clean) return clean;
      } catch {
        await sleep(2000);
      }
    }
  }
  return null;
}
