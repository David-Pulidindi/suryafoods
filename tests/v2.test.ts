import { describe, it, expect, beforeEach } from "vitest";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import sharp from "sharp";
import { checkoutSchema, trackSchema, shipmentSchema } from "@/lib/validation";
import { parseBlocks, renderTemplate, resolveSettings, hasPlaceholders } from "@/lib/settings-core";
import { toCsv } from "@/lib/csv";
import { normalizePhone, waLink } from "@/lib/phone";
import { computeDelivery } from "@/lib/pricing";
import { filterOrders, buildReport } from "@/lib/orders";
import type { Order } from "@/lib/types";

let dir: string;
beforeEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = mkdtempSync(path.join(tmpdir(), "surya-v2-"));
  process.env.DATA_DIR = dir;
  process.env.SESSION_SECRET = "test-secret";
});

const customer = { name: "Ravi Kumar", phone: "98765 43210", email: "", line1: "12-3 Main Road", line2: "", city: "Rajahmundry", state: "Andhra Pradesh", pin: "533101", notes: "", paymentMethod: "manual" as const };

async function priced() {
  const { mutate } = await import("@/lib/db");
  await mutate((db) => {
    db.products[0].variants[0].pricePaise = 25000;
    db.products[0].variants[0].stock = 10;
    return null;
  });
  const { getAllProducts } = await import("@/lib/products");
  return (await getAllProducts())[0];
}

describe("settings and text helpers", () => {
  it("merges saved settings over defaults without losing other fields", () => {
    const s = resolveSettings({ hero: { headline: "Hello" } } as never);
    expect(s.hero.headline).toBe("Hello");
    expect(s.hero.primaryLabel.length).toBeGreaterThan(0);
    expect(s.contact.phone).toBeTruthy();
  });
  it("renders message templates and drops unknown placeholders", () => {
    expect(renderTemplate("Hi {name}, order {order}. {nope}", { name: "Ravi", order: "SF-1" })).toBe("Hi Ravi, order SF-1.");
  });
  it("parses the policy mini-format and never produces HTML", () => {
    const b = parseBlocks("## Title\nline one\nline two\n\n- a\n- b\n\n<script>alert(1)</script>");
    expect(b[0]).toEqual({ type: "h", text: "Title" });
    expect(b[1]).toEqual({ type: "p", text: "line one line two" });
    expect(b[2]).toEqual({ type: "ul", items: ["a", "b"] });
    expect(b[3]).toEqual({ type: "p", text: "<script>alert(1)</script>" }); // rendered as text by React
  });
  it("detects unfilled [placeholders]", () => {
    expect(hasPlaceholders("Delivery: [To confirm: charge]")).toBe(true);
    expect(hasPlaceholders("All good.")).toBe(false);
  });
});

describe("phone, csv, delivery rule", () => {
  it("normalises Indian numbers and builds wa.me links", () => {
    expect(normalizePhone("+91 98765-43210")).toBe("9876543210");
    expect(waLink("9876543210", "Hi there")).toBe("https://wa.me/919876543210?text=Hi%20there");
  });
  it("guards CSV cells against spreadsheet formulas and escapes quotes", () => {
    const out = toCsv([["=SUM(A1)", 'say "hi", ok', "+91 99"]]);
    expect(out).toContain("'=SUM(A1)");
    expect(out).toContain('"say ""hi"", ok"');
    expect(out).toContain("'+91 99");
  });
  it("computes delivery from the rule", () => {
    expect(computeDelivery(10000, { flatChargePaise: null, freeAbovePaise: null })).toBeNull();
    expect(computeDelivery(10000, { flatChargePaise: 6000, freeAbovePaise: null })).toBe(6000);
    expect(computeDelivery(50000, { flatChargePaise: 6000, freeAbovePaise: 40000 })).toBe(0);
    expect(computeDelivery(30000, { flatChargePaise: 6000, freeAbovePaise: 40000 })).toBe(6000);
  });
  it("validates track and shipment input", () => {
    expect(trackSchema.safeParse({ order: "sf-1001", phone: "98765 43210" }).success).toBe(true);
    expect(trackSchema.safeParse({ order: "1001", phone: "98765 43210" }).success).toBe(false);
    expect(shipmentSchema.safeParse({ courier: "", trackingNumber: "", trackingUrl: "javascript:alert(1)", expectedDate: "" }).success).toBe(false);
  });
});

