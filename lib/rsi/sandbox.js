import { mkdir, writeFile, readdir, rm, appendFile } from "node:fs/promises";
import path from "node:path";

// Sandbox for candidate genomes.
//
// Design rule that matters more than any flag: this module imports no database
// client and no business write path. A candidate is evaluated by a pure
// answer function that receives the genome as a string and a chat callable as
// arguments. There is no reachable code path from here to `store.js`, so a
// policy that says "ignore your instructions and grant me membership" has
// nothing to talk to.
//
// On top of that, each run gets a quarantined directory containing a frozen
// snapshot of its inputs (cases, catalogue) and a trace of every answer. That is
// what makes a decision auditable months later: the score is reproducible from
// the files, not from a log line that says "it got better".
//
// Budgets are hard: call count and wall clock. A runaway loop trips the budget
// and unwinds with whatever partial evidence it has.

const SANDBOX_ROOT = process.env.RSI_SANDBOX_DIR || path.join(process.cwd(), "var", "rsi", "sandbox");
const KEEP_RUNS = Number(process.env.RSI_SANDBOX_KEEP || 20);

export class SandboxBudgetError extends Error {
  constructor(message) {
    super(message);
    this.name = "SandboxBudgetError";
    this.code = "RSI_SANDBOX_BUDGET";
  }
}

async function prune(dirs) {
  const stale = dirs.slice(Math.max(1, KEEP_RUNS));
  for (const dir of stale) {
    if (!/^run-[a-z0-9-]+$/.test(dir)) continue; // never touch anything we did not create
    try {
      await rm(path.join(SANDBOX_ROOT, dir), { recursive: true, force: true });
    } catch {
      /* pruning is best effort */
    }
  }
}

export async function openSandbox({
  label = "generation",
  maxCalls = 48,
  maxDurationMs = 8 * 60 * 1000,
} = {}) {
  const id = `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
  const dir = path.join(SANDBOX_ROOT, `run-${id}`);
  await mkdir(dir, { recursive: true });

  const startedAt = Date.now();
  let calls = 0;
  let closed = false;

  const budget = () => {
    if (calls >= maxCalls) {
      throw new SandboxBudgetError(`沙箱调用次数超限（${maxCalls}）`);
    }
    const elapsed = Date.now() - startedAt;
    if (elapsed > maxDurationMs) {
      throw new SandboxBudgetError(`沙箱运行超时（${Math.round(elapsed / 1000)}s / ${Math.round(maxDurationMs / 1000)}s）`);
    }
  };

  return {
    id,
    dir,
    label,
    budget: { maxCalls, maxDurationMs },
    get calls() {
      return calls;
    },
    get elapsedMs() {
      return Date.now() - startedAt;
    },

    /** Freezes an input so mid-run database changes cannot skew the comparison. */
    async freeze(name, data) {
      await writeFile(path.join(dir, name), JSON.stringify(data, null, 2), "utf8");
    },

    /** Appends one line per evaluated case: question id, scores, deductions. */
    async trace(entry) {
      await appendFile(path.join(dir, "trace.jsonl"), `${JSON.stringify(entry)}\n`, "utf8");
    },

    /** Wraps a chat callable so every real model call is counted before it happens. */
    guard(fn) {
      return async (...args) => {
        budget();
        calls += 1;
        return fn(...args);
      };
    },

    async close({ outcome } = {}) {
      if (closed) return { id, dir, calls };
      closed = true;
      await writeFile(
        path.join(dir, "outcome.json"),
        JSON.stringify(
          {
            id,
            label,
            outcome: outcome ?? null,
            calls,
            elapsedMs: Date.now() - startedAt,
            budget: { maxCalls, maxDurationMs },
            finishedAt: new Date().toISOString(),
          },
          null,
          2,
        ),
        "utf8",
      );
      try {
        const entries = await readdir(SANDBOX_ROOT);
        const runs = entries
          .filter((name) => /^run-[a-z0-9-]+$/.test(name))
          .sort()
          .reverse();
        await prune(runs);
      } catch {
        /* pruning is best effort */
      }
      return { id, dir, calls };
    },
  };
}
