"use client";

import { useMemo, useState } from "react";
import Link from "next/link";

export default function VintageChart({ vintages }) {
  const [region, setRegion] = useState("");
  const [minScore, setMinScore] = useState("");
  const [order, setOrder] = useState("year");

  const regionOptions = useMemo(
    () => [...new Set(vintages.flatMap((v) => v.regions || []))].sort(),
    [vintages],
  );

  const rows = useMemo(() => {
    const list = vintages.filter((v) => {
      if (region && !(v.regions || []).includes(region)) return false;
      if (minScore && v.score < Number(minScore)) return false;
      return true;
    });

    if (order === "score") list.sort((a, b) => b.score - a.score);
    else if (order === "oldest") list.sort((a, b) => a.year - b.year);
    else list.sort((a, b) => b.year - a.year);

    return list;
  }, [vintages, region, minScore, order]);

  const average = rows.length
    ? (rows.reduce((sum, v) => sum + v.score, 0) / rows.length).toFixed(1)
    : "—";

  return (
    <>
      <div className="chart-controls">
        <label>
          Region
          <select value={region} onChange={(event) => setRegion(event.target.value)}>
            <option value="">All regions</option>
            {regionOptions.map((name) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Minimum score
          <select value={minScore} onChange={(event) => setMinScore(event.target.value)}>
            <option value="">Any</option>
            <option value="16">16+ / 20</option>
            <option value="17">17+ / 20</option>
            <option value="18">18+ / 20</option>
          </select>
        </label>
        <label>
          Order
          <select value={order} onChange={(event) => setOrder(event.target.value)}>
            <option value="year">Newest first</option>
            <option value="oldest">Oldest first</option>
            <option value="score">Highest score</option>
          </select>
        </label>
        <span className="chart-summary">
          {rows.length} vintages · average {average}/20
        </span>
      </div>

      <div className="chart-wrap">
        {rows.length === 0 ? (
          <div className="chart-empty">
            No vintages match those filters. Try a different region or score.
          </div>
        ) : (
          rows.map((vintage) => (
            <div className="chart-row" key={vintage.year}>
              <Link href={`/vintages/${vintage.year}`} className="chart-year">
                {vintage.year}
              </Link>
              <div>
                <div className="chart-bar-track">
                  <div
                    className="chart-bar-fill"
                    style={{ width: `${(vintage.score / 20) * 100}%` }}
                  />
                </div>
                <p className="chart-note">{vintage.note}</p>
                {(vintage.regions || []).length ? (
                  <div className="chart-tags">
                    {vintage.regions.map((name) => (
                      <span key={name}>{name}</span>
                    ))}
                  </div>
                ) : null}
              </div>
              <div className="chart-label">
                {vintage.quality} · {vintage.score.toFixed(1)}/20
              </div>
            </div>
          ))
        )}
      </div>
    </>
  );
}
