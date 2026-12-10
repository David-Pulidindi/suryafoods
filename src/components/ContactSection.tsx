import { Clock, Mail, MapPin, Phone } from "lucide-react";
import { getSettings } from "@/lib/settings";
import { telHref } from "@/lib/phone";
import { ContactForm } from "./ContactForm";

interface Props {
  as?: "h1" | "h2";
  heading?: string;
  intro?: string;
  defaultType?: "general" | "bulk" | "product";
  productSlug?: string;
  productName?: string;
}

export async function ContactSection({
  as: Heading = "h2",
  heading = "Write to us",
  intro = "Questions about our teas, an order, or buying in bulk? Send us a message.",
  defaultType,
  productSlug,
  productName,
}: Props) {
  const { contact } = (await getSettings());
  const maps = contact.mapsUrl || `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(contact.addressLines.join(", "))}`;
  return (
    <section id="contact" aria-labelledby="contact-heading" className="bg-paper">
      <div className="wrap grid gap-10 py-14 md:py-20 lg:grid-cols-[5fr_7fr] lg:gap-20">
        <div>
          <Heading id="contact-heading" className="t-h2">
            {heading}
          </Heading>
          <p className="t-lead mt-3 max-w-md">{intro}</p>
          <ul className="mt-8 space-y-5">
            <li className="flex gap-4">
              <Phone aria-hidden size={20} className="mt-0.5 shrink-0 text-chai" />
              <div>
                <p className="font-semibold">Phone</p>
                <a href={telHref(contact.phone)} className="text-muted hover:text-ink">
                  {contact.phone}
                </a>
              </div>
            </li>
            <li className="flex gap-4">
              <Mail aria-hidden size={20} className="mt-0.5 shrink-0 text-chai" />
              <div>
                <p className="font-semibold">Email</p>
                <a href={`mailto:${contact.email}`} className="[overflow-wrap:anywhere] text-muted hover:text-ink">
                  {contact.email}
                </a>
              </div>
            </li>
            <li className="flex gap-4">
              <MapPin aria-hidden size={20} className="mt-0.5 shrink-0 text-chai" />
              <div>
                <p className="font-semibold">Address</p>
                <address className="not-italic text-muted">
                  {contact.addressLines.map((l) => (
                    <span key={l} className="block">
                      {l}
                    </span>
                  ))}
                </address>
                <a href={maps} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block font-semibold text-garden underline underline-offset-4">
                  Get directions
                </a>
              </div>
            </li>
            {contact.hours && (
              <li className="flex gap-4">
                <Clock aria-hidden size={20} className="mt-0.5 shrink-0 text-chai" />
                <div>
                  <p className="font-semibold">Hours</p>
                  <p className="text-muted">{contact.hours}</p>
                </div>
              </li>
            )}
          </ul>
        </div>
        <ContactForm defaultType={defaultType} productSlug={productSlug} productName={productName} />
      </div>
    </section>
  );
}
