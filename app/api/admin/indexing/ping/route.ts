import { NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { auth } from "@/lib/auth";
import { triggerIndexingPipeline } from "@/lib/indexing";
import { getAllIndexableUrls } from "@/lib/sitemap-builders";

// Building the full URL list + submitting can take a few seconds on big catalogs.
export const maxDuration = 60;

export async function POST(request: Request) {
  try {
    const session = await auth();
    if (!session?.user || (session.user as any).role !== "admin") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const body = (await request.json().catch(() => ({}))) as {
      urls?: string[];
      revalidateSitemaps?: boolean;
    };

    // Refresh sitemaps first so engines that follow up read current data.
    if (body.revalidateSitemaps !== false) {
      try {
        revalidatePath("/sitemap.xml");
        revalidatePath("/sitemaps/[id]", "page");
      } catch (e) {
        console.error("[Ping] Sitemap revalidation error:", e);
      }
    }

    // Default: exactly the URLs listed in the sitemaps (indexable pages only).
    const targetUrls =
      Array.isArray(body.urls) && body.urls.length > 0 ? body.urls : await getAllIndexableUrls();

    const result = await triggerIndexingPipeline(targetUrls);

    return NextResponse.json({
      ok: result.ok,
      urlCount: result.submitted,
      skipped: result.skipped,
      engines: result.engines,
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    console.error("POST /api/admin/indexing/ping error:", error);
    return NextResponse.json({ error: "Failed to trigger indexing" }, { status: 500 });
  }
}
