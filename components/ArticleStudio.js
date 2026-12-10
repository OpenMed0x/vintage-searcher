"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import AuthGate from "./AuthGate";
import { useAuth } from "./AuthProvider";
import {
  amIEditor,
  createArticle,
  deleteArticle,
  listArticlesByStatus,
  listMyArticles,
  readableError,
  updateArticle,
} from "@/lib/user-data";

const EMPTY = {
  title: "",
  slug: "",
  category: "FEATURE",
  excerpt: "",
  body: "",
  image: "",
  author: "",
  status: "draft",
};

const STATUS_LABEL = {
  draft: "草稿",
  submitted: "待审核",
  published: "已发布",
};

function statusLabel(status) {
  return STATUS_LABEL[status] || "草稿";
}

function slugify(value) {
  return value
    .toLowerCase()
    .replace(/[^a-z0-9\u4e00-\u9fa5]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80);
}

export default function ArticleStudio() {
  const { user } = useAuth();
  const [articles, setArticles] = useState([]);
  const [pending, setPending] = useState([]);
  const [isEditor, setIsEditor] = useState(false);
  const [draft, setDraft] = useState(EMPTY);
  const [editingId, setEditingId] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");

  const load = useCallback(async () => {
    try {
      const [rows, editorFlag] = await Promise.all([listMyArticles(), amIEditor()]);
      setArticles(rows);
      setIsEditor(editorFlag);
      setPending(editorFlag ? await listArticlesByStatus("submitted") : []);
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
        const [rows, editorFlag] = await Promise.all([
          listMyArticles(),
          amIEditor(),
        ]);
        const queue = editorFlag ? await listArticlesByStatus("submitted") : [];
        if (!active) return;
        setArticles(rows);
        setIsEditor(editorFlag);
        setPending(queue);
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

  const mine = articles.filter(
    (article) => !user?.id || article.owner_id === user.id,
  );

  function edit(article) {
    setEditingId(article.id);
    setDraft({
      title: article.title || "",
      slug: article.slug || "",
      category: article.category || "FEATURE",
      excerpt: article.excerpt || "",
      body: article.body || "",
      image: article.image || "",
      author: article.author || "",
      status: article.status || "draft",
    });
    setMessage("");
  }

  function reset() {
    setEditingId(null);
    setDraft(EMPTY);
    setMessage("");
  }

  async function save(status) {
    if (!draft.title.trim()) {
      setMessage("先写个标题。");
      return;
    }
    // Publishing is reserved for editors. Anyone else who clicks publish is
    // downgraded to a review submission — the database would reject it anyway.
    const target = status === "published" && !isEditor ? "submitted" : status;
    setBusy(true);
    setMessage("");

    const payload = {
      ...draft,
      status: target,
      slug: draft.slug || slugify(draft.title),
      author: draft.author || user?.name || "Vintage Searcher Editorial",
    };

    const doneMessage = {
      draft: "草稿已保存",
      submitted: isEditor ? "已提交" : "已提交，等待编辑审核",
      published: "已发布",
    }[target];

    try {
      if (editingId) {
        await updateArticle(editingId, payload);
        setDraft((prev) => ({ ...prev, status: target }));
        setMessage(doneMessage);
      } else {
        const created = await createArticle(payload, user);
        setEditingId(created?.id ?? null);
        setMessage(doneMessage);
      }
      await load();
    } catch (error) {
      setMessage(readableError(error));
    } finally {
      setBusy(false);
    }
  }

  async function review(id, status) {
    setBusy(true);
    setMessage("");
    try {
      await updateArticle(id, { status });
      setMessage(status === "published" ? "已通过，文章已上线。" : "已退回作者。");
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
      await deleteArticle(id);
      if (editingId === id) reset();
      await load();
    } catch (error) {
      setMessage(readableError(error));
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthGate
      title="Sign in to open the editorial studio"
      description="Articles you publish here appear on the public Articles page and in the site's structured data."
    >
      <div className="studio">
        <aside className="studio-list">
          <div className="studio-list-head">
            <h3>Your articles</h3>
            <button type="button" className="button-ghost small" onClick={reset}>
              新建
            </button>
          </div>

          {loading ? (
            <p className="note-empty">Loading…</p>
          ) : mine.length === 0 ? (
            <p className="note-empty">还没有文章，右侧开始写第一篇。</p>
          ) : (
            <ul>
              {mine.map((article) => (
                <li
                  key={article.id}
                  className={editingId === article.id ? "active" : undefined}
                >
                  <button type="button" onClick={() => edit(article)}>
                    <span className={`status-pill ${article.status}`}>
                      {statusLabel(article.status)}
                    </span>
                    <strong>{article.title}</strong>
                    <em>{article.category}</em>
                  </button>
                </li>
              ))}
            </ul>
          )}

          {isEditor ? (
            <div className="studio-review">
              <h3>待审核 · {pending.length}</h3>
              {pending.length === 0 ? (
                <p className="note-empty">没有等待审核的投稿。</p>
              ) : (
                <ul>
                  {pending.map((article) => (
                    <li key={`review-${article.id}`}>
                      <strong>{article.title}</strong>
                      <em>{article.author || article.owner_id || "未知作者"}</em>
                      <div className="studio-review-actions">
                        <button
                          type="button"
                          className="button-primary small"
                          disabled={busy}
                          onClick={() => review(article.id, "published")}
                        >
                          通过
                        </button>
                        <button
                          type="button"
                          className="button-ghost small"
                          disabled={busy}
                          onClick={() => review(article.id, "draft")}
                        >
                          退回
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          ) : null}
        </aside>

        <div className="studio-editor">
          <div className="studio-row">
            <label>
              <span>标题</span>
              <input
                value={draft.title}
                onChange={(event) =>
                  setDraft((prev) => ({
                    ...prev,
                    title: event.target.value,
                    slug: prev.slug || slugify(event.target.value),
                  }))
                }
                placeholder="The quiet brilliance of old-vine Carignan"
              />
            </label>
            <label>
              <span>分类</span>
              <select
                value={draft.category}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, category: event.target.value }))
                }
              >
                {["FEATURE", "TASTING", "REGION", "VINTAGE", "PRODUCER", "OPINION"].map(
                  (option) => (
                    <option key={option} value={option}>
                      {option}
                    </option>
                  ),
                )}
              </select>
            </label>
          </div>

          <label>
            <span>Slug（网址用）</span>
            <input
              value={draft.slug}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, slug: slugify(event.target.value) }))
              }
              placeholder="old-vine-carignan"
            />
          </label>

          <label>
            <span>导语</span>
            <textarea
              rows={2}
              value={draft.excerpt}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, excerpt: event.target.value }))
              }
              placeholder="一两句话说明这篇文章讲什么。"
            />
          </label>

          <label>
            <span>正文</span>
            <textarea
              rows={12}
              value={draft.body}
              onChange={(event) =>
                setDraft((prev) => ({ ...prev, body: event.target.value }))
              }
              placeholder="正文支持空行分段。"
            />
          </label>

          <div className="studio-row">
            <label>
              <span>封面图 URL</span>
              <input
                value={draft.image}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, image: event.target.value }))
                }
                placeholder="https://images.unsplash.com/…"
              />
            </label>
            <label>
              <span>作者</span>
              <input
                value={draft.author}
                onChange={(event) =>
                  setDraft((prev) => ({ ...prev, author: event.target.value }))
                }
                placeholder="Vintage Searcher Editorial"
              />
            </label>
          </div>

          {message ? <p className="note-message">{message}</p> : null}

          <p className="studio-hint">
            {isEditor
              ? "你是编辑，保存后可直接发布。"
              : "投稿需要编辑审核后才会上线，这可以防止垃圾内容出现在首页。"}
          </p>

          <div className="studio-actions">
            <button
              type="button"
              className="button-ghost"
              onClick={() => save("draft")}
              disabled={busy}
            >
              保存草稿
            </button>
            <button
              type="button"
              className="button-primary"
              onClick={() => save(isEditor ? "published" : "submitted")}
              disabled={busy}
            >
              {busy ? "保存中…" : isEditor ? "发布" : "提交审核"}
            </button>
            {editingId && draft.status === "published" ? (
              <Link href={`/articles/${draft.slug}`} className="studio-preview">
                看公开页面 →
              </Link>
            ) : null}
            {editingId ? (
              <button
                type="button"
                className="studio-delete"
                onClick={() => remove(editingId)}
                disabled={busy}
              >
                删除
              </button>
            ) : null}
          </div>
        </div>
      </div>
    </AuthGate>
  );
}
