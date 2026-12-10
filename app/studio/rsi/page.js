import RsiPanel from "@/components/RsiPanel";
import { fetchState, rsiConfigured } from "@/lib/rsi/store";

export const metadata = {
  title: "Recursive self-improvement",
  description:
    "How the AI sommelier's policy is measured, mutated in a sandbox, and either promoted or rejected.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function RsiPage() {
  let state = null;
  let loadError = null;

  try {
    state = await fetchState();
  } catch (error) {
    loadError = error?.message || "unknown error";
  }

  return (
    <main id="main">
      <section className="page-hero">
        <div className="container narrow">
          <span className="kicker">Recursive self-improvement</span>
          <h1>The sommelier improves itself, on the record</h1>
          <p>
            Each generation re-measures the serving genome, reflects on the cases it failed, mutates
            only the mutable half of its instructions inside a sandbox, and is promoted only if it
            beats the incumbent by a margin without regressing on questions it has never seen.
          </p>
        </div>
      </section>

      <section className="container section-block">
        <RsiPanel state={state} configured={rsiConfigured()} loadError={loadError} />
      </section>
    </main>
  );
}
