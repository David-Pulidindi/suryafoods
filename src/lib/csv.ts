import type { Expense, Order } from "./types";
import type { Accounts, DueRow } from "./accounts";
import { stateName } from "./gst-states";
import { billingOf, dueOf, paidOf } from "./order-calc";
import type { CustomerSummary } from "./customers";

/** CSV writer. Cells that start with = + - @ get a leading apostrophe so spreadsheets can't run them as formulas. */
function cell(v: unknown): string {
  let s = v === undefined || v === null ? "" : String(v);
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export function toCsv(rows: unknown[][]): string {
  return "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";
}

const rupees = (paise: number | null) => (paise === null ? "" : (paise / 100).toFixed(2));

export function ordersCsv(orders: Order[]): string {
  return toCsv([
    ["Order", "Placed (UTC)", "Status", "Payment", "Customer", "Phone", "Email", "Address", "City", "State", "PIN", "Items", "Subtotal (INR)", "Delivery (INR)", "Total (INR)", "Courier", "Tracking no.", "Source", "Invoice no.", "Channel", "Paid (INR)", "Balance (INR)"],
    ...orders.map((o) => [
      o.id,
      o.createdAt,
      o.status,
      o.paymentStatus,
      o.customer.name,
      o.customer.phone,
      o.customer.email,
      [o.address.line1, o.address.line2].filter(Boolean).join(", "),
      o.address.city,
      o.address.state,
      o.address.pin,
      o.items.map((i) => `${i.qty} x ${i.name}${i.variantLabel ? ` (${i.variantLabel})` : ""}`).join("; "),
      rupees(o.subtotalPaise),
      rupees(o.deliveryPaise),
      rupees(o.totalPaise),
      o.shipment?.courier,
      o.shipment?.trackingNumber,
      o.source,
      o.invoice?.number,
      o.channel,
      rupees(Math.min(paidOf(o), o.totalPaise)),
      rupees(dueOf(o)),
    ]),
  ]);
}

export function customersCsv(customers: CustomerSummary[]): string {
  return toCsv([
    ["Name", "Phone", "Email", "City", "Orders", "Spent (INR)", "Last order (UTC)", "WhatsApp updates", "Tags", "Notes", "Customer since (UTC)", "Company", "GSTIN", "Type", "Owes (INR)"],
    ...customers.map((c) => [
      c.name,
      c.phone,
      c.email,
      c.addresses[0]?.city,
      c.orderCount,
      rupees(c.spentPaise),
      c.lastOrderAt,
      c.whatsappOptIn ? "yes" : "no",
      c.tags.join("; "),
      c.notes,
      c.createdAt,
      c.company,
      c.gstin,
      c.type,
      rupees(c.duePaise),
    ]),
  ]);
}

const r2 = (p: number) => (p / 100).toFixed(2);

/** One row per invoice with the tax split: what an accountant needs for GST returns. Cancelled invoices stay listed so numbers have no gaps. */
export function salesRegisterCsv(a: Accounts): string {
  return toCsv([
    ["Invoice no.", "Date", "Order", "Customer", "Company", "GSTIN", "Place of supply", "Type", "Sale type", "Taxable value", "CGST", "SGST", "IGST", "Round off", "Invoice total", "Payment", "Status"],
    ...a.rows.map((r) => {
      const o = r.order;
      return [
        r.invoiceNumber,
        r.date,
        o.id,
        o.customer.name,
        o.customer.company,
        o.customer.gstin,
        `${billingOf(o).supplyState} ${stateName(billingOf(o).supplyState)}`.trim(),
        o.customer.gstin ? "B2B" : "B2C",
        o.channel,
        r2(r.taxablePaise),
        r2(r.cgstPaise),
        r2(r.sgstPaise),
        r2(r.igstPaise),
        r2(r.roundOffPaise),
        r2(r.totalPaise),
        o.paymentStatus,
        r.cancelled ? "Cancelled" : "Issued",
      ];
    }),
  ]);
}

export function hsnCsv(a: Accounts): string {
  return toCsv([
    ["HSN / SAC", "GST rate %", "Quantity", "Taxable value", "CGST", "SGST", "IGST", "Total value"],
    ...a.hsn.map((h) => [h.hsn, h.rateBp / 100, h.qty, r2(h.taxablePaise), r2(h.cgstPaise), r2(h.sgstPaise), r2(h.igstPaise), r2(h.totalPaise)]),
  ]);
}

export function expensesCsv(list: readonly Expense[]): string {
  return toCsv([["Date", "Category", "Description", "Vendor", "Amount", "Paid by", "Entered by"], ...list.map((e) => [e.date, e.category, e.description, e.vendor, r2(e.amountPaise), e.method, e.by])]);
}

export function duesCsv(rows: DueRow[]): string {
  return toCsv([["Customer", "Mobile", "Unpaid orders", "Amount owed", "Oldest (days)"], ...rows.map((d) => [d.name, d.phone, d.orders, r2(d.duePaise), d.oldestDays])]);
}
