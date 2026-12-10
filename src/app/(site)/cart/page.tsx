import type { Metadata } from "next";
import { CartView } from "@/components/CartView";

export const metadata: Metadata = { title: "Your cart", robots: { index: false } };

export default function CartPage() {
  return (
    <div className="bg-paper">
      <div className="wrap pb-24 pt-12 md:pt-16">
        <h1 className="t-h2 mb-10">Your cart</h1>
        <CartView />
      </div>
    </div>
  );
}
