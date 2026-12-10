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

  const words = hero.headline.trim().split(/\s+/);
  const tailCount = words.length >= 4 ? 2 : words.length >= 2 ? 1 : words.length;
  const headLead = words.slice(0, words.length - tailCount).join(" ");
  const headTail = words.slice(words.length - tailCount).join(" ");
  const years = new Date().getFullYear() - story.since;
  const proof = [
    { value: `${years}+ years`, label: `Blending tea since ${story.since}` },
    { value: `${products.length} ${products.length === 1 ? "tea" : "teas"}`, label: `from ${brands.length} ${brands.length === 1 ? "brand" : "brands"}` },
    { value: `${sourcing.length} ${sourcing.length === 1 ? "region" : "regions"}`, label: `tea from ${joinList([...new Set(sourcing.map((x) => x.region))])}` },
    { value: `${servedAreas.length} ${servedAreas.length === 1 ? "town" : "towns"}`, label: "served locally, and now online" },
  ];

  return (
    <>
      <JsonLd data={[organizationLd(settings), websiteLd(settings)]} />

      {/* Hero: deep tea-garden green, the sun (Surya) rising behind the whole range */}
      <section aria-labelledby="hero-heading" className="on-dark relative isolate overflow-hidden bg-garden-deep text-white">
        <div aria-hidden className="pointer-events-none absolute inset-0 -z-10">
          <div className="absolute inset-0 bg-[radial-gradient(60%_80%_at_78%_35%,rgb(244_179_36/0.28),transparent_70%)]" />
          <div className="absolute inset-0 bg-[radial-gradient(50%_60%_at_0%_100%,rgb(47_143_78/0.35),transparent_70%)]" />
          <svg className="absolute inset-0 h-full w-full opacity-[0.06]" xmlns="http://www.w3.org/2000/svg">
            <defs>
              <pattern id="leaves" width="56" height="56" patternUnits="userSpaceOnUse" patternTransform="rotate(-24)">
                <path d="M28 6c9 8 9 22 0 30-9-8-9-22 0-30Z M28 12v22" fill="none" stroke="white" strokeWidth="1.4" />
              </pattern>
            </defs>
            <rect width="100%" height="100%" fill="url(#leaves)" />
          </svg>
        </div>

        <div className="wrap relative grid items-center gap-10 pb-16 pt-12 md:grid-cols-[5fr_6fr] md:gap-6 md:pb-24 md:pt-16 lg:grid-cols-[5fr_7fr] lg:gap-10 lg:pb-28 lg:pt-20">
          <div className="max-w-xl lg:max-w-[35rem]">
            <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3.5 py-1.5 text-sm font-semibold text-white ring-1 ring-white/20 backdrop-blur">
              <span aria-hidden className="relative flex size-2">
                <span className="absolute inline-flex size-full animate-ping rounded-full bg-sun opacity-60 motion-reduce:hidden" />
                <span className="relative inline-flex size-2 rounded-full bg-sun" />
              </span>
              Since {story.since} · {servedAreas[0] ?? "East Godavari"}
            </p>
            <h1 id="hero-heading" className="t-hero mt-6 !text-[clamp(2.3rem,1.2rem+3.4vw,4.1rem)]">
              {headLead}
              {headLead && " "}
              <span className="relative whitespace-nowrap text-sun">
                {headTail}
                <svg aria-hidden viewBox="0 0 220 14" preserveAspectRatio="none" className="absolute -bottom-2 left-0 h-3 w-full text-sun/70">
                  <path d="M2 10C50 3 120 2 218 8" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                </svg>
              </span>
            </h1>
            <p className="mt-6 max-w-md text-[1.075rem] leading-relaxed text-white/80">{hero.subhead}</p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link href="/store" className="btn btn-primary min-h-12 px-6 text-base shadow-lg shadow-chai/30">
                {hero.primaryLabel} <ArrowRight aria-hidden size={18} />
              </Link>
              <Link href="/about" className="btn btn-outline-light min-h-12 px-6 text-base">
                {hero.secondaryLabel}
              </Link>
            </div>
            <ul className="mt-9 flex flex-wrap gap-x-6 gap-y-3 text-sm text-white/80">
              {facts.slice(1).map(({ icon: Icon, text }) => (
                <li key={text} className="inline-flex items-center gap-2">
                  <Icon aria-hidden size={16} className="shrink-0 text-sun" />
                  {text}
                </li>
              ))}
            </ul>
          </div>

          <div className="relative md:-mr-6 lg:-mr-10 xl:-mr-16">
            <div aria-hidden className="sun pointer-events-none absolute left-1/2 top-[46%] aspect-square w-[72%] -translate-x-1/2 -translate-y-1/2 !shadow-[0_0_0_clamp(18px,3vw,40px)_rgb(244_179_36/0.14),0_0_0_clamp(36px,6vw,80px)_rgb(244_179_36/0.07)]" />
            <Image
              src="/images/lineup.webp"
              alt={`The Surya range: ${brands.join(" and ")} teas in jars and pouches`}
              width={2400}
              height={1152}
              priority
              quality={82}
              sizes="(min-width: 1280px) 780px, (min-width: 768px) 55vw, 94vw"
              className="relative h-auto w-full drop-shadow-[0_30px_30px_rgb(0_0_0/0.35)]"
            />
            {feature && (
              <Link
                href={`/store/${feature.slug}`}
                className="absolute -bottom-6 left-2 flex max-w-[17rem] items-center gap-3 rounded-2xl bg-white p-2.5 pr-4 text-ink no-underline shadow-xl ring-1 ring-black/5 transition-transform hover:-translate-y-0.5 sm:left-6 md:-bottom-10"
              >
                <span className={`${panelClass(feature)} relative size-12 shrink-0 overflow-hidden rounded-xl`}>
                  <Image src={feature.image} alt="" fill sizes="48px" className="object-contain p-1" />
                </span>
                <span className="min-w-0 leading-tight">
                  <span className="block text-xs font-semibold uppercase tracking-wide text-chai">{feature.bestSeller ? "Best seller" : "Our pick"}</span>
                  <span className="block truncate font-display font-semibold">{feature.name}</span>
                  <span className="block text-sm text-muted">{priceLabel(feature) ?? "Price on request"}</span>
                </span>
              </Link>
            )}
          </div>
        </div>
      </section>

      {/* Proof strip */}
      <section aria-label="Surya at a glance" className="relative z-10 bg-paper">
        <div className="wrap">
          <dl className="-mt-8 grid grid-cols-2 divide-line overflow-hidden rounded-2xl bg-paper shadow-[0_12px_40px_rgb(15_58_53/0.12)] ring-1 ring-line md:-mt-10 md:grid-cols-4 md:divide-x">
            {proof.map((p) => (
              <div key={p.label} className="flex flex-col gap-0.5 px-5 py-5 md:px-7">
                <dt className="order-2 text-sm text-muted">{p.label}</dt>
                <dd className="order-1 font-display text-2xl font-semibold text-garden-deep md:text-3xl">{p.value}</dd>
              </div>
            ))}
          </dl>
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
