import mongoose, { Schema, type Document } from "mongoose";
import { sanitizeStoredCanonical, sanitizeRobots } from "@/lib/site";

// ─── Field normalisers (Mongoose setters run on create, save AND update queries) ───
/** URL-safe slug: lowercase, hyphenated, no punctuation, no leading/trailing/double dashes. */
export function normalizeSlug(value: unknown): string {
  return String(value ?? "")
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s_-]/g, "")
    .replace(/[\s_]+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-+|-+$/g, "");
}

const trimStr = (v: unknown) => (typeof v === "string" ? v.trim() : v);

/** Trim, drop empties and case-insensitive duplicates, keep first spelling. */
function cleanList(v: unknown): unknown {
  if (!Array.isArray(v)) return v;
  const seen = new Set<string>();
  const out: string[] = [];
  for (const item of v) {
    const t = String(item ?? "").trim();
    const key = t.toLowerCase();
    if (!t || seen.has(key)) continue;
    seen.add(key);
    out.push(t);
  }
  return out;
}

/** Tags: trimmed, no empties, no case-insensitive duplicates (display casing kept; URLs are slugified). */
const cleanTags = cleanList;

export interface IMediaItem {
  _id?: string;
  type: "photo" | "video";
  url: string;
  thumbnail?: string;
  title: string;
  alt: string;
  keywords?: string[];
  order: number;
  isExternal?: boolean;
}

export interface ISubPageSeo {
  metaTitle?: string;
  metaDescription?: string;
  metaKeywords?: string[];
  heading?: string;
  introText?: string;
}

export interface IModel extends Document {
  name: string;
  slug: string;

  // Main Page SEO Fields
  metaTitle: string;
  metaDescription: string;
  metaKeywords: string[];
  canonicalUrl: string;
  ogTitle: string;
  ogDescription: string;
  ogImage: string;
  twitterTitle: string;
  twitterDescription: string;
  twitterImage: string;
  robotsDirective: string;
  focusKeyphrase: string;
  cornerstone: boolean;

  // Sub-Pages Specific SEO
  photosSeo?: ISubPageSeo;
  videosSeo?: ISubPageSeo;

  // Content
  bio: string;
  aboutContent?: string;
  profileImage: string;
  coverImage: string;

  // Media
  media: IMediaItem[];

  // Categorization
  tags: string[];
  category: string;
  country?: string;

  // Status
  status: "draft" | "published";
  featured: boolean;
  reviewed: boolean;

  /** Old slugs of this model; old URLs 301-redirect to the current slug. */
  previousSlugs: string[];

  // Timestamps
  createdAt: Date;
  updatedAt: Date;
}

const MediaItemSchema = new Schema<IMediaItem>(
  {
    type: {
      type: String,
      enum: ["photo", "video"],
      required: true,
    },
    url: {
      type: String,
      required: true,
      set: trimStr,
      validate: {
        validator: (v: string) => /^https?:\/\//i.test(v),
        message: (p: { value: string }) => `Media URL must start with http:// or https:// (got "${String(p.value).slice(0, 60)}")`,
      },
    },
    thumbnail: { type: String, default: "", set: trimStr },
    title: { type: String, default: "", set: trimStr },
    alt: { type: String, default: "", set: trimStr },
    keywords: { type: [String], default: [], set: cleanList },
    order: { type: Number, default: 0 },
    isExternal: { type: Boolean, default: false },
  },
  { _id: true }
);

const SubPageSeoSchema = new Schema<ISubPageSeo>(
  {
    metaTitle: { type: String, default: "" },
    metaDescription: { type: String, default: "" },
    metaKeywords: { type: [String], default: [] },
    heading: { type: String, default: "" },
    introText: { type: String, default: "" },
  },
  { _id: false }
);

const ModelSchema = new Schema<IModel>(
  {
    name: { type: String, required: true, trim: true },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      set: normalizeSlug,
    },
    previousSlugs: { type: [String], default: [], index: true },

    // Main SEO
    metaTitle: { type: String, default: "" },
    metaDescription: { type: String, default: "" },
    metaKeywords: { type: [String], default: [], set: cleanList },
    // Only same-site canonicals are ever stored. Scraped/external URLs (source pages,
    // image links) are dropped here so they can never reach a <link rel="canonical">.
    canonicalUrl: { type: String, default: "", set: sanitizeStoredCanonical },
    ogTitle: { type: String, default: "" },
    ogDescription: { type: String, default: "" },
    ogImage: { type: String, default: "" },
    twitterTitle: { type: String, default: "" },
    twitterDescription: { type: String, default: "" },
    twitterImage: { type: String, default: "" },
    robotsDirective: { type: String, default: "index, follow", set: sanitizeRobots },
    focusKeyphrase: { type: String, default: "" },
    cornerstone: { type: Boolean, default: false },

    // Sub-Pages Specific SEO
    photosSeo: { type: SubPageSeoSchema, default: () => ({}) },
    videosSeo: { type: SubPageSeoSchema, default: () => ({}) },

    // Content
    bio: { type: String, default: "" },
    aboutContent: { type: String, default: "" },
    profileImage: { type: String, default: "" },
    coverImage: { type: String, default: "" },

    // Media
    media: { type: [MediaItemSchema], default: [] },

    // Categorization
    tags: { type: [String], default: [], set: cleanTags },
    category: { type: String, default: "", set: trimStr },
    country: { type: String, default: "" },

    // Status
    status: {
      type: String,
      enum: ["draft", "published"],
      default: "draft",
    },
    featured: { type: Boolean, default: false },
    reviewed: { type: Boolean, default: false },
  },
  {
    timestamps: true,
  }
);

