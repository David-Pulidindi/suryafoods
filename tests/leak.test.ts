import { describe, expect, it } from "vitest";
import { forPublic } from "../src/lib/products";
import type { Product } from "../src/lib/types";

describe("public product data", () => {
  it("never carries the shop's cost price", () => {
    const p = { id: "p", name: "Tea", variants: [{ id: "v", label: "250 g", pricePaise: 10000, stock: 5, costPaise: 7000 }] } as unknown as Product;
    const out = forPublic(p);
    expect(JSON.stringify(out)).not.toContain("costPaise");
    expect(out.variants[0].pricePaise).toBe(10000);
  });
});
