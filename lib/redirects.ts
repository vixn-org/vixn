import { notFound, permanentRedirect } from "next/navigation";
import { findRenamedModelSlug } from "@/lib/data";
import { getMediaSlug } from "@/lib/seo";

/**
 * Model not found under this slug: 301 to the renamed model if the slug is an old
 * one (keeps rankings and backlinks), otherwise a real 404.
 * `suffix` is the rest of the path, e.g. "/photos" or "/photo/abc-123".
 */
export async function redirectRenamedModelOr404(slug: string, suffix = ""): Promise<never> {
  const current = await findRenamedModelSlug(slug).catch(() => null);
  if (current) permanentRedirect(`/model/${current}${suffix}`);
  notFound();
}

type MediaLike = { _id?: unknown; type?: string; order?: number; title?: string; alt?: string };

/**
 * A photo/video URL whose media item no longer exists (deleted, re-imported, or
 * de-duplicated). Instead of a 404, send users and Google somewhere relevant:
 *  1. the same media under the other type's URL (photo <-> video), else
 *  2. the model's hub for that type (if it has items), else
 *  3. the model profile.
 */
export function redirectMissingMedia(
  model: { slug: string; media?: MediaLike[] },
  requestedType: "photo" | "video",
  mediaParam: string,
): never {
  const decoded = decodeURIComponent(mediaParam);
  const media = model.media || [];
  const otherType = requestedType === "photo" ? "video" : "photo";

  const others = media.filter((m) => m.type === otherType);
  const otherIdx = others.findIndex((m) => {
    const id = m._id ? String(m._id) : "";
    return id && (decoded === id || decoded.endsWith(`-${id}`));
  });
  if (otherIdx !== -1) {
    permanentRedirect(`/model/${model.slug}/${otherType}/${getMediaSlug(others[otherIdx], otherType, otherIdx)}`);
  }

  const hasType = media.some((m) => m.type === requestedType);
  permanentRedirect(hasType ? `/model/${model.slug}/${requestedType}s` : `/model/${model.slug}`);
}
