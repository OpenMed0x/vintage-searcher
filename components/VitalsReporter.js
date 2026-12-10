"use client";

import { useReportWebVitals } from "next/web-vitals";
import { useEffect } from "react";

function send(payload) {
  const body = JSON.stringify(payload);
  try {
    if (navigator.sendBeacon) {
      navigator.sendBeacon("/api/monitor", new Blob([body], { type: "application/json" }));
      return true;
    }
  } catch {
    /* fall through */
  }
  return false;
}

export default function VitalsReporter() {
  useReportWebVitals((metric) => {
    const payload = {
      type: "vital",
      metric: {
        name: metric.name,
        value: metric.value,
        rating: metric.rating,
      },
      path: typeof window === "undefined" ? null : window.location.pathname,
    };

    if (!send(payload)) {
      fetch("/api/monitor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true,
      }).catch(() => {});
    }
  });

  // A silent failure is the worst kind: log uncaught errors and failed resource
  // loads too, not just the ones React catches.
  useEffect(() => {
    function onError(event) {
      send({
        type: "error",
        name: "UncaughtError",
        message: event?.message || "uncaught error",
        path: window.location.pathname,
      });
    }

    function onRejection(event) {
      send({
        type: "error",
        name: "UnhandledRejection",
        message: String(event?.reason?.message || event?.reason || "unhandled rejection"),
        path: window.location.pathname,
      });
    }

    window.addEventListener("error", onError);
    window.addEventListener("unhandledrejection", onRejection);
    return () => {
      window.removeEventListener("error", onError);
      window.removeEventListener("unhandledrejection", onRejection);
    };
  }, []);

  return null;
}
