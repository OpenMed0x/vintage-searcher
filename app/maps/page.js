import Link from "next/link";
import { getExploreData } from "@/lib/wine-api";

export const metadata = {
  title: "Wine maps",
  description: "Explore the world's wine regions by country.",
};

export default async function MapsPage() {
  const { regions } = await getExploreData();

  return (
    <main id="main">
      <section className="page-hero">
        <div className="container narrow">
          <span className="kicker">Wine maps</span>
          <h1>Wine is geography in a bottle</h1>
          <p>
            Browse the regions that make up the world of wine, country by
            country.
          </p>
        </div>
      </section>

      <section className="section-block container">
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
      </section>
    </main>
  );
}
