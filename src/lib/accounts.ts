import { billFor, dueOf, istDate } from "./order-calc";
import type { Expense, Order, PaymentMethod } from "./types";

/** Money reports worked out from real orders, payments and expenses. Pure, so it can be tested. */

export interface Period {
  /** yyyy-mm-dd, India dates, both included */
  from: string;
  to: string;
}

export const inPeriod = (date: string, p: Period) => date >= p.from && date <= p.to;

export interface HsnRow {
  hsn: string;
  rateBp: number;
  qty: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  totalPaise: number;
}

export interface InvoiceRow {
  order: Order;
  invoiceNumber: string;
  date: string;
  cancelled: boolean;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  roundOffPaise: number;
  totalPaise: number;
  discountPaise: number;
}

export interface Accounts {
  period: Period;
  rows: InvoiceRow[];
  invoices: number;
  cancelledInvoices: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  taxPaise: number;
  roundOffPaise: number;
  salesPaise: number;
  discountPaise: number;
  byChannel: { channel: string; invoices: number; salesPaise: number }[];
  rates: { rateBp: number; taxablePaise: number; cgstPaise: number; sgstPaise: number; igstPaise: number }[];
  hsn: HsnRow[];
  b2b: { invoices: number; taxablePaise: number; taxPaise: number };
  b2c: { invoices: number; taxablePaise: number; taxPaise: number };
  collections: { total: number; byMethod: { method: PaymentMethod; amountPaise: number }[] };
  expenses: { total: number; byCategory: { category: string; amountPaise: number }[]; operating: number };
  cogsPaise: number;
  marginPaise: number;
  profitPaise: number;
  /** Items sold in the period that had no cost price, so profit is overstated for them. */
  itemsWithoutCost: number;
  uninvoicedOrders: number;
}

/** Sales are counted by invoice: an order counts once it has an invoice, on the invoice date. Cancelled invoices are listed but not counted. */
export function buildAccounts(orders: readonly Order[], expenses: readonly Expense[], period: Period): Accounts {
  const rows: InvoiceRow[] = [];
  for (const o of orders) {
    if (!o.invoice) continue;
    const date = istDate(o.invoice.issuedAt);
    if (!inPeriod(date, period)) continue;
    const b = billFor(o);
    rows.push({
      order: o,
      invoiceNumber: o.invoice.number,
      date,
      cancelled: !!o.invoice.cancelledAt,
      taxablePaise: b.taxablePaise,
      cgstPaise: b.cgstPaise,
      sgstPaise: b.sgstPaise,
      igstPaise: b.igstPaise,
      roundOffPaise: b.roundOffPaise,
      totalPaise: b.totalPaise,
      discountPaise: b.discountPaise,
    });
  }
  rows.sort((a, b) => a.invoiceNumber.localeCompare(b.invoiceNumber, "en", { numeric: true }));
  const live = rows.filter((r) => !r.cancelled);
  const sum = (f: (r: InvoiceRow) => number) => live.reduce((n, r) => n + f(r), 0);

  const channels = new Map<string, { channel: string; invoices: number; salesPaise: number }>();
  const rates = new Map<number, Accounts["rates"][number]>();
  const hsn = new Map<string, HsnRow>();
  let cogs = 0;
  let noCost = 0;
  const b2b = { invoices: 0, taxablePaise: 0, taxPaise: 0 };
  const b2c = { invoices: 0, taxablePaise: 0, taxPaise: 0 };

  for (const r of live) {
    const o = r.order;
    const ch = channels.get(o.channel ?? "website") ?? { channel: o.channel ?? "website", invoices: 0, salesPaise: 0 };
    ch.invoices++;
    ch.salesPaise += r.totalPaise;
    channels.set(ch.channel, ch);

    const bucket = o.customer.gstin ? b2b : b2c;
    bucket.invoices++;
    bucket.taxablePaise += r.taxablePaise;
    bucket.taxPaise += r.cgstPaise + r.sgstPaise + r.igstPaise;

    const b = billFor(o);
    for (const l of [...b.lines, ...(b.delivery ? [b.delivery] : [])]) {
      const rg = rates.get(l.rateBp) ?? { rateBp: l.rateBp, taxablePaise: 0, cgstPaise: 0, sgstPaise: 0, igstPaise: 0 };
      rg.taxablePaise += l.taxablePaise;
      rg.cgstPaise += l.cgstPaise;
      rg.sgstPaise += l.sgstPaise;
      rg.igstPaise += l.igstPaise;
      rates.set(l.rateBp, rg);
      const key = `${l.hsn}|${l.rateBp}`;
      const h = hsn.get(key) ?? { hsn: l.hsn, rateBp: l.rateBp, qty: 0, taxablePaise: 0, cgstPaise: 0, sgstPaise: 0, igstPaise: 0, totalPaise: 0 };
      h.qty += l.qty;
      h.taxablePaise += l.taxablePaise;
      h.cgstPaise += l.cgstPaise;
      h.sgstPaise += l.sgstPaise;
      h.igstPaise += l.igstPaise;
      h.totalPaise += l.totalPaise;
      hsn.set(key, h);
    }
    for (const i of o.items) {
      if (i.costPaise === undefined) noCost += i.qty;
      else cogs += i.costPaise * i.qty;
    }
  }

  const methods = new Map<PaymentMethod, number>();
  let collected = 0;
  for (const o of orders) {
    if (o.status === "cancelled") continue;
    for (const p of o.payments ?? []) {
      if (!inPeriod(istDate(p.at), period)) continue;
      methods.set(p.method, (methods.get(p.method) ?? 0) + p.amountPaise);
      collected += p.amountPaise;
    }
  }

  const exp = expenses.filter((e) => inPeriod(e.date, period));
  const cats = new Map<string, number>();
  for (const e of exp) cats.set(e.category, (cats.get(e.category) ?? 0) + e.amountPaise);
  const expTotal = exp.reduce((n, e) => n + e.amountPaise, 0);
  // Tea bought is already counted through the cost of what was sold, so it isn't counted a second time as an expense.
  const operating = exp.filter((e) => e.category !== "Tea purchase").reduce((n, e) => n + e.amountPaise, 0);

  const taxable = sum((r) => r.taxablePaise);
  const margin = taxable - cogs;
  const inRange = orders.filter((o) => !o.invoice && o.status !== "cancelled" && inPeriod(istDate(o.createdAt), period)).length;

  return {
    period,
    rows,
    invoices: live.length,
    cancelledInvoices: rows.length - live.length,
    taxablePaise: taxable,
    cgstPaise: sum((r) => r.cgstPaise),
    sgstPaise: sum((r) => r.sgstPaise),
    igstPaise: sum((r) => r.igstPaise),
    taxPaise: sum((r) => r.cgstPaise + r.sgstPaise + r.igstPaise),
    roundOffPaise: sum((r) => r.roundOffPaise),
    salesPaise: sum((r) => r.totalPaise),
    discountPaise: sum((r) => r.discountPaise),
    byChannel: [...channels.values()].sort((a, b) => b.salesPaise - a.salesPaise),
    rates: [...rates.values()].sort((a, b) => a.rateBp - b.rateBp),
    hsn: [...hsn.values()].sort((a, b) => a.hsn.localeCompare(b.hsn) || a.rateBp - b.rateBp),
    b2b,
    b2c,
    collections: { total: collected, byMethod: [...methods].map(([method, amountPaise]) => ({ method, amountPaise })).sort((a, b) => b.amountPaise - a.amountPaise) },
    expenses: { total: expTotal, byCategory: [...cats].map(([category, amountPaise]) => ({ category, amountPaise })).sort((a, b) => b.amountPaise - a.amountPaise), operating },
    cogsPaise: cogs,
    marginPaise: margin,
    profitPaise: margin - operating,
    itemsWithoutCost: noCost,
    uninvoicedOrders: inRange,
  };
}

