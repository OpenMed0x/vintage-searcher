import Link from "next/link";
import { getExploreData } from "@/lib/wine-api";
import VintageChart from "@/components/VintageChart";

export const metadata = {
  title: "Vintages",
  description: "Explore wine vintages by year, quality and region.",
};

export default async function VintagesPage() {
  const { vintages, regions } = await getExploreData();

  return (
    <main id="main">
      <section className="page-hero">
        <div className="container narrow">
          <span className="kicker">Vintages</span>
          <h1>Every year has a story</h1>
          <p>
            Vintage quality shapes what&apos;s in the glass long before it reaches
            the cellar. Explore the years that mattered and find wines from each
            harvest.
          </p>
        </div>
      </section>

      <section className="section-block container">
        <div className="section-head">
          <div>
            <span className="kicker">Vintage chart</span>
            <h2>Explore by year</h2>
            <p>
              Scores are a broad guide across classic European regions. Local
              conditions can vary significantly within a single vintage.
            </p>
          </div>
        </div>

        <VintageChart vintages={vintages} />
      </section>

      <section className="band">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="kicker">Regions</span>
              <h2>Vintage by region</h2>
            </div>
          </div>
          <div className="region-grid">
            {regions.map((region) => (
              <Link
                key={region.name}
                href={`/regions/${region.name.toLowerCase().replace(/\s+/g, "-")}`}
                className="region-tile"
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
