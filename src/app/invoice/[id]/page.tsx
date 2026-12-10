import { notFound } from "next/navigation";
import type { Metadata } from "next";
import { getOrderForCustomer } from "@/lib/orders";
import { getSettings } from "@/lib/settings";
import { InvoiceView } from "@/components/InvoiceView";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Invoice", robots: { index: false, follow: false } };

/** Customer copy of the invoice. Needs the private link from the order page. */
export default async function CustomerInvoice({ params, searchParams }: { params: Promise<{ id: string }>; searchParams: Promise<{ t?: string }> }) {
  const { id } = await params;
  const { t } = await searchParams;
  const order = await getOrderForCustomer(id, t);
  if (!order) notFound();
  return <InvoiceView order={order} settings={await getSettings()} />;
}
