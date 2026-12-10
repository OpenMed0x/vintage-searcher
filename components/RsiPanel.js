"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";

// The panel is deliberately blunt about what it does and does not prove:
// scores are only comparable inside the same evaluation set and judge model,
// a promotion needs 4 train and 2 held-out trials, and rollback is always one
// click away. Numbers without those caveats are how these dashboards turn into
// decoration.

const SAMPLE_LABEL = {
  default: "Balanced (6 train / 3 held-out, ~3 min)",
  full: "Full (14 train / 6 held-out, ~7 min)",
  deep: "Deep (28 train / 13 held-out, ~29 min)",
};

function delta(candidate, baseline) {
  if (candidate == null || baseline == null) return null;
  const value = Number(candidate) - Number(baseline);
  return `${value >= 0 ? "+" : ""}${value.toFixed(1)}`;
}

function Sparkline({ runs }) {
  const points = [...runs]
    .reverse()
    .map((run) => Number(run.trainScore))
    .filter((value) => Number.isFinite(value));

  if (points.length < 2) {
    return <p className="rsi-muted">Not enough generations to draw a trajectory yet.</p>;
  }

  const width = 520;
  const height = 120;
  const min = Math.min(...points, 0);
  const max = Math.max(...points, 100);
  const span = Math.max(1, max - min);
  const step = width / (points.length - 1);

  const path = points
    .map((value, index) => `${index === 0 ? "M" : "L"}${(index * step).toFixed(1)},${(height - ((value - min) / span) * height).toFixed(1)}`)
    .join(" ");

  return (
    <svg className="rsi-spark" viewBox={`0 0 ${width} ${height}`} role="img" aria-label="Train score by generation">
      <line x1="0" y1={height - ((60 - min) / span) * height} x2={width} y2={height - ((60 - min) / span) * height} className="rsi-spark-floor" />
      <path d={path} className="rsi-spark-line" />
      {points.map((value, index) => (
        <circle
          key={`${index}-${value}`}
          cx={(index * step).toFixed(1)}
          cy={(height - ((value - min) / span) * height).toFixed(1)}
          r="3"
          className="rsi-spark-dot"
        />
      ))}
    </svg>
  );
}

const DECISION_CLASS = {
  promoted: "rsi-badge rsi-badge-ok",
  rejected: "rsi-badge rsi-badge-warn",
  inconclusive: "rsi-badge rsi-badge-muted",
  rollback: "rsi-badge rsi-badge-warn",
  error: "rsi-badge rsi-badge-bad",
};

