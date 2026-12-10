import { computeBill, type Bill, type BillConfig, type BillLineIn } from "./billing";
import type { BillingSnapshot, Order, PaymentStatus } from "./types";

/** Pure helpers for what an order is worth and what is still owed. No server-only code, so pages and tests can share it. */

/** Customer id used for sales with no customer details (a person who just walked in). */
export const WALKIN_CUSTOMER = "walkin";

/** Orders made before billing existed: no GST, prices as shown. */
export const LEGACY_BILLING: BillingSnapshot = { gst: false, inclusive: true, roundOff: false, deliveryTaxable: false, supplierState: "37", supplyState: "37" };

export const billingOf = (o: Pick<Order, "billing">): BillingSnapshot => o.billing ?? LEGACY_BILLING;

export function billConfigOf(o: Pick<Order, "billing">): BillConfig {
  const b = billingOf(o);
  return { gst: b.gst, inclusive: b.inclusive, roundOff: b.roundOff, deliveryTaxable: b.deliveryTaxable, intra: b.supplierState === b.supplyState };
}

/** The full tax breakdown of an order, worked out from what was saved on it. */
export function billFor(o: Pick<Order, "items" | "discountPaise" | "deliveryPaise" | "billing">): Bill {
  const lines: BillLineIn[] = o.items.map((i) => ({
    name: i.name,
    variantLabel: i.variantLabel,
    hsn: i.hsn ?? "0902",
    rateBp: i.gstRateBp ?? 0,
    unitPricePaise: i.unitPricePaise,
    qty: i.qty,
  }));
  return computeBill(lines, o.discountPaise ?? 0, o.deliveryPaise, billConfigOf(o));
}

/** Put the saved totals back in line with the items, discount and delivery. */
export function recalc(o: Order): void {
  const bill = billFor(o);
  o.subtotalPaise = bill.grossPaise;
  o.totalPaise = bill.totalPaise;
}

const live = (o: Pick<Order, "status">) => o.status !== "cancelled";

export const paidOf = (o: Pick<Order, "payments" | "paymentStatus" | "totalPaise">) =>
  o.payments ? o.payments.reduce((n, p) => n + p.amountPaise, 0) : o.paymentStatus === "paid" ? o.totalPaise : 0;

/** What the customer still owes on this order. Cancelled orders and refunded ones owe nothing. */
export function dueOf(o: Pick<Order, "payments" | "totalPaise" | "status" | "paymentStatus">): number {
  if (!live(o) || o.paymentStatus === "refunded" || o.paymentStatus === "failed") return 0;
  return Math.max(0, o.totalPaise - paidOf(o));
}

/** Keep paymentStatus in step with the payments recorded. "failed" and "refunded" are only set by hand. */
export function syncPaymentStatus(o: Order): PaymentStatus {
  if (o.paymentStatus === "refunded" || o.paymentStatus === "failed") return o.paymentStatus;
  const paid = paidOf(o);
  const next: PaymentStatus = paid <= 0 ? "pending" : paid >= o.totalPaise ? "paid" : "partial";
  o.paymentStatus = next;
  return next;
}

export const invoiceLabel = (o: Pick<Order, "billing" | "invoice">) => (o.invoice ? (billingOf(o).gst ? "Tax invoice" : "Invoice") : "Order summary");

export const CHANNEL_LABEL: Record<string, string> = { website: "Website", counter: "Counter", phone: "Phone", wholesale: "Wholesale", other: "Other" };

/** India date (yyyy-mm-dd) of a timestamp. */
export const istDate = (iso: string) => new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
