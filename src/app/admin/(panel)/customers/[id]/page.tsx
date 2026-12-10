import Link from "next/link";
import { notFound } from "next/navigation";
import { MessageCircle, Phone, Plus } from "lucide-react";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { getCustomerDetail, paymentsOf } from "@/lib/customers";
import { dueOf } from "@/lib/order-calc";
import { PAYMENT_METHODS } from "@/lib/types";
import { formatDate, formatINR } from "@/lib/format";
import { waLink } from "@/lib/phone";
import { ActionForm, Card } from "@/components/admin/ActionForm";
import { statusStyle } from "@/components/admin/status";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { deleteCustomerAction, updateCustomerAction } from "../../../actions";
import { receiveCustomerPaymentAction } from "../../../sales-actions";

export const metadata = { title: "Customer" };

export default async function CustomerPage({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> }) {
  const { id } = await params;
  const { ok, error } = await searchParams;
  const user = await requirePermission("sales");
  const d = await getCustomerDetail(id);
  if (!d) notFound();
  const { customer: c, orders } = d;
  const payments = paymentsOf(orders);
  return (
    <div className="max-w-5xl">
      <Link href="/admin/customers" className="text-sm font-semibold text-garden underline underline-offset-4">All customers</Link>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="t-h2">{c.name}</h1>
          <p className="mt-1 text-muted">{c.company ? `${c.company} · ` : ""}{c.type === "wholesale" ? "Wholesale · " : ""}Customer since {formatDate(c.createdAt)}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/admin/sales/new?customer=${c.id}`} className="btn btn-primary btn-sm"><Plus aria-hidden size={16} /> New sale</Link>
          <a href={`tel:+91${c.phone}`} className="btn btn-outline btn-sm"><Phone aria-hidden size={16} /> Call</a>
          <a href={waLink(c.phone)} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm"><MessageCircle aria-hidden size={16} /> WhatsApp</a>
        </div>
      </div>

      {ok && <p role="status" className="mt-6 rounded-xl border-2 border-garden bg-leaf-tint p-4 font-semibold">{ok}</p>}
      {error && <p role="alert" className="mt-6 rounded-xl border-2 border-chai bg-chai-tint p-4 font-semibold text-chai-deep">{error}</p>}
      {c.overLimit && <p role="alert" className="mt-6 rounded-xl border-2 border-chai bg-chai-tint p-4 font-semibold text-chai-deep">Over the credit limit: owes {formatINR(c.duePaise)}, limit is {formatINR(c.creditLimitPaise ?? 0)}. Think twice before selling more on credit.</p>}

      <dl className="mt-6 grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["Orders", String(c.orderCount)],
          ["Total bought", formatINR(c.spentPaise)],
          ["Paid so far", formatINR(c.paidPaise)],
          ["Owes now", c.duePaise > 0 ? formatINR(c.duePaise) : "Nothing"],
        ].map(([k, v]) => (
          <div key={k} className="bg-paper p-5"><dt className="text-sm font-semibold text-muted">{k}</dt><dd className="mt-1 font-display text-2xl tabular-nums">{v}</dd></div>
        ))}
      </dl>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.2fr_1fr]">
        <Card title="Details" id="cd">
          <ActionForm action={updateCustomerAction} sticky={false}>
            <input type="hidden" name="id" value={c.id} />
            <div className="grid gap-4 sm:grid-cols-2">
              <div><label htmlFor="name" className="label">Name</label><input id="name" name="name" defaultValue={c.name} required className="field" /></div>
              <div><label htmlFor="phone" className="label">Mobile number</label><input id="phone" value={c.phone} readOnly className="field bg-mist" aria-describedby="ph-h" /><p id="ph-h" className="hint mt-1">The mobile number identifies the customer, so it can’t be edited.</p></div>
              <div><label htmlFor="type" className="label">Customer type</label><select id="type" name="type" defaultValue={c.type ?? "retail"} className="field"><option value="retail">Retail</option><option value="wholesale">Wholesale / shop</option></select></div>
              <div><label htmlFor="company" className="label">Shop or company <span className="hint font-normal">(optional)</span></label><input id="company" name="company" defaultValue={c.company ?? ""} maxLength={80} className="field" /></div>
              <div><label htmlFor="gstin" className="label">GSTIN <span className="hint font-normal">(optional)</span></label><input id="gstin" name="gstin" defaultValue={c.gstin ?? ""} maxLength={15} autoCapitalize="characters" className="field uppercase" /></div>
              <div><label htmlFor="creditLimit" className="label">Credit limit (₹) <span className="hint font-normal">(optional)</span></label><input id="creditLimit" name="creditLimit" inputMode="decimal" defaultValue={c.creditLimitPaise != null ? String(c.creditLimitPaise / 100) : ""} className="field" /></div>
              <div className="sm:col-span-2"><label htmlFor="email" className="label">Email</label><input id="email" name="email" type="email" defaultValue={c.email} className="field" /></div>
              <div className="sm:col-span-2"><label htmlFor="tags" className="label">Tags <span className="hint font-normal">(comma separated, e.g. shop, regular)</span></label><input id="tags" name="tags" defaultValue={c.tags.join(", ")} className="field" /></div>
              <div className="sm:col-span-2"><label htmlFor="notes" className="label">Private notes</label><textarea id="notes" name="notes" defaultValue={c.notes} maxLength={2000} className="field" /></div>
              <label className="flex items-start gap-3 sm:col-span-2"><input type="checkbox" name="whatsappOptIn" defaultChecked={c.whatsappOptIn} className="mt-1.5 size-4 accent-[var(--color-garden)]" /><span><span className="font-semibold">Agreed to WhatsApp order updates</span><span className="hint block">Tick this only if the customer has told you they are happy to get messages.</span></span></label>
            </div>
          </ActionForm>
        </Card>

        <Card title="Addresses" id="ca">
          {c.addresses.length === 0 ? <p className="text-muted">No address saved.</p> : (
            <ul className="space-y-4">
              {c.addresses.map((a, i) => (
                <li key={i}><address className="not-italic"><p>{a.line1}{a.line2 ? `, ${a.line2}` : ""}</p><p>{a.city}, {a.state} {a.pin}</p></address></li>
              ))}
            </ul>
          )}
        </Card>
      </div>

      {c.duePaise > 0 && (
        <Card title="Receive a payment" id="cp" className="mt-5">
          <p className="max-w-prose text-sm text-muted">{c.name} owes {formatINR(c.duePaise)}. Money you enter here settles their oldest unpaid orders first.</p>
          <form action={receiveCustomerPaymentAction} className="mt-4 grid gap-4 sm:grid-cols-[1fr_1fr_1fr_auto] sm:items-end">
            <input type="hidden" name="id" value={c.id} />
            <div><label htmlFor="pay-amount" className="label">Amount (₹)</label><input id="pay-amount" name="amount" inputMode="decimal" required className="field" /></div>
            <div><label htmlFor="pay-method" className="label">Paid by</label><select id="pay-method" name="method" className="field">{PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}</select></div>
            <div><label htmlFor="pay-ref" className="label">Reference <span className="hint font-normal">(optional)</span></label><input id="pay-ref" name="reference" maxLength={60} className="field" /></div>
            <button className="btn btn-primary">Record payment</button>
          </form>
        </Card>
      )}

      <Card title="Orders and balance" id="co" className="mt-5">
        {orders.length === 0 ? <p className="text-muted">No orders.</p> : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[44rem] text-left">
              <thead><tr className="border-b border-line text-sm text-muted"><th className="py-2 font-semibold">Order</th><th className="py-2 font-semibold">Date</th><th className="py-2 font-semibold">Items</th><th className="py-2 text-right font-semibold">Total</th><th className="py-2 text-right font-semibold">Owes</th><th className="py-2 font-semibold">Status</th></tr></thead>
              <tbody>
                {orders.map((o) => (
                  <tr key={o.id} className="border-b border-line last:border-0">
                    <td className="py-3 font-bold"><Link href={`/admin/orders/${o.id}`} className="underline underline-offset-4">{o.id}</Link>{o.invoice ? <span className="block text-xs font-normal text-muted">{o.invoice.number}</span> : null}</td>
                    <td className="py-3 text-sm">{formatDate(o.createdAt)}</td>
                    <td className="py-3 text-sm text-muted">{o.items.map((i) => `${i.qty}× ${i.name}`).join(", ")}</td>
                    <td className="py-3 text-right font-semibold tabular-nums">{formatINR(o.totalPaise)}</td>
                    <td className="py-3 text-right tabular-nums">{dueOf(o) > 0 ? formatINR(dueOf(o)) : <span className="text-muted">–</span>}</td>
                    <td className="py-3"><span className={`rounded-full px-2.5 py-1 text-xs font-bold ${statusStyle[o.status]}`}>{o.status}</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {payments.length > 0 && (
        <Card title="Payments received" id="cph" className="mt-5">
          <ul className="divide-y divide-line">
            {payments.slice(0, 30).map((p) => (
              <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5 text-sm">
                <span><strong className="tabular-nums">{formatINR(p.amountPaise)}</strong> by {p.method}{p.reference ? ` (${p.reference})` : ""} on <Link href={`/admin/orders/${p.orderId}`} className="underline underline-offset-4">{p.orderId}</Link></span>
                <span className="text-muted">{formatDate(p.at)}{p.by ? ` · ${p.by}` : ""}</span>
              </li>
            ))}
          </ul>
        </Card>
      )}

      {user && can(user.role, "delete") && <section aria-labelledby="del-h" className="mt-8 rounded-2xl border border-chai/40 bg-paper p-5 md:p-6">
        <h2 id="del-h" className="t-h3">Delete this customer</h2>
        <p className="mt-1 max-w-prose text-sm text-muted">Removes {c.name} from the customer database for good. You’ll be asked to type their name to confirm.</p>
        <div className="mt-4">
          <ConfirmDelete action={deleteCustomerAction} id={c.id} phrase={c.name} title={`Delete ${c.name}?`} buttonLabel="Delete customer" confirmLabel="Delete customer">
            <p>This can’t be undone. Their WhatsApp messages are removed too.</p>
            <fieldset className="mt-3 grid gap-2">
              <legend className="sr-only">What happens to their {orders.length} {orders.length === 1 ? "order" : "orders"}</legend>
              <label className="flex items-start gap-2.5 text-ink"><input type="radio" name="mode" value="keep-orders" defaultChecked className="mt-1 size-4 accent-[var(--color-garden)]" /><span><strong>Keep the orders</strong> for my records, but remove the name, phone, email and street address from them.</span></label>
              <label className="flex items-start gap-2.5 text-ink"><input type="radio" name="mode" value="delete-orders" className="mt-1 size-4 accent-[var(--color-garden)]" /><span><strong>Delete their {orders.length} {orders.length === 1 ? "order" : "orders"} too.</strong> Stock for orders not yet delivered is put back.</span></label>
            </fieldset>
          </ConfirmDelete>
        </div>
      </section>}
    </div>
  );
}
