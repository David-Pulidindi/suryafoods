"use client";

import Image from "next/image";
import Link from "next/link";
import { Loader2, ShoppingBag, Trash2 } from "lucide-react";
import { formatINR } from "@/lib/format";
import { useCart } from "./CartProvider";
import { QuantityStepper } from "./ProductPurchase";
import { useQuote } from "./useQuote";

export function DeliveryRow({ deliveryPaise }: { deliveryPaise: number | null }) {
  return (
    <div className="flex justify-between gap-4">
      <dt>Delivery</dt>
      <dd className="text-right">{deliveryPaise === null ? "Confirmed when we call you" : deliveryPaise === 0 ? "Free" : formatINR(deliveryPaise)}</dd>
    </div>
  );
}

export function CartView() {
  const { lines, ready, setQty, remove } = useCart();
  const { quote, loading, error } = useQuote();

  if (!ready) {
    return (
      <p className="flex items-center gap-2 text-muted" role="status">
        <Loader2 aria-hidden className="animate-spin" size={18} /> Loading your cart…
      </p>
    );
  }

  if (lines.length === 0) {
    return (
      <div className="max-w-md py-6">
        <ShoppingBag aria-hidden size={40} className="text-garden" strokeWidth={1.5} />
        <h2 className="t-h3 mt-4">Your cart is empty</h2>
        <p className="mt-2 text-muted">Pick a tea you like and it will wait for you here.</p>
        <Link href="/store" className="btn btn-primary mt-6">
          Browse the store
        </Link>
      </div>
    );
  }

  const issueFor = (productId: string, variantId: string) => quote?.issues.find((i) => i.productId === productId && i.variantId === variantId);
  const hasIssues = (quote?.issues.length ?? 0) > 0;
  const priced = new Map((quote?.lines ?? []).map((l) => [`${l.productId}::${l.variantId}`, l]));

  return (
    <div className="grid gap-12 lg:grid-cols-[1fr_22rem] lg:gap-16">
      <div>
        {error && (
          <p role="alert" className="mb-6 rounded-md border-2 border-chai bg-chai-tint p-4 font-semibold text-chai-deep">
            {error}
          </p>
        )}
        <ul className="divide-y divide-line border-y border-line">
          {lines.map((l) => {
            const key = `${l.productId}::${l.variantId}`;
            const row = priced.get(key);
            const issue = issueFor(l.productId, l.variantId);
            return (
              <li key={key} className="grid grid-cols-[5.5rem_1fr] gap-x-4 gap-y-3 py-5 sm:grid-cols-[6.5rem_1fr_auto]">
                <div className="relative aspect-square rounded-2xl bg-mist">
                  {row && <Image src={row.image} alt={row.imageAlt} fill sizes="104px" className="object-contain p-2" />}
                </div>
                <div>
                  {row ? (
                    <>
                      <Link href={`/store/${row.slug}`} className="font-display text-lg no-underline hover:underline">
                        {row.name}
                      </Link>
                      {row.variantLabel && <p className="text-sm text-muted">{row.variantLabel}</p>}
                      <p className="mt-1 text-sm font-semibold">{formatINR(row.unitPricePaise)} each</p>
                    </>
                  ) : (
                    <p className="font-semibold text-muted">{loading ? "Checking price…" : "Item unavailable"}</p>
                  )}
                  {issue && (
                    <p role="alert" className="error-text">
                      {issue.message}
                    </p>
                  )}
                  <div className="mt-3 flex flex-wrap items-center gap-4">
                    {row && <QuantityStepper value={l.qty} onChange={(n) => setQty(l.productId, l.variantId, n)} max={row.stock ?? undefined} label={`Quantity for ${row.name}`} />}
                    <button type="button" onClick={() => remove(l.productId, l.variantId)} className="inline-flex items-center gap-1.5 font-semibold text-chai-deep hover:underline">
                      <Trash2 aria-hidden size={16} /> Remove
                    </button>
                    {issue?.maxQty && issue.maxQty > 0 && (
                      <button type="button" onClick={() => setQty(l.productId, l.variantId, issue.maxQty as number)} className="font-semibold text-garden underline underline-offset-4">
                        Change to {issue.maxQty}
                      </button>
                    )}
                  </div>
                </div>
                <p className="col-span-2 text-right font-bold sm:col-span-1">{row ? formatINR(row.lineTotalPaise) : ""}</p>
              </li>
            );
          })}
        </ul>
        <Link href="/store" className="mt-6 inline-block font-semibold text-garden underline underline-offset-4">
          Continue shopping
        </Link>
      </div>

      <aside aria-label="Order summary" className="self-start rounded-2xl bg-mist p-6">
        <h2 className="t-h3">Order summary</h2>
        <dl className="mt-5 space-y-3">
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
        {quote && quote.deliveryPaise === null && <p className="hint mt-3">The delivery charge is confirmed when we call you to confirm your order.</p>}
        {hasIssues ? (
          <>
            <p className="error-text mt-4">Fix or remove the items marked above to continue.</p>
            <span className="btn btn-primary mt-3 w-full" aria-disabled="true">
              Proceed to checkout
            </span>
          </>
        ) : (
          <Link href="/checkout" aria-disabled={!quote} className="btn btn-primary mt-6 w-full">
            Proceed to checkout
          </Link>
        )}
      </aside>
    </div>
  );
}
