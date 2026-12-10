"use client";

import Link from "next/link";
import { useState } from "react";
import { Minus, Plus } from "lucide-react";
import type { Product } from "@/lib/types";
import { formatINR } from "@/lib/format";
import { stateLabel, variantState } from "@/lib/catalog";
import { MAX_QTY_PER_LINE } from "@/lib/constants";
import { AddToCartButton } from "./AddToCartButton";

export function QuantityStepper({ value, onChange, max = MAX_QTY_PER_LINE, label = "Quantity" }: { value: number; onChange: (n: number) => void; max?: number; label?: string }) {
  const cap = Math.max(1, Math.min(max, MAX_QTY_PER_LINE));
  return (
    <div role="group" aria-label={label} className="inline-flex items-center rounded-md border-[1.5px] border-[#b9c7bf] bg-paper">
      <button type="button" aria-label="Decrease quantity" disabled={value <= 1} onClick={() => onChange(value - 1)} className="grid size-11 place-items-center rounded-l-md hover:bg-mist disabled:opacity-40">
        <Minus aria-hidden size={18} />
      </button>
      <span aria-live="polite" className="min-w-10 text-center font-bold tabular-nums">
        {value}
      </span>
      <button type="button" aria-label="Increase quantity" disabled={value >= cap} onClick={() => onChange(value + 1)} className="grid size-11 place-items-center rounded-r-md hover:bg-mist disabled:opacity-40">
        <Plus aria-hidden size={18} />
      </button>
    </div>
  );
}

export function ProductPurchase({ product }: { product: Product }) {
  const firstOrderable = product.variants.find((v) => variantState(product, v) === "orderable");
  const [variantId, setVariantId] = useState((firstOrderable ?? product.variants[0]).id);
  const [qty, setQty] = useState(1);

  const variant = product.variants.find((v) => v.id === variantId) ?? product.variants[0];
  const state = variantState(product, variant);
  const maxQty = variant.stock === null ? MAX_QTY_PER_LINE : Math.max(1, variant.stock);
  const multi = product.variants.length > 1;

  return (
    <div>
      {multi && (
        <fieldset className="mb-6">
          <legend className="label">Size</legend>
          <div className="flex flex-wrap gap-2.5">
            {product.variants.map((v) => {
              const selected = v.id === variantId;
              const st = variantState(product, v);
              return (
                <label
                  key={v.id}
                  className={`cursor-pointer rounded-md border-2 px-4 py-2.5 transition-colors has-[:focus-visible]:outline has-[:focus-visible]:outline-[3px] has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-garden ${
                    selected ? "border-garden bg-garden text-white" : "border-line bg-paper hover:border-garden"
                  }`}
                >
                  <input type="radio" name="variant" value={v.id} checked={selected} onChange={() => { setVariantId(v.id); setQty(1); }} className="sr-only" />
                  <span className="block font-bold">{v.label || "Standard pack"}</span>
                  <span className={`block text-sm ${selected ? "text-white/85" : "text-muted"}`}>
                    {v.pricePaise !== null ? formatINR(v.pricePaise) : "Price on request"}
                    {st === "out-of-stock" ? " · out of stock" : ""}
                  </span>
                </label>
              );
            })}
          </div>
        </fieldset>
      )}

      <p className="t-h3 text-garden-deep">
        {variant.pricePaise !== null ? formatINR(variant.pricePaise) : <span className="font-sans text-lg font-semibold text-muted">Price on request</span>}
      </p>
      <p className={`mt-1 text-sm font-semibold ${state === "orderable" ? "text-leaf" : "text-muted"}`}>
        {stateLabel(state)}
        {state === "orderable" && variant.stock !== null && variant.stock <= 5 ? ` — only ${variant.stock} left` : ""}
      </p>

      {state === "orderable" ? (
        <div className="mt-6 flex flex-wrap items-center gap-4">
          <QuantityStepper value={Math.min(qty, maxQty)} onChange={setQty} max={maxQty} />
          <AddToCartButton productId={product.id} variantId={variant.id} qty={Math.min(qty, maxQty)} />
          <Link href="/cart" className="font-semibold text-garden underline underline-offset-4">
            View cart
          </Link>
        </div>
      ) : (
        <div className="mt-6">
          {state === "no-price" && (
            <p className="mb-4 max-w-prose text-muted">This tea isn’t priced for online ordering yet. Send us an enquiry and we’ll get back to you with the price.</p>
          )}
          <Link href={`/contact?type=product&product=${product.slug}`} className="btn btn-dark">
            {state === "no-price" ? "Ask for price" : "Ask about availability"}
          </Link>
        </div>
      )}
    </div>
  );
}
