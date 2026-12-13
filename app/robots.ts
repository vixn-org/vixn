import type { MetadataRoute } from "next";
import { SITE_URL } from "@/lib/site";


export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/admin/",
          "/api/",
          // "/?search=" is no longer blocked: it 301-redirects to /search?q=,
          // and Google must be able to crawl it to see (and follow) the redirect.
        ],
      },
    ],
    sitemap: `${SITE_URL}/sitemap.xml`,
  };
}
