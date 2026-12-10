"use client";
import Image from "next/image";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { countries, grapes, regions } from "@/lib/local-data";
import { wineTitleWithVintage } from "@/lib/display";

const PAGE_SIZE = 12;

const types = ["Red", "White", "Sparkling", "Sweet"];
const scoreOptions = [
  { value: "", label: "Any score" },
  { value: "16", label: "16+ / 20" },
  { value: "17", label: "17+ / 20" },
  { value: "18", label: "18+ / 20" },
];

function FilterGroup({ title, options, value, onChange }) {
  return (
    <div className="filter-group">
      <h4>{title}</h4>
      <div className="filter-options">
        <button
          type="button"
          className={!value ? "active" : ""}
          onClick={() => onChange("")}
        >
          All
        </button>
        {options.map((option) => {
          const val = typeof option === "string" ? option : option.value;
          const label = typeof option === "string" ? option : option.label;
          return (
            <button
              key={val}
              type="button"
              className={value === val ? "active" : ""}
              onClick={() => onChange(val)}
            >
              {label}
            </button>
          );
        })}
      </div>
    </div>
  );
}

const emptyFilters = {
  type: "",
  country: "",
  region: "",
  vintage: "",
  grape: "",
  minScore: "",
};

export default function SearchClient({ initialQuery = "" }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const firstUrlSync = useRef(true);

  const [query, setQuery] = useState(initialQuery || searchParams.get("q") || "");
  const [submitted, setSubmitted] = useState(
    initialQuery || searchParams.get("q") || "",
  );
  const [filters, setFilters] = useState(() => ({
    type: searchParams.get("type") || "",
    country: searchParams.get("country") || "",
    region: searchParams.get("region") || "",
    vintage: searchParams.get("vintage") || "",
    grape: searchParams.get("grape") || "",
    minScore: searchParams.get("minScore") || "",
  }));
  const [sort, setSort] = useState(searchParams.get("sort") || "relevance");
  const [page, setPage] = useState(
    Math.max(0, Number(searchParams.get("page") || 1) - 1),
  );
  const [data, setData] = useState({ wines: [], total: 0, source: "local" });
  const [loading, setLoading] = useState(true);
  const [suggestions, setSuggestions] = useState([]);
  const [typing, setTyping] = useState(false);

  useEffect(() => {
    let active = true;

    const params = new URLSearchParams({
      q: submitted,
      ...Object.fromEntries(Object.entries(filters).filter(([, v]) => v)),
      sort,
      limit: String(PAGE_SIZE),
      offset: String(page * PAGE_SIZE),
    });

    fetch(`/api/search?${params.toString()}`)
      .then((res) => res.json())
      .then((json) => {
        if (!active) return;
        setData(json);
        setLoading(false);
      })
      .catch(() => {
        if (!active) return;
        setData({ wines: [], total: 0, source: "local" });
        setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [submitted, filters, sort, page]);

  useEffect(() => {
    if (firstUrlSync.current) {
      firstUrlSync.current = false;
      return;
    }

    const params = new URLSearchParams();
    if (submitted) params.set("q", submitted);
    Object.entries(filters).forEach(([key, value]) => {
      if (value) params.set(key, value);
    });
    if (sort !== "relevance") params.set("sort", sort);
    if (page > 0) params.set("page", String(page + 1));

    const queryString = params.toString();
    router.replace(`${pathname}${queryString ? `?${queryString}` : ""}`, {
      scroll: false,
    });
  }, [submitted, filters, sort, page, router, pathname]);

  useEffect(() => {
    const term = query.trim();
    let active = true;

    if (!typing) {
      return () => {
        active = false;
      };
    }

    const timer = setTimeout(async () => {
      if (!term) {
        if (active) setSuggestions([]);
        return;
      }

      try {
        const res = await fetch(`/api/suggest?q=${encodeURIComponent(term)}`);
        const json = await res.json();
        if (active) setSuggestions(json.items || []);
      } catch {
        if (active) setSuggestions([]);
      }
    }, 250);

    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [query, typing]);

  function setFilter(key, value) {
    setLoading(true);
    setPage(0);
    setFilters((prev) => ({ ...prev, [key]: value }));
  }

  function reset() {
    setQuery("");
    setTyping(false);
    setLoading(true);
    setSubmitted("");
    setFilters(emptyFilters);
    setSort("relevance");
    setPage(0);
    setSuggestions([]);
  }

  function submitSearch(value) {
    setLoading(true);
    setPage(0);
    setSubmitted(value.trim());
    setSuggestions([]);
    setTyping(false);
  }

  const sortedWines = data.wines;
  const pages = Math.max(1, Math.ceil(data.total / PAGE_SIZE));
  const activeFilterCount = Object.values(filters).filter(Boolean).length;

  return (
    <main id="main">
      <section className="page-hero">
        <div className="container narrow">
          <span className="kicker">Vintage Searcher</span>
          <h1>Search</h1>
          <p>
            Search wines, producers, vintages, regions and grapes across our
            tasting-note library.
          </p>
          <div className="search-box-wrap">
            <form
              className="search-form"
              onSubmit={(event) => {
                event.preventDefault();
                submitSearch(query);
              }}
            >
              <span>⌕</span>
              <input
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setTyping(true);
                }}
                placeholder="Producer, wine, vintage, region..."
                aria-label="Search"
              />
              {query ? (
                <button
                  type="button"
                  className="clear-button"
                  aria-label="Clear search"
                  onClick={() => {
                    setQuery("");
                    setTyping(false);
                    submitSearch("");
                  }}
                >
                  <span aria-hidden="true">×</span>
                </button>
              ) : null}
              <button type="submit">Search</button>
            </form>
            {typing && suggestions.length > 0 ? (
              <div className="search-suggestions">
                {suggestions.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="suggestion-item"
                    onMouseDown={(event) => event.preventDefault()}
                    onClick={() => {
                      setQuery(item.label);
                      setTyping(false);
                      submitSearch(item.label);
                    }}
                  >
                    <span>{item.label}</span>
                    <small>
                      {item.region}
                      {item.score ? ` · ${Number(item.score).toFixed(1)}/20` : ""}
                    </small>
                  </button>
                ))}
              </div>
            ) : null}
          </div>
        </div>
      </section>

      <div className="container search-layout">
        <aside className="filter-panel">
          <span className="filter-title">
            Narrow your search{activeFilterCount ? ` (${activeFilterCount})` : ""}
          </span>

          <FilterGroup
            title="Wine type"
            options={types}
            value={filters.type}
            onChange={(v) => setFilter("type", v)}
          />
          <FilterGroup
            title="Country"
            options={countries}
            value={filters.country}
            onChange={(v) => setFilter("country", v)}
          />
          <FilterGroup
            title="Region"
            options={regions.map((r) => r.name)}
            value={filters.region}
            onChange={(v) => setFilter("region", v)}
          />
          <FilterGroup
            title="Grape variety"
            options={grapes}
            value={filters.grape}
            onChange={(v) => setFilter("grape", v)}
          />
          <FilterGroup
            title="Vintage"
            options={Array.from({ length: 16 }, (_, i) => String(2025 - i))}
            value={filters.vintage}
            onChange={(v) => setFilter("vintage", v)}
          />
          <FilterGroup
            title="Score"
            options={scoreOptions}
            value={filters.minScore}
            onChange={(v) => setFilter("minScore", v)}
          />

          <button type="button" className="reset-button" onClick={reset}>
            Reset all filters
          </button>
        </aside>

        <section>
          <div className="results-head">
            <span>
              {loading ? "Searching…" : `${data.total} result${data.total === 1 ? "" : "s"}`}
              {submitted ? ` for “${submitted}”` : ""}
            </span>
            <select
              value={sort}
              aria-label="Sort results"
              onChange={(event) => setSort(event.target.value)}
            >
              <option value="relevance">Sort: relevance</option>
              <option value="score">Sort: highest score</option>
              <option value="vintage">Sort: newest vintage</option>
              <option value="price">Sort: lowest price</option>
              <option value="name">Sort: name A–Z</option>
            </select>
          </div>

          {loading ? (
            <div className="empty-state">
              <h3>Loading…</h3>
            </div>
          ) : sortedWines.length === 0 ? (
            <div className="empty-state">
              <h3>No results found</h3>
              <p>Try another wine, producer, region or vintage — or reset your filters.</p>
              <button
                type="button"
                className="filter-chip"
                style={{ marginTop: 20 }}
                onClick={reset}
              >
                Reset search
              </button>
            </div>
          ) : (
            <>
              <div className="result-list">
                {sortedWines.map((wine) => (
                  <Link key={wine.id} href={`/wines/${wine.id}`} className="result-item">
                    <div className="result-thumb">
                      {wine.image ? <Image src={wine.image} alt="" fill sizes="60px" /> : null}
                    </div>
                    <div>
                      <span className="result-type">
                        {wine.type} · {wine.country}
                      </span>
                      <h3>
                        {wineTitleWithVintage(wine)}
                      </h3>
                      <p>
                        {wine.region}
                        {wine.grapes.length ? ` · ${wine.grapes.join(", ")}` : ""}
                      </p>
                    </div>
                    <div className="result-right">
                      {wine.score ? (
                        <span className="result-score">{Number(wine.score).toFixed(1)}</span>
                      ) : null}
                      <span className="result-arrow">→</span>
                    </div>
                  </Link>
                ))}
              </div>

              {pages > 1 ? (
                <div className="pagination">
                  {Array.from({ length: pages }, (_, i) => (
                    <button
                      key={i}
                      type="button"
                      className={i === page ? "active" : ""}
                      aria-current={i === page ? "page" : undefined}
                      aria-label={`Page ${i + 1}`}
                      onClick={() => {
                        setLoading(true);
                        setPage(i);
                      }}
                    >
                      {i + 1}
                    </button>
                  ))}
                </div>
              ) : null}
            </>
          )}
        </section>
      </div>
    </main>
  );
}
