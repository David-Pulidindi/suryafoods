import Image from "next/image";
import Link from "next/link";
import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";
import { JsonLd } from "@/components/JsonLd";
import { breadcrumbLd } from "@/lib/seo";
import { SITE_URL } from "@/content/site";

export const dynamic = "force-dynamic";

export async function generateMetadata(): Promise<Metadata> {
  const { story } = await getSettings();
  return {
    title: "About us",
    description: `The story of Surya 3 Star Tea: since ${story.since}, from 9 kg of tea to homes across Andhra Pradesh and Telangana.`,
    alternates: { canonical: "/about" },
  };
}

export default async function AboutPage() {
  const { founder, story, sourcing, servedAreas } = await getSettings();
  return (
    <>
      <JsonLd data={[breadcrumbLd([{ name: "Home", path: "/" }, { name: "About us", path: "/about" }]), { "@context": "https://schema.org", "@type": "AboutPage", url: `${SITE_URL}/about`, name: "About Surya 3 Star Tea", about: { "@id": `${SITE_URL}/#organization` } }]} />
      <section className="bg-paper">
        <div className="wrap py-12 md:py-20">
          <h1 className="t-hero max-w-3xl">{story.headline}</h1>
          <div className="mt-8 grid gap-10 lg:grid-cols-[7fr_5fr] lg:gap-20">
            <div>
              {story.paragraphs.map((t) => (
                <p key={t} className="t-lead mb-4 max-w-prose text-ink/80">
                  {t}
                </p>
              ))}
              <p className="t-lead max-w-prose text-ink/80">
                Today the range includes Premium tea and Natural Cardamom (Elaichi) Dust Tea, under the Surya 3 Star and One Horse brands.
              </p>
              <Link href="/store" className="btn btn-primary mt-7">
                Shop the store
              </Link>
            </div>
            <div className="self-start rounded-2xl bg-leaf-tint p-7">
              <h2 className="t-h3">Where we’re loved</h2>
              <p className="mt-3">{servedAreas.join(", ")}, and homes across Andhra Pradesh and Telangana.</p>
            </div>
          </div>
        </div>
      </section>

      <section className="on-dark bg-garden-deep text-white">
        <div className="wrap grid gap-8 py-12 md:py-16 lg:grid-cols-2 lg:gap-24">
          <div>
            <h2 className="t-h2">Where the tea comes from</h2>
            <p className="mt-3 max-w-md text-white/80">Sourced from regions known for tea, so that the cup you pour tastes the way it should.</p>
          </div>
          <dl className="divide-y divide-white/20 self-start border-y border-white/20">
            {sourcing.map((s) => (
              <div key={s.place} className="flex items-baseline justify-between gap-6 py-4">
                <dt className="font-display text-lg">{s.place}</dt>
                <dd className="text-sm text-white/70">{s.region}</dd>
              </div>
            ))}
          </dl>
        </div>
      </section>

      <section className="bg-paper">
        <div className="wrap grid items-center gap-8 py-12 md:py-20 lg:grid-cols-[4fr_8fr] lg:gap-16">
          {founder.photo ? (
            <Image src={founder.photo} alt={founder.name} width={800} height={1000} sizes="(min-width: 1024px) 380px, 90vw" className="h-auto w-full max-w-sm rounded-2xl" />
          ) : (
            <Image src="/images/surya-3star-logo.webp" alt="Surya 3 Star Tea" width={700} height={430} className="h-auto w-full max-w-xs" />
          )}
          <div>
            <h2 className="t-h2">{founder.name}</h2>
            <p className="mt-2 font-semibold text-muted">{founder.role}</p>
          </div>
        </div>
      </section>
    </>
  );
}