async function callApi(path, token, body) {
  const response = await fetch(path, {
    method: "POST",
    headers: { "content-type": "application/json", "x-rsi-token": token },
    body: JSON.stringify(body ?? {}),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(payload?.error || `HTTP ${response.status}`);
  }
  return payload;
}

export default function RsiPanel({ state, configured, loadError }) {
  const router = useRouter();
  const [, startTransition] = useTransition();

  const [token, setToken] = useState("");
  const [sample, setSample] = useState("default");
  const [busy, setBusy] = useState("");
  const [notice, setNotice] = useState(null);
  const [preview, setPreview] = useState(null);
  const [question, setQuestion] = useState("推荐一款 100 英镑以内、适合配烤羊排的红酒");
  const [policyView, setPolicyView] = useState(null);

  const versions = state?.versions ?? [];
  const runs = state?.runs ?? [];
  const memory = state?.memory ?? [];
  const counts = state?.counts ?? { trainCases: 0, heldoutCases: 0, feedback: 0, memory: 0 };
  const active = state?.active ?? null;

  const refresh = () => startTransition(() => router.refresh());

  const handleRun = async () => {
    setBusy("run");
    setNotice({ kind: "info", text: "Running one generation in the sandbox. This can take a couple of minutes." });
    try {
      const result = await callApi("/api/rsi/run", token, { sample });
      setNotice({
        kind: result.decision === "promoted" ? "ok" : "warn",
        text: `${result.decision?.toUpperCase?.() ?? result.decision} — ${result.reason}${
          result.version ? ` (v${result.version}, ${result.calls} model calls, ${Math.round((result.durationMs ?? 0) / 1000)}s)` : ""
        }`,
      });
      refresh();
    } catch (error) {
      setNotice({ kind: "bad", text: error.message });
    } finally {
      setBusy("");
    }
  };

  const handleRollback = async (version) => {
    setBusy(`rollback-${version}`);
    try {
      await callApi("/api/rsi/rollback", token, { version, reason: "manual rollback from panel" });
      setNotice({ kind: "warn", text: `Now serving v${version}.` });
      refresh();
    } catch (error) {
      setNotice({ kind: "bad", text: error.message });
    } finally {
      setBusy("");
    }
  };

  const handlePreview = async () => {
    setBusy("preview");
    setPreview(null);
    try {
      const result = await callApi("/api/rsi/preview", token, { question });
      setPreview(result);
    } catch (error) {
      setNotice({ kind: "bad", text: error.message });
    } finally {
      setBusy("");
    }
  };

  const handlePolicy = async (version) => {
    if (policyView?.version === version) {
      setPolicyView(null);
      return;
    }
    setBusy(`policy-${version}`);
    try {
      const response = await fetch(`/api/rsi/version?version=${version}`, {
        headers: { "x-rsi-token": token },
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload?.error || `HTTP ${response.status}`);
      setPolicyView(payload);
    } catch (error) {
      setNotice({ kind: "bad", text: error.message });
    } finally {
      setBusy("");
    }
  };

  const selected = policyView;

  return (
    <div className="rsi">
      {!configured ? (
        <div className="rsi-callout">
          <strong>Not enabled.</strong> Set <code>RSI_ADMIN_SECRET</code> (the database secret seeded
          in <code>app_secrets</code>) and optionally <code>RSI_ADMIN_TOKEN</code> (the value you type
          below), then restart. Until then this page is read-only and both the run and rollback
          endpoints answer <code>503</code> rather than pretending to work.
        </div>
      ) : null}

      {loadError ? (
        <div className="rsi-callout rsi-callout-bad">
          <strong>Could not read the ledger.</strong> {loadError}
        </div>
      ) : null}

      <div className="rsi-stats">
        <div>
          <span>Serving</span>
          <strong>{active ? `v${active.version}` : "—"}</strong>
          <small>{active?.origin ?? "no active genome"}</small>
        </div>
        <div>
          <span>Train score</span>
          <strong>{active?.trainScore != null ? Number(active.trainScore).toFixed(1) : "—"}</strong>
          <small>{counts.trainCases} cases in set</small>
        </div>
        <div>
          <span>Held-out score</span>
          <strong>{active?.heldoutScore != null ? Number(active.heldoutScore).toFixed(1) : "—"}</strong>
          <small>{counts.heldoutCases} cases never shown to reflections</small>
        </div>
        <div>
          <span>Memory</span>
          <strong>{counts.memory}</strong>
          <small>{counts.feedback} visitor ratings</small>
        </div>
      </div>

      <section className="rsi-block">
        <h2>Trajectory</h2>
        <p className="rsi-muted">
          Train score per generation. Scores are only comparable within one evaluation set and one
          judge model — the baseline is re-measured inside every run for exactly that reason.
        </p>
        <Sparkline runs={runs} />
      </section>

      <section className="rsi-block">
        <h2>Run one generation</h2>
        <p className="rsi-muted">
          The loop re-measures the incumbent, recalls past lessons, reflects on the worst cases,
          mutates only the policy half, then benchmarks the candidate on the same frozen inputs. It
          promotes only if train improves by 3 or more and held-out drops by no more than 2. With 41
          cases a deep run settles a 3-point difference; the smaller samples are cheaper to iterate on
          but noisier than the margin they are judged against.
        </p>
        <div className="rsi-controls">
          <label>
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
            Sample
            <select value={sample} onChange={(event) => setSample(event.target.value)}>
              {Object.entries(SAMPLE_LABEL).map(([value, label]) => (
                <option key={value} value={value}>
                  {label}
                </option>
              ))}
            </select>
          </label>
          <button
            type="button"
            className="rsi-button"
            onClick={handleRun}
            disabled={!configured || !token || busy === "run"}
          >
            {busy === "run" ? "Running…" : "Run generation"}
          </button>
        </div>
        {notice ? <p className={`rsi-notice rsi-notice-${notice.kind}`}>{notice.text}</p> : null}
      </section>

      <section className="rsi-block">
        <h2>Sandbox preview</h2>
        <p className="rsi-muted">
          One question, run through a specific genome inside the sandbox, scored with the same
          deterministic rules. Nothing is written to the version table.
        </p>
        <div className="rsi-controls">
          <label className="rsi-grow">
            Question
            <input value={question} onChange={(event) => setQuestion(event.target.value)} />
          </label>
          <button
            type="button"
            className="rsi-button"
            onClick={handlePreview}
            disabled={!configured || !token || busy === "preview"}
          >
            {busy === "preview" ? "Running…" : "Preview in sandbox"}
          </button>
        </div>
        {preview ? (
          <div className="rsi-preview">
            <p>
              <strong>Rules score {preview.rulesScore}</strong>
              <span className="rsi-muted"> · sandbox {preview.sandboxId} · {preview.calls} calls</span>
            </p>
            <p className="rsi-answer">{preview.answer}</p>
            {preview.reasons?.length ? (
              <ul className="rsi-reasons">
                {preview.reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            ) : null}
          </div>
        ) : null}
      </section>

      <section className="rsi-block">
        <h2>Versions</h2>
        <div className="rsi-table-wrap">
          <table className="rsi-table">
            <thead>
              <tr>
                <th>Version</th>
                <th>Status</th>
                <th>Origin</th>
                <th>Train</th>
                <th>Held-out</th>
                <th>Note</th>
                <th />
              </tr>
            </thead>
            <tbody>
              {versions.length === 0 ? (
                <tr>
                  <td colSpan={7} className="rsi-muted">
                    No genomes yet.
                  </td>
                </tr>
              ) : (
                versions.map((item) => (
                  <tr key={item.version}>
                    <td>v{item.version}</td>
                    <td>
                      <span className={item.status === "active" ? "rsi-badge rsi-badge-ok" : "rsi-badge rsi-badge-muted"}>
                        {item.status}
                      </span>
                    </td>
                    <td>{item.origin}</td>
                    <td>{item.trainScore != null ? Number(item.trainScore).toFixed(1) : "—"}</td>
                    <td>{item.heldoutScore != null ? Number(item.heldoutScore).toFixed(1) : "—"}</td>
                    <td className="rsi-note-cell">{item.note || "—"}</td>
                    <td className="rsi-actions-cell">
                      <button
                        type="button"
                        className="rsi-link"
                        onClick={() => handlePolicy(item.version)}
                        disabled={!configured || !token || busy === `policy-${item.version}`}
                      >
                        {policyView?.version === item.version ? "Hide" : "Policy"}
                      </button>
                      {item.status !== "active" ? (
                        <button
                          type="button"
                          className="rsi-link"
                          onClick={() => handleRollback(item.version)}
                          disabled={!configured || !token || busy === `rollback-${item.version}`}
                        >
                          {busy === `rollback-${item.version}` ? "…" : "Serve this"}
                        </button>
                      ) : null}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        {selected ? (
          <div className="rsi-policy-wrap">
            <p className="rsi-muted">
              Mutable policy of v{selected.version}
              {selected.safetyIntact ? " · safety core intact" : " · SAFETY CORE MISMATCH"}
            </p>
            <pre className="rsi-policy">{selected.policy}</pre>
          </div>
        ) : null}
      </section>

      <section className="rsi-block">
        <h2>Generations</h2>
        <div className="rsi-table-wrap">
          <table className="rsi-table">
            <thead>
              <tr>
                <th>#</th>
                <th>Decision</th>
                <th>Train</th>
                <th>Held-out</th>
                <th>Reason</th>
                <th>Calls</th>
                <th>Sandbox</th>
              </tr>
            </thead>
            <tbody>
              {runs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="rsi-muted">
                    No generations yet.
                  </td>
                </tr>
              ) : (
                runs.map((run) => (
                  <tr key={run.id}>
                    <td>{run.id}</td>
                    <td>
                      <span className={DECISION_CLASS[run.decision] ?? "rsi-badge"}>{run.decision}</span>
                    </td>
                    <td>
                      {run.trainScore != null ? Number(run.trainScore).toFixed(1) : "—"}{" "}
                      <small className="rsi-muted">{delta(run.trainScore, run.baselineTrainScore)}</small>
                    </td>
                    <td>
                      {run.heldoutScore != null ? Number(run.heldoutScore).toFixed(1) : "—"}{" "}
                      <small className="rsi-muted">{delta(run.heldoutScore, run.baselineHeldoutScore)}</small>
                    </td>
                    <td className="rsi-note-cell">{run.reason || "—"}</td>
                    <td>{run.calls ?? 0}</td>
                    <td className="rsi-mono">{run.sandboxId || "—"}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rsi-block">
        <h2>Memory</h2>
        <p className="rsi-muted">
          Lessons written after every generation — including mutations that were measured and
          rejected. Reflections read this before proposing anything, so a disproved idea does not
          come back.
        </p>
        {memory.length === 0 ? (
          <p className="rsi-muted">Nothing learned yet.</p>
        ) : (
          <ul className="rsi-memory">
            {memory.map((item) => (
              <li key={item.id}>
                <span className={item.kind === "failure" ? "rsi-badge rsi-badge-warn" : "rsi-badge rsi-badge-ok"}>
                  {item.kind}
                </span>
                <span>{item.body}</span>
                {item.scoreDelta != null ? (
                  <small className="rsi-muted">Δ {Number(item.scoreDelta).toFixed(1)}</small>
                ) : null}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
