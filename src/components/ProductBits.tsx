import type { Flavour, Product } from "@/lib/types";
import { FLAVOURS } from "@/lib/catalog";

export function FlavourBadge({ flavour }: { flavour: Flavour }) {
  const f = FLAVOURS[flavour] ?? FLAVOURS.classic;
  return (
    <span className="inline-flex items-center gap-2 text-sm font-semibold text-ink">
      <span aria-hidden className={`size-2.5 rounded-full ${f.dot}`} />
      {f.label}
    </span>
  );
}

export function ProductBadges({ product }: { product: Pick<Product, "bestSeller" | "recommended"> }) {
  if (!product.bestSeller && !product.recommended) return null;
  return (
    <div className="flex flex-wrap gap-2">
      {product.bestSeller && <span className="rounded-full bg-sun px-3 py-1 text-xs font-bold text-ink">Best seller</span>}
      {product.recommended && <span className="rounded-full bg-garden px-3 py-1 text-xs font-bold text-white">Recommended</span>}
    </div>
  );
}

/** A two-way indicator (Classic or Flavoured) so the flavour is clear at a glance, with the exact flavour named. */
export function FlavourScale({ flavour, note }: { flavour: Flavour; note?: string }) {
  const f = FLAVOURS[flavour] ?? FLAVOURS.classic;
  const classic = flavour === "classic";
  const seg = (on: boolean) => `px-4 py-2 text-sm font-bold ${on ? "bg-garden text-white" : "bg-paper text-muted"}`;
  return (
    <div>
      <div role="group" aria-label="Flavour" className="inline-flex overflow-hidden rounded-full border-2 border-garden">
        <span aria-current={classic ? "true" : undefined} className={seg(classic)}>
          Classic
        </span>
        <span aria-current={!classic ? "true" : undefined} className={seg(!classic)}>
          {classic ? "Flavoured" : f.label}
        </span>
      </div>
      <p className="mt-2 max-w-prose text-muted">{note || f.blurb}</p>
    </div>
  );
}
