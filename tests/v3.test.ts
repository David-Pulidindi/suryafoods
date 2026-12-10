import { describe, it, expect, beforeEach } from "vitest";
import { mkdtempSync, rmSync, readFileSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { checkoutSchema } from "@/lib/validation";
import { BUILT_IN_HASH, hashPassword, verifyHash } from "@/lib/password";
import { organizationLd, productLd, productMeta, breadcrumbLd } from "@/lib/seo";
import { resolveSettings } from "@/lib/settings-core";
import type { Product } from "@/lib/types";
// The real password is not stored in the source. Run with ADMIN_TEST_PASSWORD set to check the built-in hash.
const PW = process.env.ADMIN_TEST_PASSWORD ?? "";

let dir: string;
beforeEach(() => {
  if (dir) rmSync(dir, { recursive: true, force: true });
  dir = mkdtempSync(path.join(tmpdir(), "surya-v3-"));
  process.env.DATA_DIR = dir;
  process.env.SESSION_SECRET = "test-secret-test-secret";
  delete process.env.ADMIN_PASSWORD;
});

const customer = { name: "Ravi Kumar", phone: "98765 43210", email: "", line1: "12-3 Main Road", line2: "", city: "Rajahmundry", state: "Andhra Pradesh", pin: "533101", notes: "", paymentMethod: "manual" as const };

async function priced() {
  const { mutate } = await import("@/lib/db");
  await mutate((db) => {
    db.products[0].variants[0].pricePaise = 25000;
    db.products[0].variants[0].stock = 10;
    return null;
  });
  return (await (await import("@/lib/products")).getAllProducts())[0];
}

describe("password hashing", () => {
  it("accepts the right password and refuses others", () => {
    const h = hashPassword("a long password 123");
    expect(h.startsWith("scrypt$")).toBe(true);
    expect(verifyHash("a long password 123", h)).toBe(true);
    expect(verifyHash("a long password 124", h)).toBe(false);
    expect(verifyHash("x", "garbage")).toBe(false);
  });
  it.skipIf(!PW)("the built-in hash matches the agreed password and the password is not in the source", () => {
    expect(verifyHash(PW, BUILT_IN_HASH)).toBe(true);
    expect(verifyHash("123456", BUILT_IN_HASH)).toBe(false);
    const src = readFileSync(path.join(__dirname, "../src/lib/password.ts"), "utf8");
    expect(src.includes("benny@")).toBe(false);
  });
});

describe("secret", () => {
  it("creates a private random secret when none is configured", async () => {
    delete process.env.SESSION_SECRET;
    const { getSecret } = await import("@/lib/secret");
    const a = getSecret();
    expect(a.length).toBeGreaterThan(40);
    expect(getSecret()).toBe(a);
    if (process.platform !== "win32") expect(statSync(path.join(dir, ".secret")).mode & 0o077).toBe(0);
  });
});

describe("deleting customers and orders", () => {
  async function seedOrders() {
    const p = await priced();
    const { createOrder } = await import("@/lib/orders");
    const lines = [{ productId: p.id, variantId: "small", qty: 2 }];
    const a = (await createOrder(checkoutSchema.parse({ ...customer, whatsappOptIn: "on", lines }))).order;
    const b = (await createOrder(checkoutSchema.parse({ ...customer, lines }))).order;
    const other = (await createOrder(checkoutSchema.parse({ ...customer, name: "Someone Else", phone: "9123456780", lines }))).order;
    return { a, b, other };
  }

  it("requires the exact name (any case or spacing)", async () => {
    await seedOrders();
    const { listCustomers, deleteCustomer } = await import("@/lib/customers");
    const c = (await listCustomers()).find((x) => x.phone === "9876543210")!;
    await expect(deleteCustomer(c.id, "ravi", "keep-orders")).rejects.toThrow(/doesn’t match/);
    await expect(deleteCustomer(c.id, "", "keep-orders")).rejects.toThrow();
    expect((await listCustomers()).length).toBe(2);
    await deleteCustomer(c.id, "  RAVI   kumar ", "keep-orders");
    expect((await listCustomers()).length).toBe(1);
  });

  it("keep-orders removes personal details but keeps the orders, and the customer does not come back", async () => {
    const { a } = await seedOrders();
    const { listCustomers, deleteCustomer } = await import("@/lib/customers");
    const { listOrders, findOrderForTracking } = await import("@/lib/orders");
    const { listNotifications } = await import("@/lib/notifications");
    const c = (await listCustomers()).find((x) => x.phone === "9876543210")!;
    await deleteCustomer(c.id, "Ravi Kumar", "keep-orders");
    const orders = await listOrders();
    expect(orders).toHaveLength(3);
    const mine = orders.filter((o) => o.customer.name === "Deleted customer");
    expect(mine).toHaveLength(2);
    expect(mine[0].customer.phone).toBe("0000000000");
    expect(mine[0].address.line1).toBe("Removed");
    expect(await findOrderForTracking(a.id, "9876543210")).toBeNull();
    expect((await listNotifications()).filter((n) => n.to === "9876543210")).toHaveLength(0);
    // Re-reading the data (which backfills customers from old orders) must not recreate the deleted customer.
    const { readDb } = await import("@/lib/db");
    expect((await readDb()).customers.map((x) => x.phone)).not.toContain("0000000000");
    expect((await listCustomers()).map((x) => x.name)).toEqual(["Someone Else"]);
  });

  it("delete-orders removes the orders and puts back stock for unfinished ones", async () => {
    await seedOrders(); // 3 orders x 2 = 6 taken from 10
    const { listCustomers, deleteCustomer } = await import("@/lib/customers");
    const { listOrders } = await import("@/lib/orders");
    const { getAllProducts } = await import("@/lib/products");
    expect((await getAllProducts())[0].variants[0].stock).toBe(4);
    const c = (await listCustomers()).find((x) => x.phone === "9876543210")!;
    const r = await deleteCustomer(c.id, "Ravi Kumar", "delete-orders");
    expect(r.orders).toBe(2);
    expect(await listOrders()).toHaveLength(1);
    expect((await getAllProducts())[0].variants[0].stock).toBe(8);
  });

  it.skipIf(!PW)("deleting an order needs its number and restores stock once", async () => {
    const { a } = await seedOrders();
    const { deleteOrder, listOrders } = await import("@/lib/orders");
    const { getAllProducts } = await import("@/lib/products");
    await expect(deleteOrder(a.id, "SF-9999")).rejects.toThrow(/doesn’t match/);
    await deleteOrder(a.id, a.id.toLowerCase());
    expect((await listOrders()).some((o) => o.id === a.id)).toBe(false);
    expect((await getAllProducts())[0].variants[0].stock).toBe(6);
  });
});

describe("admin sessions", () => {
  it.skipIf(!PW)("a changed password replaces the built-in one and ends older sessions", async () => {
    const auth = await import("@/lib/auth");
    expect(await auth.verifyPassword(PW)).toBe(true);
    expect(await auth.verifyPassword("wrong")).toBe(false);
    expect(await auth.passwordSource()).toBe("built-in");
    const { readDb } = await import("@/lib/db");
    const v1 = (await readDb()).security.sessionVersion;
    await auth.setAdminPassword("a brand new passphrase 77");
    expect(await auth.verifyPassword("a brand new passphrase 77")).toBe(true);
    expect(await auth.verifyPassword(PW)).toBe(false);
    expect((await readDb()).security.sessionVersion).toBe(v1 + 1);
    expect(await auth.passwordSource()).toBe("changed");
  });
});

describe("search-engine data", () => {
  const s = resolveSettings({});
  const product = (over: Partial<Product> = {}): Product => ({
    id: "p1", slug: "tea", name: "Tea", brand: "Brand", flavour: "classic", tagline: "A tagline.", description: "Desc here, long enough.", flavourNote: "Note.", ingredients: "", ingredientsVerified: false,
    image: "/media/a.webp", imageAlt: "", images: [{ src: "/media/a.webp", alt: "" }], variants: [{ id: "v1", label: "250 g", pricePaise: null, stock: null }], available: true, published: true, bestSeller: false, recommended: false, sort: 1, createdAt: "", updatedAt: "", ...over,
  });
  it("publishes an offer only for packs that have a real price", () => {
    const none = productLd(product(), () => true) as { offers?: unknown[] };
    expect(none.offers).toBeUndefined();
    const some = productLd(product({ variants: [{ id: "v1", label: "250 g", pricePaise: 12500, stock: null }, { id: "v2", label: "500 g", pricePaise: null, stock: null }] }), () => true) as { offers: { price: string; priceCurrency: string }[] };
    expect(some.offers).toHaveLength(1);
    expect(some.offers[0].price).toBe("125.00");
    expect(some.offers[0].priceCurrency).toBe("INR");
  });
  it("leaves out empty fields and uses real contact data", () => {
    const o = organizationLd(s) as Record<string, unknown>;
    expect(o["@type"]).toBe("Organization");
    expect(o.sameAs).toBeUndefined(); // no social links configured, so none are invented
    expect(o.taxID).toBeUndefined();
    expect(String(o.telephone)).toMatch(/^\+91/);
    expect((o.address as Record<string, string>).postalCode).toBe("533341");
  });
  it("uses the owner's search title and description when given, and trims long text", () => {
    expect(productMeta(product({ seoTitle: "Best Tea", seoDescription: "Short." }))).toEqual({ title: "Best Tea", description: "Short." });
    expect(productMeta(product({ tagline: "x ".repeat(200) })).description.length).toBeLessThanOrEqual(160);
    expect(breadcrumbLd([{ name: "Home", path: "/" }]).itemListElement[0].position).toBe(1);
  });
  it("renames a product and redirects the old address", async () => {
    const { getAllProducts, saveProduct, getProductByOldSlug } = await import("@/lib/products");
    const first = (await getAllProducts())[0];
    const old = first.slug;
    await saveProduct(first.id, { name: first.name, slug: "new-address", brand: first.brand, flavour: first.flavour, tagline: "", description: "A fine tea blend.", flavourNote: "", ingredients: "", ingredientsVerified: false, images: [], available: true, published: true, bestSeller: false, recommended: false, sort: 1, variants: first.variants });
    expect((await getProductByOldSlug(old))?.slug).toBe("new-address");
    expect(await getProductByOldSlug("never-existed")).toBeNull();
  });
});
