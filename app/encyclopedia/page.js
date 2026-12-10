import Link from "next/link";
import { grapes, regions } from "@/lib/local-data";

export const metadata = {
  title: "Encyclopedia",
  description: "Wine terms, grape varieties and regions.",
};

export default function EncyclopediaPage() {
  return (
    <main id="main">
      <section className="page-hero">
        <div className="container narrow">
          <span className="kicker">Encyclopedia</span>
          <h1>The language of wine</h1>
          <p>
            A growing reference to grapes, regions and the terms you meet along
            the way.
          </p>
        </div>
      </section>

      <section className="section-block container">
        <div className="section-head">
          <div>
            <span className="kicker">Grape varieties</span>
            <h2>From A to Z</h2>
          </div>
        </div>
        <div className="region-grid">
          {[...grapes].sort().map((grape) => (
            <Link
              key={grape}
              href={`/search?grape=${encodeURIComponent(grape)}`}
              className="region-tile"
              style={{ minHeight: 100 }}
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
              <span className="kicker">Regions</span>
              <h2>Explore by place</h2>
            </div>
          </div>
          <div className="region-grid">
            {regions.map((region) => (
              <Link
                key={region.name}
                href={`/regions/${region.name.toLowerCase().replace(/\s+/g, "-")}`}
                className="region-tile"
                style={{ minHeight: 120 }}
              >
                <h3>{region.name}</h3>
                <span>{region.country}</span>
              </Link>
            ))}
          </div>
        </div>
      </section>
    </main>
  );
}
