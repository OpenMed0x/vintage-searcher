import Image from "next/image";
import { scoreOutOf100 } from "@/lib/display";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getExploreData, searchWines } from "@/lib/wine-api";

export async function generateStaticParams() {
  const { regions } = await getExploreData();
  return regions.map((r) => ({ slug: r.name.toLowerCase().replace(/\s+/g, "-") }));
}

export default async function RegionPage({ params }) {
  const { slug } = await params;
  const { regions } = await getExploreData();
  const region = regions.find(
    (r) => r.name.toLowerCase().replace(/\s+/g, "-") === slug
  );
  if (!region) notFound();

  const { wines } = await searchWines({ region: region.name, limit: 8 });

  return (
    <main id="main">
      <section className="page-hero">
        <div className="container narrow">
          <div className="breadcrumb">
            <Link href="/regions">Regions</Link>
            <span>/</span>
            <span>{region.name}</span>
          </div>
          <span className="kicker">{region.country}</span>
          <h1>{region.name}</h1>
          <p>
            Explore tasting notes, producers and vintages from {region.name}.
          </p>
        </div>
      </section>

      <section className="section-block container">
        <div className="section-head">
          <div>
            <span className="kicker">Tasting notes</span>
            <h2>Wines from {region.name}</h2>
          </div>
          <Link
            href={`/search?region=${encodeURIComponent(region.name)}`}
            className="link-arrow"
          >
            Search all <span>→</span>
          </Link>
        </div>

        {wines.length ? (
          <div className="wine-grid">
            {wines.slice(0, 4).map((wine) => (
              <Link key={wine.id} href={`/wines/${wine.id}`} className="wine-card">
                <div className="wine-card-image">
                  {wine.image ? <Image src={wine.image} alt="" fill sizes="(max-width: 820px) 100vw, 25vw" /> : null}
                  {wine.score ? (
                    <div className="score-badge">
                      {scoreOutOf100(wine)}
                      <small>/ 100</small>
                    </div>
                  ) : null}
                </div>
                <div className="wine-card-body">
                  <span className="wine-card-origin">
                    {wine.country} · {wine.region} · {wine.vintage || "NV"}
                  </span>
                  <h3>{wine.name}</h3>
                  <div className="wine-card-producer">{wine.winery}</div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <h3>No notes from this region yet</h3>
            <p>Try browsing the full wine database.</p>
          </div>
        )}
      </section>
    </main>
  );
}
