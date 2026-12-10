import { requirePermission } from "@/lib/auth";
import Link from "next/link";
import { Mail, MessageCircle, Phone } from "lucide-react";
import { listEnquiries } from "@/lib/enquiries";
import { formatDate } from "@/lib/format";
import { normalizePhone, waLink } from "@/lib/phone";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { deleteEnquiryAction, enquiryHandledAction } from "../../actions";

export const metadata = { title: "Enquiries" };

const TYPE: Record<string, string> = { general: "General", bulk: "Bulk or business", product: "Product or price" };
type SP = Promise<{ show?: string }>;

export default async function AdminEnquiries({ searchParams }: { searchParams: SP }) {
  await requirePermission("sales");
  const { show = "open" } = await searchParams;
  const all = await listEnquiries();
  const open = all.filter((e) => !e.handled).length;
  const list = all.filter((e) => (show === "all" ? true : show === "handled" ? e.handled : !e.handled));
  const tabs = [
    { v: "open", l: `Open (${open})` },
    { v: "handled", l: `Handled (${all.length - open})` },
    { v: "all", l: `All (${all.length})` },
  ];
  return (
    <div className="max-w-4xl">
      <h1 className="t-h2">Enquiries</h1>
      <p className="mt-2 text-muted">Messages sent from the contact form and “Ask for price” buttons.</p>
      <nav aria-label="Filter enquiries" className="mt-6 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <Link key={t.v} href={`/admin/enquiries?show=${t.v}`} aria-current={show === t.v ? "page" : undefined} className={`rounded-full border-2 px-3.5 py-1.5 text-sm font-bold no-underline ${show === t.v ? "border-garden bg-garden text-white" : "border-line bg-paper hover:border-garden"}`}>{t.l}</Link>
        ))}
      </nav>
      {list.length === 0 ? (
        <p className="mt-10 text-muted">{all.length === 0 ? "No enquiries yet." : "Nothing here."}</p>
      ) : (
        <ul className="mt-6 space-y-4">
          {list.map((e) => {
            const isMail = e.contact.includes("@");
            const phone = normalizePhone(e.contact);
            return (
              <li key={e.id} className={`rounded-2xl bg-paper p-5 md:p-6 ${e.handled ? "opacity-75" : "border-l-4 border-sun"}`}>
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <p className="font-display text-xl">{e.name}</p>
                  <p className="text-sm text-muted">{formatDate(e.createdAt)}</p>
                </div>
                <p className="mt-1 text-sm font-semibold">{TYPE[e.type]}{e.productSlug ? ` · ${e.productSlug}` : ""}</p>
                <p className="mt-3 whitespace-pre-line">{e.message}</p>
                <div className="mt-4 flex flex-wrap items-center gap-2">
                  {isMail ? (
                    <a href={`mailto:${e.contact}?subject=${encodeURIComponent("Your enquiry to Surya 3 Star Tea")}`} className="btn btn-dark btn-sm"><Mail aria-hidden size={16} /> {e.contact}</a>
                  ) : (
                    <>
                      <a href={`tel:+91${phone}`} className="btn btn-dark btn-sm"><Phone aria-hidden size={16} /> Call {e.contact}</a>
                      <a href={waLink(phone, `Hi ${e.name.split(" ")[0]}, thank you for contacting Surya 3 Star Tea.`)} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm"><MessageCircle aria-hidden size={16} /> WhatsApp</a>
                    </>
                  )}
                  <form action={enquiryHandledAction}>
                    <input type="hidden" name="id" value={e.id} />
                    <input type="hidden" name="handled" value={String(!e.handled)} />
                    <button className="btn btn-outline btn-sm">{e.handled ? "Mark as open" : "Mark as handled"}</button>
                  </form>
                  <ConfirmDelete small action={deleteEnquiryAction} id={e.id} phrase="DELETE" title="Delete this enquiry?" buttonLabel="Delete" confirmLabel="Delete enquiry">
                    <p>The message from {e.name} is removed for good.</p>
                  </ConfirmDelete>
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
