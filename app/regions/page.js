import Link from "next/link";
import { getExploreData } from "@/lib/wine-api";

export const metadata = {
  title: "Wine regions",
  description: "Explore the world's wine regions.",
};

export default async function RegionsPage() {
  const { regions } = await getExploreData();

  return (
    <main id="main">
      <section className="page-hero">
        <div className="container narrow">
          <span className="kicker">Wine regions</span>
          <h1>Wine is geography in a bottle</h1>
          <p>
            Explore the regions that shape the wines we drink — from Bordeaux
            and Burgundy to the Mosel, Napa and beyond.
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
