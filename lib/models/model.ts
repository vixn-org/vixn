import mongoose, { Schema, type Document } from "mongoose";
import { sanitizeStoredCanonical, sanitizeRobots } from "@/lib/site";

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
    url: { type: String, required: true },
    thumbnail: { type: String, default: "" },
    title: { type: String, default: "" },
    alt: { type: String, default: "" },
    keywords: { type: [String], default: [] },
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
      index: true,
    },

    // Main SEO
    metaTitle: { type: String, default: "" },
    metaDescription: { type: String, default: "" },
    metaKeywords: { type: [String], default: [] },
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
    tags: { type: [String], default: [] },
    category: { type: String, default: "" },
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

ModelSchema.pre("validate", function () {
  if (this.isModified("media")) {
    const deduped = dedupeMedia(this.media as unknown as IMediaItem[]);
    if (deduped && deduped.length !== this.media.length) {
      this.set("media", deduped);
    }
  }
});

ModelSchema.pre(["findOneAndUpdate", "updateOne"], function () {
  const update = this.getUpdate() as Record<string, any> | null;
  if (!update) return;
  const target = update.$set ?? update;
  if (Array.isArray(target.media)) target.media = dedupeMedia(target.media);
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
