import type { Metadata } from "next";
import { TrackForm } from "@/components/TrackForm";

export const metadata: Metadata = {
  title: "Track your order",
  description: "Check the status of your Surya 3 Star Tea order with your order number and mobile number.",
  robots: { index: false, follow: true },
};

export default function TrackPage() {
  return (
    <div className="bg-paper">
      <div className="wrap py-12 md:py-16">
        <h1 className="t-h2">Track your order</h1>
        <p className="t-lead mt-3 max-w-prose">Enter the order number from your confirmation and the mobile number you gave when ordering.</p>
        <TrackForm />
      </div>
    </div>
  );
}
