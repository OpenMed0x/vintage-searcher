import ErrorPanel from "@/components/ErrorPanel";
import { errorStoreConfigured } from "@/lib/error-store";
import { releaseStamp } from "@/lib/version";

export const metadata = {
  title: "Error log",
  description: "Grouped runtime failures with counts, first and last seen, and the release that produced them.",
  robots: { index: false, follow: false },
};

export default function ErrorLogPage() {
  return (
    <main id="main">
      <section className="page-hero">
        <div className="container narrow">
          <span className="kicker">Operations</span>
          <h1>What is actually breaking</h1>
          <p>
            One row per distinct failure rather than one row per crash: the same bug reported by
            fifty readers is one line with a count, so the list stays short enough to act on. Stack
            heads and the release stamp come with it, because &quot;since when&quot; is the question that
            turns a report into a fix.
          </p>
        </div>
      </section>

      <section className="container section-block">
        <ErrorPanel configured={errorStoreConfigured()} release={releaseStamp()} />
      </section>
    </main>
  );
}
