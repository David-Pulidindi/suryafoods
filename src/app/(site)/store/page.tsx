import { Suspense } from "react";
import Link from "next/link";
import type { Metadata } from "next";
import { getPublishedProducts } from "@/lib/products";
import { FLAVOURS, minPrice } from "@/lib/catalog";
import { ProductTile } from "@/components/ProductCards";
import { StoreControls } from "@/components/StoreControls";
import { JsonLd } from "@/components/JsonLd";
import { breadcrumbLd, itemListLd } from "@/lib/seo";

export const dynamic = "force-dynamic";
type SP = Promise<{ q?: string; flavour?: string; brand?: string; sort?: string }>;

export async function generateMetadata({ searchParams }: { searchParams: SP }): Promise<Metadata> {
  const sp = await searchParams;
  const filtered = Boolean(sp.q || sp.flavour || sp.brand || sp.sort);
  return {
    title: "Store: buy Surya 3 Star and One Horse tea online",
    description: "Browse and order Surya 3 Star and One Horse teas: Premium tea and Natural Cardamom (Elaichi) Dust Tea in jars and pouches, delivered from East Godavari.",
    alternates: { canonical: "/store" },
    // Filtered views are the same products in a different order, so search engines should only list /store itself.
    robots: filtered ? { index: false, follow: true } : undefined,
  };
}

export default async function StorePage({ searchParams }: { searchParams: SP }) {
  const { q = "", flavour = "", brand = "", sort = "" } = await searchParams;
  const all = await getPublishedProducts();
  const hasPrices = all.some((p) => minPrice(p) !== null);

  const needle = q.trim().toLowerCase();
  let list = all.filter((p) => {
    if (flavour && p.flavour !== flavour) return false;
    if (brand && p.brand !== brand) return false;
    if (needle) {
      const hay = [p.name, p.tagline, p.description, p.brand, p.flavour, p.ingredients].join(" ").toLowerCase();
      return needle.split(/\s+/).every((w) => hay.includes(w));
    }
    return true;
  });

  if (sort === "name") list = [...list].sort((a, b) => a.name.localeCompare(b.name));
  if (sort === "price-asc" || sort === "price-desc") {
    const dir = sort === "price-asc" ? 1 : -1;
    list = [...list].sort((a, b) => {
      const pa = minPrice(a);
      const pb = minPrice(b);
      if (pa === null && pb === null) return 0;
      if (pa === null) return 1; // unpriced always last
      if (pb === null) return -1;
      return (pa - pb) * dir;
    });
  }

  const filtered = Boolean(q || flavour || brand);

  return (
    <div className="bg-paper">
      <JsonLd data={[breadcrumbLd([{ name: "Home", path: "/" }, { name: "Store", path: "/store" }]), itemListLd("Surya 3 Star and One Horse teas", all)]} />
      <div className="wrap pb-16 pt-8 md:pt-12">
        <h1 className="t-h2">The store</h1>
        <p className="mt-3 text-muted" aria-live="polite">
          {filtered ? `Showing ${list.length} of ${all.length} teas` : `${all.length} ${all.length === 1 ? "tea" : "teas"} from Surya 3 Star and One Horse`}
        </p>

        <div className="mt-8">
          <Suspense fallback={<div className="h-28 border-y border-line" />}>
            <StoreControls
              hasPrices={hasPrices}
              flavours={[...new Set(all.map((p) => p.flavour))].map((f) => ({ value: f, label: FLAVOURS[f].label.replace(" (Elaichi)", "") }))}
              brands={[...new Set(all.map((p) => p.brand))]}
            />
          </Suspense>
        </div>

        {list.length > 0 ? (
          <div className="mt-10 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {list.map((p, i) => (
              <ProductTile key={p.id} product={p} priority={i < 3} />
            ))}
          </div>
        ) : (
          <div className="mt-14 max-w-md">
            <h2 className="t-h3">No teas match that.</h2>
            <p className="mt-2 text-muted">Try a different word, or clear the filters to see everything.</p>
            <Link href="/store" className="btn btn-outline mt-5">
              Clear filters
            </Link>
          </div>
        )}
      </div>
    </div>
  );
}
