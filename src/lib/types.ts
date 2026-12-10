export type Brand = string;

export const FLAVOUR_KEYS = ["classic", "cardamom", "masala", "ginger"] as const;
export type Flavour = (typeof FLAVOUR_KEYS)[number];

export interface ProductImage {
  /** Public path, e.g. /media/abc123.webp or /images/x.webp */
  src: string;
  alt: string;
}

export interface Variant {
  id: string;
  /** Pack size / jar size, e.g. "250 g". Empty when the product has a single unlabelled pack. */
  label: string;
  /** Price in paise (1 rupee = 100 paise). null = not confirmed yet, so the item cannot be ordered. */
  pricePaise: number | null;
  /** Units in stock. null = stock is not tracked. */
  stock: number | null;
  /** What one unit costs you (paise). Only used for profit reports; never shown to customers. */
  costPaise?: number | null;
}

export interface Product {
  id: string;
  slug: string;
  name: string;
  brand: Brand;
  flavour: Flavour;
  tagline: string;
  description: string;
  flavourNote: string;
  ingredients: string;
  ingredientsVerified: boolean;
  /** Primary image (always equal to images[0]); kept for convenience. */
  image: string;
  imageAlt: string;
  images: ProductImage[];
  variants: Variant[];
  /** Can be bought right now. */
  available: boolean;
  /** Shown on the public website. */
  published: boolean;
  bestSeller: boolean;
  recommended: boolean;
  sort: number;
  /** HSN code printed on invoices (tea is 0902). Blank = the default in Settings. */
  hsn?: string;
  /** GST rate in basis points (500 = 5%). null/undefined = the default in Settings. */
  gstRateBp?: number | null;
  /** Optional search-result overrides. Blank = built from the name and summary. */
  seoTitle?: string;
  seoDescription?: string;
  /** Earlier web addresses of this product; they redirect to the current one. */
  oldSlugs?: string[];
  createdAt: string;
  updatedAt: string;
}

