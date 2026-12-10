"use client";

import Link from "next/link";
import { useEffect } from "react";

export default function GlobalError({ error, reset }) {
  useEffect(() => {
    const payload = {
      type: "error",
      name: error?.name || "Error",
      message: error?.message || "unknown",
      digest: error?.digest || null,
      path: typeof window === "undefined" ? null : window.location.pathname,
    };

    // The error boundary runs in the browser; ship it to our own endpoint so the
    // failure is visible in the server logs instead of only in one user's console.
    const body = JSON.stringify(payload);
    try {
      if (typeof navigator !== "undefined" && navigator.sendBeacon) {
        navigator.sendBeacon(
          "/api/monitor",
          new Blob([body], { type: "application/json" }),
        );
        return;
      }
    } catch {
      /* fall through to fetch */
    }

    fetch("/api/monitor", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body,
      keepalive: true,
    }).catch(() => {});
  }, [error]);

  return (
    <main id="main" className="state-page">
      <div className="container state-inner">
        <p className="eyebrow">Something went wrong</p>
        <h1>This page could not be loaded</h1>
        <p className="state-lead">
          The problem is on our side, not yours. Try again — if it keeps
          happening, the tasting-note service may be briefly unavailable.
        </p>

        <div className="state-actions">
          <button type="button" className="plan-cta" onClick={() => reset()}>
            Try again
          </button>
          <Link className="state-link" href="/">
            Back to home
          </Link>
        </div>
      </div>
    </main>
  );
}
