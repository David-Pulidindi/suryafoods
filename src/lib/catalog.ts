import type { Flavour, Product, Variant } from "./types";
import { formatINR } from "./format";

/** Client-safe helpers about products. No server-only imports here. */

export const FLAVOURS: Record<Flavour, { label: string; blurb: string; dot: string; tone: "chai" | "leaf" | "sun" }> = {
  classic: { label: "Classic", blurb: "Straight tea flavour, with nothing added.", dot: "bg-chai", tone: "chai" },
  cardamom: { label: "Cardamom (Elaichi)", blurb: "Tea with natural cardamom for a fragrant cup.", dot: "bg-cardamom", tone: "leaf" },
  masala: { label: "Masala", blurb: "Tea with warming spices.", dot: "bg-sun", tone: "sun" },
  ginger: { label: "Ginger", blurb: "Tea with a ginger kick.", dot: "bg-sun", tone: "sun" },
};

export const toneOf = (p: Pick<Product, "flavour">): "chai" | "leaf" | "sun" => FLAVOURS[p.flavour]?.tone ?? "chai";
export const panelClass = (p: Pick<Product, "flavour">) => `panel-${toneOf(p)}`;

export type VariantState = "orderable" | "no-price" | "out-of-stock" | "unavailable";

export function variantState(p: Product, v: Variant): VariantState {
  if (!p.available) return "unavailable";
  if (v.stock !== null && v.stock <= 0) return "out-of-stock";
  if (v.pricePaise === null) return "no-price";
  return "orderable";
}

export function stateLabel(state: VariantState): string {
  switch (state) {
    case "orderable":
      return "In stock";
    case "no-price":
      return "Price on request";
    case "out-of-stock":
      return "Out of stock";
    case "unavailable":
      return "Currently unavailable";
  }
}

export function pricedVariants(p: Product): Variant[] {
  return p.variants.filter((v) => v.pricePaise !== null);
}

/** "₹120", "From ₹120" or null when no price is confirmed yet. */
export function priceLabel(p: Product): string | null {
  const prices = pricedVariants(p).map((v) => v.pricePaise as number);
  if (prices.length === 0) return null;
  const min = Math.min(...prices);
  const max = Math.max(...prices);
  return min === max && prices.length === p.variants.length ? formatINR(min) : `From ${formatINR(min)}`;
}

export function minPrice(p: Product): number | null {
  const prices = pricedVariants(p).map((v) => v.pricePaise as number);
  return prices.length ? Math.min(...prices) : null;
}

/** Can anything about this product be bought online right now? */
export function canOrder(p: Product): boolean {
  return p.variants.some((v) => variantState(p, v) === "orderable");
}

export function productStatus(p: Product): { label: string; kind: "ok" | "info" | "warn" } {
  if (!p.available) return { label: "Currently unavailable", kind: "warn" };
  if (canOrder(p)) return { label: "In stock", kind: "ok" };
  if (p.variants.every((v) => v.stock !== null && v.stock <= 0)) return { label: "Out of stock", kind: "warn" };
  return { label: "Price on request", kind: "info" };
}
