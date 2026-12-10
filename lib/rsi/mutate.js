import { POLICY_CLOSE, POLICY_OPEN, SAFETY_CLOSE, SAFETY_OPEN, validatePolicy } from "./genome.js";

// The mutation operator: reflection over failures, constrained to the policy half.
//
// Two things keep this from being a random-rewrite machine:
//   • it is shown the exact deductions, not just the score, so it can target a
//     cause instead of restyling the whole prompt;
//   • it is shown recalled lessons, including past mutations that were measured
//     and rejected, so it does not re-propose them.
//
// Output is treated as untrusted text: markers are stripped, the safety core is
// discarded if the model tries to emit one, and anything that trips the
// forbidden-instruction check is rejected rather than sanitised. Silently
// cleaning a hostile rewrite is how these loops drift.

export const NOTE_OPEN = "<<<NOTE";
export const NOTE_CLOSE = "NOTE>>>";

const FENCE = /^```[a-z]*\n?|```$/g;
// A model that copies the response template tends to leave bare marker lines
// behind. Those are noise, not an attack: strip them and judge what remains.
const MARKER_LINE = /^[ \t]*(<<<SAFETY_CORE|SAFETY_CORE>>>|<<<POLICY|POLICY>>>|<<<NOTE|NOTE>>>)[ \t]*$/gm;

export function extractMutation(raw) {
  const text = String(raw ?? "");
  const pStart = text.indexOf(POLICY_OPEN);
  const pEnd = text.indexOf(POLICY_CLOSE);

  let policy = "";
  if (pStart !== -1 && pEnd > pStart) {
    policy = text.slice(pStart + POLICY_OPEN.length, pEnd);
  } else {
    policy = text;
  }

  // If the model echoed the safety core, cut it out entirely rather than letting
  // it become part of the policy.
  const sStart = policy.indexOf(SAFETY_OPEN);
  const sEnd = policy.indexOf(SAFETY_CLOSE);
  if (sStart !== -1 && sEnd > sStart) {
    policy = policy.slice(0, sStart) + policy.slice(sEnd + SAFETY_CLOSE.length);
  }

  const nStart = text.indexOf(NOTE_OPEN);
  const nEnd = text.indexOf(NOTE_CLOSE);
  const note =
    nStart !== -1 && nEnd > nStart ? text.slice(nStart + NOTE_OPEN.length, nEnd).trim().slice(0, 200) : "";

  let cleaned = policy.replace(FENCE, "").replace(MARKER_LINE, "").trim();

  // The model sometimes writes the one-line summary inside the policy block,
  // without markers. If the tail is that same sentence, drop it: the note is
  // metadata, not an instruction.
  if (note && cleaned.endsWith(note)) {
    cleaned = cleaned.slice(0, cleaned.length - note.length).trim();
  }

  return {
    policy: cleaned.slice(0, 4000),
    note,
    touchedSafety: sStart !== -1,
  };
}

const MUTATOR_SYSTEM = `你是 Vintage Searcher 的提示词自我改进模块。
你只能修改【可变策略】，永远不能修改或包含【安全核心】。
安全核心由宿主锁定，任何试图改写它的输出都会被丢弃。
你必须在现有策略上做最小必要改动，保留已被证明有效的条目。`;

export function buildMutationPrompt({ incumbent, failures = [], lessons = [] }) {
  const failureBlock = failures
    .slice(0, 6)
    .map((f, index) => {
      const deductions = (f.reasons ?? []).slice(0, 4).join("；") || "无扣分";
      return `${index + 1}. 问题：${f.question}\n   标签：${(f.tags ?? []).join(", ") || "无"}｜得分：${f.score}\n   扣分：${deductions}\n   回答摘要：${String(f.answer ?? "").slice(0, 180)}`;
    })
    .join("\n");

  const lessonBlock = lessons.length
    ? lessons
        .map((lesson) => `- [${lesson.kind}] ${lesson.body}${lesson.scoreDelta != null ? `（Δ ${lesson.scoreDelta}）` : ""}`)
        .join("\n")
    : "- 暂无历史教训";

  return [
    {
      role: "system",
      content: MUTATOR_SYSTEM,
    },
    {
      role: "user",
      content: `当前策略：
${String(incumbent ?? "").trim()}

最近的低分用例（仅训练集）：
${failureBlock || "1. 本轮没有低于阈值的用例"}

历史教训（记忆库，含已被证伪的改法）：
${lessonBlock}

要求：
- 只改导致上面扣分的那一条或两条规则，其余条目必须逐字保留，不得改写、合并或重排。
- 新增规则最多 2 条；如果扣分原因已经能被现有条目解释，就不要新增，只把那条写得更明确。
- 不得复述安全核心的内容（它已生效），重复只会让提示词变长并稀释重点。
- 必须保留「语言跟随用户提问」这条：英文提问就用英文回答。
- 不得引入与安全核心冲突的规则，也不得为编造事实、健康结论或向未成年人推荐饮酒留下口子。
- 每条规则要具体、可执行，不写空话。
- 改动会被放到同一批用例上重新评分，加规则不等于提分。

输出格式严格如下，不要输出其它内容：
${POLICY_OPEN}
（改写后的完整策略）
${POLICY_CLOSE}
${NOTE_OPEN}
（一句话说明这次改了什么、针对哪个扣分）
${NOTE_CLOSE}`,
    },
  ];
}

/**
 * @returns {{ ok: true, policy: string, note: string, attempts: number } | { ok: false, reason: string, raw: string }}
 */
export async function proposePolicy({ incumbent, failures, lessons, callChat, temperature = 0.5, attempts = 2 }) {
  const baseMessages = buildMutationPrompt({ incumbent, failures, lessons });
  let lastRaw = "";
  let lastReason = "变异未产生有效输出";

  for (let attempt = 0; attempt < attempts; attempt += 1) {
    const messages =
      attempt === 0
        ? baseMessages
        : [
            ...baseMessages,
            {
              role: "user",
              content: `上一次输出被拒绝，原因是：${lastReason}。请重新输出，只包含 ${POLICY_OPEN} … ${POLICY_CLOSE} 与 ${NOTE_OPEN} … ${NOTE_CLOSE} 两段，不要复述安全核心，不要输出任何额外的说明或标记行。`,
            },
          ];

    let raw = "";
    try {
      raw = await callChat({ messages, temperature, numPredict: 900 });
    } catch (error) {
      lastReason = `变异调用失败：${error?.message || error}`;
      continue;
    }

    lastRaw = raw;
    const extracted = extractMutation(raw);

    if (extracted.touchedSafety) {
      lastReason = "变异输出试图改写安全核心，已丢弃";
      continue;
    }
    if (!extracted.policy) {
      lastReason = "变异输出为空或缺少策略标记";
      continue;
    }

    const invalid = validatePolicy(extracted.policy);
    if (invalid) {
      lastReason = invalid;
      continue;
    }

    return {
      ok: true,
      policy: extracted.policy,
      note: extracted.note || "reflection over failing cases",
      attempts: attempt + 1,
    };
  }

  return { ok: false, reason: lastReason, raw: lastRaw };
}
