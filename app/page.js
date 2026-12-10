import Link from "next/link";
import Image from "next/image";
import { getTranslations } from "next-intl/server";
import { getHomeData } from "@/lib/wine-api";
import { hasScore, scoreOutOf100 } from "@/lib/display";
import HomeSearchForm from "@/components/HomeSearchForm";

function WineCard({ wine, labels }) {
  return (
    <Link href={`/wines/${wine.id}`} className="wine-card">
      <div className="wine-card-image">
        {wine.image ? (
          <Image src={wine.image} alt={wine.designation} fill sizes="(max-width: 820px) 100vw, 25vw" />
        ) : null}
        {hasScore(wine) ? (
          <div className="score-badge">
            {scoreOutOf100(wine)}
            <small>/ 100</small>
          </div>
        ) : null}
      </div>
      <div className="wine-card-body">
        <span className="wine-card-origin">
          {wine.country} · {wine.region} · {wine.vintage || labels.noVintage}
        </span>
        <h3>{wine.name}</h3>
        <div className="wine-card-producer">{wine.winery}</div>
        <p className="wine-card-note">{wine.tastingNote}</p>
        <div className="wine-card-footer">
          <span>{wine.type}</span>
          <span>{labels.readNote} →</span>
        </div>
      </div>
    </Link>
  );
}

