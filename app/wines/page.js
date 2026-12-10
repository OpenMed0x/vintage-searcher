import Image from "next/image";
import { scoreOutOf100 } from "@/lib/display";
import Link from "next/link";
import { getLocalWines } from "@/lib/wine-api";

export const metadata = {
  title: "Wine reviews",
  description: "Independent tasting notes and scores from the Vintage Searcher panel.",
};

const quickFilters = [
  { label: "All wines", href: "/wines" },
  { label: "Bordeaux", href: "/search?region=Bordeaux" },
  { label: "Burgundy", href: "/search?region=Burgundy" },
  { label: "Champagne", href: "/search?region=Champagne" },
  { label: "Piedmont", href: "/search?region=Piedmont" },
  { label: "Italy", href: "/search?country=Italy" },
  { label: "18+ / 20", href: "/search?minScore=18" },
  { label: "2019", href: "/search?vintage=2019" },
];

export default function WinesPage() {
  const wines = [...getLocalWines()].sort((a, b) => (b.score || 0) - (a.score || 0));

  return (
    <main id="main">
      <section className="page-hero">
        <div className="container narrow">
          <span className="kicker">Wine reviews</span>
          <h1>Explore wines</h1>
          <p>
            Independent tasting notes, scored on the classic 20-point scale.
            Search by producer, region, grape variety or vintage.
          </p>
        </div>
      </section>

      <section className="section-block container">
        <div className="filter-bar">
          {quickFilters.map((filter) => (
            <Link key={filter.label} href={filter.href} className="filter-chip">
              {filter.label}
            </Link>
          ))}
        </div>

        <div className="results-head">
          <span>{wines.length} tasting notes</span>
          <Link href="/search" className="link-arrow">
            Advanced search <span>→</span>
          </Link>
        </div>

        <div className="wine-grid">
          {wines.map((wine) => (
            <Link key={wine.id} href={`/wines/${wine.id}`} className="wine-card">
              <div className="wine-card-image">
                {wine.image ? <Image src={wine.image} alt={wine.designation} fill sizes="(max-width: 820px) 100vw, 25vw" /> : null}
                <div className="score-badge">
                  {scoreOutOf100(wine)}
                  <small>/ 100</small>
                </div>
              </div>
              <div className="wine-card-body">
                <span className="wine-card-origin">
                  {wine.country} · {wine.region} · {wine.vintage}
                </span>
                <h3>{wine.name}</h3>
                <div className="wine-card-producer">{wine.winery}</div>
                <p className="wine-card-note">{wine.tastingNote}</p>
                <div className="wine-card-footer">
                  <span>{wine.type}</span>
                  <span>Read note →</span>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>
    </main>
  );
}
