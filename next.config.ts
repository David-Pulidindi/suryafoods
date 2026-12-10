import type { NextConfig } from "next";

const isProd = process.env.NODE_ENV === "production";
const weekCache = [{ key: "Cache-Control", value: "public, max-age=604800, stale-while-revalidate=86400" }];

/**
 * Content-Security-Policy: the page may only load its own scripts, styles, images and fonts, can't be put in
 * a frame by another site, and forms can only post back to this site.
 * ('unsafe-inline' is needed by Next.js's own bootstrap scripts and styles.)
 */
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isProd ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
  ...(isProd ? ["upgrade-insecure-requests"] : []),
].join("; ");

const nextConfig: NextConfig = {
  poweredByHeader: false,
  output: "standalone",
  images: {
    formats: ["image/avif", "image/webp"],
    // Resized copies are kept for a year, so each size is made once.
    minimumCacheTTL: 60 * 60 * 24 * 365,
    qualities: [60, 75, 82],
  },
  async headers() {
    const base = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
      { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
      { key: "Content-Security-Policy", value: csp },
      ...(isProd ? [{ key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" }] : []),
    ];
    const private_ = [
      { key: "Cache-Control", value: "no-store, max-age=0" },
      { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
    ];
    // Order and invoice links carry a secret token; never pass them on to other sites.
    // (Not used in the admin: "no-referrer" makes browsers send "Origin: null", which breaks the same-site check on uploads and backups.)
    const tokenPages = [{ key: "Referrer-Policy", value: "no-referrer" }, ...private_];
    const adminPages = [{ key: "Referrer-Policy", value: "same-origin" }, ...private_];
    return [
      { source: "/(.*)", headers: base },
      // Private areas: never cached by browsers or proxies, never indexed.
      { source: "/admin/:path*", headers: adminPages },
      { source: "/api/admin/:path*", headers: adminPages },
      { source: "/order/:path*", headers: tokenPages },
      { source: "/invoice/:path*", headers: tokenPages },
      { source: "/checkout", headers: tokenPages },
      { source: "/track", headers: [{ key: "X-Robots-Tag", value: "noindex" }] },
      // Packaging photos and logos rarely change; browsers keep them for a week.
      { source: "/images/:path*", headers: weekCache },
      { source: "/brand/:path*", headers: weekCache },
    ];
  },
};

export default nextConfig;
