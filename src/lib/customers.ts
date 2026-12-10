import "server-only";
import { mutate, readDb } from "./db";
import { upsertCustomer } from "./db-core";
import { addPaymentIn } from "./orders";
import { OrderError } from "./errors";
import { dueOf, paidOf } from "./order-calc";
import type { Customer, Order, Payment, PaymentMethod } from "./types";

export interface CustomerSummary extends Customer {
  orderCount: number;
  spentPaise: number;
  lastOrderAt?: string;
  openOrders: number;
  /** What they still owe across all live orders. */
  duePaise: number;
  /** Money they have paid so far. */
  paidPaise: number;
  /** True when what they owe is over their credit limit. */
  overLimit: boolean;
}

function summarize(c: Customer, orders: Order[]): CustomerSummary {
  const mine = orders.filter((o) => o.customerId === c.id);
  const live = mine.filter((o) => o.status !== "cancelled");
  return {
    ...c,
    orderCount: live.length,
    spentPaise: live.reduce((n, o) => n + o.totalPaise, 0),
    lastOrderAt: mine[0]?.createdAt, // orders are stored newest first
    openOrders: mine.filter((o) => o.status !== "delivered" && o.status !== "cancelled").length,
    duePaise: mine.reduce((n, o) => n + dueOf(o), 0),
    paidPaise: live.reduce((n, o) => n + Math.min(paidOf(o), o.totalPaise), 0),
    overLimit: c.creditLimitPaise != null && mine.reduce((n, o) => n + dueOf(o), 0) > c.creditLimitPaise,
  };
}

export async function listCustomers(): Promise<CustomerSummary[]> {
  const db = await readDb();
  return db.customers.map((c) => summarize(c, db.orders));
}

export async function getCustomerDetail(id: string): Promise<{ customer: CustomerSummary; orders: Order[] } | null> {
  const db = await readDb();
  const c = db.customers.find((x) => x.id === id);
  if (!c) return null;
  return { customer: summarize(c, db.orders), orders: db.orders.filter((o) => o.customerId === c.id) };
}

export interface CustomerPatch {
  name: string;
  email?: string;
  notes: string;
  tags: string[];
  whatsappOptIn: boolean;
  gstin?: string;
  company?: string;
  type?: "retail" | "wholesale";
  creditLimitPaise?: number | null;
}

export async function updateCustomer(id: string, patch: CustomerPatch): Promise<void> {
  await mutate((db) => {
    const c = db.customers.find((x) => x.id === id);
    if (!c) throw new Error("Customer not found.");
    c.name = patch.name;
    c.email = patch.email || undefined;
    c.notes = patch.notes;
    c.tags = patch.tags;
    c.whatsappOptIn = patch.whatsappOptIn;
    c.gstin = patch.gstin || undefined;
    c.company = patch.company || undefined;
    c.type = patch.type ?? c.type;
    c.creditLimitPaise = patch.creditLimitPaise ?? null;
    c.updatedAt = new Date().toISOString();
  });
}

export type DeleteMode = "keep-orders" | "delete-orders";

const norm = (s: string) => s.trim().replace(/\s+/g, " ").toLowerCase();

/** The sentinel that marks an order whose customer was deleted (so it is never re-created from the order). */
export const DELETED_CUSTOMER = "deleted";

/**
 * Permanently delete a customer. The typed name must match (checked here, not only in the browser).
 *  - "keep-orders": orders stay for your accounts but lose the name, phone, email, street address and notes.
 *  - "delete-orders": the customer's orders go too; stock for orders that were not yet delivered is put back.
 * The customer's WhatsApp messages are removed in both cases.
 */
