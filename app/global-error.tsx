"use client";

/**
 * Last-resort error boundary: catches a crash in the ROOT layout / providers that app/error.tsx (a route-segment
 * boundary) can't reach. It must render its own <html>/<body>. Minimal + self-contained (no app CSS/components, so
 * nothing it depends on can also be the thing that failed).
 */
export default function GlobalError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, minHeight: "100vh", display: "grid", placeItems: "center", background: "#0b1512", color: "#d3ddd6", fontFamily: "system-ui, -apple-system, sans-serif", textAlign: "center", padding: 24 }}>
        <div style={{ maxWidth: 440 }}>
          <h1 style={{ fontSize: 26, fontWeight: 800, margin: "0 0 12px", letterSpacing: "-0.01em" }}>Something went wrong.</h1>
          <p style={{ color: "#9fb2a8", lineHeight: 1.6, margin: "0 0 22px" }}>Protégé hit an unexpected error. Try again, and if it keeps happening, head back to the start.</p>
          <div style={{ display: "flex", gap: 12, justifyContent: "center", flexWrap: "wrap" }}>
            <button onClick={() => reset()} style={{ minHeight: 44, padding: "0 22px", borderRadius: 10, border: "none", background: "#e07a62", color: "#0d1613", fontWeight: 700, fontSize: 15, cursor: "pointer" }}>
              Try again
            </button>
            <a href="/" style={{ minHeight: 44, display: "inline-flex", alignItems: "center", padding: "0 22px", borderRadius: 10, border: "1px solid #2c4844", color: "#d3ddd6", fontWeight: 700, fontSize: 15, textDecoration: "none" }}>
              Back to the start
            </a>
          </div>
        </div>
      </body>
    </html>
  );
}
