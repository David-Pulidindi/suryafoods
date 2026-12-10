import { cleanPrefix, financialYear, formatInvoiceNumber } from "./billing";
import { OrderError } from "./errors";
import { settingsFromDb } from "./settings-core";
import type { DB, IssuedInvoice, Order } from "./types";

/** Tax details to copy onto an order line when it is sold. */
export function taxInfo(db: Pick<DB, "settings">, product: { hsn?: string; gstRateBp?: number | null }): { hsn: string; gstRateBp: number } {
  const b = settingsFromDb(db).billing;
  return { hsn: product.hsn || b.defaultHsn, gstRateBp: product.gstRateBp ?? b.defaultGstRateBp };
}

/**
 * Give an order its invoice number. Numbers run 1, 2, 3 within each financial year with no gaps and are never reused.
 * Once issued, the invoice can't be edited: the order's items, delivery and discount are locked.
 */
export function issueInvoiceIn(db: DB, order: Order, now = new Date().toISOString()): IssuedInvoice {
  if (order.invoice) return order.invoice;
  if (order.status === "cancelled") throw new OrderError("A cancelled order can’t be invoiced.");
  if (order.deliveryPaise === null) throw new OrderError("Set the delivery charge first (enter 0 if there is none), then issue the invoice.");
  const fy = financialYear(now);
  const seq = (db.invoiceCounters[fy] ?? 0) + 1;
  db.invoiceCounters[fy] = seq;
  const number = formatInvoiceNumber(cleanPrefix(settingsFromDb(db).billing.invoicePrefix), fy, seq);
  order.invoice = { number, issuedAt: now, fy };
  order.updatedAt = now;
  order.history.push({ at: now, status: order.status, note: `Invoice ${number} issued` });
  return order.invoice;
}
