import { formatDate, formatINR } from "@/lib/format";
import { amountInWords } from "@/lib/billing";
import { billFor, billingOf, dueOf, invoiceLabel, paidOf } from "@/lib/order-calc";
import { stateName } from "@/lib/gst-states";
import type { Order, Settings } from "@/lib/types";
import { PrintButton } from "./admin/PrintButton";

const PAY = { pending: "Payment pending", partial: "Part paid", paid: "Paid", failed: "Payment failed", refunded: "Refunded" } as const;
const METHOD = { cash: "cash", upi: "UPI", card: "card", bank: "bank transfer", cheque: "cheque", other: "other" } as const;
const pct = (bp: number) => `${bp / 100}%`;

/**
 * The invoice. A GST tax invoice when GST was on for the sale (items with HSN, taxable value, CGST+SGST or IGST,
 * amount in words); a plain invoice otherwise; an "order summary" until an invoice number has been issued.
 * Used by the team and, through a private link, by the customer.
 */
export function InvoiceView({ order, settings }: { order: Order; settings: Settings }) {
  const { business: b, contact: c, billing: bs } = settings;
  const bill = billFor(order);
  const snap = billingOf(order);
  const gst = snap.gst;
  const intra = snap.supplierState === snap.supplyState;
  const rows = bill.delivery ? [...bill.lines, bill.delivery] : bill.lines;
  const issued = !!order.invoice;
  const cancelled = !!order.invoice?.cancelledAt;
  const paid = Math.min(paidOf(order), order.totalPaise);
  const due = dueOf(order);
  const units = order.items.reduce((n, i) => n + i.qty, 0);
  const addr = [order.address.line1, order.address.line2, [order.address.city, order.address.state, order.address.pin].filter(Boolean).join(", ")].filter(Boolean);
  const cols = gst ? 8 : 5;

  return (
    <main className="invoice mx-auto max-w-4xl bg-white p-6 text-ink sm:p-10 print:max-w-none print:p-0">
      {cancelled && <p role="alert" className="mb-4 rounded-lg border-2 border-chai bg-chai-tint p-3 text-center font-bold uppercase tracking-wider text-chai-deep">Cancelled invoice. Not valid for any claim.</p>}
      {!issued && <p className="mb-4 rounded-lg bg-sun-soft p-3 text-center text-sm font-semibold print:hidden">This is an order summary. The invoice is made once the order is confirmed and the delivery charge is set.</p>}

      <div className="flex items-start justify-between gap-6">
        <div>
          {/* A plain img so it prints reliably */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/images/surya-3star-logo.png" alt={b.name} width={700} height={430} className="h-20 w-auto" />
        </div>
        <div className="text-right">
          <p className="font-display text-3xl font-bold uppercase tracking-wide text-garden-deep">{invoiceLabel(order)}</p>
          <p className="mt-1 text-sm"><span className="text-muted">{issued ? "Invoice no." : "Order no."}</span> <strong>{order.invoice?.number ?? order.id}</strong></p>
          <p className="text-sm text-muted">Date: {formatDate(order.invoice?.issuedAt ?? order.createdAt)}</p>
          {issued && <p className="text-sm text-muted">Order: {order.id}</p>}
        </div>
      </div>

      <div className="mt-6 grid gap-6 border-y border-line py-5 sm:grid-cols-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-wider text-muted">From</p>
          <p className="mt-1 font-semibold">{b.legalName}</p>
          <p className="text-sm text-muted">{c.addressLines.join(", ")}</p>
          <p className="text-sm text-muted">{c.phone}{c.email ? ` · ${c.email}` : ""}</p>
          {gst && b.gstin && <p className="text-sm text-muted">GSTIN: <strong className="text-ink">{b.gstin}</strong></p>}
          {gst && <p className="text-sm text-muted">State: {stateName(snap.supplierState)} ({snap.supplierState})</p>}
          {b.fssai && <p className="text-sm text-muted">FSSAI Lic. No. {b.fssai}</p>}
        </div>
        <address className="not-italic">
          <p className="text-xs font-bold uppercase tracking-wider text-muted">Bill to</p>
          <p className="mt-1 font-semibold">{order.customer.company || order.customer.name}</p>
          {order.customer.company && <p className="text-sm text-muted">Attn: {order.customer.name}</p>}
          {addr.map((l) => <p key={l} className="text-sm text-muted">{l}</p>)}
          {order.customer.phone && <p className="text-sm text-muted">{order.customer.phone}</p>}
          {gst && order.customer.gstin && <p className="text-sm text-muted">GSTIN: <strong className="text-ink">{order.customer.gstin}</strong></p>}
          {gst && <p className="text-sm text-muted">Place of supply: {stateName(snap.supplyState)} ({snap.supplyState})</p>}
        </address>
      </div>

      <div className="mt-6 overflow-x-auto print:overflow-visible">
        <table className="w-full min-w-[34rem] text-left text-sm">
          <thead>
            <tr className="border-b-2 border-ink text-xs uppercase tracking-wider">
              <th className="w-8 py-2 font-bold">#</th>
              <th className="py-2 font-bold">Item</th>
              {gst && <th className="py-2 font-bold">HSN</th>}
              <th className="py-2 text-right font-bold">Qty</th>
              <th className="py-2 text-right font-bold">Price</th>
              {gst && <th className="py-2 text-right font-bold">Taxable</th>}
              {gst && <th className="py-2 text-right font-bold">GST</th>}
              <th className="py-2 text-right font-bold">Amount</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((l, n) => (
              <tr key={l.name + l.variantLabel + n} className="border-b border-line align-top">
                <td className="py-2.5 text-muted">{n + 1}</td>
                <td className="py-2.5">
                  {l.name}{l.variantLabel ? <span className="text-muted"> · {l.variantLabel}</span> : null}
                  {l.discountPaise > 0 && <span className="block text-xs text-muted">Discount −{formatINR(l.discountPaise)}</span>}
                </td>
                {gst && <td className="py-2.5 tabular-nums text-muted">{l.hsn}</td>}
                <td className="py-2.5 text-right tabular-nums">{l.qty}</td>
                <td className="py-2.5 text-right tabular-nums">{formatINR(l.unitPricePaise)}</td>
                {gst && <td className="py-2.5 text-right tabular-nums">{formatINR(l.taxablePaise)}</td>}
                {gst && <td className="py-2.5 text-right tabular-nums">{pct(l.rateBp)}<span className="block text-xs text-muted">{formatINR(l.taxPaise)}</span></td>}
                <td className="py-2.5 text-right font-semibold tabular-nums">{formatINR(l.totalPaise)}</td>
              </tr>
            ))}
            {order.deliveryPaise === null && (
              <tr className="border-b border-line"><td colSpan={cols} className="py-2.5 text-sm text-muted">Delivery charge: to be confirmed</td></tr>
            )}
          </tbody>
        </table>
      </div>
      {gst && snap.inclusive && <p className="mt-2 text-xs text-muted">Prices include GST. The tax shown is the part of each price that is GST.</p>}
      {gst && !snap.inclusive && <p className="mt-2 text-xs text-muted">GST is added to the prices shown.</p>}

      <div className="mt-4 grid gap-6 sm:grid-cols-[1fr_20rem]">
        <div className="text-sm">
          <p className="text-muted">{units} {units === 1 ? "item" : "items"} · {PAY[order.paymentStatus]}</p>
          {issued && <p className="mt-3 text-xs font-bold uppercase tracking-wider text-muted">Amount in words</p>}
          {issued && <p className="mt-1 font-semibold">{amountInWords(order.totalPaise)}</p>}
          {(order.payments ?? []).length > 0 && (
            <div className="mt-4">
              <p className="text-xs font-bold uppercase tracking-wider text-muted">Payments received</p>
              <ul className="mt-1 text-muted">
                {(order.payments ?? []).map((p) => (
                  <li key={p.id}>{formatDate(p.at)}: {formatINR(p.amountPaise)} by {METHOD[p.method]}{p.reference ? ` (${p.reference})` : ""}</li>
                ))}
              </ul>
            </div>
          )}
        </div>
        <dl className="space-y-1.5 text-sm">
          <div className="flex justify-between"><dt>Items</dt><dd className="tabular-nums">{formatINR(bill.grossPaise)}</dd></div>
          {bill.discountPaise > 0 && <div className="flex justify-between"><dt>Discount</dt><dd className="tabular-nums">− {formatINR(bill.discountPaise)}</dd></div>}
          {bill.delivery && <div className="flex justify-between"><dt>Delivery</dt><dd className="tabular-nums">{formatINR(bill.delivery.unitPricePaise)}</dd></div>}
          {gst && <div className="flex justify-between"><dt>Taxable value</dt><dd className="tabular-nums">{formatINR(bill.taxablePaise)}</dd></div>}
          {gst && intra && <div className="flex justify-between"><dt>CGST</dt><dd className="tabular-nums">{formatINR(bill.cgstPaise)}</dd></div>}
          {gst && intra && <div className="flex justify-between"><dt>SGST</dt><dd className="tabular-nums">{formatINR(bill.sgstPaise)}</dd></div>}
          {gst && !intra && <div className="flex justify-between"><dt>IGST</dt><dd className="tabular-nums">{formatINR(bill.igstPaise)}</dd></div>}
          {bill.roundOffPaise !== 0 && <div className="flex justify-between"><dt>Round off</dt><dd className="tabular-nums">{bill.roundOffPaise > 0 ? "+" : "−"} {formatINR(Math.abs(bill.roundOffPaise))}</dd></div>}
          <div className="flex justify-between border-t-2 border-ink pt-2 text-lg font-bold"><dt>Total</dt><dd className="tabular-nums">{formatINR(order.totalPaise)}</dd></div>
          {paid > 0 && <div className="flex justify-between"><dt>Received</dt><dd className="tabular-nums">{formatINR(paid)}</dd></div>}
          {due > 0 && <div className="flex justify-between font-bold"><dt>Balance due</dt><dd className="tabular-nums">{formatINR(due)}</dd></div>}
        </dl>
      </div>

      {gst && bill.rateGroups.some((g) => g.rateBp > 0) && (
        <div className="mt-6 overflow-x-auto print:overflow-visible">
          <p className="text-xs font-bold uppercase tracking-wider text-muted">Tax summary</p>
          <table className="mt-1 w-full min-w-[28rem] text-left text-xs">
            <thead><tr className="border-b border-line text-muted"><th className="py-1.5 font-semibold">Rate</th><th className="py-1.5 text-right font-semibold">Taxable value</th>{intra ? <><th className="py-1.5 text-right font-semibold">CGST</th><th className="py-1.5 text-right font-semibold">SGST</th></> : <th className="py-1.5 text-right font-semibold">IGST</th>}<th className="py-1.5 text-right font-semibold">Total tax</th></tr></thead>
            <tbody>
              {bill.rateGroups.map((g) => (
                <tr key={g.rateBp} className="border-b border-line">
                  <td className="py-1.5">{pct(g.rateBp)}</td>
                  <td className="py-1.5 text-right tabular-nums">{formatINR(g.taxablePaise)}</td>
                  {intra ? <><td className="py-1.5 text-right tabular-nums">{formatINR(g.cgstPaise)}</td><td className="py-1.5 text-right tabular-nums">{formatINR(g.sgstPaise)}</td></> : <td className="py-1.5 text-right tabular-nums">{formatINR(g.igstPaise)}</td>}
                  <td className="py-1.5 text-right tabular-nums">{formatINR(g.cgstPaise + g.sgstPaise + g.igstPaise)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {order.notes && <p className="mt-6 text-sm"><strong>Note:</strong> {order.notes}</p>}

      {issued && (bs.bankDetails || bs.upiId) && (
        <div className="mt-6 text-sm">
          <p className="text-xs font-bold uppercase tracking-wider text-muted">Pay to</p>
          {bs.bankDetails && <p className="mt-1 whitespace-pre-line">{bs.bankDetails}</p>}
          {bs.upiId && <p className="mt-1">UPI: <strong>{bs.upiId}</strong></p>}
        </div>
      )}
      {bs.terms && <p className="mt-4 whitespace-pre-line text-xs text-muted">{bs.terms}</p>}

      <div className="mt-10 flex items-end justify-between gap-6 border-t border-line pt-4 text-sm text-muted">
        <p>{b.invoiceNote || "Thank you for your business."}<span className="mt-1 block text-xs">This is a computer-generated invoice.</span></p>
        <p className="text-right">For {b.legalName}<span className="mt-8 block border-t border-line pt-1 text-xs">Authorised signatory</span></p>
      </div>

      <div className="mt-8 flex justify-center print:hidden"><PrintButton /></div>
    </main>
  );
}
