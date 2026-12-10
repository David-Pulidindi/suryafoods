import "server-only";
import { randomBytes } from "node:crypto";
import { mutate, readDbShared } from "./db";
import { slugify } from "./format";
import type { Product, Variant } from "./types";
import type { ProductInput } from "./validation";

export class ProductError extends Error {
  constructor(
    message: string,
    public field?: string,
  ) {
    super(message);
  }
}

export const PLACEHOLDER_IMAGE = "/images/placeholder-tea.svg";

const bySort = (a: Product, b: Product) => a.sort - b.sort || a.name.localeCompare(b.name);

export async function getAllProducts(): Promise<Product[]> {
  return (await readDbShared()).products.slice().sort(bySort);
}

/**
 * What the public website may see. The shop's own cost price is removed here, so it can
 * never end up in a page, a script payload or a search-engine feed.
 */
export function forPublic(p: Product): Product {
  return { ...p, variants: p.variants.map(({ costPaise: _cost, ...v }) => v) };
}

export async function getPublishedProducts(): Promise<Product[]> {
  return (await getAllProducts()).filter((p) => p.published).map(forPublic);
}

export async function getProductBySlug(slug: string): Promise<Product | null> {
  return (await getPublishedProducts()).find((p) => p.slug === slug) ?? null;
}

/** If an old web address is requested, the product that now owns it (so the old link can redirect). */
export async function getProductByOldSlug(slug: string): Promise<Product | null> {
  return (await getPublishedProducts()).find((p) => p.oldSlugs?.includes(slug)) ?? null;
}

export async function getProductById(id: string): Promise<Product | null> {
  return (await readDbShared()).products.find((p) => p.id === id) ?? null;
}

/** Create (id = null) or update a product. The first image becomes the main image. */
export async function saveProduct(id: string | null, input: ProductInput): Promise<Product> {
  return mutate((db) => {
    const slug = input.slug || slugify(input.name);
    if (!slug) throw new ProductError("Enter a product name or web address.", "slug");
    if (db.products.some((p) => p.slug === slug && p.id !== id)) {
      throw new ProductError("Another product already uses this web address.", "slug");
    }

    const ids = new Set<string>();
    const variants: Variant[] = input.variants.map((v) => {
      let vid = v.id;
      while (ids.has(vid)) vid = "v_" + randomBytes(3).toString("hex");
      ids.add(vid);
      return { id: vid, label: v.label, pricePaise: v.pricePaise, stock: v.stock, costPaise: v.costPaise ?? null };
    });

    const images = input.images.length > 0 ? input.images : [{ src: PLACEHOLDER_IMAGE, alt: input.name }];
    const images2 = images.map((im) => ({ src: im.src, alt: im.alt || input.name }));
    const now = new Date().toISOString();
    const fields = {
      slug,
      name: input.name,
      brand: input.brand,
      flavour: input.flavour,
      tagline: input.tagline,
      description: input.description,
      flavourNote: input.flavourNote,
      ingredients: input.ingredients,
      ingredientsVerified: input.ingredientsVerified,
      images: images2,
      image: images2[0].src,
      imageAlt: images2[0].alt,
      available: input.available,
      published: input.published,
      bestSeller: input.bestSeller,
      recommended: input.recommended,
      sort: input.sort,
      seoTitle: input.seoTitle || undefined,
      seoDescription: input.seoDescription || undefined,
      hsn: input.hsn || undefined,
      gstRateBp: input.gstRateBp ?? null,
      variants,
      updatedAt: now,
    };

    if (id === null) {
      const product: Product = { id: "p_" + randomBytes(5).toString("hex"), createdAt: now, ...fields };
      db.products.push(product);
      return product;
    }
    const existing = db.products.find((p) => p.id === id);
    if (!existing) throw new ProductError("This product no longer exists.");
    const oldSlugs = new Set(existing.oldSlugs ?? []);
    if (existing.slug !== slug) oldSlugs.add(existing.slug);
    oldSlugs.delete(slug);
    Object.assign(existing, fields, { oldSlugs: [...oldSlugs].slice(-10) });
    return existing;
  });
}

export type ProductFlag = "bestSeller" | "recommended" | "published" | "available";

export async function toggleProductFlag(id: string, flag: ProductFlag): Promise<Product> {
  return mutate((db) => {
    const p = db.products.find((x) => x.id === id);
    if (!p) throw new ProductError("This product no longer exists.");
    p[flag] = !p[flag];
    p.updatedAt = new Date().toISOString();
    return p;
  });
}

/** Quick price and stock edits from the Inventory page. */
export async function updateInventory(
  rows: { productId: string; variantId: string; pricePaise: number | null; stock: number | null }[],
): Promise<number> {
  return mutate((db) => {
    let changed = 0;
    const now = new Date().toISOString();
    for (const r of rows) {
      const p = db.products.find((x) => x.id === r.productId);
      const v = p?.variants.find((x) => x.id === r.variantId);
      if (!p || !v) continue;
      if (v.pricePaise !== r.pricePaise || v.stock !== r.stock) {
        v.pricePaise = r.pricePaise;
        v.stock = r.stock;
        p.updatedAt = now;
        changed++;
      }
    }
    return changed;
  });
}

export async function deleteProduct(id: string): Promise<void> {
  await mutate((db) => {
    const i = db.products.findIndex((p) => p.id === id);
    if (i < 0) throw new ProductError("This product no longer exists.");
    db.products.splice(i, 1); // past orders keep their own copy of name and price
  });
}
