import Link from "next/link";
import Image from "next/image";
import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getOrderForCustomer } from "@/lib/orders";
import { formatDate, formatINR } from "@/lib/format";
import { getSettings } from "@/lib/settings";
import { telHref, waLink } from "@/lib/phone";
import { Check, ExternalLink, MessageCircle, Phone, Printer } from "lucide-react";
import type { OrderStatus, PaymentStatus } from "@/lib/types";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Your order", robots: { index: false, follow: false } };

const STATUS_TEXT: Record<OrderStatus, string> = {
  new: "Received",
  confirmed: "Confirmed",
  packed: "Packed",
  shipped: "On its way",
  delivered: "Delivered",
  cancelled: "Cancelled",
};
const PAYMENT_TEXT: Record<PaymentStatus, string> = {
  pending: "Payment pending",
  partial: "Part paid",
  paid: "Paid",
  failed: "Payment failed",
  refunded: "Refunded",
};

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> };

export default async function OrderPage({ params, searchParams }: Props) {
  const { id } = await params;
  const { t } = await searchParams;
  // The order is only shown to someone holding the private link from checkout.
  const order = await getOrderForCustomer(id, t);
  if (!order) notFound();
  const { contact } = await getSettings();
  const steps = ["new", "confirmed", "packed", "shipped", "delivered"] as const;
  const stepIndex = order.status === "cancelled" ? -1 : steps.indexOf(order.status as (typeof steps)[number]);
  const at = (s: string) => order.history.find((h) => h.status === s)?.at;
  const sh = order.shipment;

  return (
    <div className="bg-paper">
      <div className="wrap max-w-4xl pb-24 pt-12 md:pt-16">
        <p className="font-semibold text-muted">Order reference</p>
        <h1 className="t-h2 mt-1">{order.id}</h1>
        <div className="mt-4 flex flex-wrap gap-3 text-sm font-bold">
          <span className="rounded-2xl bg-sun px-3 py-1.5 text-ink">{STATUS_TEXT[order.status]}</span>
          <span className="rounded-2xl bg-mist px-3 py-1.5">{PAYMENT_TEXT[order.paymentStatus]}</span>
        </div>
        <p className="mt-4 text-muted">Placed {formatDate(order.createdAt)}</p>

        {order.status === "cancelled" ? (
          <p role="note" className="mt-8 rounded-xl border-2 border-chai bg-chai-tint p-4 font-semibold text-chai-deep">This order was cancelled. If you have questions, please call {contact.phone}.</p>
        ) : (
          <ol aria-label="Order progress" className="mt-8 grid grid-cols-5 gap-2">
            {steps.map((s, i) => {
              const done = i <= stepIndex;
              const when = at(s);
              return (
                <li key={s} aria-current={i === stepIndex ? "step" : undefined} className="min-w-0">
                  <div className={`h-1.5 rounded-full ${done ? "bg-garden" : "bg-line"}`} />
                  <p className={`mt-2 flex items-center gap-1 text-[0.8rem] font-bold sm:text-sm ${done ? "text-garden-deep" : "text-muted"}`}>
                    {done && <Check aria-hidden size={14} className="shrink-0" />}
                    <span className="truncate">{STATUS_TEXT[s]}</span>
                  </p>
                  {when && <p className="hidden text-xs text-muted sm:block">{formatDate(when).replace(/, \d{4}/, "")}</p>}
                </li>
              );
            })}
          </ol>
        )}

        {sh && (
          <section aria-labelledby="ship-heading" className="mt-8 rounded-2xl bg-leaf-tint p-6">
            <h2 id="ship-heading" className="t-h3">Shipping details</h2>
            <dl className="mt-3 grid gap-x-8 gap-y-2 sm:grid-cols-3">
              {sh.courier && <div><dt className="text-sm text-muted">Courier</dt><dd className="font-semibold">{sh.courier}</dd></div>}
              {sh.trackingNumber && <div><dt className="text-sm text-muted">Tracking number</dt><dd className="font-semibold">{sh.trackingNumber}</dd></div>}
              {sh.expectedDate && <div><dt className="text-sm text-muted">Expected by</dt><dd className="font-semibold">{formatDate(sh.expectedDate + "T12:00:00+05:30").replace(/, \d+:\d+.*$/, "")}</dd></div>}
            </dl>
            {sh.trackingUrl && /^https?:\/\//i.test(sh.trackingUrl) && (
              <a href={sh.trackingUrl} target="_blank" rel="noopener noreferrer" className="btn btn-dark btn-sm mt-4">
                Track with courier <ExternalLink aria-hidden size={16} />
              </a>
            )}
          </section>
        )}

        {order.status === "new" && (
          <section aria-labelledby="next-heading" className="mt-10 rounded-2xl bg-leaf-tint p-6 md:p-8">
            <h2 id="next-heading" className="t-h3">What happens next</h2>
            <ol className="mt-4 list-decimal space-y-2 pl-5">
              <li>We call you on {order.customer.phone} to confirm your order.</li>
              <li>We confirm the delivery charge and how to pay.</li>
              <li>We pack your order and send it to your address.</li>
            </ol>
            <p className="mt-4 text-sm text-muted">Your order is a request until we confirm it. Keep this page’s link to check on it. Questions? Call {contact.phone}.</p>
          </section>
        )}

        <div className="mt-12 grid gap-12 md:grid-cols-[3fr_2fr]">
          <section aria-labelledby="items-heading">
            <h2 id="items-heading" className="t-h3">Items</h2>
            <ul className="mt-4 divide-y divide-line border-y border-line">
              {order.items.map((i) => (
                <li key={i.productId + i.variantId} className="flex items-center gap-4 py-4">
                  <div className="relative size-16 shrink-0 rounded-2xl bg-mist">
                    <Image src={i.image} alt="" fill sizes="64px" className="object-contain p-1.5" />
                  </div>
                  <div className="flex-1">
                    <p className="font-semibold">{i.name}</p>
                    <p className="text-sm text-muted">{[i.variantLabel, `${i.qty} × ${formatINR(i.unitPricePaise)}`].filter(Boolean).join(" · ")}</p>
                  </div>
                  <p className="font-semibold tabular-nums">{formatINR(i.unitPricePaise * i.qty)}</p>
                </li>
              ))}
            </ul>
            <dl className="mt-4 space-y-2">
              <div className="flex justify-between"><dt>Subtotal</dt><dd className="tabular-nums">{formatINR(order.subtotalPaise)}</dd></div>
              <div className="flex justify-between">
                <dt>Delivery</dt>
                <dd>{order.deliveryPaise === null ? "To be confirmed" : order.deliveryPaise === 0 ? "Free" : formatINR(order.deliveryPaise)}</dd>
              </div>
              <div className="flex justify-between border-t border-line pt-2 text-lg font-bold"><dt>Total</dt><dd className="tabular-nums">{formatINR(order.totalPaise)}</dd></div>
            </dl>
            {order.deliveryPaise === null && <p className="hint mt-2">The delivery charge will be added when we confirm your order.</p>}
          </section>

          <section aria-labelledby="delivery-heading">
            <h2 id="delivery-heading" className="t-h3">Delivery</h2>
            <address className="mt-4 not-italic">
              <p className="font-semibold">{order.customer.name}</p>
              <p>{order.address.line1}</p>
              {order.address.line2 && <p>{order.address.line2}</p>}
              <p>{order.address.city}, {order.address.state} {order.address.pin}</p>
              <p className="mt-2 text-muted">{order.customer.phone}</p>
              {order.customer.email && <p className="text-muted">{order.customer.email}</p>}
            </address>
          </section>
        </div>

        <div className="mt-12 flex flex-wrap gap-3">
          <Link href="/store" className="btn btn-outline">Continue shopping</Link>
          <a href={`/invoice/${order.id}?t=${t}`} target="_blank" rel="noopener" className="btn btn-outline"><Printer aria-hidden size={16} /> Invoice</a>
          <a href={telHref(contact.phone)} className="btn btn-outline"><Phone aria-hidden size={16} /> Call us</a>
          {contact.whatsapp && (
            <a href={waLink(contact.whatsapp, `Hi, about my order ${order.id}`)} target="_blank" rel="noopener noreferrer" className="btn btn-outline"><MessageCircle aria-hidden size={16} /> WhatsApp us</a>
          )}
        </div>
      </div>
    </div>
  );
}
