"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

import { cloud } from "@/lib/cloud";

export default function PlanCheckoutButton({ plan, label, className = "plan-cta" }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function start() {
    setBusy(true);
    setError("");

    try {
      const { data } = await cloud.auth.getSession();
      const user = data?.user;
      if (!user?.id) {
        router.push(`/login?next=${encodeURIComponent("/membership")}`);
        return;
      }

      const response = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          plan,
          ownerId: user.id,
          email: user.email || "",
        }),
      });

      const payload = await response.json().catch(() => ({}));
      if (!response.ok || !payload?.url) {
        throw new Error(payload?.error || "Checkout is unavailable right now.");
      }

      window.location.href = payload.url;
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" className={className} onClick={start} disabled={busy}>
        {busy ? "OPENING CHECKOUT…" : label}
      </button>
      {error ? (
        <p className="plan-error" role="alert">
          {error}
        </p>
      ) : null}
    </>
  );
}
