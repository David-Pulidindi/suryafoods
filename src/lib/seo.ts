import { SITE_URL } from "@/content/site";
import { waDigits } from "@/lib/phone";
import type { Product, Settings } from "@/lib/types";

/** Helpers for search-engine data. Everything here comes from real settings and products; nothing is invented. */

export const abs = (path: string) => (/^https?:\/\//.test(path) ? path : `${SITE_URL}${path.startsWith("/") ? "" : "/"}${path}`);

const clean = <T extends Record<string, unknown>>(o: T): T => {
  for (const k of Object.keys(o)) {
    const v = o[k];
    if (v === "" || v === undefined || v === null || (Array.isArray(v) && v.length === 0)) delete o[k];
  }
  return o;
};

export function organizationLd(s: Settings) {
  const { business, contact, social, story, founder, servedAreas } = s;
  const phone = waDigits(contact.phone);
  return clean({
    "@context": "https://schema.org",
    "@type": "Organization",
    "@id": `${SITE_URL}/#organization`,
    name: business.legalName,
    alternateName: business.name,
    url: SITE_URL,
    logo: abs("/images/surya-3star-logo.png"),
    image: abs("/og.jpg"),
    email: contact.email,
    telephone: phone ? `+${phone}` : contact.phone,
    foundingDate: String(story.since),
    founder: founder.name ? clean({ "@type": "Person", name: founder.name, jobTitle: founder.role, image: founder.photo ? abs(founder.photo) : "" }) : undefined,
    address: clean({
      "@type": "PostalAddress",
      streetAddress: contact.addressLines.slice(0, 2).join(", "),
      addressLocality: contact.addressLines[1] ?? "",
      addressRegion: "Andhra Pradesh",
      postalCode: (contact.addressLines.join(" ").match(/\b\d{6}\b/) ?? [""])[0],
      addressCountry: "IN",
    }),
    areaServed: servedAreas.map((a) => ({ "@type": "City", name: a })),
    contactPoint: clean({ "@type": "ContactPoint", contactType: "customer service", telephone: phone ? `+${phone}` : contact.phone, email: contact.email, areaServed: "IN", availableLanguage: ["en", "te"] }),
    sameAs: [social.facebook, social.instagram, social.youtube, contact.mapsUrl].filter(Boolean),
    taxID: business.gstin || undefined,
  });
}

export const websiteLd = (s: Settings) => ({
  "@context": "https://schema.org",
  "@type": "WebSite",
  "@id": `${SITE_URL}/#website`,
  url: SITE_URL,
  name: s.business.name,
  inLanguage: "en-IN",
  publisher: { "@id": `${SITE_URL}/#organization` },
});

export function breadcrumbLd(items: { name: string; path: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((it, i) => ({ "@type": "ListItem", position: i + 1, name: it.name, item: abs(it.path) })),
  };
}

export function productLd(p: Product, available: (v: Product["variants"][number]) => boolean) {
  const priced = p.variants.filter((v) => v.pricePaise !== null);
  return clean({
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${SITE_URL}/store/${p.slug}#product`,
    name: p.name,
    description: p.description,
    image: p.images.map((i) => abs(i.src)),
    brand: { "@type": "Brand", name: p.brand },
    category: "Tea",
    url: `${SITE_URL}/store/${p.slug}`,
    // Prices are published only when they are real. No price, no offer.
    offers: priced.map((v) =>
      clean({
        "@type": "Offer",
        name: [p.name, v.label].filter(Boolean).join(" - "),
        sku: v.id,
        price: ((v.pricePaise as number) / 100).toFixed(2),
        priceCurrency: "INR",
        itemCondition: "https://schema.org/NewCondition",
        availability: available(v) ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
        url: `${SITE_URL}/store/${p.slug}`,
        seller: { "@id": `${SITE_URL}/#organization` },
      }),
    ),
  });
}

export function itemListLd(name: string, products: Product[]) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name,
    itemListElement: products.map((p, i) => ({ "@type": "ListItem", position: i + 1, url: abs(`/store/${p.slug}`), name: p.name })),
  };
}

/** Product description for search results: the owner's text if given, else built from the product. */
export function productMeta(p: Product): { title: string; description: string } {
  const built = [p.tagline, p.flavourNote].filter(Boolean).join(" ").trim() || p.description;
  const cut = (t: string, n: number) => (t.length <= n ? t : `${t.slice(0, n - 1).replace(/\s+\S*$/, "")}…`);
  return { title: p.seoTitle || `${p.name} (${p.brand})`, description: cut(p.seoDescription || built, 160) };
}
