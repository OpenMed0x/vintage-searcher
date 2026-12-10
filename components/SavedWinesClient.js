"use client";

import Image from "next/image";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AuthGate from "./AuthGate";
import { useProfile } from "@/hooks/useProfile";
import {
  FREE_LIMITS,
  listSavedWines,
  readableError,
  removeWineFromCellar,
} from "@/lib/user-data";

export default function SavedWinesClient() {
  const { isMember, loading: profileLoading } = useProfile();
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      const data = await listSavedWines();
      setRows(data);
      setMessage("");
    } catch (error) {
      setMessage(readableError(error));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const data = await listSavedWines();
        if (active) setRows(data);
      } catch (error) {
        if (active) setMessage(readableError(error));
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  async function remove(wineId) {
    setBusyId(wineId);
    try {
      await removeWineFromCellar(wineId);
      setRows((prev) => prev.filter((row) => row.wine_id !== wineId));
    } catch (error) {
      setMessage(readableError(error));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AuthGate
      title="Sign in to open your cellar"
      description="Your saved bottles live in your account, so they follow you across devices."
    >
      <div className="cellar-toolbar">
        <span>
          {rows.length} 款酒
          {!profileLoading && !isMember
            ? ` · 免费额度 ${FREE_LIMITS.savedWines} 款`
            : " · 会员不限"}
        </span>
        <div className="cellar-toolbar-actions">
          <Link href="/search" className="button-ghost small">
            去找酒
          </Link>
          <Link href="/sommelier" className="button-ghost small">
            问侍酒师
          </Link>
        </div>
      </div>

      {message ? <p className="note-message">{message}</p> : null}

      {loading ? (
        <p className="note-empty">Loading your cellar…</p>
      ) : rows.length === 0 ? (
        <div className="empty-block">
          <h3>酒窖还是空的</h3>
          <p>在任意酒款页面点「加入我的酒窖」，就会出现在这里。</p>
          <Link href="/wines" className="button-primary">
            浏览酒款
          </Link>
        </div>
      ) : (
        <ul className="cellar-grid">
          {rows.map((row) => (
            <li key={row.id} className="cellar-card">
              <Link href={`/wines/${row.wine_id}`} className="cellar-thumb">
                {row.image ? (
                  <Image
                    src={row.image}
                    alt=""
                    fill
                    sizes="(max-width: 820px) 32vw, 160px"
                  />
                ) : (
                  <span className="cellar-noimage">VS</span>
                )}
              </Link>
              <div className="cellar-info">
                <span className="wine-card-origin">
                  {row.country} {row.region ? `· ${row.region}` : ""}{" "}
                  {row.wine_vintage ? `· ${row.wine_vintage}` : ""}
                </span>
                <Link href={`/wines/${row.wine_id}`} className="cellar-name">
                  {row.wine_name}
                </Link>
                <span className="cellar-producer">{row.winery}</span>
                <div className="cellar-meta">
                  {row.score != null ? (
                    <span className="cellar-score">{Number(row.score).toFixed(1)}/20</span>
                  ) : null}
                  {row.price ? <span>{row.price}</span> : null}
                </div>
              </div>
              <button
                type="button"
                className="cellar-remove"
                onClick={() => remove(row.wine_id)}
                disabled={busyId === row.wine_id}
                aria-label={`Remove ${row.wine_name}`}
              >
                {busyId === row.wine_id ? "…" : "移除"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </AuthGate>
  );
}
