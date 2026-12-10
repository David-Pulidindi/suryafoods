"use client";

import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";

interface Col {
  key: string;
  label: string;
  textarea?: boolean;
  placeholder?: string;
}

/**
 * Add / remove rows of text fields (FAQs, tea origins...). Each column posts as `${name}.${key}`,
 * read on the server with getAll in row order.
 */
export function RowsEditor({
  name,
  cols,
  initial,
  addLabel = "Add row",
  max = 20,
}: {
  name: string;
  cols: Col[];
  initial: Record<string, string>[];
  addLabel?: string;
  max?: number;
}) {
  const blank = () => Object.fromEntries(cols.map((c) => [c.key, ""]));
  type Row = { id: number; v: Record<string, string> };
  const [rows, setRows] = useState<Row[]>(() => initial.map((v, i) => ({ id: i, v })));
  const [next, setNext] = useState(initial.length);

  return (
    <div className="grid gap-3">
      {rows.map((r, i) => (
        <fieldset key={r.id} className="grid gap-3 rounded-xl border border-line p-4 sm:grid-cols-[1fr_auto]">
          <legend className="sr-only">{`${name} ${i + 1}`}</legend>
          <div className={`grid gap-3 ${cols.length > 1 && !cols.some((c) => c.textarea) ? "sm:grid-cols-2" : ""}`}>
            {cols.map((c) => (
              <div key={c.key}>
                <label htmlFor={`${name}-${c.key}-${r.id}`} className="label">{c.label}</label>
                {c.textarea ? (
                  <textarea id={`${name}-${c.key}-${r.id}`} name={`${name}.${c.key}`} defaultValue={r.v[c.key]} placeholder={c.placeholder} className="field" style={{ minHeight: "5rem" }} />
                ) : (
                  <input id={`${name}-${c.key}-${r.id}`} name={`${name}.${c.key}`} defaultValue={r.v[c.key]} placeholder={c.placeholder} className="field" />
                )}
              </div>
            ))}
          </div>
          <button type="button" className="btn btn-outline btn-sm self-start" onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))} aria-label={`Remove row ${i + 1}`}>
            <Trash2 aria-hidden size={16} /> Remove
          </button>
        </fieldset>
      ))}
      <div>
        <button
          type="button"
          disabled={rows.length >= max}
          className="btn btn-outline btn-sm"
          onClick={() => {
            setRows((rs) => [...rs, { id: next, v: blank() }]);
            setNext((n) => n + 1);
          }}
        >
          <Plus aria-hidden size={16} /> {addLabel}
        </button>
      </div>
    </div>
  );
}
