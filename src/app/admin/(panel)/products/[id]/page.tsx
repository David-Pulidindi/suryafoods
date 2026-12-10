import { requirePermission } from "@/lib/auth";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getAllProducts, getProductById } from "@/lib/products";
import { ProductForm } from "@/components/admin/ProductForm";
import { DeleteProductButton } from "@/components/admin/DeleteProductButton";

export const metadata = { title: "Edit product" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> };

export default async function EditProductPage({ params, searchParams }: Props) {
  await requirePermission("catalog");
  const { id } = await params;
  const { created } = await searchParams;
  const [product, all] = await Promise.all([getProductById(id), getAllProducts()]);
  if (!product) notFound();
  return (
    <div className="max-w-3xl">
      <Link href="/admin/products" className="text-sm font-semibold text-garden underline underline-offset-4">All products</Link>
      <h1 className="t-h2 mb-8 mt-3">{product.name}</h1>
      <ProductForm product={product} created={created === "1"} brands={[...new Set(all.map((p) => p.brand))]} />
      <div className="mt-12 rounded-2xl border border-chai/40 bg-paper p-6">
        <h2 className="t-h3">Delete this product</h2>
        <p className="mt-1 text-sm text-muted">Removes it from the website for good. Past orders keep their own copy of the name and price. To hide it for now, switch off “Show on the website” instead.</p>
        <DeleteProductButton id={product.id} name={product.name} />
      </div>
    </div>
  );
}
