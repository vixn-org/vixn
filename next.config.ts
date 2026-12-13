import type { NextConfig } from "next";

const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "**",
      },
    ],
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      {
        // Long-lived caching for static brand assets in /public.
        source: "/:file(logo.jpg|favicon.ico|icon-.*\\.png|apple-touch-icon.png|site.webmanifest)",
        headers: [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }],
      },
      {
        // Partner banners are hot-linked from other sites: cache hard, allow cross-origin use.
        source: "/banners/:path*",
        headers: [
          { key: "Cache-Control", value: "public, max-age=2592000, stale-while-revalidate=86400" },
          { key: "Access-Control-Allow-Origin", value: "*" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      {
        source: "/model",
        destination: "/models",
        permanent: true,
      },
      {
        // Legacy homepage search URLs (old SearchAction template) -> real search page.
        source: "/",
        has: [{ type: "query", key: "search", value: "(?<q>.+)" }],
        destination: "/search?q=:q",
        permanent: true,
      },
    ];
  },
};

export default nextConfig;
