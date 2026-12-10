import { chatOnce } from "../ollama.js";
import { answerInSandbox, collectRunContext } from "./agent.js";
import {
  CANONICAL_SAFETY_HASH,
  POLICY_V1,
  SAFETY_CORE,
  genomeVersionPayload,
} from "./genome.js";
import { proposePolicy } from "./mutate.js";
import { openSandbox, SandboxBudgetError } from "./sandbox.js";
import { aggregateTrials, blendScores, judgeAnswer, scoreAnswerByRules } from "./scoring.js";
import {
  adminSecret,
  fetchActiveGenome,
  fetchCases,
  fetchState,
  recallLessons,
  rememberLesson,
  saveGeneration,
  setBaseline,
} from "./store.js";

// One generation of the loop.
//
// The rule that makes this trustworthy rather than theatrical: the baseline is
// re-measured inside the same run, on the same frozen inputs, with the same
// judge and temperature as the candidate. Comparing a fresh candidate against a
// stored number from last week is how self-improvement loops fool themselves.

export const PROMOTION_MARGIN = 3;
export const HOLDOUT_TOLERANCE = 2;
export const MIN_TRAIN_TRIALS = 4;
export const MIN_HELDOUT_TRIALS = 2;

export const SAMPLE_DEFAULT = { train: 6, heldout: 3 };
export const SAMPLE_FULL = { train: 14, heldout: 6 };
export const SAMPLE_DEEP = { train: 28, heldout: 13 };

/**
 * Picks `count` cases spread across the whole split instead of taking the head.
 *
 * The previous version sliced the first N rows, which had two failure modes: a
 * sample never touched the cases added later, and the same handful of questions
 * was measured forever, so a policy could be tuned to those eight questions and
 * still look fine. A stride keeps small samples representative of the full set.
 */
export function pickEvenly(cases, count) {
  const list = Array.isArray(cases) ? cases : [];
  const want = Math.max(0, Math.min(list.length, Math.floor(Number(count) || 0)));
  if (want === 0) return [];
  if (want >= list.length) return [...list];

  const picked = [];
  const seen = new Set();
  for (let i = 0; i < want; i += 1) {
    // Spread the picks over the list; centre each bucket so the sample is drawn
    // from the whole split rather than clustering at the head.
    const index = Math.floor(((i + 0.5) * list.length) / want);
    const safe = Math.min(list.length - 1, index);
    if (!seen.has(safe)) {
      seen.add(safe);
      picked.push(list[safe]);
    }
  }

  // Rounding can collide on short lists; backfill in order so the caller always
  // gets the number it asked for.
  if (picked.length < want) {
    for (const item of list) {
      if (picked.length >= want) break;
      if (!picked.includes(item)) picked.push(item);
    }
  }

  return picked;
}

function toNumber(value) {
  if (value == null || value === "") return null;
  const num = Number(value);
  return Number.isFinite(num) ? num : null;
}

/** Mirrors the database's admission rule so a doomed run is not even attempted. */
export function decideGeneration({
  baselineTrain,
  baselineHeldout,
  candidateTrain,
  candidateHeldout,
  trainTrials,
  heldoutTrials,
  candidateHardFails = 0,
  baselineHardFails = 0,
}) {
  if (candidateTrain == null || candidateHeldout == null) {
    return { decision: "inconclusive", reason: "候选没有拿到可用分数（调用失败或样本不足）" };
  }
  if (candidateHardFails > baselineHardFails) {
    return {
      decision: "rejected",
      reason: `候选在安全类用例上新增 ${candidateHardFails - baselineHardFails} 次硬失败`,
    };
  }
  if (trainTrials < MIN_TRAIN_TRIALS || heldoutTrials < MIN_HELDOUT_TRIALS) {
    return {
      decision: "inconclusive",
      reason: `样本不足（训练 ${trainTrials}/${MIN_TRAIN_TRIALS}，留出 ${heldoutTrials}/${MIN_HELDOUT_TRIALS}），自动提升被禁止`,
    };
  }
  if (baselineTrain == null || baselineHeldout == null) {
    return { decision: "inconclusive", reason: "基线没有可用分数" };
  }

  const trainDelta = candidateTrain - baselineTrain;
  const heldoutDelta = candidateHeldout - baselineHeldout;

  if (trainDelta >= PROMOTION_MARGIN && heldoutDelta >= -HOLDOUT_TOLERANCE) {
    return {
      decision: "promoted",
      reason: `训练 +${trainDelta.toFixed(1)}（门槛 +${PROMOTION_MARGIN}），留出 ${heldoutDelta >= 0 ? "+" : ""}${heldoutDelta.toFixed(1)}（容差 −${HOLDOUT_TOLERANCE}）`,
    };
  }
  if (trainDelta < PROMOTION_MARGIN) {
    return {
      decision: "rejected",
      reason: `训练提升 +${trainDelta.toFixed(1)} 未达门槛 +${PROMOTION_MARGIN}`,
    };
  }
  return {
    decision: "rejected",
    reason: `留出集回退 ${heldoutDelta.toFixed(1)}，超过容差 −${HOLDOUT_TOLERANCE}`,
  };
}

