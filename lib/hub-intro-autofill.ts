import connectDB from "@/lib/db";
import Model from "@/lib/models/model";
import { generateHubIntro, type HubType } from "@/lib/hub-intro";
import { revalidateModelContent } from "@/lib/revalidate";

/**
 * Fill in missing /photos and /videos hub intros for a published model with
 * AI-written text. Safe to call on every save: does nothing when intros already
 * exist, the model is a draft, or GROQ_API_KEY is missing. Never throws.
 */
export async function autofillHubIntros(modelId: string): Promise<void> {
  try {
    await connectDB();
    const model = await Model.findById(modelId)
      .select("name slug status bio aboutContent category country tags media.type media.title photosSeo videosSeo")
      .lean<any>();
    if (!model || model.status !== "published") return;

    const $set: Record<string, string> = {};
    for (const type of ["photos", "videos"] as HubType[]) {
      const seoKey = type === "photos" ? "photosSeo" : "videosSeo";
      const want = type === "photos" ? "photo" : "video";
      const hasItems = (model.media || []).some((m: any) => m.type === want);
      if (!hasItems || (model[seoKey]?.introText || "").trim()) continue;
      const intro = await generateHubIntro(model, type);
      if (intro) $set[`${seoKey}.introText`] = intro;
    }

    if (Object.keys($set).length) {
      await Model.updateOne({ _id: modelId, status: "published" }, { $set });
      revalidateModelContent(model.slug);
    }
  } catch (err) {
    console.error("autofillHubIntros failed:", err);
  }
}
