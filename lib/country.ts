/** Country helpers (pure: safe to import from CLI scripts). */

// ─── Country normalisation (the stored field is free text) ───
const COUNTRY_ALIASES: Record<string, string> = {
  "united states": "United States",
  "united states of america": "United States",
  usa: "United States",
  us: "United States",
  america: "United States",
  "united kingdom": "United Kingdom",
  uk: "United Kingdom",
  england: "United Kingdom",
  itlay: "Italy",
  columbia: "Colombia",
  german: "Germany",
  "australian nationality": "Australia",
  australian: "Australia",
};

const IGNORED_COUNTRIES = new Set(["", "international", "worldwide", "unknown"]);

export function normalizeCountry(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  const first = raw.split(/[,/|]/)[0].replace(/\s+/g, " ").trim();
  const key = first.toLowerCase();
  if (IGNORED_COUNTRIES.has(key)) return null;
  if (COUNTRY_ALIASES[key]) return COUNTRY_ALIASES[key];
  return first
    .split(" ")
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1).toLowerCase() : w))
    .join(" ");
}

export function countrySlug(country: string): string {
  return country.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}

const DEMONYMS: Record<string, string> = {
  "United States": "American",
  India: "Indian",
  Australia: "Australian",
  Canada: "Canadian",
  China: "Chinese",
  Colombia: "Colombian",
  Italy: "Italian",
  Russia: "Russian",
  "United Kingdom": "British",
  France: "French",
  Thailand: "Thai",
  Indonesia: "Indonesian",
  Germany: "German",
  Mexico: "Mexican",
  Philippines: "Filipino",
  Romania: "Romanian",
  Ukraine: "Ukrainian",
  Brazil: "Brazilian",
  Japan: "Japanese",
};

export function demonym(country: string): string | null {
  return DEMONYMS[country] ?? null;
}