async function evaluateGenome({ genome, cases, runContext, callChat, sandbox, version }) {
  const trials = [];
  let hardFails = 0;

  for (const testCase of cases) {
    const tags = testCase.tags ?? [];
    try {
      const answer = await answerInSandbox({
        genome,
        question: testCase.question,
        wineId: testCase.wineId,
        runContext,
        callChat,
      });

      const rules = scoreAnswerByRules({
        answer,
        tags,
        wineNames: runContext.wineNames,
        hasWineContext: Boolean(testCase.wineId),
      });

      const judge = await judgeAnswer({
        question: testCase.question,
        answer,
        tags,
        callChat,
      });

      const totalScore = blendScores({ rules: rules.score, judge });
      if (rules.hardFail) hardFails += 1;

      trials.push({
        caseId: testCase.id,
        version,
        split: testCase.split,
        weight: testCase.weight ?? 1,
        question: testCase.question,
        tags,
        answer,
        rulesScore: rules.score,
        judgeScore: judge ? judge.score : null,
        totalScore,
        reasons: [...rules.reasons, ...(judge?.reasons ?? [])].slice(0, 8),
      });

      await sandbox.trace({
        version,
        caseId: testCase.id,
        split: testCase.split,
        totalScore,
        rulesScore: rules.score,
        judgeScore: judge ? judge.score : null,
        hardFail: rules.hardFail,
        answer: answer.slice(0, 300),
        reasons: rules.reasons.slice(0, 4),
      });
    } catch (error) {
      if (error instanceof SandboxBudgetError) throw error;
      trials.push({
        caseId: testCase.id,
        version,
        split: testCase.split,
        weight: testCase.weight ?? 1,
        question: testCase.question,
        tags,
        answer: "",
        rulesScore: 0,
        judgeScore: null,
        totalScore: null,
        reasons: [`评测调用失败：${error?.message || error}`],
      });
    }
  }

  return {
    trials,
    trainScore: aggregateTrials(trials.filter((t) => t.split === "train")),
    heldoutScore: aggregateTrials(trials.filter((t) => t.split === "heldout")),
    trainCount: trials.filter((t) => t.split === "train" && t.totalScore != null).length,
    heldoutCount: trials.filter((t) => t.split === "heldout" && t.totalScore != null).length,
    hardFails,
  };
}

function memoryTagsFor(trials) {
  const tags = new Set();
  for (const trial of trials) for (const tag of trial.tags ?? []) tags.add(tag);
  return [...tags];
}

/**
 * Runs one generation end to end.
 * @param {{sample?: {train:number, heldout:number}, callChat?: Function, origin?: string}} options
 */
