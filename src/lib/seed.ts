import type { DB, Product } from "./types";

/**
 * First-run catalogue, built ONLY from the product names and wording printed on the packaging
 * photographs supplied by the client.
 *
 * Deliberately left empty because they were not supplied:
 *  - prices            (every variant has pricePaise: null, so nothing can be ordered until prices are set in Admin)
 *  - pack weights      (jar variants are labelled "Small jar" / "Large jar", as seen in the photo)
 *  - best-seller / recommended flags (no sales data was supplied)
 *  - stock             (null = not tracked)
 */
const now = () => new Date().toISOString();

type Seed = Omit<Product, "createdAt" | "updatedAt">;

const seeds: Seed[] = [
  {
    id: "p_3star_premium",
    slug: "3-star-premium-tea",
    name: "3 Star Premium Tea",
    brand: "3 Star",
    flavour: "classic",
    tagline: "The red-label everyday tea from the 3 Star range.",
    description:
      "3 Star Premium Tea is the classic of the Surya 3 Star range: a jar of tea with the red 3 Star label, for everyday chai at home or at the counter. The pack carries the “Since 1990” mark, and the jar comes in two sizes.",
    flavourNote: "Classic tea flavour. No added flavouring is named on the pack.",
    ingredients: "Tea",
    ingredientsVerified: false,
    image: "/images/3star-premium.webp",
    imageAlt: "3 Star Premium Tea jars in two sizes, with red lids and red labels",
    images: [{ src: "/images/3star-premium.webp", alt: "3 Star Premium Tea jars in two sizes, with red lids and red labels" }],
    variants: [
      { id: "small", label: "Small jar", pricePaise: null, stock: null },
      { id: "large", label: "Large jar", pricePaise: null, stock: null },
    ],
    available: true,
    published: true,
    bestSeller: false,
    recommended: false,
    sort: 1,
  },
  {
    id: "p_3star_elaichi",
    slug: "3-star-elaichi-cardamom-dust-tea",
    name: "3 Star Elaichi Cardamom Dust Tea",
    brand: "3 Star",
    flavour: "cardamom",
    tagline: "Natural cardamom dust tea in a green-lid jar.",
    description:
      "Elaichi is the cardamom tea of the 3 Star range. The label calls it Natural Cardamom Dust Tea: tea dust with cardamom, for a cup of chai with an elaichi note. The jar comes in two sizes.",
    flavourNote: "Cardamom (elaichi) flavour on a tea base.",
    ingredients: "Tea dust, natural cardamom",
    ingredientsVerified: false,
    image: "/images/3star-elaichi.webp",
    imageAlt: "3 Star Elaichi Natural Cardamom Dust Tea jars in two sizes, with green lids and green labels",
    images: [{ src: "/images/3star-elaichi.webp", alt: "3 Star Elaichi Natural Cardamom Dust Tea jars in two sizes, with green lids and green labels" }],
    variants: [
      { id: "small", label: "Small jar", pricePaise: null, stock: null },
      { id: "large", label: "Large jar", pricePaise: null, stock: null },
    ],
    available: true,
    published: true,
    bestSeller: false,
    recommended: false,
    sort: 2,
  },
  {
    id: "p_onehorse_assam",
    slug: "one-horse-assam-premium-tea",
    name: "One Horse Assam Premium Tea",
    brand: "One Horse",
    flavour: "classic",
    tagline: "Assam premium tea in a red-and-black pouch.",
    description:
      "One Horse Assam Premium Tea is sold in a red-and-black pouch from the One Horse range. The pack names it Assam premium tea.",
    flavourNote: "Classic tea flavour, labelled as Assam tea.",
    ingredients: "Tea",
    ingredientsVerified: false,
    image: "/images/one-horse-assam.webp",
    imageAlt: "One Horse Assam Premium Tea pouch with a steaming red cup on a tea garden",
    images: [{ src: "/images/one-horse-assam.webp", alt: "One Horse Assam Premium Tea pouch with a steaming red cup on a tea garden" }],
    variants: [{ id: "pouch", label: "", pricePaise: null, stock: null }],
    available: true,
    published: true,
    bestSeller: false,
    recommended: false,
    sort: 3,
  },
  {
    id: "p_onehorse_elaichi",
    slug: "one-horse-elaichi-cardamom-dust-tea",
    name: "One Horse Elaichi Cardamom Dust Tea",
    brand: "One Horse",
    flavour: "cardamom",
    tagline: "Natural cardamom dust tea in a green pouch.",
    description:
      "One Horse Elaichi is Natural Cardamom Dust Tea in a bright green pouch from the One Horse range: tea dust with cardamom, for a cup of chai with an elaichi note.",
    flavourNote: "Cardamom (elaichi) flavour on a tea base.",
    ingredients: "Tea dust, natural cardamom",
    ingredientsVerified: false,
    image: "/images/one-horse-elaichi.webp",
    imageAlt: "One Horse Elaichi Natural Cardamom Dust Tea pouch with a steaming red cup",
    images: [{ src: "/images/one-horse-elaichi.webp", alt: "One Horse Elaichi Natural Cardamom Dust Tea pouch with a steaming red cup" }],
    variants: [{ id: "pouch", label: "", pricePaise: null, stock: null }],
    available: true,
    published: true,
    bestSeller: false,
    recommended: false,
    sort: 4,
  },
  {
    id: "p_onehorse_premium_jar",
    slug: "one-horse-premium-tea-jar",
    name: "One Horse Premium Tea",
    brand: "One Horse",
    flavour: "classic",
    tagline: "Premium tea in a clear jar with a red lid.",
    description:
      "One Horse Premium Tea comes in a clear jar with a red lid and a red label, so you can see the tea inside before you open it.",
    flavourNote: "Classic tea flavour. No added flavouring is named on the pack.",
    ingredients: "Tea",
    ingredientsVerified: false,
    image: "/images/one-horse-jar.webp",
    imageAlt: "One Horse Premium Tea in a clear jar with a red lid and red label",
    images: [{ src: "/images/one-horse-jar.webp", alt: "One Horse Premium Tea in a clear jar with a red lid and red label" }],
    variants: [{ id: "jar", label: "", pricePaise: null, stock: null }],
    available: true,
    published: true,
    bestSeller: false,
    recommended: false,
    sort: 5,
  },
];

export function seedDb(): DB {
  const t = now();
  return {
    version: 2,
    counter: 1000,
    products: seeds.map((s) => ({ ...s, createdAt: t, updatedAt: t })),
    orders: [],
    customers: [],
    notifications: [],
    enquiries: [],
    settings: {},
    security: { sessionVersion: 1 },
    audit: [],
    users: [],
    expenses: [],
    invoiceCounters: {},
  };
}
