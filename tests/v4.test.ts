import { describe, it, expect, beforeEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { buildAccounts, buildDues } from "@/lib/accounts";
import { billFor, dueOf, paidOf } from "@/lib/order-calc";
import { checkoutSchema } from "@/lib/validation";

let dir: string;
beforeEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = mkdtempSync(path.join(tmpdir(), "surya-v4-"));
  process.env.DATA_DIR = dir;
  process.env.SESSION_SECRET = "test-secret-test-secret";
  delete process.env.DATA_ENCRYPTION_KEY;
});

const web = { name: "Ravi Kumar", phone: "9876543210", email: "", line1: "12-3 Main Road", line2: "", city: "Rajahmundry", state: "Andhra Pradesh", pin: "533101", notes: "", paymentMethod: "manual" as const };

async function setup(gst = true) {
  const { mutate } = await import("@/lib/db");
  await mutate((db) => {
    const p = db.products[0];
    p.variants[0].pricePaise = 10500; // ₹105
    p.variants[0].stock = 20;
    p.variants[0].costPaise = 8000;
    p.variants[1].pricePaise = 21000;
    p.variants[1].stock = null;
    db.settings = { billing: { gstEnabled: gst, invoicePrefix: "sf" } } as never;
    return null;
  });
  const { getAllProducts } = await import("@/lib/products");
  return (await getAllProducts())[0];
}

const sale = (p: { id: string; variants: { id: string }[] }, over: Record<string, unknown> = {}) => ({
  channel: "counter" as const,
  customer: { name: "Lakshmi Stores", phone: "9123456780" },
  lines: [{ productId: p.id, variantId: p.variants[0].id, qty: 2 }],
  discountPaise: 0,
  deliveryPaise: 0,
  inclusive: true,
  handedOver: true,
  ...over,
});

describe("counter sales", () => {
  it("makes a sale: invoice number, GST split, stock down, customer saved, payment recorded", async () => {
    const p = await setup();
    const { createSale } = await import("@/lib/sales");
    const o = await createSale(sale(p, { payment: { amountPaise: 21000, method: "cash" } }) as never, "Asha");
    expect(o.invoice?.number).toMatch(/^SF\/\d\d-\d\d\/0001$/);
    expect(o.status).toBe("delivered");
    expect(o.totalPaise).toBe(21000);
    expect(o.paymentStatus).toBe("paid");
    const b = billFor(o);
    expect(b.cgstPaise).toBe(500);
    expect(b.sgstPaise).toBe(500);
    expect(b.taxablePaise).toBe(20000);
    const { readDb } = await import("@/lib/db");
    const db = await readDb();
    expect(db.products[0].variants[0].stock).toBe(18);
    expect(db.customers.find((c) => c.phone === "9123456780")?.name).toBe("Lakshmi Stores");
    expect(db.invoiceCounters[o.invoice!.fy]).toBe(1);
  });

  it("numbers invoices without gaps and never reuses a number after cancelling", async () => {
    const p = await setup();
    const { createSale } = await import("@/lib/sales");
    const { setOrderStatus } = await import("@/lib/orders");
    const a = await createSale(sale(p, { handedOver: false }) as never, "Asha");
    const b = await createSale(sale(p, { handedOver: false }) as never, "Asha");
    expect(a.invoice!.number.endsWith("0001")).toBe(true);
    expect(b.invoice!.number.endsWith("0002")).toBe(true);
    const cancelled = await setOrderStatus(a.id, "cancelled");
    expect(cancelled.invoice?.cancelledAt).toBeTruthy();
    const c = await createSale(sale(p) as never, "Asha");
    expect(c.invoice!.number.endsWith("0003")).toBe(true);
  });

  it("refuses to oversell, wrong GSTIN, big discounts, and bad prices", async () => {
    const p = await setup();
    const { createSale } = await import("@/lib/sales");
    await expect(createSale(sale(p, { lines: [{ productId: p.id, variantId: p.variants[0].id, qty: 21 }] }) as never, "A")).rejects.toThrow(/in stock/);
    await expect(createSale(sale(p, { customer: { name: "X Traders", phone: "9123456780", gstin: "37AAAAA0000A1Z0" } }) as never, "A")).rejects.toThrow(/GSTIN/);
    await expect(createSale(sale(p, { discountPaise: 99999999 }) as never, "A")).rejects.toThrow(/discount/);
    await expect(createSale(sale(p, { lines: [{ productId: p.id, variantId: p.variants[0].id, qty: 1, unitPricePaise: -5 }] }) as never, "A")).rejects.toThrow(/price/);
    const { readDb } = await import("@/lib/db");
    expect((await readDb()).orders).toHaveLength(0); // nothing half-saved
    expect((await readDb()).products[0].variants[0].stock).toBe(20);
  });

  it("walk-in sale with no phone does not create a customer record", async () => {
    const p = await setup();
    const { createSale } = await import("@/lib/sales");
    const o = await createSale(sale(p, { customer: {} }) as never, "A");
    expect(o.customer.name).toBe("Walk-in customer");
    const { readDb } = await import("@/lib/db");
    const db = await readDb();
    expect(db.customers).toHaveLength(0);
    expect(db.orders[0].customerId).toBe("walkin");
  });

  it("business customer in another state gets IGST; GSTIN decides the state", async () => {
    const p = await setup();
    const { createSale } = await import("@/lib/sales");
    const o = await createSale(sale(p, { customer: { name: "Mumbai Traders", phone: "9123456781", gstin: "27AAPFU0939F1ZV" }, inclusive: false }) as never, "A");
    const b = billFor(o);
    expect(b.cgstPaise).toBe(0);
    expect(b.igstPaise).toBe(1050); // 5% of 2 x 105.00
    expect(o.totalPaise).toBe(22100); // 22,050 rounded to the nearest rupee
    expect(b.roundOffPaise).toBe(50);
  });

  it("GST off: invoice has no tax", async () => {
    const p = await setup(false);
    const { createSale } = await import("@/lib/sales");
    const o = await createSale(sale(p) as never, "A");
    expect(billFor(o).taxPaise).toBe(0);
    expect(o.invoice).toBeTruthy();
  });

  it("price changed by the team is allowed and noted in the history", async () => {
    const p = await setup();
    const { createSale } = await import("@/lib/sales");
    const o = await createSale(sale(p, { lines: [{ productId: p.id, variantId: p.variants[0].id, qty: 10, unitPricePaise: 9500 }] }) as never, "Asha");
    expect(o.totalPaise).toBe(95000);
    expect(o.history.some((h) => /Price changed by Asha/.test(h.note ?? ""))).toBe(true);
  });
});

