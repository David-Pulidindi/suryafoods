"use client";

import { Printer } from "lucide-react";

export function PrintButton() {
  return (
    <button type="button" onClick={() => window.print()} className="btn btn-dark btn-sm print:hidden">
      <Printer aria-hidden size={16} /> Print
    </button>
  );
}
