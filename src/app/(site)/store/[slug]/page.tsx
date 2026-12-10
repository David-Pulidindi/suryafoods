import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import type { Metadata } from "next";
import { JsonLd } from "@/components/JsonLd";
import { abs, breadcrumbLd, productLd, productMeta } from "@/lib/seo";
import { getProductByOldSlug, getProductBySlug, getPublishedProducts } from "@/lib/products";
import { getSettings } from "@/lib/settings";
import { panelClass, productStatus, variantState } from "@/lib/catalog";
import { FlavourBadge, FlavourScale } from "@/components/ProductBits";
import { ProductGallery } from "@/components/ProductGallery";
import { ProductPurchase } from "@/components/ProductPurchase";
import { ProductTile } from "@/components/ProductCards";

export const dynamic = "force-dynamic";

type Params = Promise<{ slug: string }>;

export async function generateMetadata({ params }: { params: Params }): Promise<Metadata> {
  const { slug } = await params;
  const p = await getProductBySlug(slug);
  if (!p) return { title: "Tea not found", robots: { index: false } };
  const m = productMeta(p);
  const images = p.images.filter((i) => !i.src.endsWith(".svg")).slice(0, 3).map((i) => ({ url: abs(i.src), alt: i.alt || p.name }));
  return {
    title: m.title,
    description: m.description,
    alternates: { canonical: `/store/${p.slug}` },
    openGraph: { type: "website", url: `/store/${p.slug}`, title: m.title, description: m.description, images: images.length ? images : undefined },
    twitter: { card: "summary_large_image", title: m.title, description: m.description, images: images.length ? images.map((i) => i.url) : undefined },
  };
}

export default async function ProductPage({ params }: { params: Params }) {
  const { slug } = await params;
  const product = await getProductBySlug(slug);
  if (!product) {
    // An old web address of a renamed product goes (permanently) to the new one, so no link or search ranking is lost.
    const moved = await getProductByOldSlug(slug);
    if (moved) permanentRedirect(`/store/${moved.slug}`);
    notFound();
  }

  const [all, settings] = await Promise.all([getPublishedProducts(), getSettings()]);
  const more = all
    .filter((p) => p.id !== product.id)
    .sort((a, b) => Number(b.flavour === product.flavour) - Number(a.flavour === product.flavour))
    .slice(0, 3);
  const status = productStatus(product);

  const jsonLd = [
    breadcrumbLd([{ name: "Home", path: "/" }, { name: "Store", path: "/store" }, { name: product.name, path: `/store/${product.slug}` }]),
    productLd(product, (v) => variantState(product, v) === "orderable"),
  ];

  return (
    <div className="bg-paper">
      <JsonLd data={jsonLd} />
      <div className="wrap pb-16 pt-6 md:pt-10">
        <nav aria-label="Breadcrumb" className="text-sm text-muted">
          <Link href="/store" className="hover:text-ink">
            Store
          </Link>
          <span aria-hidden className="mx-2">
            /
          </span>
          <span aria-current="page" className="text-ink">
            {product.name}
          </span>
        </nav>

        <div className="mt-6 grid gap-8 lg:grid-cols-2 lg:gap-14">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <ProductGallery images={product.images} panel={panelClass(product)} badges={product} />
          </div>

          <div>
            <p className="text-sm font-semibold text-muted">{product.brand}</p>
            <h1 className="t-h2 mt-1">{product.name}</h1>
            <div className="mt-3 flex flex-wrap items-center gap-x-5 gap-y-1">
              <FlavourBadge flavour={product.flavour} />
              <span className={`text-sm font-semibold ${status.kind === "ok" ? "text-leaf" : "text-muted"}`}>{status.label}</span>
            </div>
            <p className="t-lead mt-4 max-w-prose text-ink/80">{product.description}</p>

            <div className="mt-7 border-t border-line pt-7">
              <ProductPurchase product={product} />
            </div>

            <dl className="mt-9 divide-y divide-line border-y border-line">
              <div className="grid gap-2 py-5 sm:grid-cols-[9rem_1fr]">
                <dt className="font-semibold">Flavour</dt>
                <dd>
                  <FlavourScale flavour={product.flavour} note={product.flavourNote} />
                </dd>
              </div>
              {product.ingredients && (
                <div className="grid gap-2 py-5 sm:grid-cols-[9rem_1fr]">
                  <dt className="font-semibold">Ingredients</dt>
                  <dd>
                    <p>{product.ingredients}</p>
                    {!product.ingredientsVerified && (
                      <p className="mt-1 text-sm text-muted">Listed from the product name. Please check the pack for the full ingredient list.</p>
                    )}
                  </dd>
                </div>
              )}
              <div className="grid gap-2 py-5 sm:grid-cols-[9rem_1fr]">
                <dt className="font-semibold">Brand</dt>
                <dd>
                  {product.brand}, by {settings.business.legalName}
                </dd>
              </div>
              {settings.business.fssai && (
                <div className="grid gap-2 py-5 sm:grid-cols-[9rem_1fr]">
                  <dt className="font-semibold">FSSAI</dt>
                  <dd>Lic. No. {settings.business.fssai}</dd>
                </div>
              )}
            </dl>
          </div>
        </div>

        {more.length > 0 && (
          <section aria-labelledby="more-heading" className="mt-20">
            <h2 id="more-heading" className="t-h2">
              More teas
            </h2>
            <div className="mt-8 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
              {more.map((p) => (
                <ProductTile key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}
      </div>
    </div>
  );
}
