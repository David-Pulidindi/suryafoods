import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { policyPages, type PolicySlug } from "@/content/site";
import { getSettings } from "@/lib/settings";
import { hasPlaceholders } from "@/lib/settings-core";
import { RichText } from "@/components/SiteBits";
import { JsonLd } from "@/components/JsonLd";
import { breadcrumbLd } from "@/lib/seo";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

const FIELD = { privacy: "privacy", terms: "terms", "shipping-returns": "shipping" } as const;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const page = policyPages[slug as PolicySlug];
  return page ? { title: page.title, description: `${page.title} for Surya 3 Star Tea.`, alternates: { canonical: `/policies/${slug}` } } : {};
}

export default async function PolicyPage({ params }: { params: Params }) {
  const { slug } = await params;
  const page = policyPages[slug as PolicySlug];
  if (!page) notFound();
  const { policies, business } = await getSettings();
  const text = policies[FIELD[slug as PolicySlug]];
  const draft = !policies.approved || hasPlaceholders(text);

  return (
    <div className="bg-paper">
      <JsonLd data={breadcrumbLd([{ name: "Home", path: "/" }, { name: page.title, path: `/policies/${slug}` }])} />
      <div className="wrap max-w-3xl py-12 md:py-16">
        <h1 className="t-h2">{page.title}</h1>
        {draft && (
          <p role="note" className="mt-6 rounded-xl border-2 border-sun bg-sun-soft p-4 text-sm">
            <strong>Draft: not yet approved.</strong> This page is a working draft. Items in [square brackets] still need to be confirmed by {business.legalName} before launch.
          </p>
        )}
        <div className="mt-8">
          <RichText source={text} />
        </div>
      </div>
    </div>
  );
}
