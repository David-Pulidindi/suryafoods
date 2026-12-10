import type { Product } from "./types";
import { variantState } from "./catalog";
import { MAX_QTY_PER_LINE } from "./constants";

/**
 * Pure pricing logic. The ONLY place cart lines are turned into prices.
 * The browser sends product/variant ids and quantities; prices always come from the catalogue.
 */

export interface CartLineInput {
  productId: string;
  variantId: string;
  qty: number;
}

export interface PricedLine {
  productId: string;
  variantId: string;
  slug: string;
  name: string;
  variantLabel: string;
  image: string;
  imageAlt: string;
  unitPricePaise: number;
  qty: number;
  lineTotalPaise: number;
  /** Remaining stock when tracked, so the UI can cap the quantity stepper. */
  stock: number | null;
}

export type IssueCode = "not_found" | "unavailable" | "no_price" | "out_of_stock" | "insufficient_stock" | "too_many";

export interface LineIssue {
  productId: string;
  variantId: string;
  code: IssueCode;
  message: string;
  maxQty?: number;
}

export interface Quote {
  lines: PricedLine[];
  issues: LineIssue[];
  subtotalPaise: number;
  /** null = not decided yet. */
  deliveryPaise: number | null;
  totalPaise: number;
}

export interface DeliveryRule {
  flatChargePaise: number | null;
  freeAbovePaise: number | null;
}

const NO_RULE: DeliveryRule = { flatChargePaise: null, freeAbovePaise: null };

export function computeDelivery(subtotalPaise: number, rule: DeliveryRule = NO_RULE): number | null {
  const { flatChargePaise, freeAbovePaise } = rule;
  if (flatChargePaise === null) return null;
  if (freeAbovePaise !== null && subtotalPaise >= freeAbovePaise) return 0;
  return flatChargePaise;
}

export function priceLines(products: readonly Product[], input: CartLineInput[], delivery: DeliveryRule = NO_RULE): Quote {
  // Merge duplicate lines for the same product + variant.
  const merged = new Map<string, CartLineInput>();
  for (const l of input) {
    const key = `${l.productId}::${l.variantId}`;
    const prev = merged.get(key);
    merged.set(key, prev ? { ...prev, qty: prev.qty + l.qty } : { ...l });
  }

  const lines: PricedLine[] = [];
  const issues: LineIssue[] = [];

  for (const l of merged.values()) {
    const p = products.find((x) => x.id === l.productId && x.published);
    const v = p?.variants.find((x) => x.id === l.variantId);
    if (!p || !v) {
      issues.push({ productId: l.productId, variantId: l.variantId, code: "not_found", message: "This item is no longer sold." });
      continue;
    }
    const label = [p.name, v.label].filter(Boolean).join(" – ");
    const state = variantState(p, v);
    if (state === "unavailable") {
      issues.push({ productId: p.id, variantId: v.id, code: "unavailable", message: `${label} is currently unavailable.` });
      continue;
    }
    if (state === "no-price" || v.pricePaise === null) {
      issues.push({ productId: p.id, variantId: v.id, code: "no_price", message: `${label} can’t be ordered online yet. Please send us an enquiry.` });
      continue;
    }
    if (state === "out-of-stock") {
      issues.push({ productId: p.id, variantId: v.id, code: "out_of_stock", message: `${label} is out of stock.`, maxQty: 0 });
      continue;
    }
    if (l.qty > MAX_QTY_PER_LINE) {
      issues.push({ productId: p.id, variantId: v.id, code: "too_many", message: `You can order up to ${MAX_QTY_PER_LINE} of ${label} online. For more, please send a business enquiry.`, maxQty: MAX_QTY_PER_LINE });
      continue;
    }
    if (v.stock !== null && l.qty > v.stock) {
      issues.push({ productId: p.id, variantId: v.id, code: "insufficient_stock", message: `Only ${v.stock} of ${label} left.`, maxQty: v.stock });
      continue;
    }
    lines.push({
      productId: p.id,
      variantId: v.id,
      slug: p.slug,
      name: p.name,
      variantLabel: v.label,
      image: p.image,
      imageAlt: p.imageAlt,
      unitPricePaise: v.pricePaise,
      qty: l.qty,
      lineTotalPaise: v.pricePaise * l.qty,
      stock: v.stock,
    });
  }

  const subtotalPaise = lines.reduce((sum, l) => sum + l.lineTotalPaise, 0);
  const deliveryPaise = computeDelivery(subtotalPaise, delivery);
  return { lines, issues, subtotalPaise, deliveryPaise, totalPaise: subtotalPaise + (deliveryPaise ?? 0) };
}
