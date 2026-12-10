"use client";

import { useEffect } from "react";

const LOCAL_HOSTS = new Set(["localhost", "127.0.0.1", "0.0.0.0", "[::1]", "::1"]);

// A service worker on a local server is actively harmful: restart the dev /
// start process and every navigation is answered with the cached offline page,
// which looks exactly like "the site is broken". So local previews unregister
// any leftover worker instead of installing one.
function shouldDisable() {
  if (process.env.NODE_ENV === "development") return true;
  return LOCAL_HOSTS.has(window.location.hostname);
}

export default function ServiceWorkerRegister() {
  useEffect(() => {
    if (typeof window === "undefined") return undefined;
    if (!("serviceWorker" in navigator)) return undefined;

    if (shouldDisable()) {
      navigator.serviceWorker
        .getRegistrations()
        .then((registrations) => {
          registrations.forEach((registration) => registration.unregister());
        })
        .catch(() => {});
      return undefined;
    }

    // Register after the page is interactive so it never delays first paint.
    const register = () => {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        // Offline support is a bonus; a failure must not break the page.
      });
    };

    if (document.readyState === "complete") {
      register();
      return undefined;
    }

    window.addEventListener("load", register);
    return () => window.removeEventListener("load", register);
  }, []);

  return null;
}
