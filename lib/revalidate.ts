import { revalidatePath } from "next/cache";

/**
 * Refresh every cached page a model change can affect, so admin edits and scraper
 * imports show up immediately instead of after the ISR window.
 */
export function revalidateModelContent(slug?: string | null) {
  const paths: [string, "page" | "layout" | undefined][] = [
    ["/", undefined],
    ["/models", undefined],
    ["/tag", "layout"],
    ["/search", undefined],
    ["/rankings", "layout"],
    ["/sitemap.xml", undefined],
    ["/sitemaps/[id]", "page"],
  ];
  if (slug) paths.push([`/model/${slug}`, "layout"]);

  for (const [path, type] of paths) {
    try {
      if (type) revalidatePath(path, type);
      else revalidatePath(path);
    } catch {
      // Non-critical: pages still refresh within their ISR window.
    }
  }
}
