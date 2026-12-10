"use client";

import { useState } from "react";
import { useLocale, useTranslations } from "next-intl";

export default function SubscribeForm({ compact = false }) {
  const locale = useLocale();
  const t = useTranslations("subscribe");
  const [email, setEmail] = useState("");
  const [state, setState] = useState("idle");
  const [message, setMessage] = useState("");

  async function submit(event) {
    event.preventDefault();

    const value = email.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
      setState("error");
      setMessage(t("invalid"));
      return;
    }

    setState("busy");
    setMessage("");

    try {
      const response = await fetch("/api/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: value,
          locale,
          source: compact ? "footer" : "page",
        }),
      });
      const payload = await response.json().catch(() => ({}));

      if (!response.ok) {
        throw new Error(payload?.error || t("failed"));
      }

      setState("done");

      if (payload.status === "confirmed") {
        setMessage(t("confirmed"));
      } else if (payload.status === "unsubscribed") {
        setMessage(t("unsubscribed"));
      } else if (payload.emailSent) {
        setMessage(t("sent"));
      } else {
        // Say exactly what happened instead of implying a mail is on its way.
        setMessage(t("noEmail"));
      }

      setEmail("");
    } catch (error) {
      setState("error");
      setMessage(error instanceof Error ? error.message : t("failed"));
    }
  }

  return (
    <form
      className={`subscribe-form${compact ? " compact" : ""}`}
      onSubmit={submit}
      noValidate
    >
      <label>
        <span className="subscribe-label">{t("label")}</span>
        <div className="subscribe-row">
          <input
            type="email"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            placeholder="you@example.com"
            aria-label={t("aria")}
            disabled={state === "busy"}
            autoComplete="email"
          />
          <button type="submit" disabled={state === "busy" || !email.trim()}>
            {state === "busy" ? "…" : t("button")}
          </button>
        </div>
      </label>
      {message ? (
        <p className={`subscribe-message ${state === "error" ? "error" : ""}`}>{message}</p>
      ) : (
        <p className="subscribe-message">{t("hint")}</p>
      )}
    </form>
  );
}
