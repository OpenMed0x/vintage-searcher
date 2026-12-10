import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocalWines, getWine } from "@/lib/wine-api";
import { scoreOutOf100, wineTitleWithVintage } from "@/lib/display";
import SaveWineButton from "@/components/SaveWineButton";
import WineNotesPanel from "@/components/WineNotesPanel";

export async function generateStaticParams() {
  return getLocalWines().map((wine) => ({ id: wine.id }));
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const wine = await getWine(id);
  if (!wine) return { title: "Wine not found" };
  return {
    title: wineTitleWithVintage(wine),
    description: wine.tastingNote?.slice(0, 160),
    openGraph: {
      title: wineTitleWithVintage(wine),
      description: wine.tastingNote?.slice(0, 160),
      images: wine.image ? [wine.image] : [],
    },
  };
}

function Spec({ label, value }) {
  if (!value) return null;
  return (
    <div className="spec-row">
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  );
}

export default async function WineDetailPage({ params }) {
  const { id } = await params;
  const wine = await getWine(id);
  if (!wine) notFound();

  const related = getLocalWines()
    .filter((w) => w.id !== wine.id && w.region === wine.region)
    .slice(0, 4);
  const fallbackRelated = related.length
    ? related
    : getLocalWines()
        .filter((w) => w.id !== wine.id && w.type === wine.type)
        .slice(0, 4);

  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000";
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: wineTitleWithVintage(wine),
    description: wine.tastingNote,
    image: wine.image || undefined,
    category: wine.type,
    brand: { "@type": "Brand", name: wine.winery },
    aggregateRating: scoreOutOf100(wine)
      ? {
          "@type": "AggregateRating",
          ratingValue: scoreOutOf100(wine),
          bestRating: 100,
          worstRating: 0,
          reviewCount: 1,
        }
      : undefined,
    offers: wine.price?.min
      ? {
          "@type": "Offer",
          price: wine.price.min,
          priceCurrency: wine.price.currency || "USD",
        }
      : undefined,
  };

  return (
    <main id="main">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c"),
        }}
      />

      <section className="detail-hero">
        <div className="container">
          <div className="breadcrumb">
            <Link href="/">Home</Link>
            <span>/</span>
            <Link href="/wines">Wine reviews</Link>
            <span>/</span>
            <Link href={`/search?region=${encodeURIComponent(wine.region)}`}>
              {wine.region}
            </Link>
            <span>/</span>
            <span>{wine.designation}</span>
          </div>

          <div className="detail-head">
            <div>
              <span className="kicker">Tasting note</span>
              <h1>{wine.name}</h1>
              <p className="detail-sub">
                {wine.winery} · {wine.vintage || "NV"} · {wine.region}, {wine.country}
              </p>
              <div className="detail-tags">
                <span>{wine.type}</span>
                {wine.grapes.map((grape) => (
                  <span key={grape}>{grape}</span>
                ))}
              </div>
              <SaveWineButton wine={wine} />
            </div>
            {scoreOutOf100(wine) ? (
              <div className="big-score">
                <strong>{scoreOutOf100(wine)}</strong>
                <span>VS score / 100</span>
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <div className="container detail-layout">
        <div>
          {wine.image ? (
            <Image className="detail-image" src={wine.image} alt={wine.designation} width={1200} height={675} priority />
          ) : null}

          <section className="detail-section">
            <h2>Tasting note</h2>
            <p className="tasting-note">{wine.tastingNote || "No tasting note recorded yet."}</p>
            <div className="reviewer-line">
              Tasted by <strong>{wine.reviewer || "Vintage Searcher Panel"}</strong>
              {wine.reviewDate ? ` · ${wine.reviewDate}` : ""}
              {wine.source === "live" ? " · Data from WineAPI" : ""}
            </div>
            <Link
              href={`/sommelier?wine=${encodeURIComponent(wine.id)}`}
              className="inline-cta"
            >
              就这款酒问问 AI 侍酒师 →
            </Link>
          </section>

          <WineNotesPanel wine={{ id: wine.id, name: wine.name, winery: wine.winery }} />

          {wine.scores?.length ? (
            <section className="detail-section">
              <h2>Panel and reference scores</h2>
              <div className="chart-wrap">
                {wine.scores.map((score, index) => (
                  <div className="spec-row" key={index} style={{ padding: "14px 20px" }}>
                    <span>{score.reviewer}</span>
                    <strong>{score.text || score.score}</strong>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <section className="detail-section">
            <h2>More from {wine.region || "this style"}</h2>
            <div className="wine-grid" style={{ gridTemplateColumns: "repeat(2, 1fr)" }}>
              {fallbackRelated.slice(0, 2).map((item) => (
                <Link key={item.id} href={`/wines/${item.id}`} className="wine-card">
                  <div className="wine-card-image">
                    {item.image ? <Image src={item.image} alt="" fill sizes="(max-width: 820px) 100vw, 25vw" /> : null}
                    <div className="score-badge">
                      {scoreOutOf100(item)}
                      <small>/ 100</small>
                    </div>
                  </div>
                  <div className="wine-card-body">
                    <span className="wine-card-origin">
                      {item.country} · {item.region} · {item.vintage}
                    </span>
                    <h3>{item.name}</h3>
                    <div className="wine-card-producer">{item.winery}</div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        </div>

        <aside className="detail-sidebar">
          <div className="sidebar-block">
            <h3>At a glance</h3>
            <Spec
              label="VS score"
              value={scoreOutOf100(wine) ? `${scoreOutOf100(wine)} / 100` : null}
            />
            <Spec label="Vintage" value={wine.vintage || "NV"} />
            <Spec label="Type" value={wine.type} />
            <Spec label="Body" value={wine.body} />
            <Spec label="Acidity" value={wine.acidity} />
            <Spec label="Drink from" value={wine.drinkFrom} />
            <Spec label="Drink to" value={wine.drinkTo} />
          </div>

          <div className="sidebar-block">
            <h3>Grape varieties</h3>
            <div className="pairing-list">
              {wine.grapes.map((grape) => (
                <Link key={grape} href={`/search?grape=${encodeURIComponent(grape)}`}>
                  <span>{grape}</span>
                </Link>
              ))}
            </div>
          </div>

          {wine.pairings?.length ? (
            <div className="sidebar-block">
              <h3>Food pairings</h3>
              <div className="pairing-list">
                {wine.pairings.map((pairing) => (
                  <span key={pairing}>{pairing}</span>
                ))}
              </div>
            </div>
          ) : null}

          {wine.price ? (
            <div className="sidebar-block">
              <h3>Indicative price</h3>
              <div className="price-line">
                {wine.price.currency} {wine.price.min}–{wine.price.max}
              </div>
            </div>
          ) : null}

          {wine.prices?.length ? (
            <div className="sidebar-block">
              <h3>Merchant offers</h3>
              {wine.prices.slice(0, 4).map((offer, index) => (
                <div className="spec-row" key={index}>
                  <span>{offer.merchantName}</span>
                  <strong>
                    {offer.currency} {offer.price}
                  </strong>
                </div>
              ))}
            </div>
          ) : null}
        </aside>
      </div>
    </main>
  );
}
