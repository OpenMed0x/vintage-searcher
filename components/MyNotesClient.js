"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AuthGate from "./AuthGate";
import { useProfile } from "@/hooks/useProfile";
import {
  FREE_LIMITS,
  countMyNotesThisMonth,
  deleteTastingNote,
  listMyNotes,
  readableError,
} from "@/lib/user-data";

function formatDate(value) {
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function MyNotesClient() {
  const { isMember } = useProfile();
  const [notes, setNotes] = useState([]);
  const [used, setUsed] = useState(0);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [busyId, setBusyId] = useState(null);

  const load = useCallback(async () => {
    try {
      const [rows, count] = await Promise.all([
        listMyNotes(),
        countMyNotesThisMonth(),
      ]);
      setNotes(rows);
      setUsed(count);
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
        const [rows, count] = await Promise.all([
          listMyNotes(),
          countMyNotesThisMonth(),
        ]);
        if (!active) return;
        setNotes(rows);
        setUsed(count);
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

  async function remove(id) {
    setBusyId(id);
    try {
      await deleteTastingNote(id);
      await load();
    } catch (error) {
      setMessage(readableError(error));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <AuthGate
      title="Sign in to keep your tasting notes"
      description="Notes are stored per account, and every note you write appears on the wine's page for other tasters."
    >
      <div className="cellar-toolbar">
        <span>
          {notes.length} 篇笔记
          {isMember ? " · 会员不限" : ` · 本月已写 ${used}/${FREE_LIMITS.notesPerMonth}`}
        </span>
        <Link href="/wines" className="button-ghost small">
          去写新笔记
        </Link>
      </div>

      {message ? <p className="note-message">{message}</p> : null}

      {loading ? (
        <p className="note-empty">Loading your notes…</p>
      ) : notes.length === 0 ? (
        <div className="empty-block">
          <h3>还没有笔记</h3>
          <p>打开任意酒款页面，点「写笔记」记录你的感受。</p>
          <Link href="/wines" className="button-primary">
            浏览酒款
          </Link>
        </div>
      ) : (
        <ul className="my-note-list">
          {notes.map((note) => (
            <li key={note.id} className="my-note-item">
              <div className="my-note-head">
                <Link href={`/wines/${note.wine_id}`} className="my-note-wine">
                  {note.wine_name}
                </Link>
                <span className="my-note-meta">
                  {formatDate(note.created_at)}
                  {note.score != null ? ` · ${Number(note.score).toFixed(1)}/20` : ""}
                  {note.drink_from || note.drink_to
                    ? ` · Drink ${note.drink_from ?? "?"}–${note.drink_to ?? "?"}`
                    : ""}
                </span>
              </div>
              <p>{note.note}</p>
              <button
                type="button"
                className="my-note-remove"
                onClick={() => remove(note.id)}
                disabled={busyId === note.id}
              >
                {busyId === note.id ? "…" : "删除"}
              </button>
            </li>
          ))}
        </ul>
      )}
    </AuthGate>
  );
}
