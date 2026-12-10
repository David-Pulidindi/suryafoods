"use client";

import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Loader2 } from "lucide-react";
import { INDIAN_STATES } from "@/content/states";
import { paymentMethods } from "@/lib/payment-methods";
import { formatINR } from "@/lib/format";
import { useCart } from "./CartProvider";
import { DeliveryRow } from "./CartView";
import { useQuote } from "./useQuote";

const KEY_STORE = "surya-checkout-key";

/** One idempotency key per checkout attempt, kept across refreshes, so a double-click or retry can't create two orders. */
function checkoutKey(): string {
  try {
    const existing = sessionStorage.getItem(KEY_STORE);
    if (existing) return existing;
    const fresh = crypto.randomUUID();
    sessionStorage.setItem(KEY_STORE, fresh);
    return fresh;
  } catch {
    return crypto.randomUUID();
  }
}

export function CheckoutForm() {
  const router = useRouter();
  const { lines, ready, clear } = useCart();
  const { quote, loading } = useQuote();
  const [submitting, setSubmitting] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");
  const submittingRef = useRef(false);

  if (!ready) {
    return (
      <p className="flex items-center gap-2 text-muted" role="status">
        <Loader2 aria-hidden className="animate-spin" size={18} /> Loading…
      </p>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="max-w-md py-6">
        <h2 className="t-h3">Your cart is empty</h2>
        <p className="mt-2 text-muted">Add a tea to your cart before checking out.</p>
        <Link href="/store" className="btn btn-primary mt-6">Browse the store</Link>
      </div>
    );
  }

  const blocked = !quote || quote.issues.length > 0 || quote.lines.length === 0;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (submittingRef.current || blocked) return;
    submittingRef.current = true;
    setSubmitting(true);
    setErrors({});
    setFormError("");

    const fd = Object.fromEntries(new FormData(e.currentTarget)) as Record<string, string>;
    try {
      const res = await fetch("/api/orders", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Idempotency-Key": checkoutKey() },
        body: JSON.stringify({ ...fd, lines }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.url) {
        try { sessionStorage.removeItem(KEY_STORE); } catch { /* ignore */ }
        clear();
        router.push(data.url);
        return;
      }
      if (data.fieldErrors) {
        setErrors(data.fieldErrors);
        setFormError(data.fieldErrors.lines ?? "Please fix the highlighted fields.");
        document.getElementById("checkout-form-error")?.focus();
      } else if (data.issues?.length) {
        setFormError(data.issues.map((i: { message: string }) => i.message).join(" ") + " Please review your cart.");
      } else {
        setFormError(data.error ?? "We couldn’t place your order. Please try again, or call us.");
      }
    } catch {
      setFormError("We couldn’t reach the server. Check your connection and try again. Your order has not been lost if it went through; we won’t create it twice.");
    }
    submittingRef.current = false;
    setSubmitting(false);
  }

  const err = (k: string) => errors[k] && <p id={`err-${k}`} className="error-text">{errors[k]}</p>;
  const inv = (k: string) => ({ "aria-invalid": errors[k] ? true : undefined, "aria-describedby": errors[k] ? `err-${k}` : undefined }) as const;

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-12 lg:grid-cols-[1fr_24rem] lg:gap-16">
      <div className="grid gap-12">
        <fieldset className="grid gap-5">
          <legend className="t-h3 mb-1">Your details</legend>
          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label htmlFor="name" className="label">Full name</label>
              <input id="name" name="name" autoComplete="name" required className="field" {...inv("name")} />
              {err("name")}
            </div>
            <div>
              <label htmlFor="phone" className="label">Mobile number</label>
              <input id="phone" name="phone" type="tel" inputMode="tel" autoComplete="tel" required placeholder="10-digit number" className="field" {...inv("phone")} />
              {err("phone")}
            </div>
          </div>
          <div>
            <label htmlFor="email" className="label">Email <span className="hint font-normal">(optional)</span></label>
            <input id="email" name="email" type="email" autoComplete="email" className="field" {...inv("email")} />
            {err("email")}
          </div>
        </fieldset>

        <fieldset className="grid gap-5">
          <legend className="t-h3 mb-1">Delivery address</legend>
          <div>
            <label htmlFor="line1" className="label">House no. and street</label>
            <input id="line1" name="line1" autoComplete="address-line1" required className="field" {...inv("line1")} />
            {err("line1")}
          </div>
          <div>
            <label htmlFor="line2" className="label">Area or landmark <span className="hint font-normal">(optional)</span></label>
            <input id="line2" name="line2" autoComplete="address-line2" className="field" />
          </div>
          <div className="grid gap-5 sm:grid-cols-3">
            <div>
              <label htmlFor="city" className="label">City or town</label>
              <input id="city" name="city" autoComplete="address-level2" required className="field" {...inv("city")} />
              {err("city")}
            </div>
            <div>
              <label htmlFor="state" className="label">State</label>
              <select id="state" name="state" autoComplete="address-level1" defaultValue="Andhra Pradesh" className="field">
                {INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}
              </select>
              {err("state")}
            </div>
            <div>
              <label htmlFor="pin" className="label">PIN code</label>
              <input id="pin" name="pin" inputMode="numeric" autoComplete="postal-code" maxLength={6} required className="field" {...inv("pin")} />
              {err("pin")}
            </div>
          </div>
          <div>
            <label htmlFor="notes" className="label">Notes for us <span className="hint font-normal">(optional)</span></label>
            <textarea id="notes" name="notes" maxLength={300} className="field" style={{ minHeight: "5rem" }} />
            {err("notes")}
          </div>
        </fieldset>

        <fieldset className="grid gap-3">
          <legend className="t-h3 mb-1">Payment</legend>
          {paymentMethods.map((m) => (
            <label key={m.id} className="flex cursor-pointer gap-3 rounded-md border-2 border-garden bg-leaf-tint p-4">
              <input type="radio" name="paymentMethod" value={m.id} defaultChecked className="mt-1.5 size-4 accent-[var(--color-garden)]" />
              <span>
                <span className="block font-bold">{m.label}</span>
                <span className="block text-muted">{m.help}</span>
              </span>
            </label>
          ))}
        </fieldset>

        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-line bg-paper p-4">
          <input type="checkbox" name="whatsappOptIn" className="mt-1.5 size-4 accent-[var(--color-garden)]" />
          <span>
            <span className="block font-semibold">Send me order updates on WhatsApp</span>
            <span className="hint block">We’ll message your mobile number when your order is confirmed, packed, shipped and delivered. Only about this order, and you can say stop at any time.</span>
          </span>
        </label>
      </div>

      <aside aria-label="Order summary" className="self-start rounded-2xl bg-mist p-6 lg:sticky lg:top-24">
        <h2 className="t-h3">Order summary</h2>
        <ul className="mt-4 divide-y divide-line">
          {(quote?.lines ?? []).map((l) => (
            <li key={`${l.productId}${l.variantId}`} className="flex items-center gap-3 py-3">
              <div className="relative size-14 shrink-0 rounded-2xl bg-paper">
                <Image src={l.image} alt="" fill sizes="56px" className="object-contain p-1" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="truncate font-semibold">{l.name}</p>
                <p className="text-sm text-muted">{[l.variantLabel, `Qty ${l.qty}`].filter(Boolean).join(" · ")}</p>
              </div>
              <p className="font-semibold tabular-nums">{formatINR(l.lineTotalPaise)}</p>
            </li>
          ))}
        </ul>
        {loading && !quote && <p className="text-muted">Loading prices…</p>}
        <dl className="mt-4 space-y-3 border-t border-line pt-4">
          <div className="flex justify-between gap-4">
            <dt>Subtotal</dt>
            <dd className="font-semibold tabular-nums">{quote ? formatINR(quote.subtotalPaise) : "…"}</dd>
          </div>
          {quote && <DeliveryRow deliveryPaise={quote.deliveryPaise} />}
          <div className="flex justify-between gap-4 border-t border-line pt-3 text-lg font-bold">
            <dt>Total</dt>
            <dd className="tabular-nums">{quote ? formatINR(quote.totalPaise) : "…"}</dd>
          </div>
        </dl>

        {quote && quote.issues.length > 0 && (
          <div role="alert" className="error-text mt-4">
            {quote.issues.map((i) => <p key={i.productId + i.variantId}>{i.message}</p>)}
            <Link href="/cart" className="mt-1 inline-block underline">Review your cart</Link>
          </div>
        )}
        <div id="checkout-form-error" tabIndex={-1} role="alert" className="outline-none">
          {formError && <p className="error-text mt-4">{formError}</p>}
        </div>

        <button type="submit" className="btn btn-primary mt-6 w-full" disabled={submitting || blocked}>
          {submitting && <Loader2 aria-hidden size={18} className="animate-spin" />}
          {submitting ? "Placing your order…" : "Place order"}
        </button>
        <p className="hint mt-3">This sends us your order request. No payment is taken on this website.</p>
      </aside>
    </form>
  );
}
