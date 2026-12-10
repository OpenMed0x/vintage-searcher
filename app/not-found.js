import Link from "next/link";

const suggestions = [
  ["Search the tasting notes", "/search", "Find a wine, producer or region"],
  ["Vintage chart", "/vintages", "Quality by year across regions"],
  ["Wine index", "/wines", "Everything we have reviewed"],
  ["Editorial", "/articles", "Features and vintage reports"],
];

export default function NotFound() {
  return (
    <main id="main" className="state-page">
      <div className="container state-inner">
        <p className="eyebrow">404</p>
        <h1>We cannot find that page</h1>
        <p className="state-lead">
          The link may be old, or the wine may have been renamed. These pages
          are a good place to pick up the trail.
        </p>

        <div className="state-cards">
          {suggestions.map(([label, href, hint]) => (
            <Link key={href} href={href} className="state-card">
              <span>{label}</span>
              <small>{hint}</small>
            </Link>
          ))}
        </div>

        <div className="state-actions">
          <Link className="state-link" href="/">
            Back to home
          </Link>
        </div>
      </div>
    </main>
  );
}
