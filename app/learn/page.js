import Link from "next/link";
import { grapes, vintages } from "@/lib/local-data";

export const metadata = {
  title: "Learn",
  description: "Wine knowledge, grape varieties and vintage guides.",
};

export default function LearnPage() {
  return (
    <main id="main">
      <section className="page-hero">
        <div className="container narrow">
          <span className="kicker">Learn</span>
          <h1>Understand wine, one question at a time</h1>
          <p>
            Grape varieties, vintage conditions and the ideas that make wine
            make sense.
          </p>
        </div>
      </section>

      <section className="section-block container">
        <div className="section-head">
          <div>
            <span className="kicker">Grape varieties</span>
            <h2>Start with the grape</h2>
          </div>
        </div>
        <div className="region-grid">
          {grapes.map((grape) => (
            <Link
              key={grape}
              href={`/search?grape=${encodeURIComponent(grape)}`}
              className="region-tile"
              style={{ minHeight: 110 }}
            >
              <h3>{grape}</h3>
            </Link>
          ))}
        </div>
      </section>

      <section className="band">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="kicker">Vintages</span>
              <h2>Years worth knowing</h2>
            </div>
            <Link href="/vintages" className="link-arrow">
              All vintages <span>→</span>
            </Link>
          </div>
          <div className="year-grid">
            {vintages.slice(0, 12).map((vintage) => (
              <Link key={vintage.year} href={`/vintages/${vintage.year}`}>
                {vintage.year}
                <span>{vintage.quality}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
