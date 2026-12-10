import { Suspense } from "react";

import SearchClient from "@/components/SearchClient";

export const metadata = {
  title: "Search wines",
  description: "Search wines, producers, vintages, regions and grapes.",
};

function SearchSkeleton() {
  return (
    <main id="main" className="state-page state-page--loading" aria-busy="true">
      <div className="container state-inner">
        <div className="skeleton skeleton-eyebrow" />
        <div className="skeleton skeleton-title" />
        <div className="skeleton skeleton-line" />
        <div className="skeleton skeleton-line skeleton-line--short" />
        <p className="visually-hidden" role="status">
          Loading search
        </p>
      </div>
    </main>
  );
}

export default async function SearchPage({ searchParams }) {
  const params = await searchParams;
  return (
    <Suspense fallback={<SearchSkeleton />}>
      <SearchClient initialQuery={params?.q || ""} />
    </Suspense>
  );
}
