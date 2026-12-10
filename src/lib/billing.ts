/**
 * The tax and totals engine. Pure integer maths in paise, so the browser (live totals on the sale screen)
 * and the server (what is actually saved) always agree. No rounding surprises: every line adds up exactly.
 */

export interface BillLineIn {
  name: string;
  variantLabel: string;
  hsn: string;
  /** GST in basis points (500 = 5%). */
  rateBp: number;
  unitPricePaise: number;
  qty: number;
}

export interface BillConfig {
  /** Is GST charged at all? */
  gst: boolean;
  /** Prices already include GST. */
  inclusive: boolean;
  roundOff: boolean;
  /** Delivery is taxed at the highest rate on the sale. */
  deliveryTaxable: boolean;
  /** Seller and buyer are in the same state: CGST + SGST. Otherwise IGST. */
  intra: boolean;
}

export interface BillLine extends BillLineIn {
  grossPaise: number;
  discountPaise: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  taxPaise: number;
  /** What the buyer pays for this line (taxable + tax). */
  totalPaise: number;
}

export interface RateGroup {
  rateBp: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
}

export interface Bill {
  lines: BillLine[];
  /** Delivery row (null when there is no delivery charge to show). */
  delivery: BillLine | null;
  deliveryPending: boolean;
  grossPaise: number;
  discountPaise: number;
  taxablePaise: number;
  cgstPaise: number;
  sgstPaise: number;
  igstPaise: number;
  taxPaise: number;
  roundOffPaise: number;
  totalPaise: number;
  rateGroups: RateGroup[];
}

/** Share `amount` across weights using whole paise, largest remainder first. Always adds up exactly. */
export function allocate(amount: number, weights: number[]): number[] {
  const total = weights.reduce((a, b) => a + b, 0);
  if (amount <= 0 || total <= 0) return weights.map(() => 0);
  const raw = weights.map((w) => (amount * w) / total);
  const out = raw.map(Math.floor);
  let left = amount - out.reduce((a, b) => a + b, 0);
  const order = raw.map((r, i) => ({ i, frac: r - Math.floor(r) })).sort((a, b) => b.frac - a.frac || a.i - b.i);
  for (let k = 0; left > 0 && k < order.length; k++, left--) out[order[k].i]++;
  return out;
}

interface Split {
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
}

/** Work out the tax on an amount `net` (after discount). */
export function splitAmount(net: number, rateBp: number, cfg: Pick<BillConfig, "gst" | "inclusive" | "intra">): Split {
  if (!cfg.gst || rateBp <= 0 || net <= 0) return { taxable: net, cgst: 0, sgst: 0, igst: 0, total: net };
  if (cfg.inclusive) {
    let taxable = Math.round((net * 10000) / (10000 + rateBp));
    let tax = net - taxable;
    if (cfg.intra) {
      if (tax % 2 === 1) {
        taxable += 1; // keeps CGST and SGST equal; at most one paisa moves
        tax -= 1;
      }
      return { taxable, cgst: tax / 2, sgst: tax / 2, igst: 0, total: net };
    }
    return { taxable, cgst: 0, sgst: 0, igst: tax, total: net };
  }
  if (cfg.intra) {
    const half = Math.round((net * rateBp) / 20000);
    return { taxable: net, cgst: half, sgst: half, igst: 0, total: net + half * 2 };
  }
  const igst = Math.round((net * rateBp) / 10000);
  return { taxable: net, cgst: 0, sgst: 0, igst, total: net + igst };
}

/**
 * Bill a sale. `discountPaise` is a flat amount off the goods (priced the same way as the items: with or
 * without GST); it is shared across the lines in proportion to their value. `deliveryPaise` null = not decided.
 */
