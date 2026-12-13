import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getLive, getSummary } from "@/lib/analytics";

export const dynamic = "force-dynamic";

/** GET /api/admin/analytics?days=7  |  ?live=1 (live-only, for frequent polling) */
export async function GET(req: Request) {
  const session = await auth();
  if (!session?.user || (session.user as { role?: string }).role !== "admin") {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  try {
    const url = new URL(req.url);
    const data = url.searchParams.get("live")
      ? { live: await getLive() }
      : await getSummary(Number(url.searchParams.get("days") || 7));
    return NextResponse.json(data, { headers: { "Cache-Control": "private, no-store" } });
  } catch (e) {
    console.error("GET /api/admin/analytics error:", e);
    return NextResponse.json({ error: "Failed to load analytics" }, { status: 500 });
  }
}
