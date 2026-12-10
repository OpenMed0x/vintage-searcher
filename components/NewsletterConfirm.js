"use client";

import { useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import Link from "next/link";

import { cloud } from "@/lib/cloud";

const COPY = {
  confirm: {
    busy: "Confirming your address…",
    ok: "You're in.",
    okBody: "Your subscription is confirmed. The next digest will arrive on Thursday.",
    already: "Already confirmed",
    alreadyBody: "This address was confirmed earlier — nothing else to do.",
    unknown: "That link has expired",
    unknownBody:
      "We couldn't match this confirmation link. Subscribe again to get a fresh one.",
  },
  unsubscribe: {
    busy: "Updating your subscription…",
    ok: "Unsubscribed",
    okBody: "You won't receive the digest again. Nothing else changes on your account.",
    already: "Already unsubscribed",
    alreadyBody: "This address is not on the list — nothing else to do.",
    unknown: "That link has expired",
    unknownBody: "We couldn't match this link. Reply to any digest and we'll sort it out.",
  },
};

export default function NewsletterConfirm({ mode = "confirm" }) {
  const params = useSearchParams();
  const token = params.get("token") || "";
  const [state, setState] = useState({ status: "busy" });
  const copy = COPY[mode] ?? COPY.confirm;

  // No token means nothing to confirm — derived, not stored, so the effect never
  // has to set state just to describe the URL it was given.
  const status = token ? state.status : "unknown";

  useEffect(() => {
    if (!token) return undefined;

    let active = true;

    (async () => {
      try {
        const fn = mode === "unsubscribe" ? "unsubscribe_digest" : "confirm_subscription";
        const { data, error } = await cloud.database.rpc(fn, { p_token: token });
        if (!active) return;
        if (error) throw error;

        const result = typeof data === "string" ? data : "";
        if (result === "confirmed" || result === "unsubscribed") {
          setState({ status: "ok" });
        } else if (result === "already") {
          setState({ status: "already" });
        } else {
          setState({ status: "unknown" });
        }
      } catch {
        if (active) setState({ status: "unknown" });
      }
    })();

    return () => {
      active = false;
    };
  }, [token, mode]);

  const body =
    status === "busy"
      ? copy.busy
      : status === "ok"
        ? `${copy.ok} ${copy.okBody}`
        : status === "already"
          ? `${copy.already} ${copy.alreadyBody}`
          : `${copy.unknown} ${copy.unknownBody}`;

  return (
    <main id="main" className="offline-page">
      <div className="container offline-inner">
        <p className="eyebrow">Newsletter</p>
        <h1>
          {status === "busy"
            ? "One moment"
            : status === "ok"
              ? copy.ok
              : status === "already"
                ? copy.already
                : copy.unknown}
        </h1>
        <p className="offline-lead">{body}</p>
        <div className="offline-links">
          <Link href="/">Home</Link>
          <Link href="/articles">Articles</Link>
        </div>
      </div>
    </main>
  );
}
