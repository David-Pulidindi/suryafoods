import "server-only";
import { mutate } from "./db";
import { upsertCustomer } from "./db-core";
import { OrderError } from "./errors";
import { issueInvoiceIn, taxInfo } from "./invoices";
import { addPaymentIn } from "./orders";
import { recalc, syncPaymentStatus, WALKIN_CUSTOMER } from "./order-calc";
import { gstinState, isValidGstin, stateCodeFromName, stateName } from "./gst-states";
import { variantState } from "./catalog";
import { settingsFromDb } from "./settings-core";
import type { Channel, Order, OrderItem, PaymentMethod } from "./types";

export interface SaleInput {
  channel: Exclude<Channel, "website">;
  customer: { name?: string; phone?: string; email?: string; gstin?: string; company?: string; line1?: string; line2?: string; city?: string; state?: string; pin?: string };
  lines: { productId: string; variantId: string; qty: number; /** Team-set price per unit in paise; blank = catalogue price. */ unitPricePaise?: number | null }[];
  discountPaise: number;
  deliveryPaise: number;
  /** Prices include GST. */
  inclusive: boolean;
  payment?: { amountPaise: number; method: PaymentMethod; reference?: string } | null;
  /** Goods handed over now (counter sale). Otherwise the order is confirmed and waits to be packed. */
  handedOver: boolean;
  notes?: string;
  internalNote?: string;
}

const MAX_UNIT = 10_00_000_00;

/**
 * Record a sale made outside the website: at the counter, by phone, or to a trader. One serialised transaction:
 * checks stock, copies prices and tax onto the order, saves/updates the customer, issues the invoice and
 * records any money received. Prices typed by the team are allowed, and noted in the order history.
 */
export async function createSale(input: SaleInput, by: string): Promise<Order> {
  return mutate((db) => {
    const settings = settingsFromDb(db);
    const now = new Date().toISOString();
    if (input.lines.length === 0) throw new OrderError("Add at least one item.");

    const merged = new Map<string, SaleInput["lines"][number]>();
    for (const l of input.lines) {
      const key = `${l.productId}::${l.variantId}::${l.unitPricePaise ?? ""}`;
      const prev = merged.get(key);
      merged.set(key, prev ? { ...prev, qty: prev.qty + l.qty } : { ...l });
    }

    const items: OrderItem[] = [];
    const overridden: string[] = [];
    for (const l of merged.values()) {
      const p = db.products.find((x) => x.id === l.productId);
      const v = p?.variants.find((x) => x.id === l.variantId);
      if (!p || !v) throw new OrderError("One of the items no longer exists. Refresh the page and try again.");
      const label = [p.name, v.label].filter(Boolean).join(" – ");
      if (!Number.isInteger(l.qty) || l.qty < 1 || l.qty > 100_000) throw new OrderError(`Check the quantity for ${label}.`);
      const price = l.unitPricePaise ?? v.pricePaise;
      if (price === null || price === undefined) throw new OrderError(`${label} has no price yet. Enter the price for this sale.`);
      if (!Number.isInteger(price) || price < 1 || price > MAX_UNIT) throw new OrderError(`Check the price for ${label}.`);
      if (variantState(p, v) === "out-of-stock" || (v.stock !== null && l.qty > v.stock)) {
        throw new OrderError(`Only ${Math.max(0, v.stock ?? 0)} of ${label} in stock.`);
      }
      if (l.unitPricePaise != null && l.unitPricePaise !== v.pricePaise) overridden.push(label);
      items.push({
        productId: p.id,
        variantId: v.id,
        name: p.name,
        variantLabel: v.label,
        image: p.image,
        unitPricePaise: price,
        qty: l.qty,
        ...taxInfo(db, p),
        costPaise: v.costPaise ?? undefined,
      });
    }
    for (const it of items) {
      const v = db.products.find((x) => x.id === it.productId)?.variants.find((x) => x.id === it.variantId);
      if (v && v.stock !== null) v.stock -= it.qty;
    }

    const c = input.customer;
    const gstin = (c.gstin ?? "").trim().toUpperCase();
    if (gstin && !isValidGstin(gstin)) throw new OrderError("That GSTIN doesn’t look right. It is 15 letters and numbers, like 37ABCDE1234F1Z5.");
    const phone = (c.phone ?? "").trim();
    const supplierState = settings.billing.stateCode;
    const supplyState = (gstin ? gstinState(gstin) : "") || stateCodeFromName(c.state ?? "") || supplierState;
    const address = {
      line1: c.line1?.trim() ?? "",
      line2: c.line2?.trim() || undefined,
      city: c.city?.trim() ?? "",
      state: c.state?.trim() || stateName(supplyState),
      pin: c.pin?.trim() ?? "",
    };

    let customerId = WALKIN_CUSTOMER;
    let name = c.name?.trim() || (c.company?.trim() ?? "") || "Walk-in customer";
    if (phone) {
      const cust = upsertCustomer(db, {
        name,
        phone,
        email: c.email?.trim() || undefined,
        address: address.line1 && address.pin ? address : undefined,
        gstin: gstin || undefined,
        company: c.company?.trim() || undefined,
        at: now,
      });
      customerId = cust.id;
      name = cust.name;
    }

    const number = ++db.counter;
    const order: Order = {
      id: `SF-${number}`,
      number,
      source: "admin",
      channel: input.channel,
      customerId,
      status: input.handedOver ? "delivered" : "confirmed",
      paymentStatus: "pending",
      paymentMethod: "manual",
      customer: { name, phone, email: c.email?.trim() || undefined, gstin: gstin || undefined, company: c.company?.trim() || undefined },
      address,
      notes: input.notes?.trim().slice(0, 300) || undefined,
      internalNote: input.internalNote?.trim().slice(0, 1000) || undefined,
      whatsappOptIn: false,
      items,
      subtotalPaise: 0,
      discountPaise: input.discountPaise > 0 ? input.discountPaise : undefined,
      deliveryPaise: input.deliveryPaise,
      totalPaise: 0,
      payments: [],
      billing: {
        gst: settings.billing.gstEnabled,
        inclusive: input.inclusive,
        roundOff: settings.billing.roundOff,
        deliveryTaxable: settings.billing.deliveryTaxable,
        supplierState,
        supplyState,
      },
      history: [{ at: now, status: "new", note: `${input.channel} sale entered by ${by}` }],
      createdAt: now,
      updatedAt: now,
    };
    const gross = items.reduce((n, i) => n + i.qty * i.unitPricePaise, 0);
    if (input.discountPaise < 0 || input.discountPaise > gross) throw new OrderError("The discount can’t be more than the items cost.");
    if (!Number.isInteger(input.deliveryPaise) || input.deliveryPaise < 0 || input.deliveryPaise > 50_000_00) throw new OrderError("Check the delivery charge.");
    recalc(order);
    if (overridden.length) order.history.push({ at: now, status: "new", note: `Price changed by ${by} for: ${overridden.join(", ")}` });
    order.history.push({ at: now, status: order.status, note: input.handedOver ? "Handed over at sale" : "Confirmed" });
    issueInvoiceIn(db, order, now);
    if (input.payment && input.payment.amountPaise > 0) addPaymentIn(order, input.payment, by, now);
    syncPaymentStatus(order);
    db.orders.unshift(order);
    return order;
  });
}
