import Image from "next/image";
import Link from "next/link";
import { ArrowRight, CalendarDays, Leaf, MapPin } from "lucide-react";
import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { organizationLd, websiteLd } from "@/lib/seo";
import { getPublishedProducts } from "@/lib/products";
import { getSettings } from "@/lib/settings";
import { ProductRow, ProductAction } from "@/components/ProductCards";
import { FlavourBadge, ProductBadges } from "@/components/ProductBits";
import { ContactSection } from "@/components/ContactSection";
import { Faq } from "@/components/SiteBits";
import { panelClass, priceLabel } from "@/lib/catalog";
import { telHref } from "@/lib/phone";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  const { seo } = await getSettings();
  return { title: { absolute: seo.title }, description: seo.description, alternates: { canonical: "/" } };
}

const joinList = (items: string[]) => (items.length <= 1 ? items.join("") : `${items.slice(0, -1).join(", ")} and ${items[items.length - 1]}`);

export default async function HomePage() {
  const [products, settings] = await Promise.all([getPublishedProducts(), getSettings()]);
  const { hero, story, sourcing, servedAreas, contact, business } = settings;

  const isPick = (p: (typeof products)[number]) => p.bestSeller || p.recommended;
  // Best sellers and recommended teas lead; the rest follow, so the section is never thin.
  const ordered = [...products.filter(isPick), ...products.filter((p) => !isPick(p))];
  const [feature, ...rest] = ordered;
  const others = rest.slice(0, 4);
  const brands = [...new Set(products.map((p) => p.brand))];
  const flavourKeys = [...new Set(products.map((p) => p.flavour))];

  const facts = [
    { icon: CalendarDays, text: `Since ${story.since}` },
    { icon: Leaf, text: `Tea from ${joinList(sourcing.map((s) => s.place.split(" and ")[0]))}` },
    { icon: MapPin, text: `Loved in ${joinList(servedAreas)}` },
  ];

  return (
    <>
      <JsonLd data={[organizationLd(settings), websiteLd(settings)]} />

      {/* Hero: copy on the left, the whole range on the right, with the sun (Surya) rising behind it */}
      <section aria-labelledby="hero-heading" className="relative overflow-hidden bg-mist">
        <div aria-hidden className="pointer-events-none absolute inset-0 bg-[radial-gradient(55%_75%_at_72%_40%,rgb(244_179_36/0.16),transparent_72%)]" />
        <div className="wrap relative grid items-center gap-8 py-10 md:grid-cols-[5fr_6fr] md:gap-6 md:py-14 lg:grid-cols-[5fr_7fr] lg:gap-10 lg:py-20">
          <div className="max-w-xl lg:max-w-[34rem]">
            <p className="inline-flex items-center gap-2 rounded-full bg-paper px-3.5 py-1.5 text-sm font-semibold text-garden-deep shadow-sm ring-1 ring-line">
              <span aria-hidden className="size-2 rounded-full bg-sun" />
              Since {story.since} · {servedAreas[0] ?? "East Godavari"}
            </p>
            <h1 id="hero-heading" className="t-hero mt-5">
              {hero.headline}
            </h1>
            <p className="t-lead mt-4 max-w-md">{hero.subhead}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <Link href="/store" className="btn btn-primary">
                {hero.primaryLabel}
              </Link>
              <Link href="/about" className="btn btn-outline">
                {hero.secondaryLabel}
              </Link>
            </div>
            <ul className="mt-8 flex flex-wrap gap-2.5 text-sm text-ink/80">
              {facts.slice(1).map(({ icon: Icon, text }) => (
                <li key={text} className="inline-flex items-center gap-2 rounded-full bg-paper/80 px-3.5 py-1.5 ring-1 ring-line">
                  <Icon aria-hidden size={16} className="shrink-0 text-garden" />
                  {text}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative md:-mr-6 lg:-mr-10 xl:-mr-16">
            <div aria-hidden className="sun pointer-events-none absolute right-[8%] top-[-8%] aspect-square w-[58%]" />
            <Image
              src="/images/lineup.webp"
              alt={`The Surya range: ${brands.join(" and ")} teas in jars and pouches`}
              width={2400}
              height={1152}
              priority
              quality={82}
              sizes="(min-width: 1280px) 780px, (min-width: 768px) 55vw, 94vw"
              className="relative h-auto w-full drop-shadow-[0_24px_28px_rgb(15_58_53/0.18)]"
            />
          </div>
        </div>
      </section>

      {/* Picks / the range */}
      <section aria-labelledby="range-heading" className="bg-paper">
        <div className="wrap py-14 md:py-20">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 id="range-heading" className="t-h2">
                Our teas
              </h2>
              <p className="mt-2 text-muted">
                {products.length} {products.length === 1 ? "tea" : "teas"} from {brands.length} {brands.length === 1 ? "brand" : "brands"}.
              </p>
            </div>
            <Link href="/store" className="inline-flex items-center gap-2 font-semibold text-garden underline-offset-4 hover:underline">
              View all teas <ArrowRight aria-hidden size={18} />
            </Link>
          </div>

          {feature ? (
            <div className="mt-8 grid gap-8 lg:grid-cols-[6fr_5fr] lg:gap-14">
              <article className={`${panelClass(feature)} relative flex flex-col justify-between overflow-hidden rounded-2xl p-6 md:p-9`}>
                <div className="relative z-10 max-w-sm">
                  <ProductBadges product={feature} />
                  <div className="mt-3">
                    <FlavourBadge flavour={feature.flavour} />
                  </div>
                  <h3 className="t-h2 mt-2">
                    <Link href={`/store/${feature.slug}`} className="no-underline hover:underline">
                      {feature.name}
                    </Link>
                  </h3>
                  <p className="mt-3">{feature.tagline}</p>
                  <p className="mt-3 font-bold text-garden-deep">{priceLabel(feature) ?? "Price on request"}</p>
                  <div className="mt-5 flex flex-wrap gap-3">
                    <ProductAction product={feature} />
                    <Link href={`/store/${feature.slug}`} className="btn btn-outline">
                      Details
                    </Link>
                  </div>
                </div>
                <div className="relative mt-6 aspect-[4/3] w-full">
                  <Image src={feature.image} alt={feature.imageAlt} fill sizes="(min-width: 1024px) 560px, 92vw" className="object-contain object-bottom" />
                </div>
              </article>

              <div>
                {others.map((p) => (
                  <ProductRow key={p.id} product={p} />
                ))}
              </div>
            </div>
          ) : (
            <p className="mt-8 text-muted">Our teas will appear here soon.</p>
          )}
        </div>
      </section>

      {/* Flavour finder */}
      {flavourKeys.includes("classic") && flavourKeys.includes("cardamom") && (
        <section aria-labelledby="flavour-heading" className="bg-mist">
          <div className="wrap py-14 md:py-20">
            <h2 id="flavour-heading" className="t-h2 max-w-xl">
              Which flavour do you reach for?
            </h2>
            <div className="mt-8 grid gap-5 md:grid-cols-2">
              <Link href="/store?flavour=classic" className="panel-chai group relative block overflow-hidden rounded-2xl p-7 no-underline md:min-h-[24rem] md:p-9">
                <h3 className="t-h2">Classic</h3>
                <p className="mt-2 max-w-[15rem] text-muted">Straight tea flavour for everyday chai.</p>
                <span className="mt-4 inline-flex items-center gap-2 font-semibold text-garden-deep">
                  Shop classic <ArrowRight aria-hidden size={18} className="transition-transform group-hover:translate-x-1" />
                </span>
                <Image src="/images/3star-premium.webp" alt="" width={887} height={1100} sizes="320px" className="relative -mb-8 ml-auto mt-6 h-60 w-auto md:absolute md:-bottom-4 md:right-4 md:mb-0 md:mt-0 md:h-[78%]" />
              </Link>
              <Link href="/store?flavour=cardamom" className="panel-leaf group relative block overflow-hidden rounded-2xl p-7 no-underline md:min-h-[24rem] md:p-9">
                <h3 className="t-h2">Cardamom</h3>
                <p className="mt-2 max-w-[15rem] text-muted">Natural cardamom dust tea, with an elaichi note in every cup.</p>
                <span className="mt-4 inline-flex items-center gap-2 font-semibold text-garden-deep">
                  Shop cardamom <ArrowRight aria-hidden size={18} className="transition-transform group-hover:translate-x-1" />
                </span>
                <Image src="/images/cardamom.webp" alt="" width={719} height={436} sizes="420px" className="relative -mr-8 ml-auto mt-6 h-auto w-[85%] max-w-[420px] md:absolute md:-right-6 md:bottom-2 md:mr-0 md:mt-0 md:w-[78%]" />
              </Link>
            </div>
          </div>
        </section>
      )}

      {/* Story */}
      <section aria-labelledby="story-heading" className="on-dark bg-garden-deep text-white">
        <div className="wrap grid gap-10 py-14 md:py-20 lg:grid-cols-2 lg:gap-24">
          <div>
            <h2 id="story-heading" className="t-h2">
              {story.headline}
            </h2>
            {story.paragraphs.map((t) => (
              <p key={t} className="mt-4 max-w-xl text-white/80">
                {t}
              </p>
            ))}
            {settings.founder.photo && (
              <figure className="mt-8 flex items-center gap-4">
                <Image src={settings.founder.photo} alt={settings.founder.name} width={160} height={200} sizes="64px" className="size-16 rounded-full object-cover object-[50%_20%] ring-2 ring-sun" />
                <figcaption>
                  <span className="block font-display text-lg leading-tight">{settings.founder.name}</span>
                  <span className="text-sm text-white/70">{settings.founder.role}</span>
                </figcaption>
              </figure>
            )}
            <Link href="/about" className="btn btn-light mt-7">
              Read our story
            </Link>
          </div>
          <div>
            <h3 className="t-h3 text-sun">Where the tea comes from</h3>
            <dl className="mt-4 divide-y divide-white/20 border-y border-white/20">
              {sourcing.map((s) => (
                <div key={s.place} className="flex items-baseline justify-between gap-6 py-4">
                  <dt className="font-display text-lg">{s.place}</dt>
                  <dd className="text-sm text-white/70">{s.region}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      {/* Brands */}
      <section aria-labelledby="brands-heading" className="bg-paper">
        <div className="wrap py-14 md:py-20">
          <h2 id="brands-heading" className="t-h2">
            Two brands, one kitchen
          </h2>
          <div className="mt-8 grid gap-5 md:grid-cols-2">
            <div className="flex flex-col items-start rounded-2xl border border-line p-7">
              <Image src="/images/surya-3star-logo.webp" alt="Surya 3 Star" width={700} height={430} className="h-20 w-auto" />
              <p className="mt-4 max-w-sm text-muted">Premium and Elaichi teas in red and green jars, with the 3 Star label.</p>
              <Link href="/store?brand=3+Star" className="btn btn-outline mt-5">
                Shop 3 Star
              </Link>
            </div>
            <div className="flex flex-col items-start rounded-2xl border border-line p-7">
              <div className="flex h-20 items-center gap-4">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/one-horse-mark.svg" alt="" width={80} height={80} className="size-20" />
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/brand/one-horse-wordmark.svg" alt="One Horse" width={176} height={99} className="h-14 w-auto" />
              </div>
              <p className="mt-4 max-w-sm text-muted">Assam premium and Elaichi teas in pouches, and Premium tea in a clear jar.</p>
              <Link href="/store?brand=One+Horse" className="btn btn-outline mt-5">
                Shop One Horse
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* Business enquiries */}
      <section aria-labelledby="biz-heading" className="bg-sun">
        <div className="wrap flex flex-col items-start justify-between gap-5 py-12 md:flex-row md:items-center">
          <div>
            <h2 id="biz-heading" className="t-h2 max-w-xl">
              Buying tea in bulk, or for your business?
            </h2>
            <p className="mt-2 max-w-xl text-ink/80">
              Tell us what you need and we’ll get back to you. Or call{" "}
              <a href={telHref(contact.phone)} className="font-semibold underline underline-offset-4">
                {contact.phone}
              </a>
              .
            </p>
          </div>
          <Link href="/contact?type=bulk" className="btn btn-dark shrink-0">
            Send a business enquiry
          </Link>
        </div>
      </section>

      <Faq items={settings.faqs} />
      <ContactSection />
    </>
  );
}
