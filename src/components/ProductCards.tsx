import Image from "next/image";
import Link from "next/link";
import type { Product } from "@/lib/types";
import { canOrder, panelClass, priceLabel, productStatus } from "@/lib/catalog";
import { AddToCartButton } from "./AddToCartButton";
import { FlavourBadge, ProductBadges } from "./ProductBits";

const panel = (p: Product) => panelClass(p);

/** The primary action for a product: add to cart, choose a size, or ask about it. */
export function ProductAction({ product, size = "md" }: { product: Product; size?: "sm" | "md" }) {
  const status = productStatus(product);
  const btn = `btn ${size === "sm" ? "btn-sm" : ""}`;
  if (canOrder(product)) {
    const orderable = product.variants.filter((v) => v.pricePaise !== null && (v.stock === null || v.stock > 0));
    if (product.variants.length === 1 && orderable.length === 1) {
      return <AddToCartButton productId={product.id} variantId={orderable[0].id} size={size} />;
    }
    return (
      <Link href={`/store/${product.slug}`} className={`${btn} btn-primary`}>
        Choose size
      </Link>
    );
  }
  if (status.label === "Price on request") {
    return (
      <Link href={`/contact?type=product&product=${product.slug}`} className={`${btn} btn-outline`}>
        Ask for price
      </Link>
    );
  }
  return (
    <span className={`${btn} btn-outline`} aria-disabled="true">
      {status.label}
    </span>
  );
}

/** Grid tile used on the store page. */
export function ProductTile({ product, priority }: { product: Product; priority?: boolean }) {
  const price = priceLabel(product);
  return (
    <article className="group flex flex-col">
      <Link href={`/store/${product.slug}`} className="relative block no-underline" aria-label={`View ${product.name}`}>
        <div className={`${panel(product)} relative aspect-[4/5] overflow-hidden rounded-2xl`}>
          <Image
            src={product.image}
            alt={product.imageAlt}
            fill
            priority={priority}
            sizes="(min-width: 1024px) 380px, (min-width: 640px) 45vw, 92vw"
            className="object-contain p-7 transition-transform duration-300 group-hover:scale-[1.03]"
          />
        </div>
        <div className="absolute left-3 top-3">
          <ProductBadges product={product} />
        </div>
      </Link>
      <div className="flex flex-1 flex-col pt-4">
        <FlavourBadge flavour={product.flavour} />
        <h3 className="t-h3 mt-1.5">
          <Link href={`/store/${product.slug}`} className="no-underline hover:underline">
            {product.name}
          </Link>
        </h3>
        <p className="mt-1.5 text-muted">{product.tagline}</p>
        <div className="mt-auto flex flex-wrap items-center justify-between gap-3 pt-4">
          <p className="font-bold text-garden-deep">{price ?? <span className="font-semibold text-muted">Price on request</span>}</p>
          <ProductAction product={product} size="sm" />
        </div>
      </div>
    </article>
  );
}

/** Compact horizontal row used in the homepage list. */
export function ProductRow({ product }: { product: Product }) {
  const price = priceLabel(product);
  return (
    <article className="grid grid-cols-[6.5rem_1fr] items-center gap-5 border-t border-line py-5 first:border-t-0 sm:grid-cols-[8rem_1fr_auto]">
      <Link href={`/store/${product.slug}`} aria-label={`View ${product.name}`} className={`${panel(product)} relative block aspect-square rounded-2xl`}>
        <Image src={product.image} alt="" fill sizes="128px" className="object-contain p-3" />
      </Link>
      <div>
        <FlavourBadge flavour={product.flavour} />
        <h3 className="t-h3 mt-1">
          <Link href={`/store/${product.slug}`} className="no-underline hover:underline">
            {product.name}
          </Link>
        </h3>
        <p className="mt-1 text-sm font-semibold text-garden-deep">{price ?? "Price on request"}</p>
      </div>
      <div className="col-span-2 sm:col-span-1">
        <ProductAction product={product} size="sm" />
      </div>
    </article>
  );
}
