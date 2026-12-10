import { requirePermission } from "@/lib/auth";
import Image from "next/image";
import Link from "next/link";
import { getAllProducts } from "@/lib/products";
import { ActionForm } from "@/components/admin/ActionForm";
import { saveInventoryAction } from "../../actions";

export const metadata = { title: "Price & stock" };

export default async function InventoryPage() {
  await requirePermission("catalog");
  const products = await getAllProducts();
  const rows = products.flatMap((p) => p.variants.map((v) => ({ p, v })));
  return (
    <div className="max-w-5xl">
      <h1 className="t-h2">Price &amp; stock</h1>
      <p className="mt-2 max-w-prose text-muted">
        Change every price and stock count in one place. Leave a price blank if it isn’t confirmed (customers can’t order it). Leave stock blank if you don’t count that pack.
      </p>
      <div className="mt-8">
        <ActionForm action={saveInventoryAction} submitLabel="Save all">
          <div className="overflow-x-auto rounded-2xl bg-paper">
            <table className="w-full min-w-[40rem] text-left">
              <thead>
                <tr className="border-b border-line text-sm text-muted">
                  <th className="p-3 font-semibold">Product</th>
                  <th className="p-3 font-semibold">Pack</th>
                  <th className="p-3 font-semibold">Price (₹)</th>
                  <th className="p-3 font-semibold">Stock</th>
                </tr>
              </thead>
              <tbody>
                {rows.map(({ p, v }, i) => (
                  <tr key={p.id + v.id} className="border-b border-line align-middle">
                    <td className="p-3">
                      <input type="hidden" name="productId" value={p.id} />
                      <input type="hidden" name="variantId" value={v.id} />
                      <div className="flex items-center gap-3">
                        <div className="relative size-12 shrink-0 rounded-lg bg-mist"><Image src={p.image} alt="" fill sizes="48px" className="object-contain p-1" /></div>
                        <Link href={`/admin/products/${p.id}`} className="font-semibold no-underline hover:underline">{p.name}</Link>
                      </div>
                    </td>
                    <td className="p-3 text-muted">{v.label || "Single pack"}</td>
                    <td className="p-3">
                      <label className="sr-only" htmlFor={`price-${i}`}>Price for {p.name} {v.label}</label>
                      <input id={`price-${i}`} name="price" defaultValue={v.pricePaise === null ? "" : String(v.pricePaise / 100)} inputMode="decimal" placeholder="Not set" className="field w-32" />
                    </td>
                    <td className="p-3">
                      <label className="sr-only" htmlFor={`stock-${i}`}>Stock for {p.name} {v.label}</label>
                      <input id={`stock-${i}`} name="stock" defaultValue={v.stock === null ? "" : String(v.stock)} inputMode="numeric" placeholder="Not counted" className="field w-32" />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </ActionForm>
      </div>
    </div>
  );
}