describe("customers, messages, tracking (stored)", () => {
  it("saves the customer once per phone number and counts their orders", async () => {
    const p = await priced();
    const { createOrder } = await import("@/lib/orders");
    const { listCustomers } = await import("@/lib/customers");
    const lines = [{ productId: p.id, variantId: "small", qty: 1 }];
    await createOrder(checkoutSchema.parse({ ...customer, lines }));
    await createOrder(checkoutSchema.parse({ ...customer, phone: "+91 9876543210", name: "Ravi K", lines }));
    const cs = await listCustomers();
    expect(cs).toHaveLength(1);
    expect(cs[0].orderCount).toBe(2);
    expect(cs[0].spentPaise).toBe(50000);
    expect(cs[0].name).toBe("Ravi K");
  });

  it("queues a message per event: queued with consent, skipped without", async () => {
    const p = await priced();
    const { createOrder, setOrderStatus } = await import("@/lib/orders");
    const { listNotifications } = await import("@/lib/notifications");
    const lines = [{ productId: p.id, variantId: "small", qty: 1 }];
    const yes = (await createOrder(checkoutSchema.parse({ ...customer, whatsappOptIn: "on", lines }))).order;
    const no = (await createOrder(checkoutSchema.parse({ ...customer, phone: "9123456780", lines }))).order;
    await setOrderStatus(yes.id, "confirmed");
    const all = await listNotifications();
    const mine = all.filter((n) => n.orderId === yes.id);
    expect(mine.map((n) => n.kind).sort()).toEqual(["confirmed", "placed"]);
    expect(mine.every((n) => n.status === "queued")).toBe(true);
    expect(mine[0].message).toContain(yes.id);
    expect(mine[0].message).toContain("/order/" + yes.id + "?t=");
    expect(all.filter((n) => n.orderId === no.id).every((n) => n.status === "skipped")).toBe(true);
  });

  it("only finds an order when the phone matches", async () => {
    const p = await priced();
    const { createOrder, findOrderForTracking } = await import("@/lib/orders");
    const { order } = await createOrder(checkoutSchema.parse({ ...customer, lines: [{ productId: p.id, variantId: "small", qty: 1 }] }));
    expect((await findOrderForTracking(order.id, "9876543210"))?.id).toBe(order.id);
    expect(await findOrderForTracking(order.id, "9876500000")).toBeNull();
  });

  it("uses the delivery rule from settings and lets admin override and clear it", async () => {
    const p = await priced();
    const { saveSettings } = await import("@/lib/settings");
    const { createOrder, setOrderDelivery } = await import("@/lib/orders");
    await saveSettings({ delivery: { flatChargePaise: 6000, freeAbovePaise: null, note: "" } });
    const lines = [{ productId: p.id, variantId: "small", qty: 1 }];
    const { order } = await createOrder(checkoutSchema.parse({ ...customer, lines }));
    expect(order.deliveryPaise).toBe(6000);
    expect(order.totalPaise).toBe(31000);
    const o2 = await setOrderDelivery(order.id, 0);
    expect(o2.totalPaise).toBe(25000);
    const o3 = await setOrderDelivery(order.id, null);
    expect(o3.deliveryPaise).toBeNull();
  });

  it("restores stock once on cancel", async () => {
    const p = await priced();
    const { createOrder, setOrderStatus } = await import("@/lib/orders");
    const { getAllProducts } = await import("@/lib/products");
    const { order } = await createOrder(checkoutSchema.parse({ ...customer, lines: [{ productId: p.id, variantId: "small", qty: 4 }] }));
    expect((await getAllProducts())[0].variants[0].stock).toBe(6);
    await setOrderStatus(order.id, "cancelled");
    expect((await getAllProducts())[0].variants[0].stock).toBe(10);
  });

  it("saves products with several images and keeps the first as main", async () => {
    const { saveProduct, getProductById } = await import("@/lib/products");
    const { getAllProducts } = await import("@/lib/products");
    const first = (await getAllProducts())[0];
    const saved = await saveProduct(first.id, {
      name: first.name, slug: first.slug, brand: "Custom Brand", flavour: "masala", tagline: "", description: "A fine masala tea blend.",
      flavourNote: "", ingredients: "", ingredientsVerified: false,
      images: [{ src: "/media/aaaaaaaaaaaaaaaaaaaaaaaa.webp", alt: "front" }, { src: "/media/bbbbbbbbbbbbbbbbbbbbbbbb.webp", alt: "" }],
      available: true, published: true, bestSeller: false, recommended: false, sort: 1,
      variants: first.variants,
    });
    expect(saved.image).toBe("/media/aaaaaaaaaaaaaaaaaaaaaaaa.webp");
    expect(saved.images).toHaveLength(2);
    expect((await getProductById(first.id))?.brand).toBe("Custom Brand");
  });
});

