"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { listPublishedArticles } from "@/lib/user-data";

function formatDate(value) {
  if (!value) return "Just published";
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function LiveArticles() {
  const [articles, setArticles] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const rows = await listPublishedArticles();
        if (active) setArticles(rows);
      } catch {
        if (active) setArticles([]);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  if (loading || articles.length === 0) return null;

  return (
    <section className="section-block container">
      <div className="section-head">
        <div>
          <span className="kicker">From the studio</span>
          <h2>Freshly published</h2>
        </div>
        <Link href="/studio" className="section-link">
          Write in the studio →
        </Link>
      </div>

      <div className="region-grid">
        {articles.map((article) => (
          <article key={article.id} className="region-tile" style={{ minHeight: 260 }}>
            <span className="kicker">{article.category}</span>
            <h3>
              <Link href={`/articles/${article.slug}`}>{article.title}</Link>
            </h3>
            <span>
              {formatDate(article.published_at)} · {article.author}
            </span>
            {article.excerpt ? <p className="live-excerpt">{article.excerpt}</p> : null}
          </article>
        ))}
      </div>
    </section>
  );
}
