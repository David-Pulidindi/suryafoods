"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { MAX_QTY_PER_LINE } from "@/lib/constants";

/**
 * The cart only remembers WHAT was chosen (product, pack, quantity), never prices.
 * Prices are always looked up on the server (see /api/quote and /api/orders).
 * It is saved in the browser so an accidental refresh or navigation doesn't empty it.
 */

export interface CartLine {
  productId: string;
  variantId: string;
  qty: number;
}

interface CartContextValue {
  lines: CartLine[];
  count: number;
  ready: boolean;
  add: (line: CartLine) => void;
  setQty: (productId: string, variantId: string, qty: number) => void;
  remove: (productId: string, variantId: string) => void;
  clear: () => void;
}

const KEY = "surya-cart-v1";
const CartContext = createContext<CartContextValue | null>(null);

function read(): CartLine[] {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((l) => l && typeof l.productId === "string" && typeof l.variantId === "string" && Number.isInteger(l.qty) && l.qty > 0)
      .map((l) => ({ productId: l.productId, variantId: l.variantId, qty: Math.min(l.qty, MAX_QTY_PER_LINE) }));
  } catch {
    return [];
  }
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [lines, setLines] = useState<CartLine[]>([]);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    setLines(read());
    setReady(true);
    const onStorage = (e: StorageEvent) => {
      if (e.key === KEY) setLines(read());
    };
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);

  const commit = useCallback((next: CartLine[]) => {
    setLines(next);
    try {
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* storage unavailable (private mode): the cart still works for this visit */
    }
  }, []);

  const add = useCallback(
    (line: CartLine) => {
      const current = read();
      const i = current.findIndex((l) => l.productId === line.productId && l.variantId === line.variantId);
      if (i >= 0) current[i] = { ...current[i], qty: Math.min(current[i].qty + line.qty, MAX_QTY_PER_LINE) };
      else current.push({ ...line, qty: Math.min(line.qty, MAX_QTY_PER_LINE) });
      commit(current);
    },
    [commit],
  );

  const setQty = useCallback(
    (productId: string, variantId: string, qty: number) => {
      const q = Math.max(1, Math.min(Math.floor(qty) || 1, MAX_QTY_PER_LINE));
      commit(read().map((l) => (l.productId === productId && l.variantId === variantId ? { ...l, qty: q } : l)));
    },
    [commit],
  );

  const remove = useCallback(
    (productId: string, variantId: string) => commit(read().filter((l) => !(l.productId === productId && l.variantId === variantId))),
    [commit],
  );

  const clear = useCallback(() => commit([]), [commit]);

  const value = useMemo<CartContextValue>(
    () => ({ lines, count: lines.reduce((n, l) => n + l.qty, 0), ready, add, setQty, remove, clear }),
    [lines, ready, add, setQty, remove, clear],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside <CartProvider>");
  return ctx;
}
