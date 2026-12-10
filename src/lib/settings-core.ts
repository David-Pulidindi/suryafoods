import { defaultSettings } from "@/content/defaults";
import type { DB, Settings } from "./types";

type Plain = Record<string, unknown>;
const isPlain = (v: unknown): v is Plain => typeof v === "object" && v !== null && !Array.isArray(v);

/** Deep-merge saved overrides over defaults. Arrays and primitives in `over` replace the default. */
function merge<T>(base: T, over: unknown): T {
  if (!isPlain(base) || !isPlain(over)) return (over === undefined ? base : (over as T)) as T;
  const out: Plain = { ...base };
  for (const k of Object.keys(over)) out[k] = k in base ? merge((base as Plain)[k], over[k]) : over[k];
  return out as T;
}

export function resolveSettings(stored: Partial<Settings> | undefined | null): Settings {
  return merge(defaultSettings, stored ?? {});
}

export const settingsFromDb = (db: Pick<DB, "settings">) => resolveSettings(db.settings);

/** Fill {placeholders} in a message template. Unknown placeholders are removed. */
export function renderTemplate(template: string, vars: Record<string, string>): string {
  return template
    .replace(/\{(\w+)\}/g, (_, k: string) => vars[k] ?? "")
    .replace(/[ \t]{2,}/g, " ")
    .replace(/ +([.,!?])/g, "$1")
    .trim();
}

/* ---------- tiny text format for policies ---------- */

export type Block = { type: "h"; text: string } | { type: "p"; text: string } | { type: "ul"; items: string[] };

/**
 * "## Heading" starts a heading, "- item" lines form a list, blank lines separate paragraphs.
 * Anything else is plain text. No HTML is ever allowed.
 */
export function parseBlocks(source: string): Block[] {
  const blocks: Block[] = [];
  let para: string[] = [];
  let list: string[] = [];
  const flushPara = () => {
    if (para.length) blocks.push({ type: "p", text: para.join(" ") });
    para = [];
  };
  const flushList = () => {
    if (list.length) blocks.push({ type: "ul", items: list });
    list = [];
  };
  for (const raw of source.replace(/\r/g, "").split("\n")) {
    const line = raw.trim();
    if (!line) {
      flushPara();
      flushList();
    } else if (line.startsWith("## ")) {
      flushPara();
      flushList();
      blocks.push({ type: "h", text: line.slice(3).trim() });
    } else if (line.startsWith("- ")) {
      flushPara();
      list.push(line.slice(2).trim());
    } else {
      flushList();
      para.push(line);
    }
  }
  flushPara();
  flushList();
  return blocks;
}

export const hasPlaceholders = (text: string) => /\[[^\]]+\]/.test(text);
