import connectDB from "@/lib/db";
import { urlsetXml, xmlResponse } from "@/lib/sitemap";
import {
  buildBlogsSitemap,
  buildModelsSitemap,
  buildSearchSitemap,
  buildStaticSitemap,
  buildTagsSitemap,
  buildVideosSitemap,
} from "@/lib/sitemap-builders";

export const dynamic = "force-dynamic";

function chunkOf(id: string, prefix: string): number {
  return Math.max(1, parseInt(id.slice(prefix.length), 10) || 1);
}

export async function GET(_request: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    await connectDB();
    const { id } = await ctx.params;
    const cleanId = (id || "").replace(/\.xml$/i, "");

    let entries: string[];

    if (cleanId === "static") entries = await buildStaticSitemap();
    else if (cleanId === "tags") entries = await buildTagsSitemap(1); // legacy alias
    else if (cleanId.startsWith("tags-")) entries = await buildTagsSitemap(chunkOf(cleanId, "tags-"));
    else if (cleanId === "search") entries = await buildSearchSitemap(1); // legacy alias
    else if (cleanId.startsWith("search-")) entries = await buildSearchSitemap(chunkOf(cleanId, "search-"));
    else if (cleanId.startsWith("models-")) entries = await buildModelsSitemap(chunkOf(cleanId, "models-"));
    else if (cleanId.startsWith("videos-")) entries = await buildVideosSitemap(chunkOf(cleanId, "videos-"));
    else if (cleanId.startsWith("blogs-")) entries = await buildBlogsSitemap(chunkOf(cleanId, "blogs-"));
    else if (cleanId.startsWith("photos-")) {
      // Retired: individual photo pages are noindex. Serve an empty, valid sitemap so
      // crawlers that remember the old URL drop it cleanly instead of hitting errors.
      entries = [];
    } else {
      return xmlResponse(urlsetXml([]), 404);
    }

    return xmlResponse(urlsetXml(entries));
  } catch (error) {
    console.error("Sub-sitemap generation error:", error);
    return xmlResponse(urlsetXml([]), 503);
  }
}
