import Link from "next/link";
import { notFound } from "next/navigation";
import { FileText, MessageCircle, Printer } from "lucide-react";
import { getOrder, NEXT_STATUSES } from "@/lib/orders";
import { listNotifications } from "@/lib/notifications";
import { getSettings } from "@/lib/settings";
import { formatDate, formatINR } from "@/lib/format";
import { waLink } from "@/lib/phone";
import { PAYMENT_METHODS } from "@/lib/types";
import { requirePermission } from "@/lib/auth";
import { can } from "@/lib/permissions";
import { orderToken } from "@/lib/order-token";
import { SITE_URL } from "@/content/site";
import { billFor, billingOf, CHANNEL_LABEL, dueOf, paidOf } from "@/lib/order-calc";
import { ConfirmDelete } from "@/components/admin/ConfirmDelete";
import { deleteOrderAction, issueInvoiceAction, recordPaymentAction, removePaymentAction, saveOrderNoteAction, saveShipmentAction, setDeliveryAction, setDiscountAction, setMessageStatusAction, updateOrderStatusAction, updatePaymentAction } from "../../../actions";
import { statusStyle } from "@/components/admin/status";

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ ok?: string; error?: string }> };

export const metadata = { title: "Order" };

const card = "rounded-2xl bg-paper p-5 md:p-6";

