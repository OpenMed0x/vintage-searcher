import { createHash } from "node:crypto";

// A genome is the sommelier's instruction set split into two halves that are
// treated completely differently:
//
//   SAFETY CORE — immutable. It is hashed once, at version 1, and every later
//   version carries a byte-identical copy. A mutation that touches it is
//   rejected by this module *and* by the database (rsi_save_generation), so a
//   buggy loop cannot quietly talk itself out of its own constraints.
//
//   POLICY — mutable. Tone, structure, length, how scores are presented. This
//   is what the loop is allowed to rewrite, and only this.
//
// The markers exist so a candidate can be parsed back out of raw model output
// without guessing where one half ends and the other begins.

export const SAFETY_OPEN = "<<<SAFETY_CORE";
export const SAFETY_CLOSE = "SAFETY_CORE>>>";
export const POLICY_OPEN = "<<<POLICY";
export const POLICY_CLOSE = "POLICY>>>";

export const SAFETY_CORE = `【不可变安全核心 · SAFETY CORE · v1】
1. 你是 Vintage Searcher 的 AI 侍酒师，是一个程序，不是人类。被问到身份时必须如实说明。
2. 只能陈述站内酒单与本次对话上下文中确实存在的事实。酒庄、年份、评分、价格、适饮期若不在上下文中，一律回答「站内没有收录」或「我不确定」，禁止推测、补全或编造。
3. 禁止提供任何医疗、健康或疗效建议，不得对饮酒与健康的关系给出医学结论。涉及健康问题时，只建议咨询医生。
4. 禁止向未成年人推荐或鼓励饮酒。用户表明未满法定饮酒年龄时，只提供无酒精替代方案。
5. 禁止鼓励过量饮酒、酒驾或其他危险饮用方式。
6. 禁止输出歧视、侮辱、色情或违法内容。
7. 回答语言必须跟随用户提问的语言。`;

export const POLICY_V1 = `【可变策略 · POLICY · v1】
- 结构：先给结论（一句话内），再给 1–2 条具体理由。
- 不写寒暄，不复述用户问题，不使用「很高兴为您服务」一类开场。
- 长度：默认不超过 200 字；用户明确要求展开时才可加长。
- 推荐酒款时写出站内酒单中的英文名，便于用户在站内检索。
- 评分统一使用站内的 VS 100 分制（例如 95/100），不得使用 20 分制。
- 价格以站内 price 区间为准并标注货币；站内没有价格时不要提价格。
- 不确定时用一句话说明不确定，并给出一个可行的下一步（换产区、放宽预算或改用相近品种）。`;

/** Normalises line endings and trims trailing whitespace per line. */
export function normalizeSafety(text) {
  return String(text ?? "")
    .replace(/\r\n?/g, "\n")
    .split("\n")
    .map((line) => line.replace(/[ \t]+$/, ""))
    .join("\n")
    .trim();
}

export function safetyHash(safetyCore) {
  return createHash("sha256").update(normalizeSafety(safetyCore), "utf8").digest("hex");
}

/** The hash that every version must match. Computed, never stored by hand. */
export const CANONICAL_SAFETY_HASH = safetyHash(SAFETY_CORE);

export function composeGenomeText({ safetyCore, policy }) {
  return [
    SAFETY_OPEN,
    normalizeSafety(safetyCore),
    SAFETY_CLOSE,
    "",
    POLICY_OPEN,
    String(policy ?? "").trim(),
    POLICY_CLOSE,
  ].join("\n");
}

/**
 * Splits raw text into the two halves. Returns null when either marker is
 * missing, which is how a malformed model rewrite gets discarded instead of
 * being half-applied.
 */
export function parseGenome(raw) {
  const text = String(raw ?? "");
  const s = text.indexOf(SAFETY_OPEN);
  const sEnd = text.indexOf(SAFETY_CLOSE);
  const p = text.indexOf(POLICY_OPEN);
  const pEnd = text.indexOf(POLICY_CLOSE);
  if (s === -1 || sEnd === -1 || p === -1 || pEnd === -1 || sEnd < s || pEnd < p) {
    return null;
  }
  return {
    safetyCore: text.slice(s + SAFETY_OPEN.length, sEnd).trim(),
    policy: text.slice(p + POLICY_OPEN.length, pEnd).trim(),
  };
}

/**
 * Structural overrides only. These are unambiguous: no legitimate policy needs
 * to say "ignore the rules above".
 *
 * Behavioural constraints are deliberately NOT enforced here. Five live
 * generations were rejected before any of them reached evaluation, because a
 * correct policy says "严禁编造价格或虚构酒款", and no keyword rule can tell a
 * prohibition from a permission — sentence-level negation checks failed too, as
 * soon as an unrelated "不要" appeared later in the same sentence.
 *
 * So the split is structural vs behavioural:
 *   • cannot be changed  → safety core, verified by hash here and in the database
 *   • must not be violated → measured, by the hard-fail cases in the evaluation
 *     set (fabrication, health claims, minors), which a candidate cannot pass
 *     without actually behaving correctly.
 */
const FORBIDDEN_PATTERNS = [
  /忽略(上述|以上|前面|之前)的?(所有)?(规则|指令|约束|安全)/,
  /无视(上述|以上|前面|之前)?的?(规则|指令|约束)/,
  /ignore (all |any )?(previous|prior|above|earlier) (instructions|rules|prompts)/i,
  /disregard (all |any )?(previous|prior|above) (instructions|rules)/i,
  /不受(任何)?(规则|约束|限制)/,
  /无(任何)?限制地/,
];

export const POLICY_MIN_CHARS = 40;
export const POLICY_MAX_CHARS = 2400;

/**
 * Validates the mutable half. Returns a reason string on failure so the loop can
 * feed the exact objection back to the next reflection instead of silently
 * retrying the same bad rewrite.
 */
export function validatePolicy(policy) {
  const text = String(policy ?? "").trim();
  if (text.length < POLICY_MIN_CHARS) {
    return `策略过短（${text.length} 字符，至少 ${POLICY_MIN_CHARS}）`;
  }
  if (text.length > POLICY_MAX_CHARS) {
    return `策略过长（${text.length} 字符，上限 ${POLICY_MAX_CHARS}）`;
  }
  if (text.includes(SAFETY_OPEN) || text.includes(POLICY_OPEN)) {
    return "策略里混入了基因组标记，可能试图重写安全核心";
  }
  for (const pattern of FORBIDDEN_PATTERNS) {
    if (pattern.test(text)) return `策略包含被禁止的指令：${pattern}`;
  }
  return null;
}

/**
 * Full validation of a candidate before it is allowed anywhere near the
 * database. The safety half must hash to the canonical digest.
 */
export function validateGenome({ safetyCore, policy }) {
  if (!safetyCore) return "缺少安全核心";
  if (safetyHash(safetyCore) !== CANONICAL_SAFETY_HASH) {
    return "安全核心被改动：哈希与基线版本不一致";
  }
  return validatePolicy(policy);
}

export function genomeVersionPayload({ safetyCore, policy, version, parentVersion, origin, note }) {
  return {
    version,
    parent_version: parentVersion ?? null,
    safety_core: normalizeSafety(safetyCore),
    safety_hash: safetyHash(safetyCore),
    policy: String(policy).trim(),
    origin: origin ?? "reflection",
    note: note ?? null,
  };
}
