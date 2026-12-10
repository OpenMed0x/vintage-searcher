"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

const suggestions = ["Bordeaux 2016", "Barolo", "Champagne", "Riesling"];

export default function HomeSearchForm() {
  const t = useTranslations("search");
  const [query, setQuery] = useState("");
  const router = useRouter();

  function submit(event) {
    event.preventDefault();
    if (!query.trim()) return;
    router.push(`/search?q=${encodeURIComponent(query.trim())}`);
  }

  return (
    <div>
      <form className="big-search" onSubmit={submit}>
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder={t("placeholder")}
          aria-label={t("aria")}
        />
        <button type="submit">{t("button")} →</button>
      </form>
      <div className="search-suggestions">
        <span style={{ color: "var(--grey)", fontSize: 11, alignSelf: "center" }}>
          {t("popular")}
        </span>
        {suggestions.map((item) => (
          <a key={item} href={`/search?q=${encodeURIComponent(item)}`}>
            {item}
          </a>
        ))}
      </div>
    </div>
  );
}
