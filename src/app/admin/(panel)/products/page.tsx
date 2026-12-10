import { requirePermission } from "@/lib/auth";
import Image from "next/image";
import Link from "next/link";
import { Plus } from "lucide-react";
import { getAllProducts } from "@/lib/products";
import { FLAVOURS, priceLabel } from "@/lib/catalog";
import { toggleFlagAction } from "../../actions";

export const metadata = { title: "Products" };

function Toggle({ id, flag, on, label }: { id: string; flag: string; on: boolean; label: string }) {
  return (
    <form action={toggleFlagAction}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="flag" value={flag} />
      <button type="submit" aria-pressed={on} className={`min-h-9 rounded-md border-2 px-3 text-sm font-bold transition-colors ${on ? "border-garden bg-garden text-white" : "border-line bg-paper text-muted hover:border-garden"}`}>
        {label}
      </button>
    </form>
  );
}

export default async function AdminProducts() {
  await requirePermission("catalog");
  const products = await getAllProducts();
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="t-h2">Products</h1>
        <Link href="/admin/products/new" className="btn btn-primary"><Plus aria-hidden size={18} /> Add product</Link>
      </div>
      <p className="mt-2 text-muted">Switch a product on or off with one click, or open it to change its pictures, price, stock, flavour and ingredients.</p>

      <ul className="mt-8 divide-y divide-line border-y border-line bg-paper">
        {products.map((p) => (
          <li key={p.id} className="grid gap-4 p-4 md:grid-cols-[5rem_1fr_auto] md:items-center">
            <div className="relative size-20 rounded-2xl bg-mist">
              <Image src={p.image} alt="" fill sizes="80px" className="object-contain p-1.5" />
            </div>
            <div>
              <Link href={`/admin/products/${p.id}`} className="font-display text-xl no-underline hover:underline">{p.name}</Link>
              <p className="text-sm text-muted">
                {p.brand} · {FLAVOURS[p.flavour].label} · {priceLabel(p) ?? <span className="font-semibold text-chai-deep">No price yet</span>}
                {" · "}
                {p.variants.map((v) => `${v.label || "Pack"}: ${v.stock === null ? "stock not tracked" : v.stock}`).join(", ")}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Toggle id={p.id} flag="published" on={p.published} label="On website" />
              <Toggle id={p.id} flag="available" on={p.available} label="Available" />
              <Toggle id={p.id} flag="bestSeller" on={p.bestSeller} label="Best seller" />
              <Toggle id={p.id} flag="recommended" on={p.recommended} label="Recommended" />
              <Link href={`/admin/products/${p.id}`} className="btn btn-outline btn-sm">Edit</Link>
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
