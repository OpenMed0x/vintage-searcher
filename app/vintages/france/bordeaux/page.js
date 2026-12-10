import Link from "next/link";

export const metadata = {
  title: "Bordeaux vintage chart",
  description: "A guide to Bordeaux vintages from 2016 to 2025.",
};

const vintages = [
  {
    year: 2025,
    character: "Fresh · Structured · Promising",
    weather: "Warm growing season with a relatively early harvest.",
    harvest: "Early harvest with good ripeness and freshness.",
    drinking: "2030–2055",
    note: "A vintage with the potential for concentrated wines while retaining freshness.",
  },
  {
    year: 2024,
    character: "Fresh · Uneven · Classical",
    weather: "A challenging growing season with substantial rainfall.",
    harvest: "Harvest timing and vineyard management were particularly important.",
    drinking: "2028–2045",
    note: "A more classical profile, with significant differences between estates and appellations.",
  },
  {
    year: 2023,
    character: "Ripe · Fresh · Varied",
    weather: "Warm conditions combined with periods of rainfall.",
    harvest: "Harvest decisions strongly influenced the final style of the wines.",
    drinking: "2028–2050",
    note: "Quality varies considerably according to location, vineyard and producer.",
  },
  {
    year: 2022,
    character: "Rich · Powerful · Long-lived",
    weather: "A very warm and dry growing season.",
    harvest: "Early picking helped preserve freshness in the best vineyards.",
    drinking: "2030–2060",
    note: "A powerful vintage capable of producing deeply concentrated and ageworthy wines.",
  },
  {
    year: 2021,
    character: "Fresh · Light · Classical",
    weather: "A difficult growing season marked by frost and variable weather.",
    harvest: "Later ripening and careful selection were important.",
    drinking: "2025–2040",
    note: "A more restrained vintage with freshness and relatively moderate alcohol.",
  },
  {
    year: 2020,
    character: "Rich · Fresh · Structured",
    weather: "Warm and relatively dry conditions during much of the season.",
    harvest: "An early harvest produced ripe and structured fruit.",
    drinking: "2028–2055",
    note: "An important vintage combining richness with acidity and structure.",
  },
  {
    year: 2019,
    character: "Elegant · Concentrated · Balanced",
    weather: "A warm season with some significant heat during summer.",
    harvest: "Good ripeness was achieved while retaining useful acidity.",
    drinking: "2027–2050",
    note: "Balanced wines with both concentration and freshness.",
  },
  {
    year: 2018,
    character: "Powerful · Ripe · Generous",
    weather: "Warm conditions with substantial rainfall earlier in the season.",
    harvest: "A warm late season allowed excellent ripening.",
    drinking: "2027–2050",
    note: "Rich and generous wines, particularly successful in well-drained vineyards.",
  },
  {
    year: 2017,
    character: "Elegant · Fresh · Variable",
    weather: "Spring frost caused significant regional differences.",
    harvest: "Early ripening followed a challenging start to the season.",
    drinking: "2024–2040",
    note: "A heterogeneous vintage, with substantial variation between properties.",
  },
  {
    year: 2016,
    character: "Classic · Structured · Long-lived",
    weather: "A wet first half was followed by a much drier second half.",
    harvest: "Excellent late-season conditions supported slow and complete ripening.",
    drinking: "2028–2055",
    note: "A structured vintage with considerable ageing potential.",
  },
];

export default function BordeauxVintagePage() {
  return (
    <main id="main">
      <section className="page-hero">
        <div className="container narrow">
          <div className="breadcrumb">
            <Link href="/vintages">Vintages</Link>
            <span>/</span>
            <Link href="/regions">France</Link>
            <span>/</span>
            <span>Bordeaux</span>
          </div>
          <span className="kicker">France · Bordeaux</span>
          <h1>Bordeaux vintage chart</h1>
          <p>
            A guide to Bordeaux vintages, bringing together growing-season
            conditions, harvest characteristics, wine style and expected
            ageing potential.
          </p>
        </div>
      </section>

      <section className="section-block container">
        <div className="section-head">
          <div>
            <span className="kicker">Vintage guide</span>
            <h2>2016–2025</h2>
            <p>
              Vintage descriptions provide context rather than reducing a year
              to a single numerical score.
            </p>
          </div>
          <Link href="/search?region=Bordeaux" className="link-arrow">
            Bordeaux wines <span>→</span>
          </Link>
        </div>

        <div className="chart-wrap">
          {vintages.map((vintage) => (
            <article key={vintage.year} className="chart-row" style={{ alignItems: "start" }}>
              <div className="chart-year">{vintage.year}</div>
              <div>
                <h3
                  style={{
                    margin: "0 0 10px",
                    color: "var(--purple)",
                    fontFamily: "var(--serif)",
                    fontSize: 19,
                    fontWeight: 400,
                  }}
                >
                  {vintage.character}
                </h3>
                <p className="chart-note" style={{ marginBottom: 14 }}>
                  {vintage.note}
                </p>
                <div className="spec-row"><span>Growing season</span><strong>{vintage.weather}</strong></div>
                <div className="spec-row"><span>Harvest</span><strong>{vintage.harvest}</strong></div>
                <div className="spec-row"><span>Drinking window</span><strong>{vintage.drinking}</strong></div>
              </div>
              <div className="chart-label">{vintage.drinking}</div>
            </article>
          ))}
        </div>
      </section>

      <section className="cta-band">
        <div className="container cta-inner">
          <h2>Explore Bordeaux further</h2>
          <p>Tasting notes, producers and everything else this great region has to offer.</p>
          <Link href="/regions/bordeaux" className="cta-button">
            Bordeaux region
          </Link>
        </div>
      </section>
    </main>
  );
}
