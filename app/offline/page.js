import Link from "next/link";
import OfflineRetry from "../../components/OfflineRetry";

export const metadata = {
  title: "Offline",
  description: "You are offline. Cached pages are still available.",
};

const links = [
  ["Home", "/"],
  ["Search wines", "/search"],
  ["Vintage chart", "/vintages"],
  ["Regions", "/regions"],
];

export default function OfflinePage() {
  return (
    <main id="main" className="offline-page">
      <div className="container offline-inner">
        <p className="eyebrow">No connection</p>
        <h1>You are offline</h1>
        <p className="offline-lead">
          This page was not cached yet. Pages you have already visited stay
          readable while the connection is down — everything else will load as
          soon as you are back online.
        </p>

        <div className="offline-links">
          {links.map(([label, href]) => (
            <Link key={href} href={href}>
              {label}
            </Link>
          ))}
          <OfflineRetry />
        </div>

        <p className="offline-note">
          Your saved wines live in the cloud, so they will sync back as soon as
          you reconnect. Running this site locally? Make sure the dev server is
          still running, then press Try again.
        </p>
      </div>
    </main>
  );
}
