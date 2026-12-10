"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useState } from "react";
import { getArticleBySlug } from "@/lib/user-data";

export default function ArticleDetailClient({ slug }) {
  const [article, setArticle] = useState(null);
  const [state, setState] = useState("loading");

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const row = await getArticleBySlug(slug);
        if (!active) return;
        setArticle(row);
        setState(row ? "ready" : "missing");
      } catch {
        if (active) setState("missing");
      }
    })();

    return () => {
      active = false;
    };
  }, [slug]);

  if (state === "loading") {
    return (
      <main id="main" className="container article-page">
        <p className="note-empty">Loading article…</p>
      </main>
    );
  }

  if (state === "missing" || !article) {
    return (
      <main id="main" className="container article-page">
        <span className="kicker">Not found</span>
        <h1>This article isn&apos;t published</h1>
        <p>It may still be a draft, or the link is out of date.</p>
        <Link href="/articles" className="button-primary">
          Back to articles
        </Link>
      </main>
    );
  }

  const paragraphs = (article.body || article.excerpt || "")
    .split(/\n{1,}/)
    .map((line) => line.trim())
    .filter(Boolean);

  return (
    <main id="main">
      <section className="page-hero">
        <div className="container narrow">
          <span className="kicker">{article.category}</span>
          <h1>{article.title}</h1>
          <p>
            {article.author}
            {article.published_at
              ? ` · ${new Date(article.published_at).toLocaleDateString("en-GB", {
                  day: "numeric",
                  month: "long",
                  year: "numeric",
                })}`
              : ""}
          </p>
        </div>
      </section>

      <section className="container narrow article-page">
        {article.image ? (
          <Image
            src={article.image}
            alt=""
            width={1200}
            height={675}
            className="article-cover"
          />
        ) : null}

        {article.excerpt ? <p className="article-lede">{article.excerpt}</p> : null}

        {paragraphs.map((paragraph, index) => (
          <p key={index}>{paragraph}</p>
        ))}

        <div className="article-footer">
          <Link href="/articles" className="button-ghost">
            All articles
          </Link>
          <Link href="/studio" className="studio-preview">
            在编辑室修改 →
          </Link>
        </div>
      </section>
    </main>
  );
}
