import type { Metadata } from "next";
import { CheckoutForm } from "@/components/CheckoutForm";
import { getSettings } from "@/lib/settings";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage() {
  const { delivery } = await getSettings();
  return (
    <div className="bg-paper">
      <div className="wrap pb-24 pt-12 md:pt-16">
        <h1 className="t-h2">Checkout</h1>
        {delivery.note && <p className="mt-3 max-w-prose text-muted">{delivery.note}</p>}
        <div className="mt-10">
          <CheckoutForm />
        </div>
      </div>
    </div>
  );
}
