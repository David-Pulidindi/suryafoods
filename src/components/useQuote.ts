"use client";

import { useEffect, useState } from "react";
import type { Quote } from "@/lib/pricing";
import { useCart } from "./CartProvider";

/** Asks the server to price the current cart. The browser never calculates prices itself. */
export function useQuote() {
  const { lines, ready } = useCart();
  const [quote, setQuote] = useState<Quote | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const key = JSON.stringify(lines);

  useEffect(() => {
    if (!ready) return;
    if (lines.length === 0) {
      setQuote(null);
      setLoading(false);
      return;
    }
    const ctrl = new AbortController();
    setLoading(true);
    setError("");
    fetch("/api/quote", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lines }),
      signal: ctrl.signal,
    })
      .then(async (res) => {
        const data = await res.json();
        if (!res.ok) throw new Error(data.error ?? "Couldn’t load your cart prices.");
        setQuote(data as Quote);
      })
      .catch((e) => {
        if (e.name !== "AbortError") setError(e.message || "Couldn’t load your cart prices.");
      })
      .finally(() => {
        if (!ctrl.signal.aborted) setLoading(false);
      });
    return () => ctrl.abort();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, ready]);

  return { quote, loading, error, ready };
}
