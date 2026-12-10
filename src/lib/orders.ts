import "server-only";
import { mutate, readDb, readDbShared } from "./db";
import { upsertCustomer } from "./db-core";
import { queueOrderMessage } from "./notifications";
import { orderToken, verifyOrderToken, orderPath } from "./order-token";
import { priceLines, type LineIssue, type CartLineInput, type Quote } from "./pricing";
import { settingsFromDb } from "./settings-core";
import { formatINR } from "./format";
import type { Channel, MessageKind, Order, OrderStatus, Payment, PaymentMethod, PaymentStatus, Shipment } from "./types";
import type { CheckoutInput } from "./validation";
import { OrderError } from "./errors";
import { issueInvoiceIn, taxInfo } from "./invoices";
import { dueOf, istDate, paidOf, recalc, syncPaymentStatus, WALKIN_CUSTOMER } from "./order-calc";
import { stateCodeFromName } from "./gst-states";
import { newId } from "./db-core";

export { orderToken, verifyOrderToken, orderPath, OrderError };
export type { LineIssue };

/** Price a cart against the live catalogue and the current delivery rule. */
export async function quoteCart(lines: CartLineInput[]): Promise<Quote> {
  const db = await readDbShared();
  return priceLines(db.products, lines, settingsFromDb(db).delivery);
}

/* ---------- create ---------- */

export const IDEMPOTENCY_KEY_RE = /^[A-Za-z0-9_-]{16,64}$/;

export interface CreateOrderOptions {
  idempotencyKey?: string;
  source?: "website" | "admin";
  /** Admin only: set the delivery charge now (null keeps the site rule). */
  deliveryPaise?: number | null;
  paymentStatus?: PaymentStatus;
  internalNote?: string;
}

/**
 * Create an order. Runs as one serialised transaction:
 *  - re-prices every line from the catalogue (browser prices are never trusted)
 *  - checks availability and stock, then decrements tracked stock
 *  - stores a snapshot of names and unit prices
 *  - saves the customer in the customer database and queues the "order placed" message
 *  - returns the existing order if the same idempotency key was already used (double-submit safe)
 */
export async function createOrder(
  input: CheckoutInput,
  opts: CreateOrderOptions = {},
): Promise<{ order: Order; replay: boolean }> {
  return mutate((db) => {
    if (opts.idempotencyKey) {
      const existing = db.orders.find((o) => o.idempotencyKey === opts.idempotencyKey);
      if (existing) return { order: existing, replay: true };
    }

    const quote = priceLines(db.products, input.lines, settingsFromDb(db).delivery);
    if (quote.issues.length > 0 || quote.lines.length === 0) {
      throw new OrderError("Some items in your cart can’t be ordered.", quote.issues);
    }

    const settings = settingsFromDb(db);
    const snap = new Map<string, { hsn: string; gstRateBp: number; costPaise?: number }>();
    for (const l of quote.lines) {
      const product = db.products.find((p) => p.id === l.productId);
      const variant = product?.variants.find((v) => v.id === l.variantId);
      if (variant && variant.stock !== null) variant.stock -= l.qty;
      if (product) snap.set(`${l.productId}::${l.variantId}`, { ...taxInfo(db, product), costPaise: variant?.costPaise ?? undefined });
    }

    const now = new Date().toISOString();
    const number = ++db.counter;
    const deliveryPaise = opts.deliveryPaise !== undefined && opts.deliveryPaise !== null ? opts.deliveryPaise : quote.deliveryPaise;
    const address = { line1: input.line1, line2: input.line2, city: input.city, state: input.state, pin: input.pin };
    const customer = upsertCustomer(db, {
      name: input.name,
      phone: input.phone,
      email: input.email,
      address,
      whatsappOptIn: input.whatsappOptIn,
      at: now,
    });

    const order: Order = {
      id: `SF-${number}`,
      number,
      idempotencyKey: opts.idempotencyKey,
      source: opts.source ?? "website",
      channel: opts.source === "admin" ? "phone" : "website",
      payments: [],
      billing: {
        gst: settings.billing.gstEnabled,
        inclusive: true, // website prices are what the customer sees, GST included
        roundOff: false,
        deliveryTaxable: settings.billing.deliveryTaxable,
        supplierState: settings.billing.stateCode,
        supplyState: stateCodeFromName(input.state) || settings.billing.stateCode,
      },
      customerId: customer.id,
      status: "new",
      paymentStatus: opts.paymentStatus ?? "pending",
      paymentMethod: input.paymentMethod,
      customer: { name: input.name, phone: input.phone, email: input.email },
      address,
      notes: input.notes,
      internalNote: opts.internalNote || undefined,
      whatsappOptIn: customer.whatsappOptIn,
      items: quote.lines.map((l) => ({
        productId: l.productId,
        variantId: l.variantId,
        name: l.name,
        variantLabel: l.variantLabel,
        image: l.image,
        unitPricePaise: l.unitPricePaise,
        qty: l.qty,
        ...snap.get(`${l.productId}::${l.variantId}`),
      })),
      subtotalPaise: quote.subtotalPaise,
      deliveryPaise,
      totalPaise: quote.subtotalPaise + (deliveryPaise ?? 0),
      history: [{ at: now, status: "new", note: opts.source === "admin" ? "Order entered by admin" : "Order placed on the website" }],
      createdAt: now,
      updatedAt: now,
    };
    recalc(order);
    if (opts.paymentStatus === "paid") {
      order.payments = [{ id: newId("pay"), at: now, amountPaise: order.totalPaise, method: "other" }];
      syncPaymentStatus(order);
    }
    db.orders.unshift(order);
    queueOrderMessage(db, order, "placed");
    return { order, replay: false };
  });
}

