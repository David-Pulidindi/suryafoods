import Link from "next/link";
import { MessageCircle } from "lucide-react";
import type { Settings } from "@/lib/types";
import { parseBlocks } from "@/lib/settings-core";
import { waDigits, waLink } from "@/lib/phone";

/** Thin bar above the header, controlled from Admin → Content. */
export function AnnouncementBar({ settings }: { settings: Settings }) {
  const a = settings.announcement;
  if (!a.enabled || !a.text.trim()) return null;
  const inner = <span className="font-semibold">{a.text}</span>;
  return (
    <div role="region" aria-label="Announcement" className="bg-garden-deep px-4 py-2 text-center text-sm text-white">
      {a.href ? (
        <Link href={a.href} className="underline-offset-4 hover:underline">
          {inner}
        </Link>
      ) : (
        inner
      )}
    </div>
  );
}

/** Floating chat button. Only shown once a WhatsApp number is saved in Settings. */
export function WhatsAppButton({ settings }: { settings: Settings }) {
  if (!waDigits(settings.contact.whatsapp)) return null;
  return (
    <a
      href={waLink(settings.contact.whatsapp, "Hi, I have a question about Surya 3 Star Tea.")}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Chat with us on WhatsApp"
      className="fixed bottom-5 right-5 z-30 grid size-14 place-items-center rounded-full bg-[#1fa855] text-white shadow-lg transition-transform hover:scale-105 print:hidden"
    >
      <MessageCircle aria-hidden size={26} />
    </a>
  );
}

/** Renders the simple policy text format (## headings, - lists, paragraphs). Never HTML. */
export function RichText({ source }: { source: string }) {
  return (
    <div className="prose-policy">
      {parseBlocks(source).map((b, i) =>
        b.type === "h" ? (
          <h2 key={i}>{b.text}</h2>
        ) : b.type === "ul" ? (
          <ul key={i}>
            {b.items.map((it) => (
              <li key={it}>{it}</li>
            ))}
          </ul>
        ) : (
          <p key={i}>{b.text}</p>
        ),
      )}
    </div>
  );
}

export function Faq({ items }: { items: { q: string; a: string }[] }) {
  if (items.length === 0) return null;
  return (
    <section aria-labelledby="faq-heading" className="bg-mist">
      <div className="wrap py-14 md:py-20">
        <h2 id="faq-heading" className="t-h2">
          Questions we often hear
        </h2>
        <div className="mt-8 max-w-3xl divide-y divide-line border-y border-line">
          {items.map((f) => (
            <details key={f.q} className="group py-4">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-6 font-semibold [&::-webkit-details-marker]:hidden">
                {f.q}
                <span aria-hidden className="text-2xl leading-none text-garden transition-transform group-open:rotate-45">
                  +
                </span>
              </summary>
              <p className="mt-3 max-w-prose text-muted">{f.a}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  );
}