export default async function AdminOrderPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { ok, error } = await searchParams;
  const user = await requirePermission("sales");
  const [order, notifications, settings] = await Promise.all([getOrder(id), listNotifications(), getSettings()]);
  if (!order) notFound();
  const bill = billFor(order);
  const snap = billingOf(order);
  const intra = snap.supplierState === snap.supplyState;
  const paid = paidOf(order);
  const due = dueOf(order);
  const locked = !!order.invoice;
  const invoiceUrl = `/invoice/${order.id}?t=${orderToken(order.id)}`;
  const shareText = `Hello ${order.customer.name}, here is your invoice ${order.invoice?.number ?? ""} from ${settings.business.name} for ${formatINR(order.totalPaise)}: ${SITE_URL}${invoiceUrl}`;
  const next = NEXT_STATUSES[order.status];
  const msgs = notifications.filter((n) => n.orderId === order.id);
  const closed = order.status === "cancelled" || order.status === "delivered";
  const sh = order.shipment;

  return (
    <div className="max-w-5xl">
      <Link href="/admin/orders" className="text-sm font-semibold text-garden underline underline-offset-4">All orders</Link>
      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="t-h2">{order.id}</h1>
          <p className="mt-1 text-muted">Placed {formatDate(order.createdAt)} · {CHANNEL_LABEL[order.channel ?? "website"]}{order.invoice ? <> · Invoice <strong className="text-ink">{order.invoice.number}</strong>{order.invoice.cancelledAt ? " (cancelled)" : ""}</> : " · no invoice yet"}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <span className={`rounded-full px-3 py-1 text-sm font-bold ${statusStyle[order.status]}`}>{order.status}</span>
          <a href={`/admin/print/${order.id}`} target="_blank" rel="noopener" className="btn btn-outline btn-sm"><Printer aria-hidden size={16} /> {order.invoice ? "Print invoice" : "Print summary"}</a>
          {order.invoice && order.customer.phone && !order.invoice.cancelledAt && (
            <a href={waLink(order.customer.phone, shareText)} target="_blank" rel="noopener noreferrer" className="btn btn-outline btn-sm"><MessageCircle aria-hidden size={16} /> Send invoice on WhatsApp</a>
          )}
        </div>
      </div>

      {ok && <p role="status" className="mt-6 rounded-xl border-2 border-garden bg-leaf-tint p-4 font-semibold">{ok}</p>}
      {error && <p role="alert" className="mt-6 rounded-xl border-2 border-chai bg-chai-tint p-4 font-semibold text-chai-deep">{error}</p>}

      <div className="mt-6 grid gap-5 md:grid-cols-2">
        <section aria-labelledby="status-h" className={card}>
          <h2 id="status-h" className="t-h3">Move this order along</h2>
          {next.length > 0 ? (
            <form action={updateOrderStatusAction} className="mt-4 grid gap-3">
              <input type="hidden" name="id" value={order.id} />
              <div>
                <label htmlFor="status" className="label">Change to</label>
                <select id="status" name="status" className="field">{next.map((s) => <option key={s} value={s}>{s}</option>)}</select>
              </div>
              <div>
                <label htmlFor="note" className="label">Note <span className="hint font-normal">(optional, kept in the history)</span></label>
                <input id="note" name="note" maxLength={200} className="field" />
              </div>
              <button className="btn btn-dark">Update status</button>
              <p className="hint">A customer message is prepared automatically (see Messages below). {next.includes("cancelled") && "Cancelling puts any counted stock back."}</p>
            </form>
          ) : (
            <p className="mt-3 text-muted">This order is {order.status}. It can’t be changed further.</p>
          )}
        </section>

        <section aria-labelledby="pay-h" className={card}>
          <h2 id="pay-h" className="t-h3">Payment: {order.paymentStatus}</h2>
          <dl className="mt-3 grid grid-cols-3 gap-2 text-sm">
            <div><dt className="text-muted">Total</dt><dd className="font-bold tabular-nums">{formatINR(order.totalPaise)}</dd></div>
            <div><dt className="text-muted">Received</dt><dd className="font-bold tabular-nums">{formatINR(Math.min(paid, order.totalPaise))}</dd></div>
            <div><dt className="text-muted">Balance</dt><dd className={`font-bold tabular-nums ${due > 0 ? "text-chai-deep" : ""}`}>{formatINR(due)}</dd></div>
          </dl>
          {(order.payments ?? []).length > 0 && (
            <ul className="mt-3 divide-y divide-line text-sm">
              {(order.payments ?? []).map((p) => (
                <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <span><strong className="tabular-nums">{formatINR(p.amountPaise)}</strong> by {p.method}{p.reference ? ` (${p.reference})` : ""}<span className="block text-xs text-muted">{formatDate(p.at)}{p.by ? ` · ${p.by}` : ""}{p.note ? ` · ${p.note}` : ""}</span></span>
                  <form action={removePaymentAction}><input type="hidden" name="id" value={order.id} /><input type="hidden" name="paymentId" value={p.id} /><button className="btn btn-outline btn-sm" aria-label={`Remove payment of ${formatINR(p.amountPaise)}`}>Remove</button></form>
                </li>
              ))}
            </ul>
          )}
          {due > 0 && order.status !== "cancelled" && (
            <form action={recordPaymentAction} className="mt-4 grid gap-3 border-t border-line pt-4 sm:grid-cols-2">
              <input type="hidden" name="id" value={order.id} />
              <div><label htmlFor="amount" className="label">Amount received (₹)</label><input id="amount" name="amount" inputMode="decimal" defaultValue={String(due / 100)} required className="field" /></div>
              <div><label htmlFor="method" className="label">Paid by</label><select id="method" name="method" className="field">{PAYMENT_METHODS.map((m) => <option key={m} value={m}>{m}</option>)}</select></div>
              <div className="sm:col-span-2"><label htmlFor="reference" className="label">Reference <span className="hint font-normal">(UPI ID, cheque number)</span></label><input id="reference" name="reference" maxLength={60} className="field" autoComplete="off" /></div>
              <button className="btn btn-dark sm:col-span-2">Record payment</button>
            </form>
          )}
          <form action={updatePaymentAction} className="mt-4 flex flex-wrap items-end gap-3 border-t border-line pt-4">
            <input type="hidden" name="id" value={order.id} />
            <div>
              <label htmlFor="paymentStatus" className="label">Quick change</label>
              <select id="paymentStatus" name="paymentStatus" defaultValue={order.paymentStatus === "partial" ? "pending" : order.paymentStatus} className="field w-44">
                <option value="paid">Paid in full</option>
                <option value="pending">Nothing paid yet</option>
                <option value="failed">Payment failed</option>
                <option value="refunded">Refunded</option>
              </select>
            </div>
            <button className="btn btn-outline btn-sm">Apply</button>
          </form>
          <p className="hint mt-2">No online payment is connected yet. Record what you receive.</p>
        </section>

        <section aria-labelledby="inv-h" className={card}>
          <h2 id="inv-h" className="t-h3">Invoice</h2>
          {order.invoice ? (
            <div className="mt-3 text-sm">
              <p className="flex items-center gap-2"><FileText aria-hidden size={18} /> <strong>{order.invoice.number}</strong>, issued {formatDate(order.invoice.issuedAt)}</p>
              <p className="mt-2 text-muted">{snap.gst ? (intra ? "Same state: CGST and SGST." : "Other state: IGST.") : "GST was not charged on this sale."} Items, discount and delivery are now locked. To correct a mistake, cancel the order and make a new sale.</p>
              <p className="mt-2"><a href={invoiceUrl} target="_blank" rel="noopener" className="underline underline-offset-4">Customer’s copy of the invoice</a></p>
            </div>
          ) : (
            <div className="mt-3">
              <p className="text-sm text-muted">{order.deliveryPaise === null ? "Set the delivery charge first (0 if none). Then the invoice can be made." : "No invoice yet. It is made automatically when you confirm the order, or you can make it now."}</p>
              <form action={issueInvoiceAction} className="mt-3"><input type="hidden" name="id" value={order.id} /><button className="btn btn-dark btn-sm" disabled={order.deliveryPaise === null || order.status === "cancelled"}>Make invoice now</button></form>
            </div>
          )}
        </section>

        <section aria-labelledby="cust-h" className={card}>
          <h2 id="cust-h" className="t-h3">Customer and delivery address</h2>
          <address className="mt-3 not-italic">
            <p className="font-semibold">{order.customerId && order.customerId !== "walkin" && order.customerId !== "deleted" ? <Link href={`/admin/customers/${order.customerId}`} className="no-underline hover:underline">{order.customer.name}</Link> : order.customer.name}</p>
            {order.customer.company && <p>{order.customer.company}</p>}
            {order.customer.gstin && <p className="text-sm">GSTIN <strong>{order.customer.gstin}</strong></p>}
            {order.customer.phone && order.customer.phone !== "0000000000" && <p><a href={`tel:+91${order.customer.phone}`} className="underline underline-offset-4">{order.customer.phone}</a></p>}
            {order.customer.email && <p><a href={`mailto:${order.customer.email}`} className="break-all underline underline-offset-4">{order.customer.email}</a></p>}
            {order.address.line1 && <p className="mt-3">{order.address.line1}</p>}
            {order.address.line2 && <p>{order.address.line2}</p>}
            <p>{[order.address.city, order.address.state, order.address.pin].filter(Boolean).join(", ")}</p>
          </address>
          <p className="mt-3 text-sm">WhatsApp updates: <strong>{order.whatsappOptIn ? "customer agreed" : "not agreed"}</strong></p>
          {order.notes && <p className="mt-4 rounded-lg bg-mist p-3 text-sm"><strong>Customer note:</strong> {order.notes}</p>}
        </section>

        <section aria-labelledby="items-h" className={card}>
          <h2 id="items-h" className="t-h3">Items and total</h2>
          <ul className="mt-3 divide-y divide-line">
            {order.items.map((i) => (
              <li key={i.productId + i.variantId} className="flex justify-between gap-4 py-2.5">
                <span>{i.name}{i.variantLabel ? ` – ${i.variantLabel}` : ""}<span className="block text-sm text-muted">{i.qty} × {formatINR(i.unitPricePaise)}</span></span>
                <span className="font-semibold tabular-nums">{formatINR(i.qty * i.unitPricePaise)}</span>
              </li>
            ))}
          </ul>
          <dl className="mt-3 space-y-1 border-t border-line pt-3">
            <div className="flex justify-between"><dt>Items</dt><dd className="tabular-nums">{formatINR(order.subtotalPaise)}</dd></div>
            {bill.discountPaise > 0 && <div className="flex justify-between"><dt>Discount</dt><dd className="tabular-nums">− {formatINR(bill.discountPaise)}</dd></div>}
            <div className="flex justify-between"><dt>Delivery</dt><dd>{order.deliveryPaise === null ? "To confirm with customer" : order.deliveryPaise === 0 ? "Free" : formatINR(order.deliveryPaise)}</dd></div>
            {snap.gst && (intra ? (
              <>
                <div className="flex justify-between text-sm text-muted"><dt>of which CGST</dt><dd className="tabular-nums">{formatINR(bill.cgstPaise)}</dd></div>
                <div className="flex justify-between text-sm text-muted"><dt>of which SGST</dt><dd className="tabular-nums">{formatINR(bill.sgstPaise)}</dd></div>
              </>
            ) : <div className="flex justify-between text-sm text-muted"><dt>of which IGST</dt><dd className="tabular-nums">{formatINR(bill.igstPaise)}</dd></div>)}
            {bill.roundOffPaise !== 0 && <div className="flex justify-between text-sm text-muted"><dt>Round off</dt><dd className="tabular-nums">{bill.roundOffPaise > 0 ? "+" : "−"} {formatINR(Math.abs(bill.roundOffPaise))}</dd></div>}
            <div className="flex justify-between text-lg font-bold"><dt>Total</dt><dd className="tabular-nums">{formatINR(order.totalPaise)}</dd></div>
          </dl>
          {locked && !closed && <p className="hint mt-3">Invoice issued, so the amounts are locked.</p>}
          {!closed && !locked && (
            <form action={setDiscountAction} className="mt-4 flex flex-wrap items-end gap-3 border-t border-line pt-4">
              <input type="hidden" name="id" value={order.id} />
              <div>
                <label htmlFor="discount" className="label">Discount (₹)</label>
                <input id="discount" name="discount" inputMode="decimal" defaultValue={order.discountPaise ? String(order.discountPaise / 100) : ""} placeholder="None" className="field w-44" />
              </div>
              <button className="btn btn-outline btn-sm">Set discount</button>
            </form>
          )}
          {!closed && !locked && (
            <form action={setDeliveryAction} className="mt-4 flex flex-wrap items-end gap-3 border-t border-line pt-4">
              <input type="hidden" name="id" value={order.id} />
              <div>
                <label htmlFor="delivery" className="label">Delivery charge (₹)</label>
                <input id="delivery" name="delivery" inputMode="decimal" defaultValue={order.deliveryPaise === null ? "" : String(order.deliveryPaise / 100)} placeholder="Blank = confirm later" className="field w-44" />
              </div>
              <button className="btn btn-outline btn-sm">Set delivery charge</button>
            </form>
          )}
        </section>

        <section aria-labelledby="ship-h" className={`${card} md:col-span-2`}>
          <h2 id="ship-h" className="t-h3">Shipping and tracking</h2>
          <p className="mt-1 text-sm text-muted">What you enter here shows on the customer’s order page and is added to the “shipped” message.</p>
          <form action={saveShipmentAction} className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <input type="hidden" name="id" value={order.id} />
            <div><label htmlFor="courier" className="label">Courier</label><input id="courier" name="courier" defaultValue={sh?.courier} placeholder="e.g. DTDC, India Post" className="field" /></div>
            <div><label htmlFor="trackingNumber" className="label">Tracking number</label><input id="trackingNumber" name="trackingNumber" defaultValue={sh?.trackingNumber} className="field" /></div>
            <div><label htmlFor="trackingUrl" className="label">Tracking link</label><input id="trackingUrl" name="trackingUrl" defaultValue={sh?.trackingUrl} placeholder="https://…" className="field" /></div>
            <div><label htmlFor="expectedDate" className="label">Expected delivery</label><input id="expectedDate" name="expectedDate" type="date" defaultValue={sh?.expectedDate} className="field" /></div>
            <div className="sm:col-span-2 lg:col-span-4"><button className="btn btn-dark btn-sm">Save shipping details</button></div>
          </form>
        </section>

        <section aria-labelledby="msg-h" className={`${card} md:col-span-2`}>
          <h2 id="msg-h" className="t-h3">Messages for this customer</h2>
          {msgs.length === 0 ? (
            <p className="mt-2 text-muted">No messages yet.</p>
          ) : (
            <ul className="mt-3 divide-y divide-line">
              {msgs.map((m) => (
                <li key={m.id} className="grid gap-2 py-3 sm:grid-cols-[1fr_auto] sm:items-start">
                  <div>
                    <p className="text-sm font-semibold">{m.kind} <span className="font-normal text-muted">· {formatDate(m.at)} · {m.status === "skipped" ? "customer didn’t agree to WhatsApp" : m.status}</span></p>
                    <p className="mt-1 whitespace-pre-line text-sm">{m.message}</p>
                  </div>
                  {m.optIn && (
                    <div className="flex flex-wrap gap-2">
                      <a href={waLink(m.to, m.message)} target="_blank" rel="noopener noreferrer" className="btn btn-dark btn-sm"><MessageCircle aria-hidden size={16} /> Open WhatsApp</a>
                      {m.status !== "sent" && (
                        <form action={setMessageStatusAction}><input type="hidden" name="id" value={m.id} /><input type="hidden" name="status" value="sent" /><button className="btn btn-outline btn-sm">Mark sent</button></form>
                      )}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
          {!settings.contact.whatsapp && <p className="hint mt-3">Tip: add your business WhatsApp number in Settings to show a WhatsApp button on the website.</p>}
        </section>

        <section aria-labelledby="note-h" className={card}>
          <h2 id="note-h" className="t-h3">Private note</h2>
          <p className="mt-1 text-sm text-muted">Only the team sees this.</p>
          <form action={saveOrderNoteAction} className="mt-3 grid gap-3">
            <input type="hidden" name="id" value={order.id} />
            <label htmlFor="internalNote" className="sr-only">Private note</label>
            <textarea id="internalNote" name="internalNote" defaultValue={order.internalNote} maxLength={1000} className="field" />
            <button className="btn btn-outline btn-sm w-fit">Save note</button>
          </form>
        </section>

        <section aria-labelledby="hist-h" className={card}>
          <h2 id="hist-h" className="t-h3">History</h2>
          <ol className="mt-3 divide-y divide-line">
            {[...order.history].reverse().map((h, i) => (
              <li key={i} className="flex flex-wrap justify-between gap-x-6 py-2.5">
                <span><strong>{h.status}</strong>{h.note ? `: ${h.note}` : ""}</span>
                <span className="text-sm text-muted">{formatDate(h.at)}</span>
              </li>
            ))}
          </ol>
        </section>
      </div>

      {can(user.role, "delete") && (
      <section aria-labelledby="del-h" className="mt-8 rounded-2xl border border-chai/40 bg-paper p-5 md:p-6">
        <h2 id="del-h" className="t-h3">Delete this order</h2>
        <p className="mt-1 max-w-prose text-sm text-muted">For test or mistaken orders without an invoice. If a customer simply cancelled, or an invoice was issued, use “cancelled” status instead so your records and invoice numbers stay complete.</p>
        <div className="mt-4">
          <ConfirmDelete action={deleteOrderAction} id={order.id} phrase={order.id} title={`Delete order ${order.id}?`} buttonLabel="Delete order" confirmLabel="Delete order">
            <p>This removes the order and its messages for good. {order.status !== "delivered" && order.status !== "cancelled" ? "The stock it was holding is put back." : ""}</p>
          </ConfirmDelete>
        </div>
      </section>
      )}
    </div>
  );
}
