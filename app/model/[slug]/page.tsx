import Link from "next/link";
import ViewCount from "@/components/public/view-count";
import ModelComments from "@/components/public/model-comments";
import type { Metadata } from "next";
import connectDBForParams from "@/lib/db";
import Model, { type IMediaItem } from "@/lib/models/model";
import {
  generateModelMetadata,
  generateModelJsonLd,
  slugify,
  getMediaSlug,
} from "@/lib/seo";
import ModelGalleryViewer from "@/components/public/model-gallery-viewer";
import ModelInfoAccordion from "@/components/public/model-info-accordion";
import { getPublishedModelBySlug, getTrendingTags } from "@/lib/data";
import HeaderSearch from "@/components/public/header-search";
import PublicMuiThemeProvider from "@/components/public/public-mui-theme-provider";
import PublicFooter from "@/components/public/footer";
import { HomeRounded as HomeRoundedIcon, ChevronRightRounded as ChevronRightRoundedIcon, CheckCircleRounded as CheckCircleRoundedIcon, CalendarMonthRounded as CalendarMonthRoundedIcon, PhotoCameraRounded as PhotoCameraRoundedIcon, VideocamRounded as VideocamRoundedIcon, AutoAwesomeRounded as AutoAwesomeRoundedIcon, LocalOfferRounded as LocalOfferRoundedIcon, PublicRounded as PublicRoundedIcon, EmojiEventsRounded as EmojiEventsRoundedIcon, ArrowForwardRounded as ArrowForwardRoundedIcon, PlayCircleFilledRounded as PlayCircleFilledRoundedIcon, CollectionsRounded as CollectionsRoundedIcon } from "@/components/public/icons";
import { redirectRenamedModelOr404 } from "@/lib/redirects";


interface Props {
  params: Promise<{ slug: string }>;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  try {
    // Shared (React cache) lookup — the page render reuses this result, so MongoDB is hit once.
    const model = await getPublishedModelBySlug(slug);

    if (!model) {
      return {
        title: { absolute: "Model Not Found | VIXN" },
        robots: { index: false, follow: true },
      };
    }

    return generateModelMetadata(model as any);
  } catch (error) {
    console.error("generateMetadata DB error:", error);
    return { title: { absolute: `${slug} | VIXN` } };
  }
}

export const revalidate = 3600;

/**
 * Pre-render every published profile at build time and cache with ISR. Without
 * generateStaticParams Next.js renders dynamic segments on EVERY request
 * (1–2.5 s TTFB); with it, pages are served from the CDN and refreshed hourly
 * or immediately on admin save (revalidateModelContent).
 */
export async function generateStaticParams() {
  try {
    await connectDBForParams();
    const rows = await Model.find({ status: "published" }).select("slug").lean();
    return (rows as { slug: string }[]).map((r) => ({ slug: r.slug }));
  } catch {
    return []; // build must never fail on DB hiccups; pages render on first visit
  }
}


