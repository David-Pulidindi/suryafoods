import { requirePermission } from "@/lib/auth";
import Link from "next/link";
import { ProductForm } from "@/components/admin/ProductForm";
import { getAllProducts } from "@/lib/products";

export const metadata = { title: "Add product" };

export default async function NewProductPage() {
  await requirePermission("catalog");
  const all = await getAllProducts();
  return (
    <div className="max-w-3xl">
      <Link href="/admin/products" className="text-sm font-semibold text-garden underline underline-offset-4">All products</Link>
      <h1 className="t-h2 mb-8 mt-3">Add product</h1>
      <ProductForm product={null} brands={[...new Set(all.map((p) => p.brand))]} />
    </div>
  );
}
