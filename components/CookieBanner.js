"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

const STORAGE_KEY = "vs-cookie-consent";

function readConsent() {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    // Storage can be blocked (private mode, strict settings) — treat as unset.
    return null;
  }
}

export default function CookieBanner() {
  // Starts hidden so a returning visitor never sees a banner flash and the
  // server HTML cannot disagree with the stored choice (no hydration mismatch).
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    if (readConsent()) return undefined;

    // Defer one tick: the banner is not needed for first paint.
    const timer = setTimeout(() => setVisible(true), 400);
    return () => clearTimeout(timer);
  }, []);

  const decide = (value) => {
    try {
      window.localStorage.setItem(STORAGE_KEY, value);
    } catch {
      // Storage blocked: still close it for this page view.
    }
    setVisible(false);
  };

  if (!visible) return null;

  return (
    <div className="cookie-banner">
      <div>
        <strong>Cookies</strong>
        <p>
          We use cookies to improve your experience, understand site usage and
          provide relevant functionality.
        </p>
      </div>

      <div className="cookie-actions">
        <button onClick={() => decide("accepted")}>ACCEPT</button>
        <button onClick={() => decide("declined")} className="cookie-secondary">
          DECLINE
        </button>
        <Link href="/cookies">LEARN MORE</Link>
      </div>
    </div>
  );
}
