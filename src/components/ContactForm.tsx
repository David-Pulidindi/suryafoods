"use client";

import { useState } from "react";
import { CheckCircle2, Loader2 } from "lucide-react";

interface Props {
  defaultType?: "general" | "bulk" | "product";
  productSlug?: string;
  productName?: string;
}

export function ContactForm({ defaultType = "general", productSlug, productName }: Props) {
  const [state, setState] = useState<"idle" | "sending" | "done">("idle");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (state === "sending") return;
    const form = e.currentTarget;
    const fd = new FormData(form);
    setState("sending");
    setErrors({});
    setFormError("");
    try {
      const res = await fetch("/api/enquiries", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(Object.fromEntries(fd)),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok) {
        setState("done");
        form.reset();
        return;
      }
      setState("idle");
      if (data.fieldErrors) setErrors(data.fieldErrors);
      setFormError(data.error ?? "We couldn’t send your message. Please try again or call us.");
    } catch {
      setState("idle");
      setFormError("We couldn’t reach the server. Check your connection and try again.");
    }
  }

  if (state === "done") {
    return (
      <div role="status" className="rounded-md border-2 border-garden bg-leaf-tint p-6">
        <CheckCircle2 aria-hidden className="text-garden" size={28} />
        <h3 className="t-h3 mt-3">Thank you, we’ve got your message.</h3>
        <p className="mt-2 text-muted">We’ll reply on the phone number or email you gave us.</p>
        <button type="button" className="btn btn-outline btn-sm mt-5" onClick={() => setState("idle")}>
          Send another message
        </button>
      </div>
    );
  }

  const err = (k: string) => errors[k] && <p id={`err-${k}`} className="error-text">{errors[k]}</p>;
  const inv = (k: string) => ({ "aria-invalid": errors[k] ? true : undefined, "aria-describedby": errors[k] ? `err-${k}` : undefined }) as const;

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-5" aria-label="Contact form">
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label htmlFor="c-name" className="label">Your name</label>
          <input id="c-name" name="name" autoComplete="name" required className="field" {...inv("name")} />
          {err("name")}
        </div>
        <div>
          <label htmlFor="c-contact" className="label">Phone or email</label>
          <input id="c-contact" name="contact" autoComplete="email" required className="field" {...inv("contact")} />
          {err("contact")}
        </div>
      </div>
      <div>
        <label htmlFor="c-type" className="label">What is this about?</label>
        <select id="c-type" name="type" defaultValue={defaultType} className="field">
          <option value="general">General question</option>
          <option value="product">A product or its price</option>
          <option value="bulk">Bulk or business order</option>
        </select>
      </div>
      {productSlug && <input type="hidden" name="productSlug" value={productSlug} />}
      <div>
        <label htmlFor="c-message" className="label">Message</label>
        <textarea
          id="c-message"
          name="message"
          required
          className="field"
          defaultValue={productName ? `I’d like to know the price of ${productName}.` : ""}
          {...inv("message")}
        />
        {err("message")}
      </div>
      {/* Honeypot: hidden from people, tempting to bots. */}
      <div aria-hidden className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" />
        </label>
      </div>
      {formError && (
        <p role="alert" className="error-text">
          {formError}
        </p>
      )}
      <div>
        <button type="submit" className="btn btn-primary" disabled={state === "sending"}>
          {state === "sending" && <Loader2 aria-hidden size={18} className="animate-spin" />}
          {state === "sending" ? "Sending…" : "Send message"}
        </button>
      </div>
    </form>
  );
}
