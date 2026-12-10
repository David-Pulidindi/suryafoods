"use client";

export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en-IN">
      <body style={{ fontFamily: "system-ui, sans-serif", display: "grid", placeItems: "center", minHeight: "100vh", margin: 0, background: "#f3f6f2", color: "#14211f" }}>
        <div style={{ maxWidth: 420, textAlign: "center", padding: 24 }}>
          <h1>Something went wrong</h1>
          <p>Please try again in a moment.</p>
          <button onClick={reset} style={{ padding: "12px 20px", borderRadius: 10, border: 0, background: "#c8161d", color: "#fff", fontWeight: 700 }}>Try again</button>
        </div>
      </body>
    </html>
  );
}
