"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useAuth } from "./AuthProvider";
import { useProfile } from "@/hooks/useProfile";
import {
  FREE_LIMITS,
  addTastingNote,
  countMyNotesThisMonth,
  deleteTastingNote,
  listNotesForWine,
  readableError,
} from "@/lib/user-data";

function formatDate(value) {
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export default function WineNotesPanel({ wine }) {
  const { user } = useAuth();
  const { isMember } = useProfile();
  const [notes, setNotes] = useState([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [score, setScore] = useState("");
  const [text, setText] = useState("");
  const [drinkFrom, setDrinkFrom] = useState("");
  const [drinkTo, setDrinkTo] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    try {
      const rows = await listNotesForWine(wine.id);
      setNotes(rows);
    } catch {
      setNotes([]);
    } finally {
      setLoading(false);
    }
  }, [wine.id]);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const rows = await listNotesForWine(wine.id);
        if (active) setNotes(rows);
      } catch {
        if (active) setNotes([]);
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [wine.id]);

  async function submit(event) {
    event.preventDefault();
    if (!text.trim()) {
      setMessage("请先写点内容。");
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      if (!isMember) {
        const used = await countMyNotesThisMonth();
        if (used >= FREE_LIMITS.notesPerMonth) {
          setMessage(
            `免费账户每月可写 ${FREE_LIMITS.notesPerMonth} 篇笔记，升级会员后不限。`,
          );
          setBusy(false);
          return;
        }
      }

      await addTastingNote({
        wine,
        score,
        note: text.trim(),
        drinkFrom,
        drinkTo,
        user,
      });
      setText("");
      setScore("");
      setDrinkFrom("");
      setDrinkTo("");
      setOpen(false);
      setMessage("笔记已保存");
      await load();
    } catch (error) {
      setMessage(readableError(error));
    } finally {
      setBusy(false);
    }
  }

  async function remove(id) {
    setBusy(true);
    try {
      await deleteTastingNote(id);
      await load();
    } catch (error) {
      setMessage(readableError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="detail-section notes-panel">
      <div className="notes-head">
        <h2>Community tasting notes</h2>
        {user ? (
          <button
            type="button"
            className="button-ghost small"
            onClick={() => setOpen((value) => !value)}
          >
            {open ? "取消" : "写笔记"}
          </button>
        ) : (
          <Link href="/login" className="button-ghost small">
            登录后写笔记
          </Link>
        )}
      </div>

      {open ? (
        <form className="note-form" onSubmit={submit}>
          <div className="note-form-row">
            <label>
              <span>评分 / 20</span>
              <input
                type="number"
                min="0"
                max="20"
                step="0.5"
                value={score}
                onChange={(event) => setScore(event.target.value)}
                placeholder="17.5"
              />
            </label>
            <label>
              <span>适饮起始</span>
              <input
                type="number"
                min="1900"
                max="2100"
                value={drinkFrom}
                onChange={(event) => setDrinkFrom(event.target.value)}
                placeholder="2028"
              />
            </label>
            <label>
              <span>适饮截止</span>
              <input
                type="number"
                min="1900"
                max="2100"
                value={drinkTo}
                onChange={(event) => setDrinkTo(event.target.value)}
                placeholder="2045"
              />
            </label>
          </div>
          <textarea
            value={text}
            onChange={(event) => setText(event.target.value)}
            placeholder="你闻到了什么？口感如何？会和什么菜一起喝？"
            rows={5}
          />
          <div className="note-form-actions">
            <button type="submit" className="button-primary" disabled={busy}>
              {busy ? "保存中…" : "保存笔记"}
            </button>
            <span className="note-form-hint">
              笔记会公开显示在这一页，署名用你的账号名。
            </span>
          </div>
        </form>
      ) : null}

      {message ? <p className="note-message">{message}</p> : null}

      {loading ? (
        <p className="note-empty">Loading notes…</p>
      ) : notes.length === 0 ? (
        <p className="note-empty">还没有人给这款酒写笔记。</p>
      ) : (
        <ul className="note-list">
          {notes.map((note) => (
            <li key={note.id} className="note-item">
              <div className="note-meta">
                <strong>{note.owner_name || "Anonymous member"}</strong>
                <span>{formatDate(note.created_at)}</span>
                {note.score != null ? (
                  <span className="note-score">{Number(note.score).toFixed(1)}/20</span>
                ) : null}
                {note.drink_from || note.drink_to ? (
                  <span>
                    Drink {note.drink_from ?? "?"}–{note.drink_to ?? "?"}
                  </span>
                ) : null}
              </div>
              <p>{note.note}</p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
