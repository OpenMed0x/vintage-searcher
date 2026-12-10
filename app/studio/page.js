import ArticleStudio from "@/components/ArticleStudio";

export const metadata = {
  title: "Editorial studio",
  description: "Write, save and publish articles straight into the site.",
  robots: { index: false, follow: false },
};

export default function StudioPage() {
  return (
    <main id="main">
      <section className="page-hero">
        <div className="container narrow">
          <span className="kicker">Editorial studio</span>
          <h1>Publish to the front page</h1>
          <p>
            Drafts are private to your account. Publishing puts the article on
            the Articles page immediately — no deploy needed. If you are not an
            editor, your piece is queued for review first.
          </p>
          <p>
            <a href="/studio/rsi">Recursive self-improvement →</a> — how the AI
            sommelier&rsquo;s own policy is measured and revised.
          </p>
          <p>
            <a href="/studio/errors">Error log →</a> — which failures are still
            happening, how often, and since which release.
          </p>
        </div>
      </section>

      <section className="container section-block">
        <ArticleStudio />
      </section>
    </main>
  );
}
