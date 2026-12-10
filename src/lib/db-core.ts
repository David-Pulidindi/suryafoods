import { randomBytes } from "node:crypto";
import type { Customer, CustomerAddress, DB, Order } from "./types";

/** Pure helpers that work on an in-memory DB object. */

export const newId = (prefix: string) => `${prefix}_${randomBytes(5).toString("hex")}`;

const sameAddress = (a: CustomerAddress, b: CustomerAddress) =>
  a.line1.trim().toLowerCase() === b.line1.trim().toLowerCase() && a.pin === b.pin;

export function upsertCustomer(
  db: DB,
  input: { name: string; phone: string; email?: string; address?: CustomerAddress; whatsappOptIn?: boolean; gstin?: string; company?: string; at: string },
): Customer {
  let c = db.customers.find((x) => x.phone === input.phone);
  if (!c) {
    c = {
      id: newId("c"),
      phone: input.phone,
      name: input.name,
      email: input.email,
      addresses: [],
      notes: "",
      tags: [],
      whatsappOptIn: false,
      createdAt: input.at,
      updatedAt: input.at,
    };
    db.customers.push(c);
  }
  // Newest details win, so the record follows how the customer writes their name now.
  c.name = input.name || c.name;
  if (input.email) c.email = input.email;
  if (input.gstin) c.gstin = input.gstin;
  if (input.company) c.company = input.company;
  if (input.address && !c.addresses.some((a) => sameAddress(a, input.address as CustomerAddress))) {
    c.addresses.unshift(input.address);
    c.addresses = c.addresses.slice(0, 5);
  }
  if (input.whatsappOptIn) c.whatsappOptIn = true;
  c.updatedAt = input.at;
  return c;
}

/** Bring older saved data up to the current shape. Safe to run on every load. */
export function normalizeDb(raw: DB): DB {
  const db = raw as DB;
  db.version = 2;
  db.customers ??= [];
  db.notifications ??= [];
  db.enquiries ??= [];
  db.settings ??= {};
  db.security ??= { sessionVersion: 1 };
  db.audit ??= [];
  db.users ??= [];
  db.expenses ??= [];
  db.invoiceCounters ??= {};
  for (const p of db.products) {
    p.images ??= p.image ? [{ src: p.image, alt: p.imageAlt }] : [];
    if (p.images.length > 0) {
      p.image = p.images[0].src;
      p.imageAlt = p.images[0].alt;
    }
  }
  for (const o of db.orders as Order[]) {
    o.source ??= "website";
    o.whatsappOptIn ??= false;
    o.channel ??= o.source === "admin" ? "phone" : "website";
    if (!o.payments) {
      // Orders from before payments were tracked: keep what was already marked paid.
      o.payments = o.paymentStatus === "paid" ? [{ id: newId("pay"), at: o.updatedAt, amountPaise: o.totalPaise, method: "other", note: "Marked paid before payments were tracked" }] : [];
    }
    if (!o.customerId) {
      const c = upsertCustomer(db, {
        name: o.customer.name,
        phone: o.customer.phone,
        email: o.customer.email,
        address: o.address,
        at: o.createdAt,
      });
      o.customerId = c.id;
    }
  }
  return db;
}