/* ---------- read ---------- */

export async function getOrder(id: string): Promise<Order | null> {
  return (await readDbShared()).orders.find((o) => o.id === id) ?? null;
}

/** Customer-facing read: requires the access token from the confirmation link. */
export async function getOrderForCustomer(id: string, token: string | undefined): Promise<Order | null> {
  if (!verifyOrderToken(id, token)) return null;
  return getOrder(id);
}

/** Customer self-service lookup: order number plus the mobile number used on it. */
export async function findOrderForTracking(orderId: string, phone: string): Promise<Order | null> {
  const o = await getOrder(orderId);
  return o && o.customer.phone === phone ? o : null;
}

export async function listOrders(): Promise<Order[]> {
  return (await readDbShared()).orders.slice(); // already newest first
}

/* ---------- admin updates ---------- */

export const NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  new: ["confirmed", "cancelled"],
  confirmed: ["packed", "cancelled"],
  packed: ["shipped", "cancelled"],
  shipped: ["delivered", "cancelled"],
  delivered: [],
  cancelled: [],
};

export async function setOrderStatus(id: string, next: OrderStatus, note?: string): Promise<Order> {
  return mutate((db) => {
    const order = db.orders.find((o) => o.id === id);
    if (!order) throw new OrderError("Order not found.");
    if (!NEXT_STATUSES[order.status].includes(next)) {
      throw new OrderError(`An order that is “${order.status}” can’t be changed to “${next}”.`);
    }
    if (next === "cancelled" && order.invoice && !order.invoice.cancelledAt) order.invoice.cancelledAt = new Date().toISOString();
    if (next === "cancelled" && !order.stockRestored) {
      for (const item of order.items) {
        const variant = db.products.find((p) => p.id === item.productId)?.variants.find((v) => v.id === item.variantId);
        if (variant && variant.stock !== null) variant.stock += item.qty;
      }
      order.stockRestored = true;
    }
    const now = new Date().toISOString();
    order.status = next;
    order.updatedAt = now;
    order.history.push({ at: now, status: next, note: note?.trim() || undefined });
    if (next === "confirmed" && !order.invoice && order.deliveryPaise !== null && settingsFromDb(db).billing.autoInvoiceOnConfirm) issueInvoiceIn(db, order, now);
    if (next !== "new") queueOrderMessage(db, order, next as MessageKind);
    return order;
  });
}

