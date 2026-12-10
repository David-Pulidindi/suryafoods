/** GST state codes and GSTIN checks. Pure, so the browser can use it too. */

export const GST_STATES: { code: string; name: string }[] = [
  { code: "01", name: "Jammu and Kashmir" }, { code: "02", name: "Himachal Pradesh" }, { code: "03", name: "Punjab" },
  { code: "04", name: "Chandigarh" }, { code: "05", name: "Uttarakhand" }, { code: "06", name: "Haryana" },
  { code: "07", name: "Delhi" }, { code: "08", name: "Rajasthan" }, { code: "09", name: "Uttar Pradesh" },
  { code: "10", name: "Bihar" }, { code: "11", name: "Sikkim" }, { code: "12", name: "Arunachal Pradesh" },
  { code: "13", name: "Nagaland" }, { code: "14", name: "Manipur" }, { code: "15", name: "Mizoram" },
  { code: "16", name: "Tripura" }, { code: "17", name: "Meghalaya" }, { code: "18", name: "Assam" },
  { code: "19", name: "West Bengal" }, { code: "20", name: "Jharkhand" }, { code: "21", name: "Odisha" },
  { code: "22", name: "Chhattisgarh" }, { code: "23", name: "Madhya Pradesh" }, { code: "24", name: "Gujarat" },
  { code: "26", name: "Dadra and Nagar Haveli and Daman and Diu" }, { code: "27", name: "Maharashtra" },
  { code: "29", name: "Karnataka" }, { code: "30", name: "Goa" }, { code: "31", name: "Lakshadweep" },
  { code: "32", name: "Kerala" }, { code: "33", name: "Tamil Nadu" }, { code: "34", name: "Puducherry" },
  { code: "35", name: "Andaman and Nicobar Islands" }, { code: "36", name: "Telangana" }, { code: "37", name: "Andhra Pradesh" },
  { code: "38", name: "Ladakh" },
];

const norm = (s: string) => s.toLowerCase().replace(/&/g, " and ").replace(/[^a-z]+/g, " ").trim();

const ALIASES: Record<string, string> = {
  "orissa": "21", "pondicherry": "34", "uttaranchal": "05", "jammu kashmir": "01", "j and k": "01", "andaman nicobar": "35",
  "dadra nagar haveli": "26", "daman diu": "26", "new delhi": "07", "ap": "37", "tn": "33", "ts": "36", "up": "09", "mp": "23",
};

/** The 2-digit code for a state name typed by a person, or "" when not recognised. */
export function stateCodeFromName(name: string): string {
  const n = norm(name);
  if (!n) return "";
  if (ALIASES[n]) return ALIASES[n];
  const hit = GST_STATES.find((s) => norm(s.name) === n);
  if (hit) return hit.code;
  const loose = GST_STATES.find((s) => norm(s.name).startsWith(n) || (n.length >= 5 && n.startsWith(norm(s.name))));
  return loose?.code ?? "";
}

export const stateName = (code: string) => GST_STATES.find((s) => s.code === code)?.name ?? "";

const CHARS = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";

/** 15-character GSTIN: shape and the check character. */
export function isValidGstin(v: string): boolean {
  const g = v.trim().toUpperCase();
  if (!/^\d{2}[A-Z]{5}\d{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/.test(g)) return false;
  if (!GST_STATES.some((s) => s.code === g.slice(0, 2))) return false;
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const v2 = CHARS.indexOf(g[i]) * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(v2 / 36) + (v2 % 36);
  }
  return CHARS[(36 - (sum % 36)) % 36] === g[14];
}

export const gstinState = (g: string) => (g.trim().length >= 2 ? g.trim().slice(0, 2) : "");