// ─── Data hygiene (runs for admin saves, scraper imports and API updates) ───
/** Drop duplicate media entries (same URL) while keeping the first occurrence and its _id. */
function dedupeMedia<T extends { url?: string }>(items: T[] | undefined): T[] | undefined {
  if (!Array.isArray(items)) return items;
  const seen = new Set<string>();
  return items.filter((m) => {
    const key = (m?.url || "").trim();
    if (!key) return false; // media without a URL renders as a broken card
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

type MediaLike = { _id?: unknown; url?: string };

/** Give re-submitted media (same URL, missing _id) their previous _id so photo/video URLs never change. */
function preserveMediaIds(incoming: MediaLike[], existing: MediaLike[] | undefined) {
  if (!existing?.length) return;
  const byUrl = new Map(existing.filter((m) => m.url && m._id).map((m) => [String(m.url).trim(), m._id]));
  for (const m of incoming) {
    if (!m._id && m.url && byUrl.has(m.url.trim())) m._id = byUrl.get(m.url.trim());
  }
}

/** Old slug list after a rename: add the old slug, never contain the current one. */
function mergePreviousSlugs(list: unknown, oldSlug: string, newSlug: string): string[] {
  const base = Array.isArray(list) ? list.map(String) : [];
  return Array.from(new Set([...base, oldSlug])).filter((s) => s && s !== newSlug);
}

// Remember the slug as loaded so a rename via document.save() can be tracked.
ModelSchema.post("init", function () {
  this.$locals.originalSlug = this.slug;
});

ModelSchema.pre("validate", function () {
  if (this.isModified("media")) {
    const deduped = dedupeMedia(this.media as unknown as IMediaItem[]);
    if (deduped && deduped.length !== this.media.length) {
      this.set("media", deduped);
    }
  }
  const original = this.$locals.originalSlug as string | undefined;
  if (!this.isNew && original && this.isModified("slug") && original !== this.slug) {
    this.previousSlugs = mergePreviousSlugs(this.previousSlugs, original, this.slug);
  }
});

ModelSchema.pre(["findOneAndUpdate", "updateOne"], async function () {
  const update = this.getUpdate() as Record<string, any> | null;
  if (!update) return;
  const target = update.$set ?? update;

  // Never let a client overwrite identity/timestamps through a blanket $set of the whole document.
  delete target._id;
  delete target.createdAt;
  delete target.__v;

  if (Array.isArray(target.media)) target.media = dedupeMedia(target.media);

  const touchesSlug = typeof target.slug === "string";
  const touchesMedia = Array.isArray(target.media);
  if (!touchesSlug && !touchesMedia) return;

  const existing = await this.model
    .findOne(this.getQuery())
    .select("slug previousSlugs media._id media.url")
    .lean<{ slug: string; previousSlugs?: string[]; media?: MediaLike[] }>();
  if (!existing) return;

  if (touchesMedia) preserveMediaIds(target.media, existing.media);

  if (touchesSlug) {
    const newSlug = normalizeSlug(target.slug);
    if (newSlug && newSlug !== existing.slug) {
      target.previousSlugs = mergePreviousSlugs(
        target.previousSlugs ?? existing.previousSlugs,
        existing.slug,
        newSlug,
      );
    }
  }
});

// Performance Indexes
ModelSchema.index({ createdAt: -1 });
ModelSchema.index({ status: 1, createdAt: -1 });
ModelSchema.index({ status: 1, featured: 1, createdAt: -1 }); // homepage featured section
ModelSchema.index({ status: 1, name: 1 });
ModelSchema.index({ status: 1, category: 1 });
ModelSchema.index({ status: 1, tags: 1 });
ModelSchema.index({ name: 1 });
ModelSchema.index({ status: 1, updatedAt: -1 }); // sitemaps, tag hubs, "recently updated"

// Text index for search
ModelSchema.index({ name: "text", metaTitle: "text", metaDescription: "text", tags: "text" });

const Model = mongoose.models.Model || mongoose.model<IModel>("Model", ModelSchema);

export default Model;