export function computeBill(lines: BillLineIn[], discountPaise: number, deliveryPaise: number | null, cfg: BillConfig): Bill {
  const gross = lines.map((l) => l.unitPricePaise * l.qty);
  const grossTotal = gross.reduce((a, b) => a + b, 0);
  const disc = Math.max(0, Math.min(Math.round(discountPaise || 0), grossTotal));
  const shares = allocate(disc, gross);

  const out: BillLine[] = lines.map((l, i) => {
    const net = gross[i] - shares[i];
    const s = splitAmount(net, l.rateBp, cfg);
    return {
      ...l,
      rateBp: cfg.gst ? l.rateBp : 0,
      grossPaise: gross[i],
      discountPaise: shares[i],
      taxablePaise: s.taxable,
      cgstPaise: s.cgst,
      sgstPaise: s.sgst,
      igstPaise: s.igst,
      taxPaise: s.cgst + s.sgst + s.igst,
      totalPaise: s.total,
    };
  });

  let delivery: BillLine | null = null;
  const dp = deliveryPaise ?? 0;
  if (dp > 0) {
    const rate = cfg.gst && cfg.deliveryTaxable ? Math.max(0, ...lines.map((l) => l.rateBp)) : 0;
    const s = splitAmount(dp, rate, cfg);
    delivery = {
      name: "Delivery charge",
      variantLabel: "",
      hsn: "9965",
      rateBp: rate,
      unitPricePaise: dp,
      qty: 1,
      grossPaise: dp,
      discountPaise: 0,
      taxablePaise: s.taxable,
      cgstPaise: s.cgst,
      sgstPaise: s.sgst,
      igstPaise: s.igst,
      taxPaise: s.cgst + s.sgst + s.igst,
      totalPaise: s.total,
    };
  }

  const all = delivery ? [...out, delivery] : out;
  const sum = (f: (l: BillLine) => number) => all.reduce((a, l) => a + f(l), 0);
  const subtotal = sum((l) => l.totalPaise);
  const grand = cfg.roundOff ? Math.round(subtotal / 100) * 100 : subtotal;

  const groups = new Map<number, RateGroup>();
  for (const l of all) {
    const g = groups.get(l.rateBp) ?? { rateBp: l.rateBp, taxablePaise: 0, cgstPaise: 0, sgstPaise: 0, igstPaise: 0 };
    g.taxablePaise += l.taxablePaise;
    g.cgstPaise += l.cgstPaise;
    g.sgstPaise += l.sgstPaise;
    g.igstPaise += l.igstPaise;
    groups.set(l.rateBp, g);
  }

  return {
    lines: out,
    delivery,
    deliveryPending: deliveryPaise === null,
    grossPaise: grossTotal,
    discountPaise: disc,
    taxablePaise: sum((l) => l.taxablePaise),
    cgstPaise: sum((l) => l.cgstPaise),
    sgstPaise: sum((l) => l.sgstPaise),
    igstPaise: sum((l) => l.igstPaise),
    taxPaise: sum((l) => l.taxPaise),
    roundOffPaise: grand - subtotal,
    totalPaise: grand,
    rateGroups: [...groups.values()].sort((a, b) => a.rateBp - b.rateBp),
  };
}

/* ---------- invoice numbers ---------- */

/** Indian financial year (April to March) for a date, e.g. "2026-27". Uses India time. */
export function financialYear(iso: string): string {
  const [y, m] = new Date(iso).toLocaleDateString("en-CA", { timeZone: "Asia/Kolkata" }).split("-").map(Number);
  const start = m >= 4 ? y : y - 1;
  return `${start}-${String((start + 1) % 100).padStart(2, "0")}`;
}

/** GST allows at most 16 letters, numbers, "-" and "/". e.g. SF/26-27/0001 */
export function formatInvoiceNumber(prefix: string, fy: string, seq: number): string {
  const short = `${fy.slice(2, 4)}-${fy.slice(5)}`;
  return `${prefix}/${short}/${String(seq).padStart(4, "0")}`;
}

export const cleanPrefix = (p: string) => p.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 4) || "INV";

/* ---------- amount in words (Indian system) ---------- */

const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"];

function below1000(n: number): string {
  const parts: string[] = [];
  if (n >= 100) {
    parts.push(`${ONES[Math.floor(n / 100)]} Hundred`);
    n %= 100;
  }
  if (n >= 20) parts.push(TENS[Math.floor(n / 10)] + (n % 10 ? ` ${ONES[n % 10]}` : ""));
  else if (n > 0) parts.push(ONES[n]);
  return parts.join(" ");
}

function wholeInWords(n: number): string {
  if (n === 0) return "Zero";
  const parts: string[] = [];
  const crore = Math.floor(n / 10_000_000);
  n %= 10_000_000;
  const lakh = Math.floor(n / 100_000);
  n %= 100_000;
  const thousand = Math.floor(n / 1000);
  n %= 1000;
  if (crore) parts.push(`${wholeInWords(crore)} Crore`);
  if (lakh) parts.push(`${below1000(lakh)} Lakh`);
  if (thousand) parts.push(`${below1000(thousand)} Thousand`);
  if (n) parts.push(below1000(n));
  return parts.join(" ");
}

export function amountInWords(paise: number): string {
  const p = Math.max(0, Math.round(paise));
  const rupees = Math.floor(p / 100);
  const ps = p % 100;
  const r = `Rupees ${wholeInWords(rupees)}`;
  return ps ? `${r} and ${wholeInWords(ps)} Paise Only` : `${r} Only`;
}