export async function setPaymentStatus(id: string, next: PaymentStatus, by?: string): Promise<Order> {
  return mutate((db) => {
    const order = db.orders.find((o) => o.id === id);
    if (!order) throw new OrderError("Order not found.");
    if (order.paymentStatus === next) return order;
    const now = new Date().toISOString();
    order.payments ??= [];
    if (next === "paid") {
      // "Paid in full": record whatever is still owed as one payment.
      order.paymentStatus = "pending";
      const owed = Math.max(0, order.totalPaise - paidOf(order));
      if (owed > 0) order.payments.push({ id: newId("pay"), at: now, amountPaise: owed, method: "other", note: "Marked paid in full", by });
      syncPaymentStatus(order);
    } else if (next === "pending" || next === "partial") {
      order.paymentStatus = "pending";
      syncPaymentStatus(order);
    } else {
      order.paymentStatus = next; // failed or refunded: payments stay on record
    }
    order.updatedAt = now;
    order.history.push({ at: now, status: order.status, note: `Payment marked ${order.paymentStatus}` });
    return order;
  });
}

export interface PaymentInput {
  amountPaise: number;
  method: PaymentMethod;
  reference?: string;
  note?: string;
}

/** Record money received for one order. Can't be more than what is still owed. */
export function addPaymentIn(order: Order, input: PaymentInput, by: string | undefined, now: string): Payment {
  if (order.status === "cancelled") throw new OrderError("This order is cancelled.");
  if (order.paymentStatus === "refunded" || order.paymentStatus === "failed") order.paymentStatus = "pending";
  const owed = dueOf(order);
  if (!Number.isInteger(input.amountPaise) || input.amountPaise <= 0) throw new OrderError("Enter an amount greater than zero.");
  if (input.amountPaise > owed) throw new OrderError(`That is more than the balance (${formatINR(owed)}).`);
  const payment: Payment = {
    id: newId("pay"),
    at: now,
    amountPaise: input.amountPaise,
    method: input.method,
    reference: input.reference?.trim().slice(0, 60) || undefined,
    note: input.note?.trim().slice(0, 120) || undefined,
    by,
  };
  (order.payments ??= []).push(payment);
  syncPaymentStatus(order);
  order.updatedAt = now;
  order.history.push({ at: now, status: order.status, note: `Received ${formatINR(payment.amountPaise)} by ${payment.method}` });
  return payment;
}

export async function recordPayment(id: string, input: PaymentInput, by?: string): Promise<Order> {
  return mutate((db) => {
    const order = db.orders.find((o) => o.id === id);
    if (!order) throw new OrderError("Order not found.");
    addPaymentIn(order, input, by, new Date().toISOString());
    return order;
  });
}

/** Take a payment off an order (a mistake). Kept in the order history. */
export async function removePayment(id: string, paymentId: string): Promise<Order> {
  return mutate((db) => {
    const order = db.orders.find((o) => o.id === id);
    const pay = order?.payments?.find((p) => p.id === paymentId);
    if (!order || !pay) throw new OrderError("Payment not found.");
    order.payments = (order.payments ?? []).filter((p) => p.id !== paymentId);
    syncPaymentStatus(order);
    const now = new Date().toISOString();
    order.updatedAt = now;
    order.history.push({ at: now, status: order.status, note: `Payment of ${formatINR(pay.amountPaise)} removed` });
    return order;
  });
}

const LOCKED = "An invoice has been issued, so this can’t change. Cancel the order and make a new sale if something is wrong.";

