import Link from "next/link";
import { articles } from "@/lib/local-data";
import LiveArticles from "@/components/LiveArticles";
import SubscribeForm from "@/components/SubscribeForm";

export const metadata = {
  title: "Articles",
  description: "Features, tasting articles and wine knowledge.",
};

function formatDate(date) {
  return new Date(date).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function ArticlesPage() {
  return (
    <main id="main">
      <section className="page-hero">
        <div className="container narrow">
          <span className="kicker">Articles</span>
          <h1>Stories from the world of wine</h1>
          <p>
            Tasting features, regional reports and the knowledge behind every
            great bottle.
          </p>
        </div>
      </section>

      <section className="section-block container">
        <div className="region-grid">
          {articles.map((article) => (
            <article key={article.id} className="region-tile" style={{ minHeight: 280 }}>
              <span className="kicker">{article.category}</span>
              <h3>{article.title}</h3>
              <span>
                {formatDate(article.date)} · {article.readTime}
              </span>
            </article>
          ))}
        </div>
      </section>

      <LiveArticles />

      <section className="section-block container">
        <div className="subscribe-block">
          <div>
            <span className="kicker">Newsletter</span>
            <h2>Get the weekly digest</h2>
            <p>
              One email a week: the newest tasting notes, wine of the week and
              the vintages worth watching.
            </p>
          </div>
          <SubscribeForm />
        </div>
      </section>

      <section className="container section-block" style={{ paddingTop: 0 }}>
        <Link href="/studio" className="section-link">
          编辑部入口：写一篇新文章 →
        </Link>
      </section>
    </main>
  );
}
