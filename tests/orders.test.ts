import { describe, it, expect, beforeEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { priceLines } from "@/lib/pricing";
import { seedDb } from "@/lib/seed";
import { checkoutSchema } from "@/lib/validation";
import type { Product } from "@/lib/types";

let dir: string;
beforeEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = mkdtempSync(path.join(tmpdir(), "surya-test-"));
  process.env.DATA_DIR = dir;
  process.env.SESSION_SECRET = "test-secret";
});

const customer = {
  name: "Ravi Kumar",
  phone: "98765 43210",
  email: "",
  line1: "12-3 Main Road",
  line2: "",
  city: "Rajahmundry",
  state: "Andhra Pradesh",
  pin: "533101",
  notes: "",
  paymentMethod: "manual" as const,
};

/** Seed a DB where the first product has real prices and the second has tracked stock. */
async function setup(opts: { stock?: number | null } = {}) {
  const { mutate } = await import("@/lib/db");
  await mutate((db) => {
    const p = db.products[0];
    p.variants[0].pricePaise = 25000; // ₹250
    p.variants[1].pricePaise = 48000; // ₹480
    p.variants[0].stock = opts.stock === undefined ? 5 : opts.stock;
    return null;
  });
  const { getAllProducts } = await import("@/lib/products");
  return (await getAllProducts())[0];
}

describe("pricing (pure)", () => {
  const products = seedDb().products as Product[];
  products[0].variants[0].pricePaise = 10000;

  it("prices from the catalogue and merges duplicate lines", () => {
    const q = priceLines(products, [
      { productId: products[0].id, variantId: "small", qty: 1 },
      { productId: products[0].id, variantId: "small", qty: 2 },
    ]);
    expect(q.issues).toEqual([]);
    expect(q.lines).toHaveLength(1);
    expect(q.lines[0].qty).toBe(3);
    expect(q.subtotalPaise).toBe(30000);
  });

  it("rejects products with no confirmed price", () => {
    const q = priceLines(products, [{ productId: products[1].id, variantId: "small", qty: 1 }]);
    expect(q.lines).toHaveLength(0);
    expect(q.issues[0].code).toBe("no_price");
  });

  it("rejects unknown products and variants", () => {
    const q = priceLines(products, [
      { productId: "nope", variantId: "x", qty: 1 },
      { productId: products[0].id, variantId: "x", qty: 1 },
    ]);
    expect(q.issues.map((i) => i.code)).toEqual(["not_found", "not_found"]);
  });

  it("reports delivery as undecided (null) until a policy is configured", () => {
    const q = priceLines(products, [{ productId: products[0].id, variantId: "small", qty: 1 }]);
    expect(q.deliveryPaise).toBeNull();
    expect(q.totalPaise).toBe(q.subtotalPaise);
  });
});

describe("checkout validation", () => {
  const base = { ...customer, lines: [{ productId: "p", variantId: "v", qty: 1 }] };
  it("accepts a valid order and normalises the phone number", () => {
    const r = checkoutSchema.safeParse(base);
    expect(r.success).toBe(true);
    if (r.success) expect(r.data.phone).toBe("9876543210");
  });
  it("rejects bad phone, pin and empty cart", () => {
    expect(checkoutSchema.safeParse({ ...base, phone: "12345" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...base, pin: "012345" }).success).toBe(false);
    expect(checkoutSchema.safeParse({ ...base, lines: [] }).success).toBe(false);
  });
});