/* ---------- what customers owe (as of today) ---------- */

export interface DueRow {
  customerId: string;
  name: string;
  phone: string;
  orders: number;
  duePaise: number;
  oldestDays: number;
  bucket: "0-30" | "31-60" | "60+";
}

export function buildDues(orders: readonly Order[], now = new Date()): { rows: DueRow[]; totalPaise: number; buckets: Record<DueRow["bucket"], number> } {
  const map = new Map<string, DueRow>();
  for (const o of orders) {
    const d = dueOf(o);
    if (d <= 0) continue;
    const key = o.customerId ?? o.customer.phone;
    const days = Math.max(0, Math.floor((now.getTime() - new Date(o.createdAt).getTime()) / 86_400_000));
    const row = map.get(key) ?? { customerId: key, name: o.customer.name, phone: o.customer.phone, orders: 0, duePaise: 0, oldestDays: 0, bucket: "0-30" as const };
    row.orders++;
    row.duePaise += d;
    row.oldestDays = Math.max(row.oldestDays, days);
    map.set(key, row);
  }
  const rows = [...map.values()].map((r) => ({ ...r, bucket: (r.oldestDays > 60 ? "60+" : r.oldestDays > 30 ? "31-60" : "0-30") as DueRow["bucket"] }));
  rows.sort((a, b) => b.duePaise - a.duePaise);
  const buckets = { "0-30": 0, "31-60": 0, "60+": 0 };
  for (const r of rows) buckets[r.bucket] += r.duePaise;
  return { rows, totalPaise: rows.reduce((n, r) => n + r.duePaise, 0), buckets };
}

/* ---------- period helpers ---------- */

export function monthRange(ym: string): Period {
  const [y, m] = ym.split("-").map(Number);
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate();
  return { from: `${ym}-01`, to: `${ym}-${String(last).padStart(2, "0")}` };
}

export function fyRange(fy: string): Period {
  const start = Number(fy.slice(0, 4));
  return { from: `${start}-04-01`, to: `${start + 1}-03-31` };
}

