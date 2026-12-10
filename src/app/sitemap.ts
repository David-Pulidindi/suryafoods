import type { MetadataRoute } from "next";
import { policyPages, SITE_URL } from "@/content/site";
import { getPublishedProducts } from "@/lib/products";
import { abs } from "@/lib/seo";

export const dynamic = "force-dynamic";

/** Only public, indexable pages. Dates are the real "last changed" time of each product. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const products = await getPublishedProducts();
  const latest = products.reduce((d, p) => (p.updatedAt > d ? p.updatedAt : d), "");
  const lm = (iso: string) => (iso ? new Date(iso) : undefined);
  return [
    { url: `${SITE_URL}/`, lastModified: lm(latest), changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/store`, lastModified: lm(latest), changeFrequency: "weekly", priority: 0.9 },
    ...products.map((p) => ({
      url: `${SITE_URL}/store/${p.slug}`,
      lastModified: lm(p.updatedAt),
      changeFrequency: "weekly" as const,
      priority: 0.8,
      images: p.images.filter((i) => !i.src.endsWith(".svg")).map((i) => abs(i.src)),
    })),
    { url: `${SITE_URL}/about`, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/contact`, changeFrequency: "monthly", priority: 0.6 },
    ...Object.keys(policyPages).map((s) => ({ url: `${SITE_URL}/policies/${s}`, changeFrequency: "yearly" as const, priority: 0.2 })),
  ];
}