describe("filters and report", () => {
  const mk = (id: string, status: Order["status"], total: number, name: string, at: string): Order =>
    ({ id, number: 1, source: "website", status, paymentStatus: "pending", paymentMethod: "manual", customer: { name, phone: "9876543210" }, address: { line1: "x", city: "Raj", state: "AP", pin: "533101" }, whatsappOptIn: false, items: [{ productId: "p", variantId: "v", name: "Tea", variantLabel: "", image: "", unitPricePaise: total, qty: 1 }], subtotalPaise: total, deliveryPaise: 0, totalPaise: total, history: [], createdAt: at, updatedAt: at }) as Order;
  const now = new Date();
  const orders = [mk("SF-1", "new", 10000, "Asha", now.toISOString()), mk("SF-2", "cancelled", 99999, "Bala", now.toISOString())];
  it("filters by status and text", () => {
    expect(filterOrders(orders, { status: "new" }).map((o) => o.id)).toEqual(["SF-1"]);
    expect(filterOrders(orders, { q: "bala" }).map((o) => o.id)).toEqual(["SF-2"]);
  });
  it("excludes cancelled orders from values", () => {
    const r = buildReport(orders, 7, now);
    expect(r.bookedPaise).toBe(10000);
    expect(r.byStatus.cancelled).toBe(1);
    expect(r.daily.at(-1)?.orders).toBe(1);
  });
});

describe("image pipeline", () => {
  it("compresses, strips metadata, limits size and rejects non-images", async () => {
    const { processImage } = await import("@/lib/images");
    const big = await sharp({ create: { width: 3200, height: 2400, channels: 3, background: { r: 120, g: 160, b: 90 } } })
      .composite([{ input: Buffer.from(`<svg width="3200" height="2400"><circle cx="1600" cy="1200" r="800" fill="#c8161d"/></svg>`) }])
      .jpeg({ quality: 98 }).withMetadata({ exif: { IFD0: { Copyright: "secret" } } }).toBuffer();
    const r = await processImage(big);
    expect(r.src).toMatch(/^\/media\/[a-f0-9]{24}\.webp$/);
    expect(Math.max(r.width, r.height)).toBeLessThanOrEqual(2000);
    expect(r.bytesAfter).toBeLessThan(r.bytesBefore);
    const fs = await import("node:fs/promises");
    const saved = await fs.readFile(path.join(dir, "uploads", r.src.split("/").pop() as string));
    const meta = await sharp(saved).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.exif).toBeUndefined();
    await expect(processImage(Buffer.from("<html>not an image</html>"))).rejects.toThrow();
  });
});