export default async function ModelPage({ params }: Props) {
  const { slug } = await params;
  let model: any = null;
  let relatedModels: any[] = [];
  let trendingTags: { slug: string; label: string }[] = [];

  try {
    // ── Step 1: Fetch the primary model — PUBLISHED ONLY (drafts must never be public) ──
    model = await getPublishedModelBySlug(slug);

    if (model) {
      // ── Step 2: Fire related models + trending tags CONCURRENTLY ─────────
      const relatedQuery: Record<string, any> = {
        _id: { $ne: model._id },
        status: "published",
      };

      if (model.tags?.length > 0 || model.category) {
        relatedQuery.$or = [];
        if (model.tags?.length > 0) {
          relatedQuery.$or.push({ tags: { $in: model.tags } });
        }
        if (model.category) {
          relatedQuery.$or.push({ category: model.category });
        }
      }

      const [relatedResult, trendingResult] = await Promise.all([
        // Related models — only fields needed for cards + media.type for counts
        Model.find(relatedQuery)
          .limit(8)
          .select("name slug profileImage coverImage category tags media.type")
          .lean(),

        // Trending tags — cached site-wide aggregation
        getTrendingTags(16),
      ]);

      relatedModels = relatedResult;

      // If not enough related models, backfill with other published models
      if (relatedModels.length < 4) {
        const existingIds = [
          model._id,
          ...relatedModels.map((r: any) => r._id),
        ];
        const backfill = await Model.find({
          _id: { $nin: existingIds },
          status: "published",
        })
          .limit(4 - relatedModels.length)
          .select("name slug profileImage coverImage category tags media.type")
          .lean();
        relatedModels = [...relatedModels, ...backfill];
      }

      const tagDedup = new Map<string, string>();
      for (const r of trendingResult) {
        const s = slugify(r.tag);
        if (s && !tagDedup.has(s)) tagDedup.set(s, r.tag.trim());
      }
      trendingTags = Array.from(tagDedup.entries()).map(([slug, label]) => ({
        slug,
        label,
      }));
    }
  } catch (error) {
    console.error("ModelPage DB error:", error);
  }

  if (!model) {
    return redirectRenamedModelOr404(slug);
  }

  const { personSchema, imageGallerySchema, breadcrumbSchema } =
    generateModelJsonLd(model);

  const serializedMedia = (model.media || []).map((m: any) => ({
    _id: m._id?.toString() || "",
    type: m.type,
    url: m.url,
    thumbnail: m.thumbnail || "",
    title: m.title || "",
    alt: m.alt || "",
    keywords: m.keywords || [],
    order: m.order || 0,
    isExternal: Boolean(m.isExternal),
  }));

  const photos = serializedMedia.filter((m: any) => m.type === "photo") || [];
  const videos = serializedMedia.filter((m: any) => m.type === "video") || [];

  const createdDate = model.createdAt
    ? new Date(model.createdAt).toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
      })
    : "Recently added";

  // Collect all model-specific keywords and tags (deduplicated by slug)
  const modelTagMap = new Map<string, string>(); // slug -> label
  if (model.name) {
    modelTagMap.set(slugify(model.name), model.name);
  }
  (model.tags || []).forEach((t: string) => {
    if (t && typeof t === "string") {
      const s = slugify(t);
      if (s && !modelTagMap.has(s)) modelTagMap.set(s, t.trim());
    }
  });
  (model.metaKeywords || []).forEach((kw: string) => {
    if (kw && typeof kw === "string") {
      const s = slugify(kw);
      if (s && !modelTagMap.has(s)) modelTagMap.set(s, kw.trim());
    }
  });
  (model.photosSeo?.metaKeywords || []).forEach((kw: string) => {
    if (kw && typeof kw === "string") {
      const s = slugify(kw);
      if (s && !modelTagMap.has(s)) modelTagMap.set(s, kw.trim());
    }
  });
  (model.videosSeo?.metaKeywords || []).forEach((kw: string) => {
    if (kw && typeof kw === "string") {
      const s = slugify(kw);
      if (s && !modelTagMap.has(s)) modelTagMap.set(s, kw.trim());
    }
  });
  (model.media || []).forEach((m: any) => {
    const kws = Array.isArray(m.keywords)
      ? m.keywords
      : typeof m.keywords === "string"
        ? m.keywords.split(",")
        : [];
    kws.forEach((kw: string) => {
      if (kw && typeof kw === "string") {
        const s = slugify(kw);
        if (s && !modelTagMap.has(s)) modelTagMap.set(s, kw.trim());
      }
    });
  });
  if (model.category) {
    const s = slugify(model.category);
    if (s && !modelTagMap.has(s)) modelTagMap.set(s, model.category.trim());
  }

  const allModelTags = Array.from(modelTagMap.entries()).map(
    ([slug, label]) => ({
      slug,
      label,
    }),
  );

  return (
    <PublicMuiThemeProvider>
      <div className="min-h-screen flex flex-col bg-[#090d16] text-slate-100 font-sans selection:bg-rose-500 selection:text-white">
        {/* Floating Top Navigation Header - Transparent with Logo */}
        <header className="absolute top-0 left-0 right-0 z-40 bg-transparent border-none">
          <div className="mx-auto flex h-20 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8 gap-4">
            {/* Logo */}
            <Link
              href="/"
              className="flex items-center gap-2 hover:opacity-90 transition-opacity shrink-0"
            >
              <img
                src="/logo.jpg"
                alt="VIXN"
                className="h-8 sm:h-9 w-auto object-contain rounded-xl shadow-lg"
              />
            </Link>

            {/* Header Search Bar */}
            <div className="flex-1 max-w-lg">
              <HeaderSearch />
            </div>

            {/* Quick Nav Links */}
            <div className="hidden md:flex items-center gap-2">
              <Link
                href="/models"
                className="px-3.5 py-1.5 rounded-full text-xs font-semibold text-slate-200 hover:text-white bg-black/40 backdrop-blur-md hover:bg-black/60 transition-colors shadow-md border-none"
              >
                Models
              </Link>
              <Link
                href={`/model/${model.slug}/photos`}
                className="px-3.5 py-1.5 rounded-full text-xs font-semibold text-slate-200 hover:text-white bg-black/40 backdrop-blur-md hover:bg-black/60 transition-colors shadow-md border-none"
              >
                Photos ({photos.length})
              </Link>
              <Link
                href={`/model/${model.slug}/videos`}
                className="px-3.5 py-1.5 rounded-full text-xs font-semibold text-rose-300 hover:text-white bg-black/40 backdrop-blur-md hover:bg-rose-600/60 transition-colors shadow-md border-none"
              >
                Videos ({videos.length})
              </Link>
            </div>
          </div>
        </header>

        {/* JSON-LD Structured Data */}
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(personSchema) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(imageGallerySchema) }}
        />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbSchema) }}
        />

        <main className="flex-1">
          {/* Cinematic Cover Banner with Vignette */}
          <div className="relative w-full h-64 sm:h-72 md:h-80 bg-[#07090f] overflow-hidden">
            {model.coverImage ? (
              <img
                src={model.coverImage}
                alt={`${model.name} official cover banner`}
                className="w-full h-full object-cover opacity-85 scale-100 transition-transform duration-700 hover:scale-105"
                loading="eager"
              />
            ) : model.profileImage ? (
              <img
                src={model.profileImage}
                alt={`${model.name} cover`}
                className="w-full h-full object-cover blur-md scale-110 opacity-40"
                loading="eager"
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-r from-[#090d16] via-rose-950/40 to-[#090d16]" />
            )}
            <div className="absolute inset-0 bg-gradient-to-t from-[#090d16] via-[#090d16]/65 to-transparent" />
          </div>

          {/* Main Content Article Container - Elevated to Top */}
          <article className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 -mt-44 sm:-mt-52 md:-mt-56 relative z-10">
            {/* Breadcrumb Navigation - Floating Glass Pill */}
            <nav
              aria-label="Breadcrumb"
              className="mb-3.5 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#121826]/85 backdrop-blur-xl shadow-xl text-xs font-semibold text-slate-300 border-none"
            >
              <Link
                href="/"
                className="hover:text-rose-400 transition-colors flex items-center gap-1"
              >
                <HomeRoundedIcon sx={{ fontSize: 15 }} />
                <span>Home</span>
              </Link>
              <ChevronRightRoundedIcon sx={{ fontSize: 14, color: "#64748b" }} />
              <Link
                href="/models"
                className="hover:text-rose-400 transition-colors"
              >
                Models
              </Link>
              <ChevronRightRoundedIcon sx={{ fontSize: 14, color: "#64748b" }} />
              <span className="text-white font-bold">{model.name}</span>
            </nav>

            {/* Model Profile Hero Header - Elevated Borderless Luxury Card */}
            <div className="bg-[#121826]/90 backdrop-blur-2xl rounded-md shadow-2xl p-5 sm:p-8 mb-8 border-none">
              <div className="flex flex-col sm:flex-row items-start sm:items-center gap-6 pb-4 sm:pb-5">
                  {/* Large Rounded Avatar with Glowing Ring */}
                  <div className="relative shrink-0">
                    {model.profileImage ? (
                      <img
                        src={model.profileImage}
                        alt={`${model.name} verified profile avatar`}
                        className="w-28 h-28 sm:w-36 sm:h-36 rounded-md object-cover shadow-2xl ring-4 ring-white/[0.08]"
                        loading="eager"
                      />
                    ) : (
                      <div className="w-28 h-28 sm:w-36 sm:h-36 rounded-md bg-gradient-to-br from-rose-500 to-indigo-600 flex items-center justify-center text-white text-4xl font-black shadow-2xl ring-4 ring-white/[0.08]">
                        {model.name.charAt(0)}
                      </div>
                    )}
                    <div
                      className="absolute -bottom-1.5 -right-1.5 bg-emerald-500 text-white p-1.5 rounded-full shadow-lg flex items-center justify-center ring-4 ring-[#121826]"
                      title="Verified Profile"
                    >
                      <CheckCircleRoundedIcon sx={{ fontSize: 20 }} />
                    </div>
                  </div>

                  {/* Profile Info Details */}
                  <div className="space-y-3">
                    <div className="flex flex-wrap items-center gap-3">
                      <h1 className="text-3xl sm:text-5xl font-black text-white tracking-tight">
                        {model.name}
                      </h1>
                      <ViewCount k={String(model._id)} className="px-3 py-1 rounded-full bg-white/[0.06]" />
                      {model.cornerstone && (
                        <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold bg-amber-500/15 text-amber-300 shadow-sm border-none">
                          <EmojiEventsRoundedIcon sx={{ fontSize: 15, color: "#fbbf24" }} />
                          Top Creator
                        </span>
                      )}
                    </div>

                    {/* Tags & Metadata Badges */}
                    <div className="flex flex-wrap items-center gap-2 text-xs sm:text-sm font-medium text-slate-300">
                      <Link
                        href={`/tag/${slugify(model.name)}`}
                        className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-bold bg-rose-500/15 text-rose-300 hover:bg-rose-500/25 transition-colors border-none"
                      >
                        <LocalOfferRoundedIcon sx={{ fontSize: 13, color: "#f43f5e" }} />
                        <span>#{model.name} Tag Hub</span>
                      </Link>

                      {model.category && (
                        <Link
                          href={`/tag/${slugify(model.category)}`}
                          className="px-3.5 py-1.5 rounded-full bg-white/[0.08] text-slate-200 hover:bg-white/[0.14] font-semibold transition-colors border-none"
                        >
                          {model.category}
                        </Link>
                      )}

                      {model.country && (
                        <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-indigo-500/15 text-indigo-300 font-semibold border-none">
                          <PublicRoundedIcon sx={{ fontSize: 15, color: "#818cf8" }} />
                          {model.country}
                        </span>
                      )}
                      <span className="flex items-center gap-1 text-slate-400">
                        <CalendarMonthRoundedIcon sx={{ fontSize: 15 }} />
                        Member since {createdDate}
                      </span>
                    </div>
                  </div>
                </div>

              {/* Biography Section */}
              {model.bio && (
                <div className="pt-6 space-y-2 border-none">
                  <h3 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                    About {model.name}
                  </h3>
                  <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-4xl">
                    {model.bio}
                  </p>
                </div>
              )}
            </div>

            {/* Media Gallery Section */}
            <section className="space-y-6 mb-16">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="text-2xl sm:text-3xl font-black text-white tracking-tight">
                    Media Folder &amp; Galleries
                  </h2>
                  <p className="text-xs text-slate-400 mt-1">
                    High resolution photo captures and streaming video footage
                  </p>
                </div>

                {/* Right Action Buttons: Photos & Videos */}
                <div className="flex items-center gap-2.5 shrink-0">
                  {photos.length > 0 && (
                    <Link
                      href={`/model/${model.slug}/photos`}
                      className="px-4 py-2 rounded-md text-xs font-bold text-slate-200 hover:text-white bg-white/[0.06] hover:bg-indigo-500/20 transition-all flex items-center gap-1.5 shadow-md border-none"
                    >
                      <PhotoCameraRoundedIcon sx={{ fontSize: 16, color: "#818cf8" }} />
                      <span>Photos ({photos.length})</span>
                    </Link>
                  )}
                  {videos.length > 0 && (
                    <Link
                      href={`/model/${model.slug}/videos`}
                      className="px-4 py-2 rounded-md text-xs font-bold text-slate-200 hover:text-white bg-white/[0.06] hover:bg-rose-500/20 hover:text-rose-300 transition-all flex items-center gap-1.5 shadow-md border-none"
                    >
                      <VideocamRoundedIcon sx={{ fontSize: 16, color: "#f43f5e" }} />
                      <span>Videos ({videos.length})</span>
                    </Link>
                  )}
                </div>
              </div>

              {/* Interactive Lightbox Viewer with Titles Below Cards */}
              <ModelGalleryViewer
                media={serializedMedia}
                modelName={model.name}
                modelSlug={model.slug}
              />

              {/* Expandable Model Information / SEO Article Accordion */}
              <ModelInfoAccordion
                content={model.aboutContent}
                bio={model.bio}
                modelName={model.name}
              />
            </section>

            {/* Related Models / Internal Linking Section */}
            {relatedModels && relatedModels.length > 0 && (
              <section className="pt-12 space-y-6">
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="text-xl sm:text-3xl font-black text-white tracking-tight">
                      Explore More Models
                    </h3>
                    <p className="text-xs text-slate-400 mt-1">
                      Discover other trending creators on VIXN.fun
                    </p>
                  </div>
                  <Link
                    href="/models"
                    className="text-xs font-bold text-rose-400 hover:text-rose-300 inline-flex items-center gap-1 border-none"
                  >
                    <span>View Directory</span>
                    <ArrowForwardRoundedIcon sx={{ fontSize: 14 }} />
                  </Link>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 sm:gap-6">
                  {relatedModels.map((rel: any) => {
                    const relPhotos = (rel.media || []).filter(
                      (x: any) => x.type === "photo",
                    ).length;
                    const relVideos = (rel.media || []).filter(
                      (x: any) => x.type === "video",
                    ).length;
                    return (
                      <div
                        key={rel._id.toString()}
                        className="group bg-[#121826] rounded-md overflow-hidden shadow-xl hover:shadow-2xl hover:-translate-y-1 transition-all duration-300 flex flex-col border-none"
                      >
                        <Link
                          href={`/model/${rel.slug}`}
                          className="relative aspect-3/4 w-full bg-[#182238] overflow-hidden block"
                        >
                          <img
                            src={
                              rel.profileImage ||
                              rel.coverImage ||
                              "https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=500&q=80"
                            }
                            alt={rel.name}
                            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                            loading="lazy"
                decoding="async"
                          />
                          <div className="absolute inset-0 bg-gradient-to-t from-[#121826] via-black/20 to-transparent" />
                          <div className="absolute bottom-3 left-3 right-3 text-white">
                            <p className="font-bold text-sm leading-tight truncate text-white">
                              {rel.name}
                            </p>
                            <p className="text-[11px] text-slate-300 mt-0.5">
                              {rel.media?.length || 0} media sets
                            </p>
                          </div>
                        </Link>
                        <div className="p-3 bg-[#0e1424] flex items-center justify-between text-[11px] font-bold border-none">
                          <Link
                            href={`/model/${rel.slug}/photos`}
                            className="text-slate-300 hover:text-indigo-400 transition-colors flex items-center gap-1 border-none"
                          >
                            <PhotoCameraRoundedIcon sx={{ fontSize: 13, color: "#818cf8" }} />
                            <span>{relPhotos} Photos</span>
                          </Link>
                          <Link
                            href={`/model/${rel.slug}/videos`}
                            className="text-slate-300 hover:text-rose-400 transition-colors flex items-center gap-1 border-none"
                          >
                            <VideocamRoundedIcon sx={{ fontSize: 13, color: "#f43f5e" }} />
                            <span>{relVideos} Videos</span>
                          </Link>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* Compact Crawlable Media Index for Googlebot Discovery - Placed after Explore More Models */}
            <section className="pt-8 space-y-3">
              <div className="bg-[#121826]/70 backdrop-blur-xl rounded-md p-4 sm:p-5 space-y-3 shadow-lg border-none">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1">
                  <div>
                    <h3 className="text-sm font-bold text-white flex items-center gap-1.5">
                      <AutoAwesomeRoundedIcon sx={{ fontSize: 15, color: "#f43f5e" }} />
                      Complete Index of {model.name} Pages
                    </h3>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Direct links to each high-resolution photo set and 4K streaming clip
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    {photos.length > 0 && (
                      <Link
                        href={`/model/${model.slug}/photos`}
                        className="text-[11px] font-bold text-indigo-300 hover:text-white bg-indigo-500/15 hover:bg-indigo-500/25 px-2.5 py-1 rounded-md transition-colors flex items-center gap-1 border-none"
                      >
                        <PhotoCameraRoundedIcon sx={{ fontSize: 12 }} />
                        <span>{photos.length} Photos →</span>
                      </Link>
                    )}
                    {videos.length > 0 && (
                      <Link
                        href={`/model/${model.slug}/videos`}
                        className="text-[11px] font-bold text-rose-300 hover:text-white bg-rose-500/15 hover:bg-rose-500/25 px-2.5 py-1 rounded-md transition-colors flex items-center gap-1 border-none"
                      >
                        <VideocamRoundedIcon sx={{ fontSize: 12 }} />
                        <span>{videos.length} Videos →</span>
                      </Link>
                    )}
                  </div>
                </div>

                {/* Congested, Tight Links Grid */}
                <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-1.5 text-[11px]">
                  {photos.map((photo: any, idx: number) => {
                    const photoSlug = getMediaSlug(photo, "photo", idx);
                    return (
                      <Link
                        key={photo._id || idx}
                        href={`/model/${model.slug}/photo/${photoSlug}`}
                        className="py-1.5 px-2 rounded-md bg-white/[0.03] hover:bg-white/[0.08] transition-all flex items-center gap-1.5 group border-none"
                      >
                        <div className="w-5 h-5 rounded bg-indigo-500/15 flex items-center justify-center shrink-0 text-indigo-400 group-hover:scale-105 transition-transform">
                          <PhotoCameraRoundedIcon sx={{ fontSize: 12 }} />
                        </div>
                        <span className="truncate text-slate-300 group-hover:text-white font-medium">
                          {photo.title || `${model.name} Photo #${idx + 1}`}
                        </span>
                      </Link>
                    );
                  })}
                  {videos.map((video: any, idx: number) => {
                    const videoSlug = getMediaSlug(video, "video", idx);
                    return (
                      <Link
                        key={video._id || idx}
                        href={`/model/${model.slug}/video/${videoSlug}`}
                        className="py-1.5 px-2 rounded-md bg-white/[0.03] hover:bg-white/[0.08] transition-all flex items-center gap-1.5 group border-none"
                      >
                        <div className="w-5 h-5 rounded bg-rose-500/15 flex items-center justify-center shrink-0 text-rose-400 group-hover:scale-105 transition-transform">
                          <VideocamRoundedIcon sx={{ fontSize: 12 }} />
                        </div>
                        <span className="truncate text-slate-300 group-hover:text-white font-medium">
                          {video.title || `${model.name} Video #${idx + 1}`}
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* Associated Tags & Keyword Topics */}
            {allModelTags.length > 0 && (
              <section className="pt-10 space-y-3">
                <div className="bg-[#121826]/80 backdrop-blur-2xl rounded-md p-6 sm:p-8 shadow-xl space-y-4 border-none">
                  <div className="flex items-center justify-between">
                    <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                      <LocalOfferRoundedIcon sx={{ fontSize: 14, color: "#f43f5e" }} />
                      Associated Tags &amp; Keyword Topics ({allModelTags.length})
                    </h3>
                    <span className="text-[11px] text-slate-500 hidden sm:inline">
                      Follow tags to explore related model collections
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    {allModelTags.map((t) => (
                      <Link
                        key={t.slug}
                        href={`/tag/${t.slug}`}
                        className="px-4 py-2 rounded-full text-xs font-semibold bg-white/[0.06] text-slate-200 hover:bg-rose-500/20 hover:text-rose-300 transition-colors shadow-sm border-none"
                      >
                        #{t.label}
                      </Link>
                    ))}
                  </div>
                </div>
              </section>
            )}

            {/* Global Trending Tags Section */}
            {trendingTags.length > 0 && (
              <section className="pt-10 pb-16 space-y-4">
                <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-1.5">
                  <LocalOfferRoundedIcon sx={{ fontSize: 14, color: "#f43f5e" }} />
                  Explore More Popular Categories &amp; Search Tags
                </h3>
                <div className="flex flex-wrap gap-2">
                  {trendingTags.map((t) => (
                    <Link
                      key={t.slug}
                      href={`/tag/${t.slug}`}
                      className="px-4 py-2 rounded-full text-xs font-medium bg-white/[0.05] text-slate-300 hover:bg-white/[0.12] hover:text-white transition-colors border-none shadow-sm"
                    >
                      #{t.label}
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </article>
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-12">
            <ModelComments modelId={String(model._id)} modelName={model.name} />
          </div>
        </main>
        <PublicFooter />
      </div>
    </PublicMuiThemeProvider>
  );
}
