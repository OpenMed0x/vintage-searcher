import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocalWines } from "@/lib/wine-api";
import { vintages } from "@/lib/local-data";

export function generateStaticParams() {
  return vintages.map((v) => ({ year: String(v.year) }));
}

export default async function VintageYearPage({ params }) {
  const { year } = await params;
  const vintage = vintages.find((v) => String(v.year) === year);
  if (!vintage) notFound();

  const wines = getLocalWines().filter((w) => String(w.vintage) === year);

  return (
    <main id="main">
      <section className="page-hero">
        <div className="container narrow">
          <div className="breadcrumb">
            <Link href="/vintages">Vintages</Link>
            <span>/</span>
            <span>{year}</span>
          </div>
          <span className="kicker">{vintage.quality}</span>
          <h1>{year}</h1>
          <p>{vintage.note}</p>
        </div>
      </section>

      <section className="section-block container">
        <div className="section-head">
          <div>
            <span className="kicker">Vintage score</span>
            <h2>{vintage.score.toFixed(1)} out of 20</h2>
            <p>A broad indicator across classic regions for the {year} harvest.</p>
          </div>
          <Link href="/vintages" className="link-arrow">
            All vintages <span>→</span>
          </Link>
        </div>

        {wines.length ? (
          <div className="wine-grid">
            {wines.map((wine) => (
              <Link key={wine.id} href={`/wines/${wine.id}`} className="wine-card">
                <div className="wine-card-image">
                  {wine.image ? <Image src={wine.image} alt="" fill sizes="(max-width: 820px) 100vw, 25vw" /> : null}
                  <div className="score-badge">
                    {Number(wine.score).toFixed(1)}
                    <small>/ 20</small>
                  </div>
                </div>
                <div className="wine-card-body">
                  <span className="wine-card-origin">
                    {wine.country} · {wine.region} · {wine.vintage}
                  </span>
                  <h3>{wine.name}</h3>
                  <div className="wine-card-producer">{wine.winery}</div>
                </div>
              </Link>
            ))}
          </div>
        ) : (
          <div className="empty-state">
            <h3>No notes from {year} yet</h3>
            <p>Browse the full wine database or choose another vintage.</p>
            <Link href="/search" className="filter-chip" style={{ display: "inline-block", marginTop: 20 }}>
              Search wines
            </Link>
          </div>
        )}
      </section>
    </main>
  );
}