/** Set (or clear) the delivery charge once it has been agreed with the customer. */
export async function setOrderDelivery(id: string, deliveryPaise: number | null): Promise<Order> {
  return mutate((db) => {
    const order = db.orders.find((o) => o.id === id);
    if (!order) throw new OrderError("Order not found.");
    if (order.status === "cancelled" || order.status === "delivered") throw new OrderError("This order is closed, so its total can’t change.");
    if (order.invoice) throw new OrderError(LOCKED);
    const now = new Date().toISOString();
    order.deliveryPaise = deliveryPaise;
    recalc(order);
    syncPaymentStatus(order);
    order.updatedAt = now;
    order.history.push({
      at: now,
      status: order.status,
      note: deliveryPaise === null ? "Delivery charge cleared" : `Delivery charge set to ${formatINR(deliveryPaise)}`,
    });
    return order;
  });
}

/** Take a flat amount off the goods (before an invoice is issued). */
export async function setOrderDiscount(id: string, discountPaise: number): Promise<Order> {
  return mutate((db) => {
    const order = db.orders.find((o) => o.id === id);
    if (!order) throw new OrderError("Order not found.");
    if (order.status === "cancelled" || order.status === "delivered") throw new OrderError("This order is closed, so its total can’t change.");
    if (order.invoice) throw new OrderError(LOCKED);
    if (discountPaise < 0 || discountPaise > order.subtotalPaise) throw new OrderError("The discount can’t be more than the items cost.");
    const now = new Date().toISOString();
    order.discountPaise = discountPaise || undefined;
    recalc(order);
    syncPaymentStatus(order);
    order.updatedAt = now;
    order.history.push({ at: now, status: order.status, note: discountPaise ? `Discount of ${formatINR(discountPaise)} applied` : "Discount removed" });
    return order;
  });
}

export async function issueInvoice(id: string): Promise<Order> {
  return mutate((db) => {
    const order = db.orders.find((o) => o.id === id);
    if (!order) throw new OrderError("Order not found.");
    issueInvoiceIn(db, order);
    return order;
  });
}

export async function setOrderShipment(id: string, shipment: Shipment): Promise<Order> {
  return mutate((db) => {
    const order = db.orders.find((o) => o.id === id);
    if (!order) throw new OrderError("Order not found.");
    const empty = !shipment.courier && !shipment.trackingNumber && !shipment.trackingUrl && !shipment.expectedDate;
    order.shipment = empty ? undefined : shipment;
    const now = new Date().toISOString();
    order.updatedAt = now;
    order.history.push({ at: now, status: order.status, note: empty ? "Shipping details cleared" : "Shipping details updated" });
    return order;
  });
}

/** Permanently delete one order. The typed order number must match. Stock for an order that wasn't finished is put back. */
export async function deleteOrder(id: string, typed: string): Promise<void> {
  await mutate((db) => {
    const o = db.orders.find((x) => x.id === id);
    if (!o) throw new OrderError("This order no longer exists.");
    if (typed.trim().toUpperCase() !== o.id) throw new OrderError("The order number you typed doesn’t match.");
    if (o.invoice) throw new OrderError(`This order has invoice ${o.invoice.number}. Invoices can’t be deleted, because invoice numbers must have no gaps. Cancel the order instead.`);
    if (!o.stockRestored && o.status !== "delivered" && o.status !== "cancelled") {
      for (const item of o.items) {
        const v = db.products.find((p) => p.id === item.productId)?.variants.find((x) => x.id === item.variantId);
        if (v && v.stock !== null) v.stock += item.qty;
      }
    }
    db.orders = db.orders.filter((x) => x.id !== id);
    db.notifications = db.notifications.filter((n) => n.orderId !== id);
  });
}

export async function setOrderInternalNote(id: string, note: string): Promise<void> {
  await mutate((db) => {
    const order = db.orders.find((o) => o.id === id);
    if (!order) throw new OrderError("Order not found.");
    order.internalNote = note.trim() || undefined;
    order.updatedAt = new Date().toISOString();
  });
}

/* ---------- filtering and reports (computed from real orders only) ---------- */

