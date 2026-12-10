import { requirePermission } from "@/lib/auth";
import Link from "next/link";
import { Download } from "lucide-react";
import { getSettings } from "@/lib/settings";
import { SITE_URL } from "@/content/site";
import { ActionForm, Card } from "@/components/admin/ActionForm";
import { MESSAGE_KINDS } from "@/lib/types";
import { saveSettingsAction } from "../../content-actions";

export const metadata = { title: "Settings" };

const KIND_LABEL = { placed: "Order placed", confirmed: "Order confirmed", packed: "Order packed", shipped: "Order shipped", delivered: "Order delivered", cancelled: "Order cancelled" } as const;

const rupees = (p: number | null) => (p === null ? "" : String(p / 100));

export default async function SettingsPage() {
  await requirePermission("settings");
  const s = await getSettings();
  const f = (id: string, label: string, value: string, extra: { hint?: string; placeholder?: string; type?: string } = {}) => (
    <div>
      <label htmlFor={id} className="label">{label}</label>
      <input id={id} name={id} type={extra.type ?? "text"} defaultValue={value} placeholder={extra.placeholder} className="field" />
      {extra.hint && <p className="hint mt-1">{extra.hint}</p>}
    </div>
  );
  return (
    <div className="max-w-3xl">
      <h1 className="t-h2">Settings</h1>
      <p className="mb-8 mt-2 text-muted">Business details, contact, delivery, search-engine text and the wording of customer messages.</p>

      <ActionForm action={saveSettingsAction}>
        <Card title="Business" id="biz">
          <div className="grid gap-4 sm:grid-cols-2">
            {f("bizName", "Brand name", s.business.name)}
            {f("legalName", "Company name", s.business.legalName)}
            {f("gstin", "GSTIN", s.business.gstin, { hint: "Needed before GST can be switched on in Billing. Printed on tax invoices.", placeholder: "15 characters" })}
            {f("fssai", "FSSAI licence number", s.business.fssai, { hint: "14 digits. Shown on product pages once added.", placeholder: "14 digits" })}
            <div className="sm:col-span-2">{f("invoiceNote", "Invoice footer note", s.business.invoiceNote, { hint: "Printed at the bottom of every invoice, e.g. thanks, bank details or terms." })}</div>
          </div>
        </Card>

        <Card title="Contact" id="contact">
          <div className="grid gap-4 sm:grid-cols-2">
            {f("phone", "Phone", s.contact.phone)}
            {f("email", "Email", s.contact.email, { type: "email" })}
            {f("whatsapp", "WhatsApp number", s.contact.whatsapp, { hint: "Shows a WhatsApp button on the website. Leave blank to hide it.", placeholder: "10-digit number" })}
            {f("hours", "Opening hours", s.contact.hours, { placeholder: "e.g. Mon–Sat, 9am–7pm" })}
            <div className="sm:col-span-2"><label htmlFor="addressLines" className="label">Address <span className="hint font-normal">(one line per row)</span></label><textarea id="addressLines" name="addressLines" defaultValue={s.contact.addressLines.join("\n")} className="field" style={{ minHeight: "6rem" }} /></div>
            <div className="sm:col-span-2">{f("mapsUrl", "Google Maps link", s.contact.mapsUrl, { placeholder: "https://maps.google.com/…" })}</div>
          </div>
        </Card>

        <Card title="Social links" id="social">
          <div className="grid gap-4">
            {f("facebook", "Facebook", s.social.facebook, { placeholder: "https://facebook.com/…" })}
            {f("instagram", "Instagram", s.social.instagram, { placeholder: "https://instagram.com/…" })}
            {f("youtube", "YouTube", s.social.youtube, { placeholder: "https://youtube.com/…" })}
          </div>
        </Card>

        <Card title="Delivery charge" id="delivery">
          <p className="hint mb-3">Leave the charge blank to confirm it with each customer by phone. Orders then show “to be confirmed”.</p>
          <div className="grid gap-4 sm:grid-cols-2">
            {f("deliveryFlat", "Delivery charge (₹)", rupees(s.delivery.flatChargePaise), { placeholder: "Blank = confirm later" })}
            {f("deliveryFree", "Free delivery above (₹)", rupees(s.delivery.freeAbovePaise), { placeholder: "Blank = never free" })}
            <div className="sm:col-span-2">{f("deliveryNote", "Note shown at checkout", s.delivery.note, { placeholder: "e.g. Delivered within 3–5 days" })}</div>
          </div>
        </Card>

        <Card title="Search engines (Google)" id="seo">
          <div className="grid gap-4">
            {f("seoTitle", "Page title", s.seo.title, { hint: "Up to about 60 characters." })}
            <div className="grid gap-4 sm:grid-cols-2">
              {f("googleVerification", "Google Search Console code", s.seo.googleVerification, { hint: "Only the code, from Google’s “HTML tag” verification method." })}
              {f("bingVerification", "Bing Webmaster code", s.seo.bingVerification, { hint: "Optional. Only the code." })}
            </div>
            <div><label htmlFor="seoDescription" className="label">Description</label><textarea id="seoDescription" name="seoDescription" defaultValue={s.seo.description} maxLength={200} className="field" style={{ minHeight: "5rem" }} /><p className="hint mt-1">What shows under the title in search results. Up to 160 characters is best.</p></div>
          </div>
        </Card>

        <Card title="Customer message wording" id="msgs">
          <p className="hint mb-4">These are prepared for every order event (see Messages). You can use: <code>{"{name}"}</code> <code>{"{order}"}</code> <code>{"{total}"}</code> <code>{"{track_url}"}</code> <code>{"{shipment}"}</code> <code>{"{phone}"}</code></p>
          <div className="grid gap-4">
            {MESSAGE_KINDS.map((k) => (
              <div key={k}><label htmlFor={`msg_${k}`} className="label">{KIND_LABEL[k]}</label><textarea id={`msg_${k}`} name={`msg_${k}`} defaultValue={s.messages[k]} maxLength={700} className="field" style={{ minHeight: "5rem" }} /></div>
            ))}
          </div>
        </Card>
      </ActionForm>

      <section aria-labelledby="google-h" className="mt-10 rounded-2xl bg-paper p-6">
        <h2 id="google-h" className="t-h3">How you’ll look on Google</h2>
        <div className="mt-4 rounded-xl border border-line p-4">
          <p className="truncate text-sm text-muted">{SITE_URL.replace(/^https?:\/\//, "")}</p>
          <p className="mt-0.5 text-xl leading-snug text-[#1a0dab]">{s.seo.title}</p>
          <p className="mt-1 text-sm text-ink/80">{s.seo.description}</p>
        </div>
        <p className="hint mt-2">A preview of the saved text. Google decides what it finally shows.</p>
        <ul className="mt-4 grid gap-2 text-sm">
          <li>Sitemap: <a href="/sitemap.xml" target="_blank" className="font-semibold text-garden underline underline-offset-4">{SITE_URL}/sitemap.xml</a> (updates itself when you change products)</li>
          <li>Robots file: <a href="/robots.txt" target="_blank" className="font-semibold text-garden underline underline-offset-4">{SITE_URL}/robots.txt</a></li>
          <li>Each product page has its own title, description, picture and price data for search results (edit them on the product).</li>
          <li>After going live: add the site in Google Search Console, paste the verification code above, then submit the sitemap. Also claim your Google Business Profile for local searches.</li>
        </ul>
      </section>

      <section aria-labelledby="bk-h" className="mt-10 rounded-2xl bg-paper p-6">
        <h2 id="bk-h" className="t-h3">Backup</h2>
        <p className="mt-2 max-w-prose text-sm text-muted">A copy of everything is saved automatically once a day on the server (30 are kept). To keep a copy somewhere else, use the passphrase-locked download on the Security page. Uploaded pictures live in the server’s data folder; copy that folder too when moving servers.</p>
        <Link href="/admin/security#bk" className="btn btn-outline btn-sm mt-4"><Download aria-hidden size={16} /> Go to encrypted backup</Link>
      </section>
    </div>
  );
}