describe("payments and dues", () => {
  it("part payments build up; can't pay more than is owed; status follows", async () => {
    const p = await setup();
    const { createSale } = await import("@/lib/sales");
    const { recordPayment, removePayment } = await import("@/lib/orders");
    const o = await createSale(sale(p, { handedOver: false }) as never, "A");
    expect(dueOf(o)).toBe(21000);
    const a = await recordPayment(o.id, { amountPaise: 5000, method: "upi", reference: "UPI123" }, "A");
    expect(a.paymentStatus).toBe("partial");
    expect(dueOf(a)).toBe(16000);
    await expect(recordPayment(o.id, { amountPaise: 16001, method: "cash" })).rejects.toThrow(/more than/);
    await expect(recordPayment(o.id, { amountPaise: 0, method: "cash" })).rejects.toThrow();
    const b = await recordPayment(o.id, { amountPaise: 16000, method: "cash" });
    expect(b.paymentStatus).toBe("paid");
    expect(paidOf(b)).toBe(21000);
    const c = await removePayment(o.id, b.payments![1].id);
    expect(c.paymentStatus).toBe("partial");
  });

  it("customer payment settles the oldest unpaid orders first", async () => {
    const p = await setup();
    const { createSale } = await import("@/lib/sales");
    const { receiveCustomerPayment, listCustomers } = await import("@/lib/customers");
    const o1 = await createSale(sale(p, { handedOver: false }) as never, "A");
    const o2 = await createSale(sale(p, { handedOver: false }) as never, "A");
    let c = (await listCustomers())[0];
    expect(c.duePaise).toBe(42000);
    const r = await receiveCustomerPayment(c.id, { amountPaise: 30000, method: "cash" }, "A");
    expect(r.applied).toEqual([{ orderId: o1.id, amountPaise: 21000 }, { orderId: o2.id, amountPaise: 9000 }]);
    c = (await listCustomers())[0];
    expect(c.duePaise).toBe(12000);
    await expect(receiveCustomerPayment(c.id, { amountPaise: 12001, method: "cash" })).rejects.toThrow(/more than/);
  });

  it("an issued invoice locks delivery, discount and deletion", async () => {
    const p = await setup();
    const { createSale } = await import("@/lib/sales");
    const { setOrderDelivery, setOrderDiscount, deleteOrder } = await import("@/lib/orders");
    const o = await createSale(sale(p, { handedOver: false }) as never, "A");
    await expect(setOrderDelivery(o.id, 5000)).rejects.toThrow(/invoice/i);
    await expect(setOrderDiscount(o.id, 1000)).rejects.toThrow(/invoice/i);
    await expect(deleteOrder(o.id, o.id)).rejects.toThrow(/Invoices can’t be deleted/);
  });

  it("customers with invoiced orders can't have their orders deleted, but can be anonymised", async () => {
    const p = await setup();
    const { createSale } = await import("@/lib/sales");
    const { deleteCustomer, listCustomers } = await import("@/lib/customers");
    await createSale(sale(p) as never, "A");
    const c = (await listCustomers())[0];
    await expect(deleteCustomer(c.id, c.name, "delete-orders")).rejects.toThrow(/invoices/);
    await deleteCustomer(c.id, c.name, "keep-orders");
    const { readDb } = await import("@/lib/db");
    const db = await readDb();
    expect(db.orders[0].customer.name).toBe("Deleted customer");
    expect(db.orders[0].invoice).toBeTruthy();
  });
});

