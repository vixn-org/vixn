import { SITE_URL } from "@/lib/site";
import type { RankedModel } from "@/lib/rankings";

export function rankingJsonLd(path: string, name: string, models: RankedModel[], crumbs: { name: string; path: string }[]) {
  const url = `${SITE_URL}${path}`;
  return [
    {
      "@context": "https://schema.org",
      "@type": "ItemList",
      name,
      url,
      numberOfItems: models.length,
      itemListOrder: "https://schema.org/ItemListOrderDescending",
      itemListElement: models.map((m, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: m.name,
        url: `${SITE_URL}/model/${m.slug}`,
      })),
    },
    {
      "@context": "https://schema.org",
      "@type": "BreadcrumbList",
      itemListElement: crumbs.map((c, i) => ({
        "@type": "ListItem",
        position: i + 1,
        name: c.name,
        item: `${SITE_URL}${c.path}`,
      })),
    },
  ];
}
