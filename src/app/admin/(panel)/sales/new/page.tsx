import Link from "next/link";
import { requirePermission } from "@/lib/auth";
import { getAllProducts } from "@/lib/products";
import { listCustomers } from "@/lib/customers";
import { getSettings } from "@/lib/settings";
import { taxInfo } from "@/lib/invoices";
import { stateName } from "@/lib/gst-states";
import { SaleForm, type SaleProduct } from "@/components/admin/SaleForm";

export const metadata = { title: "New sale" };

export default async function NewSalePage({ searchParams }: { searchParams: Promise<{ customer?: string }> }) {
  await requirePermission("sales");
  const { customer } = await searchParams;
  const [products, customers, settings] = await Promise.all([getAllProducts(), listCustomers(), getSettings()]);
  const b = settings.billing;
  const items: SaleProduct[] = products.map((p) => {
    const t = taxInfo({ settings }, p);
    return { id: p.id, name: p.name, variants: p.variants.map((v) => ({ id: v.id, label: v.label, pricePaise: v.pricePaise, stock: v.stock, hsn: t.hsn, rateBp: t.gstRateBp })) };
  });
  return (
    <div className="max-w-6xl">
      <Link href="/admin/orders" className="text-sm font-semibold text-garden underline underline-offset-4">All orders</Link>
      <h1 className="t-h2 mt-3">New sale</h1>
      <p className="mb-6 mt-2 max-w-prose text-muted">For sales at the counter, over the phone or to traders. It saves the customer, takes stock off, records any payment and makes the invoice in one go.</p>
      <SaleForm
        products={items}
        customers={customers.map((c) => ({ id: c.id, name: c.name, phone: c.phone, company: c.company, gstin: c.gstin, state: c.addresses[0]?.state, duePaise: c.duePaise }))}
        settings={{ gstEnabled: b.gstEnabled, stateCode: b.stateCode, stateName: stateName(b.stateCode) || "Andhra Pradesh", pricesIncludeGst: b.pricesIncludeGst, roundOff: b.roundOff, deliveryTaxable: b.deliveryTaxable }}
        initialCustomerId={customer}
      />
    </div>
  );
}