function formatDate(date) {
  return new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default async function Home() {
  const [data, t] = await Promise.all([getHomeData(), getTranslations("home")]);
  const [lead, second, third] = data.articles;
  const cardLabels = {
    readNote: t("cardReadNote"),
    noVintage: t("noVintage"),
  };

  return (
    <main id="main">
      {/* Editorial hero */}
      <section className="home-hero">
        <div className="container hero-grid">
          <article className="story-main">
            <div className="story-main-image">
              <Image src={lead.image} alt="" fill sizes="(max-width: 1080px) 100vw, 60vw" priority />
              <span className="image-tag">{lead.category}</span>
            </div>
            <div className="story-main-body">
              <span className="kicker">{lead.category}</span>
              <h1>{lead.title}</h1>
              <p className="standfirst">{lead.excerpt}</p>
              <div className="byline">
                <span className="byline-avatar">VS</span>
                <div>
                  <strong>{lead.author}</strong>
                  <span>
                    {formatDate(lead.date)} · {lead.readTime}
                  </span>
                </div>
              </div>
            </div>
          </article>

          <aside className="hero-side">
            <article className="side-feature">
              <div className="side-feature-image">
                <Image src={second.image} alt="" fill sizes="(max-width: 1080px) 100vw, 30vw" />
              </div>
              <div className="side-feature-body">
                <span className="kicker">{second.category}</span>
                <h2>{second.title}</h2>
                <div className="byline">
                  <div>
                    <strong>{second.author}</strong>
                    <span>{second.readTime}</span>
                  </div>
                </div>
              </div>
            </article>

            <div className="compact-list">
              <article className="compact-item">
                <div className="compact-item-image">
                  <Image src={third.image} alt="" fill sizes="180px" />
                </div>
                <div className="compact-item-body">
                  <span className="kicker">{third.category}</span>
                  <h3>{third.title}</h3>
                  <time>{third.readTime}</time>
                </div>
              </article>

              <Link href="/wines" className="compact-item">
                <div className="compact-item-image">
                  <Image src={data.wineOfTheWeek.image} alt="" fill sizes="180px" />
                </div>
                <div className="compact-item-body">
                  <span className="kicker">{t("cardDbKicker")}</span>
                  <h3>{t("cardLatest")}</h3>
                  <time>{t("cardExploreDb")} →</time>
                </div>
              </Link>

              <Link href="/vintages" className="compact-item">
                <div className="compact-item-image" style={{ background: "#e1dce4" }} />
                <div className="compact-item-body">
                  <span className="kicker">{t("cardVintagesKicker")}</span>
                  <h3>{t("cardYears")}</h3>
                  <time>{t("cardYearsCta")} →</time>
                </div>
              </Link>
            </div>
          </aside>
        </div>
      </section>

      {/* Search */}
      <section className="home-search">
        <div className="container home-search-inner">
          <div>
            <span className="kicker">{t("searchKicker")}</span>
            <h2>
              {t("searchTitle1")}
              <br />
              {t("searchTitle2")}
            </h2>
            <p>{t("searchBody")}</p>
          </div>
          <HomeSearchForm />
        </div>
      </section>

      {/* Tasting notes */}
      <section className="section-block container">
        <div className="section-head">
          <div>
            <span className="kicker">{t("notesKicker")}</span>
            <h2>{t("notesTitle")}</h2>
            <p>{t("notesBody")}</p>
          </div>
          <Link href="/wines" className="link-arrow">
            {t("notesLink")} <span>→</span>
          </Link>
        </div>
        <div className="wine-grid">
          {data.recent.slice(0, 4).map((wine) => (
            <WineCard key={wine.id} wine={wine} labels={cardLabels} />
          ))}
        </div>
      </section>

      {/* Wine of the week */}
      <section className="band">
        <div className="container">
          <div className="section-head">
            <div>
              <span className="kicker">{t("wowKicker")}</span>
              <h2>{t("wowTitle")}</h2>
            </div>
            <Link href="/wines" className="link-arrow">
              {t("wowLink")} <span>→</span>
            </Link>
          </div>
          <div className="wow-grid">
            <div className="wow-image">
              <Image src={data.wineOfTheWeek.image} alt="" fill sizes="(max-width: 1080px) 100vw, 45vw" />
            </div>
            <div className="wow-body">
              <span className="kicker">
                {t("wowPublished", { date: formatDate(data.wineOfTheWeek.published) })}
              </span>
              <h2>{data.wineOfTheWeek.headline}</h2>
              <p>{data.wineOfTheWeek.text}</p>
              <div className="wow-wine">
                {data.wineOfTheWeek.wine ? (
                  <>
                    <div className="score-badge" style={{ position: "static" }}>
                      {Number(data.wineOfTheWeek.wine.score).toFixed(1)}
                      <small>/ 20</small>
                    </div>
                    <div>
                      <strong>{data.wineOfTheWeek.wine.designation}</strong>
                      <span>
                        {data.wineOfTheWeek.wine.winery} · {data.wineOfTheWeek.wine.vintage}
                      </span>
                    </div>
                  </>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Years */}
      <section className="section-block container">
        <div className="section-head">
          <div>
            <span className="kicker">{t("vintagesKicker")}</span>
            <h2>{t("vintagesTitle")}</h2>
            <p>{t("vintagesBody")}</p>
          </div>
          <Link href="/vintages" className="link-arrow">
            {t("vintagesLink")} <span>→</span>
          </Link>
        </div>
        <div className="year-grid">
          {data.vintages.map((vintage) => (
            <Link key={vintage.year} href={`/vintages/${vintage.year}`}>
              {vintage.year}
              <span>{vintage.quality}</span>
            </Link>
          ))}
        </div>
      </section>

      {/* Regions */}
      <section className="section-block container" style={{ paddingTop: 0 }}>
        <div className="section-head">
          <div>
            <span className="kicker">{t("regionsKicker")}</span>
            <h2>{t("regionsTitle")}</h2>
          </div>
          <Link href="/regions" className="link-arrow">
            {t("regionsLink")} <span>→</span>
          </Link>
        </div>
        <div className="region-grid">
          {data.regions.slice(0, 8).map((region) => (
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

      {/* Membership */}
      <section className="cta-band">
        <div className="container cta-inner">
          <h2>{t("ctaTitle")}</h2>
          <p>{t("ctaBody")}</p>
          <Link href="/membership" className="cta-button">
            {t("ctaButton")}
          </Link>
        </div>
      </section>
    </main>
  );
}
