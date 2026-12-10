"use client";

import Link from "next/link";

export default function Error({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="grid min-h-[60vh] place-items-center bg-mist px-5 py-20">
      <div className="max-w-md text-center">
        <h1 className="t-h2">Something went wrong</h1>
        <p className="mt-3 text-muted">We couldn’t show this page. Please try again. If it keeps happening, call us and we’ll help.</p>
        <div className="mt-6 flex justify-center gap-3">
          <button onClick={reset} className="btn btn-primary">Try again</button>
          <Link href="/" className="btn btn-outline">Go to the home page</Link>
        </div>
      </div>
    </main>
  );
}
