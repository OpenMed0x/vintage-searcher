import ArticleDetailClient from "@/components/ArticleDetailClient";
import { SITE_NAME, SITE_URL, articleUrl, getArticleForMeta } from "@/lib/feed";

function titleFromSlug(slug) {
  return slug
    .split("-")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const article = await getArticleForMeta(slug);

  const title = article?.title || titleFromSlug(slug);
  const description =
    article?.excerpt || "An article from the Vintage Searcher editorial studio.";

  return {
    title,
    description,
    alternates: {
      canonical: articleUrl(slug),
      types: { "application/rss+xml": `${SITE_URL}/feed.xml` },
    },
    openGraph: {
      type: "article",
      title,
      description,
      url: articleUrl(slug),
      siteName: SITE_NAME,
      images: article?.image ? [{ url: article.image }] : undefined,
      publishedTime: article?.date?.toISOString(),
    },
  };
}

export default async function ArticlePage({ params }) {
  const { slug } = await params;
  const article = await getArticleForMeta(slug);

  const jsonLd = article
    ? {
        "@context": "https://schema.org",
        "@type": "Article",
        headline: article.title,
        description: article.excerpt,
        image: article.image ? [article.image] : undefined,
        datePublished: article.date.toISOString(),
        dateModified: article.date.toISOString(),
        author: { "@type": "Person", name: article.author },
        publisher: { "@type": "Organization", name: SITE_NAME },
        mainEntityOfPage: articleUrl(slug),
        articleSection: article.category,
      }
    : null;

  return (
    <>
      {jsonLd ? (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
      ) : null}
      <ArticleDetailClient slug={slug} />
    </>
  );
}