export const ORDER_STATUSES = ["new", "confirmed", "packed", "shipped", "delivered", "cancelled"] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = ["pending", "partial", "paid", "failed", "refunded"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export interface OrderItem {
  productId: string;
  variantId: string;
  /** Snapshots taken when the order was placed. */
  name: string;
  variantLabel: string;
  image: string;
  unitPricePaise: number;
  qty: number;
  /** Tax details copied when the sale was made, so an old invoice never changes. */
  hsn?: string;
  gstRateBp?: number;
  /** What a unit cost you when sold (for profit). */
  costPaise?: number;
}

export const PAYMENT_METHODS = ["cash", "upi", "card", "bank", "cheque", "other"] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export interface Payment {
  id: string;
  at: string;
  amountPaise: number;
  method: PaymentMethod;
  reference?: string;
  note?: string;
  /** Name of the team member who recorded it. */
  by?: string;
}

export const CHANNELS = ["website", "counter", "phone", "wholesale", "other"] as const;
export type Channel = (typeof CHANNELS)[number];

/** How tax was worked out for this sale. Copied onto the order so it never changes later. */
export interface BillingSnapshot {
  gst: boolean;
  /** Prices include GST (retail). false = GST is added on top (usual for business customers). */
  inclusive: boolean;
  roundOff: boolean;
  deliveryTaxable: boolean;
  /** 2-digit GST state codes. */
  supplierState: string;
  supplyState: string;
}

export interface IssuedInvoice {
  number: string;
  issuedAt: string;
  /** e.g. 2026-27 */
  fy: string;
  cancelledAt?: string;
}

export interface OrderEvent {
  at: string;
  status: OrderStatus;
  note?: string;
}

export interface Shipment {
  courier: string;
  trackingNumber: string;
  trackingUrl: string;
  /** yyyy-mm-dd */
  expectedDate: string;
}

export interface Order {
  id: string; // e.g. SF-1001
  number: number;
  idempotencyKey?: string;
  source: "website" | "admin";
  customerId?: string;
  status: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: "manual";
  customer: { name: string; phone: string; email?: string; gstin?: string; company?: string };
  /** How the sale came in. Older orders without it are website or admin orders. */
  channel?: Channel;
  /** Flat discount on the whole sale, GST-inclusive or exclusive the same way as prices. */
  discountPaise?: number;
  payments?: Payment[];
  billing?: BillingSnapshot;
  invoice?: IssuedInvoice;
  address: { line1: string; line2?: string; city: string; state: string; pin: string };
  /** Note written by the customer. */
  notes?: string;
  /** Private note, never shown to the customer. */
  internalNote?: string;
  shipment?: Shipment;
  whatsappOptIn: boolean;
  items: OrderItem[];
  subtotalPaise: number;
  /** null = delivery charge not decided yet (confirmed with the customer). */
  deliveryPaise: number | null;
  totalPaise: number;
  history: OrderEvent[];
  stockRestored?: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CustomerAddress {
  line1: string;
  line2?: string;
  city: string;
  state: string;
  pin: string;
}

export interface Customer {
  id: string;
  /** Normalised 10-digit mobile number. The unique key. */
  phone: string;
  name: string;
  email?: string;
  addresses: CustomerAddress[];
  /** Private notes written by the team. */
  notes: string;
  tags: string[];
  /** Business customers: GSTIN and company name show on their invoices. */
  gstin?: string;
  company?: string;
  type?: "retail" | "wholesale";
  /** Warn when what they owe goes above this. null/undefined = no limit. */
  creditLimitPaise?: number | null;
  /** True once the customer has agreed to get order updates on WhatsApp. */
  whatsappOptIn: boolean;
  createdAt: string;
  updatedAt: string;
}

export type MessageKind = "placed" | "confirmed" | "packed" | "shipped" | "delivered" | "cancelled";
export const MESSAGE_KINDS: MessageKind[] = ["placed", "confirmed", "packed", "shipped", "delivered", "cancelled"];

/**
 * Outbox of customer messages. Today a person opens each one in WhatsApp with one click.
 * Later an automation (WhatsApp Business API) can read the "queued" rows and send them.
 */
export interface Notification {
  id: string;
  at: string;
  channel: "whatsapp";
  kind: MessageKind;
  orderId: string;
  customerId?: string;
  /** 10-digit number */
  to: string;
  message: string;
  /** Did the customer agree to WhatsApp updates? */
  optIn: boolean;
  status: "queued" | "sent" | "skipped";
  sentAt?: string;
}

export type EnquiryType = "general" | "bulk" | "product";

export interface Enquiry {
  id: string;
  name: string;
  contact: string;
  type: EnquiryType;
  message: string;
  productSlug?: string;
  handled: boolean;
  createdAt: string;
}

/** Everything an admin can edit from the Content and Settings pages. */
export interface Settings {
  business: { name: string; legalName: string; gstin: string; fssai: string; invoiceNote: string };
  billing: {
    /** Registered for GST? When off, invoices show no tax. */
    gstEnabled: boolean;
    /** 2-digit GST state code of the business (37 = Andhra Pradesh). */
    stateCode: string;
    /** Used when a product has no GST rate of its own, in basis points (500 = 5%). */
    defaultGstRateBp: number;
    defaultHsn: string;
    /** For team-entered sales: are prices GST-inclusive? (Website orders are always inclusive.) */
    pricesIncludeGst: boolean;
    /** Charge GST on delivery, at the highest rate on the sale. */
    deliveryTaxable: boolean;
    /** Round team-entered sale totals to the nearest rupee. */
    roundOff: boolean;
    /** Up to 4 letters or numbers; invoice numbers look like SF/26-27/0001. */
    invoicePrefix: string;
    /** Issue the invoice when an order is confirmed. */
    autoInvoiceOnConfirm: boolean;
    bankDetails: string;
    upiId: string;
    terms: string;
    /** Show a low-stock warning at or below this many units. */
    lowStock: number;
  };
  announcement: { enabled: boolean; text: string; href: string };
  hero: { headline: string; subhead: string; primaryLabel: string; secondaryLabel: string };
  story: { since: number; headline: string; paragraphs: string[] };
  founder: { name: string; role: string; photo: string };
  sourcing: { place: string; region: string }[];
  servedAreas: string[];
  contact: { phone: string; email: string; addressLines: string[]; mapsUrl: string; whatsapp: string; hours: string };
  social: { facebook: string; instagram: string; youtube: string };
  delivery: { flatChargePaise: number | null; freeAbovePaise: number | null; note: string };
  seo: { title: string; description: string; googleVerification: string; bingVerification: string };
  faqs: { q: string; a: string }[];
  policies: { privacy: string; terms: string; shipping: string; approved: boolean };
  messages: Record<MessageKind, string>;
}

export interface AuditEntry {
  at: string;
  action: string;
  detail: string;
  ip: string;
  /** Who did it. */
  by?: string;
}

export const EXPENSE_CATEGORIES = ["Tea purchase", "Packaging", "Freight and courier", "Salary and wages", "Rent", "Electricity and utilities", "Marketing", "Fees and taxes", "Repairs", "Other"] as const;

export interface Expense {
  id: string;
  /** yyyy-mm-dd (India date) */
  date: string;
  category: string;
  description: string;
  vendor?: string;
  amountPaise: number;
  method: PaymentMethod;
  by?: string;
  createdAt: string;
}

export type Role = "owner" | "manager" | "staff";

/** Two-step sign-in state. The secret is stored encrypted. */
export interface TotpState {
  secretEnc: string;
  enabled: boolean;
  /** The last 30-second step accepted, so a code can't be used twice. */
  lastStep: number;
  /** SHA-256 hashes of unused recovery codes. */
  recovery: string[];
}

export interface StaffUser {
  id: string;
  name: string;
  /** Lower-case sign-in name. */
  username: string;
  role: Exclude<Role, "owner">;
  passwordHash: string;
  active: boolean;
  /** Goes up to sign this person out everywhere. */
  sessionVersion: number;
  totp?: TotpState;
  createdAt: string;
  lastLoginAt?: string;
}

export interface DB {
  version: 2;
  counter: number;
  products: Product[];
  orders: Order[];
  customers: Customer[];
  notifications: Notification[];
  enquiries: Enquiry[];
  /** Saved overrides; merged over the defaults when read. */
  settings: Partial<Settings>;
  /** Admin security state. sessionVersion goes up to sign every session out. */
  security: { passwordHash?: string; sessionVersion: number; totp?: TotpState };
  /** Team members other than the owner. */
  users: StaffUser[];
  expenses: Expense[];
  /** Last invoice number used per financial year, e.g. { "2026-27": 12 }. Never goes down. */
  invoiceCounters: Record<string, number>;
  /** Who did what in the admin (newest first, last 1000). */
  audit: AuditEntry[];
}