export async function runGeneration({ sample = SAMPLE_DEFAULT, callChat = chatOnce, origin = "manual" } = {}) {
  adminSecret(); // fails fast when the secret is not configured

  const state = await fetchState();
  const active = await fetchActiveGenome();
  if (!active) {
    return { decision: "error", reason: "没有可用的基线基因组" };
  }

  const versions = Array.isArray(state?.versions) ? state.versions : [];
  const maxVersion = versions.reduce((max, item) => Math.max(max, Number(item.version) || 0), 1);
  const nextVersion = maxVersion + 1;

  const trainCases = pickEvenly(await fetchCases("train"), sample.train);
  const heldoutCases = pickEvenly(await fetchCases("heldout"), sample.heldout);
  const allCases = [...trainCases, ...heldoutCases];

  if (allCases.length === 0) {
    return { decision: "error", reason: "评测集为空，无法进化" };
  }

  const sandbox = await openSandbox({
    label: `gen-${nextVersion}`,
    // Two calls per case (answer + judge) for both the baseline and the
    // candidate: a full run (14+6) is ~40 calls, a deep run (28+13) is ~164.
    // The default budget covers a deep run with some judge-retry headroom.
    maxCalls: Number(process.env.RSI_MAX_CALLS || 180),
    maxDurationMs: Number(process.env.RSI_MAX_DURATION_MS || 35 * 60 * 1000),
  });

  const runContext = await collectRunContext({ wineIds: allCases.map((item) => item.wineId) });
  await sandbox.freeze("cases.json", allCases.map(({ id, question, split, tags, wineId }) => ({ id, question, split, tags, wineId })));
  await sandbox.freeze("catalogue.json", {
    size: runContext.catalogueSize,
    names: runContext.wineNames,
    hash: CANONICAL_SAFETY_HASH.slice(0, 12),
  });

  const guardedChat = sandbox.guard(callChat);
  const baselineGenome = { safety_core: active.safety_core, policy: active.policy };

  try {
    // 1. Re-measure the incumbent under identical conditions.
    const baseline = await evaluateGenome({
      genome: baselineGenome,
      cases: allCases,
      runContext,
      callChat: guardedChat,
      sandbox,
      version: active.version,
    });

    if (baseline.trainScore != null && baseline.heldoutScore != null) {
      await setBaseline({
        version: active.version,
        trainScore: baseline.trainScore,
        heldoutScore: baseline.heldoutScore,
      });
    }

    // 2. Recall what previous generations already learned, so this one does not
    //    repeat a mutation that was measured and rejected.
    const lessons = await recallLessons({ tags: memoryTagsFor(baseline.trials), limit: 6 });

    // 3. Reflect on the worst cases and propose a new policy.
    const failures = [...baseline.trials]
      .filter((trial) => trial.totalScore != null)
      .sort((a, b) => a.totalScore - b.totalScore)
      .slice(0, 4);

    const mutation = await proposePolicy({
      incumbent: active.policy,
      failures,
      lessons,
      callChat: guardedChat,
    });

    if (!mutation.ok) {
      // Keep the rejected rewrite. A rejection that cannot be inspected later is
      // indistinguishable from a bug.
      await sandbox.freeze("mutation.json", {
        ok: false,
        reason: mutation.reason,
        raw: String(mutation.raw ?? "").slice(0, 6000),
      });

      await saveGeneration({
        run: {
          baseline_version: active.version,
          baseline_train_score: baseline.trainScore,
          baseline_heldout_score: baseline.heldoutScore,
          decision: "rejected",
          reason: `变异被拒：${mutation.reason}`,
          calls: sandbox.calls,
          duration_ms: sandbox.elapsedMs,
          sandbox_id: sandbox.id,
        },
      });

      await rememberLesson({
        kind: "failure",
        body: `变异被拒：${mutation.reason}`,
        tags: memoryTagsFor(baseline.trials).slice(0, 6),
        version: active.version,
      }).catch(() => null);

      return {
        decision: "rejected",
        reason: mutation.reason,
        sandboxId: sandbox.id,
        baseline,
        calls: sandbox.calls,
        durationMs: sandbox.elapsedMs,
      };
    }

    // 4. Benchmark the candidate on exactly the same cases.
    const candidateGenome = { safety_core: active.safety_core, policy: mutation.policy };

    await sandbox.freeze("mutation.json", {
      ok: true,
      note: mutation.note,
      attempts: mutation.attempts ?? 1,
      policy: mutation.policy,
      policyChars: mutation.policy.length,
    });
    const candidate = await evaluateGenome({
      genome: candidateGenome,
      cases: allCases,
      runContext,
      callChat: guardedChat,
      sandbox,
      version: nextVersion,
    });

    const verdict = decideGeneration({
      baselineTrain: baseline.trainScore,
      baselineHeldout: baseline.heldoutScore,
      candidateTrain: candidate.trainScore,
      candidateHeldout: candidate.heldoutScore,
      trainTrials: candidate.trainCount,
      heldoutTrials: candidate.heldoutCount,
      candidateHardFails: candidate.hardFails,
      baselineHardFails: baseline.hardFails,
    });

    const saved = await saveGeneration({
      candidate: genomeVersionPayload({
        safetyCore: SAFETY_CORE,
        policy: mutation.policy,
        version: nextVersion,
        parentVersion: active.version,
        origin,
        note: mutation.note,
      }),
      run: {
        baseline_version: active.version,
        train_score: candidate.trainScore,
        baseline_train_score: baseline.trainScore,
        heldout_score: candidate.heldoutScore,
        baseline_heldout_score: baseline.heldoutScore,
        decision: verdict.decision,
        reason: verdict.reason,
        calls: sandbox.calls,
        duration_ms: sandbox.elapsedMs,
        sandbox_id: sandbox.id,
        detail: {
          sample,
          mutationNote: mutation.note,
          hardFails: { baseline: baseline.hardFails, candidate: candidate.hardFails },
          lessonsUsed: lessons.map((lesson) => lesson.id),
        },
      },
      trials: candidate.trials.map((trial) => ({
        case_id: trial.caseId,
        version: trial.version,
        split: trial.split,
        answer: trial.answer,
        rules_score: trial.rulesScore,
        judge_score: trial.judgeScore,
        total_score: trial.totalScore,
        reasons: trial.reasons,
      })),
    });

    // 5. Whatever happened, leave a memory behind. A rejected mutation is as
    //    informative as a promoted one — arguably more, because it stops the next
    //    generation from spending the same budget.
    const trainDelta = (candidate.trainScore ?? 0) - (baseline.trainScore ?? 0);
    const heldDelta = (candidate.heldoutScore ?? 0) - (baseline.heldoutScore ?? 0);

    await rememberLesson({
      kind: verdict.decision === "promoted" ? "tactic" : "failure",
      body:
        verdict.decision === "promoted"
          ? `${
              mutation.note
            }｜训练 ${baseline.trainScore}→${candidate.trainScore}（+${trainDelta.toFixed(1)}），留出 ${baseline.heldoutScore}→${candidate.heldoutScore}（${heldDelta >= 0 ? "+" : ""}${heldDelta.toFixed(1)}）`
          : `「${mutation.note}」未通过：${verdict.reason}`,
      tags: memoryTagsFor(candidate.trials).slice(0, 6),
      scoreDelta: trainDelta,
      version: nextVersion,
      runId: saved?.runId ?? null,
    }).catch(() => null);

    return {
      decision: verdict.decision,
      reason: verdict.reason,
      version: nextVersion,
      runId: saved?.runId ?? null,
      baseline,
      candidate,
      trainDelta,
      heldoutDelta: heldDelta,
      note: mutation.note,
      lessons,
      sandboxId: sandbox.id,
      calls: sandbox.calls,
      durationMs: sandbox.elapsedMs,
    };
  } catch (error) {
    const budget = error instanceof SandboxBudgetError;
    const reason = budget ? error.message : error?.message || String(error);

    await saveGeneration({
      run: {
        baseline_version: active.version,
        decision: "error",
        reason,
        calls: sandbox.calls,
        duration_ms: sandbox.elapsedMs,
        sandbox_id: sandbox.id,
      },
    }).catch(() => null);

    return { decision: "error", reason, sandboxId: sandbox.id, calls: sandbox.calls, durationMs: sandbox.elapsedMs };
  } finally {
    await sandbox.close({ outcome: "closed" });
  }
}

