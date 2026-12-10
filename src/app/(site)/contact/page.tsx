import type { Metadata } from "next";
import { ContactSection } from "@/components/ContactSection";
import { Faq } from "@/components/SiteBits";
import { getProductBySlug } from "@/lib/products";
import { getSettings } from "@/lib/settings";
import { JsonLd } from "@/components/JsonLd";
import { breadcrumbLd } from "@/lib/seo";
import { SITE_URL } from "@/content/site";

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Contact",
  description: "Contact Surya 3 Star Tea for orders, product questions and bulk or business enquiries.",
  alternates: { canonical: "/contact" },
};

type SP = Promise<{ type?: string; product?: string }>;

export default async function ContactPage({ searchParams }: { searchParams: SP }) {
  const { type, product } = await searchParams;
  const [p, settings] = await Promise.all([product ? getProductBySlug(product) : null, getSettings()]);
  const defaultType = type === "bulk" ? "bulk" : p || type === "product" ? "product" : "general";

  return (
    <>
      <JsonLd data={[breadcrumbLd([{ name: "Home", path: "/" }, { name: "Contact", path: "/contact" }]), { "@context": "https://schema.org", "@type": "ContactPage", url: `${SITE_URL}/contact`, name: "Contact Surya 3 Star Tea", about: { "@id": `${SITE_URL}/#organization` } }]} />
      <ContactSection
        as="h1"
        heading={type === "bulk" ? "Business enquiry" : "Contact us"}
        intro={type === "bulk" ? "Tell us what you need and we’ll get back to you." : "Questions about our teas, an order, or buying in bulk? Send us a message."}
        defaultType={defaultType}
        productSlug={p?.slug}
        productName={p?.name}
      />
      <Faq items={settings.faqs} />
    </>
  );
}
