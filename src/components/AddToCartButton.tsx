"use client";

import { useEffect, useState } from "react";
import { Check, ShoppingBag } from "lucide-react";
import { useCart } from "./CartProvider";

interface Props {
  productId: string;
  variantId: string;
  qty?: number;
  size?: "sm" | "md";
  fullWidth?: boolean;
  disabled?: boolean;
  onAdded?: () => void;
}

export function AddToCartButton({ productId, variantId, qty = 1, size = "md", fullWidth, disabled, onAdded }: Props) {
  const { add } = useCart();
  const [added, setAdded] = useState(false);

  useEffect(() => {
    if (!added) return;
    const t = setTimeout(() => setAdded(false), 2200);
    return () => clearTimeout(t);
  }, [added]);

  return (
    <>
      <button
        type="button"
        disabled={disabled}
        onClick={() => {
          add({ productId, variantId, qty });
          setAdded(true);
          onAdded?.();
        }}
        className={`btn ${added ? "btn-dark" : "btn-primary"} ${size === "sm" ? "btn-sm" : ""} ${fullWidth ? "w-full" : ""}`}
      >
        {added ? <Check aria-hidden size={18} /> : <ShoppingBag aria-hidden size={18} />}
        {added ? "Added to cart" : "Add to cart"}
      </button>
      <span className="sr-only" role="status" aria-live="polite">
        {added ? "Added to cart" : ""}
      </span>
    </>
  );
}