export interface OrderFilter {
  status?: string;
  payment?: string;
  channel?: string;
  q?: string;
  from?: string; // yyyy-mm-dd (India time)
  to?: string;
}

export { istDate };

export function filterOrders(orders: Order[], f: OrderFilter): Order[] {
  const needle = (f.q ?? "").trim().toLowerCase();
  return orders.filter((o) => {
    if (f.status && o.status !== f.status) return false;
    if (f.payment && o.paymentStatus !== f.payment) return false;
    if (f.channel && (o.channel ?? "website") !== f.channel) return false;
    const d = istDate(o.createdAt);
    if (f.from && d < f.from) return false;
    if (f.to && d > f.to) return false;
    if (!needle) return true;
    return [o.id, o.invoice?.number ?? "", o.customer.name, o.customer.phone, o.address.city, o.address.pin].join(" ").toLowerCase().includes(needle);
  });
}

export interface Report {
  totalOrders: number;
  byStatus: Record<OrderStatus, number>;
  /** Value of orders that are not cancelled. */
  bookedPaise: number;
  /** Value of orders whose payment was marked paid (and not refunded). */
  paidPaise: number;
  /** Value of live orders still waiting for payment. */
  duePaise: number;
  averageOrderPaise: number;
  topProducts: { name: string; units: number; revenuePaise: number }[];
  topCustomers: { customerId: string; name: string; orders: number; spentPaise: number }[];
  daily: { date: string; orders: number; valuePaise: number }[];
}

export function buildReport(orders: Order[], days = 30, today = new Date()): Report {
  const byStatus = { new: 0, confirmed: 0, packed: 0, shipped: 0, delivered: 0, cancelled: 0 } as Record<OrderStatus, number>;
  const products = new Map<string, { name: string; units: number; revenuePaise: number }>();
  const customers = new Map<string, { customerId: string; name: string; orders: number; spentPaise: number }>();
  let bookedPaise = 0;
  let paidPaise = 0;
  let duePaise = 0;
  let live = 0;

  const dailyMap = new Map<string, { date: string; orders: number; valuePaise: number }>();
  for (let i = days - 1; i >= 0; i--) {
    const date = istDate(new Date(today.getTime() - i * 86_400_000).toISOString());
    dailyMap.set(date, { date, orders: 0, valuePaise: 0 });
  }

  for (const o of orders) {
    byStatus[o.status]++;
    const day = dailyMap.get(istDate(o.createdAt));
    if (o.status === "cancelled") continue;
    live++;
    bookedPaise += o.totalPaise;
    paidPaise += Math.min(paidOf(o), o.totalPaise);
    duePaise += dueOf(o);
    if (day) {
      day.orders++;
      day.valuePaise += o.totalPaise;
    }
    for (const i of o.items) {
      const row = products.get(i.productId) ?? { name: i.name, units: 0, revenuePaise: 0 };
      row.units += i.qty;
      row.revenuePaise += i.qty * i.unitPricePaise;
      products.set(i.productId, row);
    }
    const key = o.customerId ?? o.customer.phone;
    if (key === "deleted" || key === WALKIN_CUSTOMER) continue; // anonymised orders don't belong to a person
    const c = customers.get(key) ?? { customerId: key, name: o.customer.name, orders: 0, spentPaise: 0 };
    c.orders++;
    c.spentPaise += o.totalPaise;
    customers.set(key, c);
  }
  return {
    totalOrders: orders.length,
    byStatus,
    bookedPaise,
    paidPaise,
    duePaise,
    averageOrderPaise: live ? Math.round(bookedPaise / live) : 0,
    topProducts: [...products.values()].sort((a, b) => b.units - a.units).slice(0, 8),
    topCustomers: [...customers.values()].sort((a, b) => b.spentPaise - a.spentPaise).slice(0, 8),
    daily: [...dailyMap.values()],
  };
}

export async function getOrdersSnapshot(): Promise<Order[]> {
  return (await readDb()).orders;
}
