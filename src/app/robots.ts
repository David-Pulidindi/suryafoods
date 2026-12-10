import type { MetadataRoute } from "next";
import { SITE_URL } from "@/content/site";

/** Public pages are open to every search engine. Private areas (admin, cart, orders, invoices) are closed. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/admin", "/api/", "/cart", "/checkout", "/order/", "/invoice/", "/track"] }],
    sitemap: `${SITE_URL}/sitemap.xml`,
    host: SITE_URL,
  };
}
