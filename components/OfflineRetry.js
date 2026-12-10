"use client";

export default function OfflineRetry() {
  return (
    <button
      type="button"
      className="offline-retry"
      onClick={() => {
        // reload() re-runs the navigation, so a server that came back is
        // picked up immediately instead of needing a manual address re-entry.
        window.location.reload();
      }}
    >
      Try again
    </button>
  );
}
