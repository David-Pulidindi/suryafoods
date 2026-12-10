import { describe, expect, it } from "vitest";
import { allocate, amountInWords, computeBill, financialYear, formatInvoiceNumber, splitAmount, type BillConfig, type BillLineIn } from "../src/lib/billing";
import { isValidGstin, stateCodeFromName } from "../src/lib/gst-states";

const line = (unit: number, qty = 1, rateBp = 500): BillLineIn => ({ name: "Tea", variantLabel: "250 g", hsn: "0902", rateBp, unitPricePaise: unit, qty });
const cfg = (o: Partial<BillConfig> = {}): BillConfig => ({ gst: true, inclusive: true, roundOff: false, deliveryTaxable: true, intra: true, ...o });

describe("tax maths", () => {
  it("inclusive 5%: the price stays the same and the tax is carved out (intra-state)", () => {
    const b = computeBill([line(10500)], 0, 0, cfg());
    expect(b.totalPaise).toBe(10500);
    expect(b.taxablePaise + b.taxPaise).toBe(10500);
    expect(b.cgstPaise).toBe(b.sgstPaise);
    expect(b.igstPaise).toBe(0);
    expect(b.taxablePaise).toBe(10000);
    expect(b.cgstPaise).toBe(250);
  });
  it("inter-state uses IGST only", () => {
    const b = computeBill([line(10500)], 0, 0, cfg({ intra: false }));
    expect(b.igstPaise).toBe(500);
    expect(b.cgstPaise + b.sgstPaise).toBe(0);
    expect(b.totalPaise).toBe(10500);
  });
  it("exclusive: GST is added on top", () => {
    const b = computeBill([line(10000, 2)], 0, 0, cfg({ inclusive: false }));
    expect(b.taxablePaise).toBe(20000);
    expect(b.taxPaise).toBe(1000);
    expect(b.totalPaise).toBe(21000);
  });
  it("CGST and SGST are always equal and every line adds up, across many odd prices", () => {
    for (let p = 1; p < 3000; p += 37) {
      for (const inclusive of [true, false]) {
        const b = computeBill([line(p, 3), line(p + 11, 1, 1200)], 0, 5000, cfg({ inclusive }));
        for (const l of [...b.lines, ...(b.delivery ? [b.delivery] : [])]) {
          expect(l.cgstPaise).toBe(l.sgstPaise);
          expect(l.taxablePaise + l.taxPaise).toBe(l.totalPaise);
        }
        expect(b.lines.reduce((a, l) => a + l.totalPaise, 0) + (b.delivery?.totalPaise ?? 0)).toBe(b.totalPaise);
      }
    }
  });
  it("no GST when switched off", () => {
    const b = computeBill([line(10500)], 0, 4000, cfg({ gst: false }));
    expect(b.taxPaise).toBe(0);
    expect(b.totalPaise).toBe(14500);
    expect(b.lines[0].rateBp).toBe(0);
  });
  it("discount is shared by value, reduces the taxable amount and adds up exactly", () => {
    const b = computeBill([line(10000), line(30000)], 1001, 0, cfg());
    expect(b.discountPaise).toBe(1001);
    expect(b.lines[0].discountPaise + b.lines[1].discountPaise).toBe(1001);
    expect(b.totalPaise).toBe(40000 - 1001);
    expect(computeBill([line(10000)], 999999, 0, cfg()).totalPaise).toBe(0); // can't discount more than the goods
  });
  it("delivery is taxed at the highest rate, or not at all", () => {
    const taxed = computeBill([line(10000, 1, 500), line(10000, 1, 1200)], 0, 11200, cfg({ inclusive: false }));
    expect(taxed.delivery?.rateBp).toBe(1200);
    expect(taxed.delivery?.taxPaise).toBe(1344);
    const free = computeBill([line(10000)], 0, 6000, cfg({ deliveryTaxable: false }));
    expect(free.delivery?.taxPaise).toBe(0);
    expect(computeBill([line(10000)], 0, null, cfg()).deliveryPending).toBe(true);
  });
  it("rounds to the nearest rupee and shows the round-off", () => {
    const b = computeBill([line(9999)], 0, 0, cfg({ roundOff: true }));
    expect(b.totalPaise).toBe(10000);
    expect(b.roundOffPaise).toBe(1);
    const c = computeBill([line(10049)], 0, 0, cfg({ roundOff: true }));
    expect(c.totalPaise).toBe(10000);
    expect(c.roundOffPaise).toBe(-49);
  });
  it("groups tax by rate for the GST summary", () => {
    const b = computeBill([line(10500, 1, 500), line(11200, 1, 1200)], 0, 0, cfg());
    expect(b.rateGroups.map((g) => g.rateBp)).toEqual([500, 1200]);
  });
  it("allocate always sums to the amount", () => {
    for (const [amt, w] of [[7, [1, 1, 1]], [100, [3, 3, 3]], [1, [5, 1]], [0, [1]], [5, [0, 0]]] as [number, number[]][]) {
      const out = allocate(amt, w);
      expect(out.reduce((a, b) => a + b, 0)).toBe(w.every((x) => x === 0) ? 0 : amt);
    }
  });
  it("splitAmount with a zero rate has no tax", () => {
    expect(splitAmount(1000, 0, { gst: true, inclusive: true, intra: true })).toMatchObject({ taxable: 1000, cgst: 0, total: 1000 });
  });
});

describe("invoice numbers and words", () => {
  it("financial year runs April to March in India time", () => {
    expect(financialYear("2026-04-01T00:00:00+05:30")).toBe("2026-27");
    expect(financialYear("2026-03-31T23:59:00+05:30")).toBe("2025-26");
    expect(financialYear("2027-01-15T10:00:00Z")).toBe("2026-27");
    expect(financialYear("2026-03-31T20:00:00Z")).toBe("2026-27"); // already 1 April in India
  });
  it("invoice numbers fit GST's 16 character limit", () => {
    expect(formatInvoiceNumber("SF", "2026-27", 1)).toBe("SF/26-27/0001");
    expect(formatInvoiceNumber("ABCD", "2026-27", 99999).length).toBeLessThanOrEqual(16);
  });
  it("amount in words, Indian style", () => {
    expect(amountInWords(0)).toBe("Rupees Zero Only");
    expect(amountInWords(10500)).toBe("Rupees One Hundred Five Only");
    expect(amountInWords(12345050)).toBe("Rupees One Lakh Twenty Three Thousand Four Hundred Fifty and Fifty Paise Only");
    expect(amountInWords(1_00_00_000_00)).toBe("Rupees One Crore Only");
  });
});

describe("GST states and GSTIN", () => {
  it("recognises state names people type", () => {
    expect(stateCodeFromName("Andhra Pradesh")).toBe("37");
    expect(stateCodeFromName("andhra pradesh ")).toBe("37");
    expect(stateCodeFromName("Telangana")).toBe("36");
    expect(stateCodeFromName("Tamil Nadu")).toBe("33");
    expect(stateCodeFromName("J&K")).toBe("01");
    expect(stateCodeFromName("Orissa")).toBe("21");
    expect(stateCodeFromName("Nowhere")).toBe("");
  });
  it("checks GSTIN shape and check character", () => {
    expect(isValidGstin("27AAPFU0939F1ZV")).toBe(true); // widely published sample
    expect(isValidGstin("27AAPFU0939F1ZX")).toBe(false);
    expect(isValidGstin("123")).toBe(false);
    expect(isValidGstin("99AAPFU0939F1ZV")).toBe(false);
  });
});