describe("website orders under GST", () => {
  it("website orders keep their price, record the tax, and get an invoice on confirm", async () => {
    const p = await setup();
    const { createOrder, setOrderStatus, setOrderDelivery } = await import("@/lib/orders");
    const { order } = await createOrder(checkoutSchema.parse({ ...web, lines: [{ productId: p.id, variantId: p.variants[0].id, qty: 2 }] }));
    expect(order.totalPaise).toBe(21000);
    expect(order.items[0].gstRateBp).toBe(500);
    expect(order.items[0].hsn).toBe("0902");
    expect(order.items[0].costPaise).toBe(8000);
    expect(order.invoice).toBeUndefined();
    // delivery undecided -> the confirmation can't issue an invoice yet
    const c1 = await setOrderStatus(order.id, "confirmed");
    expect(c1.invoice).toBeUndefined();
    await setOrderDelivery(order.id, 6000);
    const { issueInvoice } = await import("@/lib/orders");
    const issued = await issueInvoice(order.id);
    expect(issued.invoice?.number).toMatch(/\/0001$/);
    expect(issued.totalPaise).toBe(27000);
  });
});

describe("accounts", () => {
  it("adds up sales, GST by rate, HSN, collections, expenses and profit", async () => {
    const p = await setup();
    const { createSale } = await import("@/lib/sales");
    const { addExpense } = await import("@/lib/expenses");
    const { readDb } = await import("@/lib/db");
    await createSale(sale(p, { payment: { amountPaise: 21000, method: "cash" } }) as never, "A");
    await createSale(sale(p, { customer: { name: "B Co", phone: "9123456782", gstin: "27AAPFU0939F1ZV" }, payment: { amountPaise: 5000, method: "upi" } }) as never, "A");
    const today = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" });
    await addExpense({ date: today, category: "Rent", description: "Shop", amountPaise: 3000, method: "cash" });
    await addExpense({ date: today, category: "Tea purchase", description: "Stock", amountPaise: 99000, method: "bank" });
    const db = await readDb();
    const a = buildAccounts(db.orders, db.expenses, { from: today, to: today });
    expect(a.invoices).toBe(2);
    expect(a.salesPaise).toBe(42000);
    expect(a.taxablePaise + a.taxPaise).toBe(42000);
    expect(a.cgstPaise + a.sgstPaise + a.igstPaise).toBe(a.taxPaise);
    expect(a.rates).toHaveLength(1);
    expect(a.hsn[0]).toMatchObject({ hsn: "0902", qty: 4 });
    expect(a.b2b.invoices).toBe(1);
    expect(a.b2c.invoices).toBe(1);
    expect(a.collections.total).toBe(26000);
    expect(a.expenses.total).toBe(102000);
    expect(a.expenses.operating).toBe(3000); // tea purchase is not counted twice
    expect(a.cogsPaise).toBe(4 * 8000);
    expect(a.profitPaise).toBe(a.taxablePaise - 32000 - 3000);
    const d = buildDues(db.orders);
    expect(d.totalPaise).toBe(42000 - 26000);
  });
});
