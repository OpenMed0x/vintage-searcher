"use client";

import { useState } from "react";

// The panel refuses to guess: an empty list is shown as "nothing in this window"
// rather than "all good", because an ingest path that silently stopped writing
// looks exactly like a quiet week.

function formatWhen(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const minutes = Math.round((Date.now() - date.getTime()) / 60000);
  if (minutes < 1) return "just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.round(hours / 24)}d ago`;
}

export default function ErrorPanel({ configured, release }) {
  const [token, setToken] = useState("");
  const [days, setDays] = useState("7");
  const [state, setState] = useState({ status: "idle", groups: [], message: "" });

  const totalHits = state.groups.reduce((sum, group) => sum + (Number(group.hits) || 0), 0);

  async function load() {
    setState((current) => ({ ...current, status: "loading", message: "" }));
    try {
      const response = await fetch(`/api/errors?days=${encodeURIComponent(days)}`, {
        headers: { "x-studio-token": token },
        cache: "no-store",
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.error || `HTTP ${response.status}`);
      setState({ status: "ready", groups: payload.groups ?? [], message: "" });
    } catch (error) {
      setState({ status: "error", groups: [], message: error instanceof Error ? error.message : "读取失败" });
    }
  }

  return (
    <>
      <section className="rsi-block">
        <h2>Read the log</h2>
        <p className="rsi-muted">
          Failures are written by <code>/api/monitor</code> when the error boundary reports a page, and
          grouped by a fingerprint of the name and normalised message. Ids, ports and quoted values are
          stripped before hashing, so one bug stays one row. The table has no client grants — this
          panel is the only reader.
        </p>

        <div className="rsi-controls">
          <label className="rsi-grow">
            Admin token
            <input
              type="password"
              value={token}
              onChange={(event) => setToken(event.target.value)}
              placeholder="RSI_ADMIN_TOKEN"
              autoComplete="off"
            />
          </label>
          <label>
            Window
            <select value={days} onChange={(event) => setDays(event.target.value)}>
              <option value="1">Last 24 hours</option>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
              <option value="90">Last 90 days</option>
            </select>
          </label>
          <button
            type="button"
            className="rsi-button"
            onClick={load}
            disabled={!configured || !token || state.status === "loading"}
          >
            {state.status === "loading" ? "Reading…" : "Load"}
          </button>
        </div>

        {!configured ? (
          <p className="rsi-notice rsi-notice-warn">
            RSI_ADMIN_SECRET is not set, so nothing can be written or read. The table stays empty and
            this panel answers 503 rather than pretending the site is healthy.
          </p>
        ) : null}

        {state.status === "error" ? <p className="rsi-notice rsi-notice-warn">{state.message}</p> : null}

        {state.status === "ready" ? (
          <p className="rsi-muted">
            {state.groups.length} group{state.groups.length === 1 ? "" : "s"}, {totalHits} occurrence
            {totalHits === 1 ? "" : "s"} in the selected window. Current release: <strong>{release}</strong>.
          </p>
        ) : null}
      </section>

      <section className="rsi-block">
        <h2>Groups</h2>

        {state.status === "idle" ? (
          <p className="rsi-muted">Enter the token and load a window to see what is failing.</p>
        ) : null}

        {state.status === "ready" && state.groups.length === 0 ? (
          <p className="rsi-muted">
            Nothing recorded in this window. That means no failure was reported to this endpoint — not
            that nothing failed: a server-side crash that never reaches the error boundary will not
            appear here.
          </p>
        ) : null}

        {state.groups.length > 0 ? (
          <div className="errors-table-wrap">
            <table className="errors-table">
              <thead>
                <tr>
                  <th scope="col">Last seen</th>
                  <th scope="col">Hits</th>
                  <th scope="col">Failure</th>
                  <th scope="col">Path</th>
                  <th scope="col">Release</th>
                </tr>
              </thead>
              <tbody>
                {state.groups.map((group) => (
                  <tr key={group.fingerprint}>
                    <td className="errors-when">{formatWhen(group.lastSeen)}</td>
                    <td className="errors-hits">{group.hits}</td>
                    <td>
                      <strong>{group.name}</strong>
                      <span className="errors-message">{group.message}</span>
                      {group.stack ? (
                        <details className="errors-stack">
                          <summary>Stack head</summary>
                          <pre>{group.stack}</pre>
                        </details>
                      ) : null}
                    </td>
                    <td className="errors-path">{group.path || "—"}</td>
                    <td className="errors-when">{group.release || "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : null}
      </section>
    </>
  );
}
