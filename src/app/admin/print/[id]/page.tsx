import { notFound } from "next/navigation";
import { requirePermission } from "@/lib/auth";
import { getOrder } from "@/lib/orders";
import { getSettings } from "@/lib/settings";
import { InvoiceView } from "@/components/InvoiceView";

export const dynamic = "force-dynamic";
export const metadata = { title: "Invoice" };

export default async function PrintOrder({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("sales");
  const { id } = await params;
  const [order, settings] = await Promise.all([getOrder(id), getSettings()]);
  if (!order) notFound();
  return <InvoiceView order={order} settings={settings} />;
}
