import { DATA_SOURCES, sourceStatusLabel } from "@/lib/data-sources";

export const metadata = {
  title: "Data sources",
  description:
    "Where Vintage Searcher's wine data and photography come from, and what each licence allows.",
};

export default function DataSourcesPage() {
  return (
    <main id="main">
      <section className="page-hero">
        <div className="container narrow">
          <span className="kicker">Data sources</span>
          <h1>Where the data comes from.</h1>
          <p>
            Every wine record on this site is either written by our panel or
            supplied by a named service. The licence position for each source is
            listed here, because a reference site is only worth trusting if you
            can see what it is standing on.
          </p>
        </div>
      </section>

      <section className="container narrow legal-page">
        {DATA_SOURCES.map((source) => (
          <section key={source.id} className="legal-section">
            <h2>{source.name}</h2>
            <p>
              <strong>Used for:</strong> {source.usedFor}
            </p>
            <p>
              <strong>Licence:</strong> {source.licence}
            </p>
            <p>
              <strong>Status:</strong> {sourceStatusLabel(source.status)}
              {source.url ? (
                <>
                  {" · "}
                  <a href={source.url} rel="noreferrer noopener" target="_blank">
                    source
                  </a>
                </>
              ) : null}
            </p>
          </section>
        ))}

        <p className="legal-updated">
          Tasting notes and scores on this site are written by the Vintage
          Searcher panel and are not quotations from any other publication.
        </p>
      </section>
    </main>
  );
}