describe("createOrder (stored, transactional)", () => {
  it("creates an order with server-side prices, snapshots, pending payment and decremented stock", async () => {
    const p = await setup({ stock: 5 });
    const { createOrder } = await import("@/lib/orders");
    const input = checkoutSchema.parse({ ...customer, lines: [{ productId: p.id, variantId: "small", qty: 2 }] });
    const { order } = await createOrder(input, { idempotencyKey: "idem-key-0000000001" });
    expect(order.id).toBe("SF-1001");
    expect(order.subtotalPaise).toBe(50000);
    expect(order.items[0].unitPricePaise).toBe(25000);
    expect(order.items[0].name).toBe(p.name);
    expect(order.paymentStatus).toBe("pending");
    expect(order.status).toBe("new");

    const { getAllProducts } = await import("@/lib/products");
    expect((await getAllProducts())[0].variants[0].stock).toBe(3);
  });

  it("ignores any price sent by the browser", async () => {
    const p = await setup();
    const { createOrder } = await import("@/lib/orders");
    const tampered = { ...customer, lines: [{ productId: p.id, variantId: "small", qty: 1, pricePaise: 1 }] };
    const { order } = await createOrder(checkoutSchema.parse(tampered));
    expect(order.items[0].unitPricePaise).toBe(25000);
  });

  it("is idempotent: the same key returns the same order and does not take stock twice", async () => {
    const p = await setup({ stock: 5 });
    const { createOrder } = await import("@/lib/orders");
    const input = checkoutSchema.parse({ ...customer, lines: [{ productId: p.id, variantId: "small", qty: 2 }] });
    const a = await createOrder(input, { idempotencyKey: "idem-key-0000000002" });
    const b = await createOrder(input, { idempotencyKey: "idem-key-0000000002" });
    expect(b.replay).toBe(true);
    expect(b.order.id).toBe(a.order.id);
    const { getAllProducts } = await import("@/lib/products");
    expect((await getAllProducts())[0].variants[0].stock).toBe(3);
  });

  it("refuses to oversell, even with concurrent orders", async () => {
    const p = await setup({ stock: 3 });
    const { createOrder } = await import("@/lib/orders");
    const mk = (key: string) =>
      createOrder(checkoutSchema.parse({ ...customer, lines: [{ productId: p.id, variantId: "small", qty: 2 }] }), { idempotencyKey: key });
    const results = await Promise.allSettled([mk("race-key-00000000001"), mk("race-key-00000000002"), mk("race-key-00000000003")]);
    expect(results.filter((r) => r.status === "fulfilled")).toHaveLength(1);
    const { getAllProducts } = await import("@/lib/products");
    expect((await getAllProducts())[0].variants[0].stock).toBe(1);
  });

  it("rejects unpriced products and writes nothing", async () => {
    await setup();
    const { getAllProducts } = await import("@/lib/products");
    const unpriced = (await getAllProducts())[1];
    const { createOrder, listOrders, OrderError } = await import("@/lib/orders");
    await expect(
      createOrder(checkoutSchema.parse({ ...customer, lines: [{ productId: unpriced.id, variantId: "small", qty: 1 }] })),
    ).rejects.toBeInstanceOf(OrderError);
    expect(await listOrders()).toHaveLength(0);
  });

  it("restores stock when an order is cancelled, only once, and enforces the status flow", async () => {
    const p = await setup({ stock: 5 });
    const { createOrder, setOrderStatus } = await import("@/lib/orders");
    const { order } = await createOrder(checkoutSchema.parse({ ...customer, lines: [{ productId: p.id, variantId: "small", qty: 2 }] }));
    await expect(setOrderStatus(order.id, "delivered")).rejects.toThrow();
    await setOrderStatus(order.id, "cancelled", "Customer asked");
    const { getAllProducts } = await import("@/lib/products");
    expect((await getAllProducts())[0].variants[0].stock).toBe(5);
    await expect(setOrderStatus(order.id, "cancelled")).rejects.toThrow();
    expect((await getAllProducts())[0].variants[0].stock).toBe(5);
  });

  it("only shows an order to someone holding its access token", async () => {
    const p = await setup();
    const { createOrder, getOrderForCustomer, orderToken } = await import("@/lib/orders");
    const { order } = await createOrder(checkoutSchema.parse({ ...customer, lines: [{ productId: p.id, variantId: "small", qty: 1 }] }));
    expect(await getOrderForCustomer(order.id, orderToken(order.id))).not.toBeNull();
    expect(await getOrderForCustomer(order.id, "wrong-token")).toBeNull();
    expect(await getOrderForCustomer(order.id, undefined)).toBeNull();
  });
});
