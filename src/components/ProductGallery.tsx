"use client";

import Image from "next/image";
import { useState } from "react";
import type { ProductImage } from "@/lib/types";
import { ProductBadges } from "./ProductBits";

export function ProductGallery({
  images,
  panel,
  badges,
}: {
  images: ProductImage[];
  panel: string;
  badges: { bestSeller: boolean; recommended: boolean };
}) {
  const [i, setI] = useState(0);
  const current = images[Math.min(i, images.length - 1)];
  return (
    <div>
      <div className={`${panel} relative aspect-square overflow-hidden rounded-2xl`}>
        <Image
          key={current.src}
          src={current.src}
          alt={current.alt}
          fill
          priority
          sizes="(min-width: 1024px) 560px, 92vw"
          className="object-contain p-8 md:p-12"
        />
        <div className="absolute left-4 top-4">
          <ProductBadges product={badges} />
        </div>
      </div>
      {images.length > 1 && (
        <ul className="mt-3 flex flex-wrap gap-2.5" aria-label="Product pictures">
          {images.map((im, n) => (
            <li key={im.src}>
              <button
                type="button"
                aria-label={`Show picture ${n + 1} of ${images.length}`}
                aria-current={n === i ? "true" : undefined}
                onClick={() => setI(n)}
                className={`${panel} relative block size-[4.5rem] overflow-hidden rounded-xl border-2 transition-colors ${n === i ? "border-garden" : "border-transparent hover:border-line"}`}
              >
                <Image src={im.src} alt="" fill sizes="72px" className="object-contain p-1.5" />
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