export async function deleteCustomer(id: string, typedName: string, mode: DeleteMode): Promise<{ orders: number }> {
  return mutate((db) => {
    const c = db.customers.find((x) => x.id === id);
    if (!c) throw new Error("This customer no longer exists.");
    if (norm(typedName) !== norm(c.name)) throw new Error("The name you typed doesn’t match.");
    const mine = db.orders.filter((o) => o.customerId === id);
    const ids = new Set(mine.map((o) => o.id));

    if (mode === "delete-orders") {
      const invoiced = mine.filter((o) => o.invoice).length;
      if (invoiced > 0) throw new Error(`${invoiced} of their orders have invoices, and invoices must be kept (numbers can’t have gaps). Choose “keep orders, remove personal details” instead.`);
      for (const o of mine) restoreStockIfOpen(db, o);
      db.orders = db.orders.filter((o) => !ids.has(o.id));
    } else {
      for (const o of mine) {
        o.customerId = DELETED_CUSTOMER;
        o.customer = { name: "Deleted customer", phone: "0000000000" };
        o.address = { line1: "Removed", city: o.address.city, state: o.address.state, pin: "000000" };
        o.notes = undefined;
        o.internalNote = undefined;
        o.whatsappOptIn = false;
      }
    }
    db.notifications = db.notifications.filter((n) => n.customerId !== id && !ids.has(n.orderId));
    db.customers = db.customers.filter((x) => x.id !== id);
    return { orders: mine.length };
  });
}

function restoreStockIfOpen(db: import("./types").DB, o: Order) {
  if (o.stockRestored || o.status === "delivered" || o.status === "cancelled") return;
  for (const item of o.items) {
    const v = db.products.find((p) => p.id === item.productId)?.variants.find((x) => x.id === item.variantId);
    if (v && v.stock !== null) v.stock += item.qty;
  }
}


/** Add a customer by hand (someone you deal with offline). If the mobile number already exists, that record is updated. */
export async function createCustomer(input: {
  name: string;
  phone: string;
  email?: string;
  gstin?: string;
  company?: string;
  type: "retail" | "wholesale";
  creditLimitPaise?: number | null;
  address?: { line1: string; line2?: string; city: string; state: string; pin: string };
  notes?: string;
}): Promise<{ id: string; existed: boolean }> {
  return mutate((db) => {
    const existed = db.customers.some((c) => c.phone === input.phone);
    const now = new Date().toISOString();
    const c = upsertCustomer(db, { name: input.name, phone: input.phone, email: input.email, address: input.address, at: now });
    c.gstin = input.gstin || c.gstin;
    c.company = input.company || c.company;
    c.type = input.type;
    if (input.creditLimitPaise !== undefined) c.creditLimitPaise = input.creditLimitPaise;
    if (input.notes) c.notes = input.notes;
    return { id: c.id, existed };
  });
}

/**
 * Take one payment from a customer and settle their oldest unpaid orders first.
 * Can't be more than they owe in total.
 */
export async function receiveCustomerPayment(
  customerId: string,
  input: { amountPaise: number; method: PaymentMethod; reference?: string },
  by?: string,
): Promise<{ applied: { orderId: string; amountPaise: number }[] }> {
  return mutate((db) => {
    const c = db.customers.find((x) => x.id === customerId);
    if (!c) throw new OrderError("Customer not found.");
    const owing = db.orders
      .filter((o) => o.customerId === customerId && dueOf(o) > 0)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
    const totalDue = owing.reduce((n, o) => n + dueOf(o), 0);
    if (!Number.isInteger(input.amountPaise) || input.amountPaise <= 0) throw new OrderError("Enter an amount greater than zero.");
    if (input.amountPaise > totalDue) throw new OrderError("That is more than this customer owes.");
    const now = new Date().toISOString();
    let left = input.amountPaise;
    const applied: { orderId: string; amountPaise: number }[] = [];
    for (const o of owing) {
      if (left <= 0) break;
      const part = Math.min(left, dueOf(o));
      addPaymentIn(o, { amountPaise: part, method: input.method, reference: input.reference, note: "Received against account" }, by, now);
      applied.push({ orderId: o.id, amountPaise: part });
      left -= part;
    }
    return { applied };
  });
}

/** Every payment a customer has made, newest first. */
export function paymentsOf(orders: Order[]): (Payment & { orderId: string })[] {
  return orders.flatMap((o) => (o.payments ?? []).map((p) => ({ ...p, orderId: o.id }))).sort((a, b) => b.at.localeCompare(a.at));
}

