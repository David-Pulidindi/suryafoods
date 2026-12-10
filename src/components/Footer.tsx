import Image from "next/image";
import Link from "next/link";
import { Mail, MapPin, Phone } from "lucide-react";
import { nav, policyPages } from "@/content/site";
import { getPublishedProducts } from "@/lib/products";
import { getSettings } from "@/lib/settings";
import { telHref } from "@/lib/phone";

const mapsHref = (lines: string[]) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lines.join(", "))}`;

export async function Footer() {
  const [products, settings] = await Promise.all([getPublishedProducts(), getSettings()]);
  const { contact, social, business, story } = settings;
  const socials = [
    { label: "Facebook", href: social.facebook },
    { label: "Instagram", href: social.instagram },
    { label: "YouTube", href: social.youtube },
  ].filter((s) => s.href);

  return (
    <footer className="on-dark bg-garden-deep text-white print:hidden">
      <div className="wrap grid gap-12 py-14 md:grid-cols-12">
        <div className="md:col-span-3">
          <Image src="/images/surya-3star-logo.webp" alt={business.name} width={700} height={430} className="h-20 w-auto" />
          <p className="mt-5 max-w-xs text-sm text-white/80">Tea from East Godavari since {story.since}, now easy to order online.</p>
          {socials.length > 0 && (
            <ul className="mt-5 flex flex-wrap gap-x-5 gap-y-2 text-sm">
              {socials.map((s) => (
                <li key={s.label}>
                  <a href={s.href} target="_blank" rel="noopener noreferrer" className="text-white/80 underline-offset-4 hover:text-white hover:underline">
                    {s.label}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </div>

        <nav aria-label="Footer" className="md:col-span-2">
          <h2 className="mb-3 text-base">Explore</h2>
          <ul className="space-y-2 text-sm">
            {nav.map((n) => (
              <li key={n.href}>
                <Link href={n.href} className="text-white/80 hover:text-white">
                  {n.label}
                </Link>
              </li>
            ))}
            <li>
              <Link href="/cart" className="text-white/80 hover:text-white">
                Cart
              </Link>
            </li>
          </ul>
        </nav>

        <nav aria-label="Teas" className="md:col-span-3">
          <h2 className="mb-3 text-base">Our teas</h2>
          <ul className="space-y-2 text-sm">
            {products.map((p) => (
              <li key={p.id}>
                <Link href={`/store/${p.slug}`} className="text-white/80 hover:text-white">
                  {p.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>

        <div className="md:col-span-4">
          <h2 className="mb-3 text-base">Contact</h2>
          <ul className="space-y-3 text-sm text-white/85">
            <li className="flex gap-3">
              <Phone aria-hidden size={17} className="mt-0.5 shrink-0 text-sun" />
              <a href={telHref(contact.phone)} className="hover:text-white">
                {contact.phone}
              </a>
            </li>
            <li className="flex gap-3">
              <Mail aria-hidden size={17} className="mt-0.5 shrink-0 text-sun" />
              <a href={`mailto:${contact.email}`} className="[overflow-wrap:anywhere] hover:text-white">
                {contact.email}
              </a>
            </li>
            <li className="flex gap-3">
              <MapPin aria-hidden size={17} className="mt-0.5 shrink-0 text-sun" />
              <a href={contact.mapsUrl || mapsHref(contact.addressLines)} target="_blank" rel="noopener noreferrer" className="hover:text-white">
                {contact.addressLines.join(", ")}
              </a>
            </li>
            {contact.hours && <li className="pl-8 text-white/70">{contact.hours}</li>}
          </ul>
        </div>
      </div>

      <div className="border-t border-white/15">
        <div className="wrap flex flex-col gap-3 py-5 text-xs text-white/70 md:flex-row md:items-center md:justify-between">
          <p>
            © {new Date().getFullYear()} {business.legalName}.{business.fssai && ` FSSAI Lic. No. ${business.fssai}.`}
            {business.gstin && ` GSTIN ${business.gstin}.`}
          </p>
          <ul className="flex flex-wrap gap-x-6 gap-y-2">
            {(Object.keys(policyPages) as (keyof typeof policyPages)[]).map((slug) => (
              <li key={slug}>
                <Link href={`/policies/${slug}`} className="hover:text-white">
                  {policyPages[slug].title}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </footer>
  );
}