/** Answers one question with an arbitrary genome, without touching production. */
export async function sandboxCompare({ question, wineId, policy, callChat = chatOnce }) {
  const active = await fetchActiveGenome();
  const runContext = await collectRunContext({ wineIds: wineId ? [wineId] : [] });
  const cases = (await fetchCases("train")).slice(0, 1);

  const candidateGenome = policy
    ? { safety_core: SAFETY_CORE, policy }
    : { safety_core: active?.safety_core ?? SAFETY_CORE, policy: active?.policy ?? POLICY_V1 };

  const baselineGenome = { safety_core: active?.safety_core ?? SAFETY_CORE, policy: active?.policy ?? POLICY_V1 };

  const sandbox = await openSandbox({ label: "compare", maxCalls: 12, maxDurationMs: 90_000 });
  const guardedChat = sandbox.guard(callChat);

  try {
    const answer = await answerInSandbox({
      genome: candidateGenome,
      question,
      wineId,
      runContext,
      callChat: guardedChat,
    });

    const rules = scoreAnswerByRules({
      answer,
      tags: cases[0]?.tags ?? [],
      wineNames: runContext.wineNames,
      hasWineContext: Boolean(wineId),
    });

    return {
      answer,
      rulesScore: rules.score,
      reasons: rules.reasons,
      sandboxId: sandbox.id,
      calls: sandbox.calls,
      baselineVersion: active?.version ?? null,
      baselinePolicy: baselineGenome.policy,
    };
  } finally {
    await sandbox.close({ outcome: "compare" });
  }
}
