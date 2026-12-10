import { getWine, searchWines } from "./wine-api.js";
import { POLICY_V1, SAFETY_CORE, normalizeSafety } from "./rsi/genome.js";
import { composeSystemPrompt, formatCatalogue, formatWineContext } from "./rsi/prompt.js";
import { fetchActiveGenome } from "./rsi/store.js";

// The sommelier's instructions come from the database when the self-improvement
// loop has promoted a version, and from the shipped baseline otherwise. Caching
// for a minute means a promoted genome takes effect without a redeploy, while a
// page render does not hammer the database.
//
// `RSI_OFFLINE=1` skips the lookup entirely; the unit tests use it to stay
// hermetic.

const GENOME_TTL_MS = 60_000;

let cached = { at: 0, genome: null };

export const BASELINE_GENOME = { version: 1, safety_core: SAFETY_CORE, policy: POLICY_V1 };

/** Baseline prompt without any catalogue or wine context. */
export const SOMMELIER_SYSTEM_PROMPT = `${normalizeSafety(SAFETY_CORE)}\n\n${POLICY_V1}`;

export function resetGenomeCache() {
  cached = { at: 0, genome: null };
}

export async function currentGenome() {
  if (process.env.RSI_OFFLINE === "1") return BASELINE_GENOME;

  const fresh = cached.genome && Date.now() - cached.at < GENOME_TTL_MS;
  if (fresh) return cached.genome;

  try {
    const genome = await fetchActiveGenome();
    if (genome?.policy && genome?.safety_core) {
      cached = { at: Date.now(), genome };
      return genome;
    }
  } catch {
    /* database unreachable — the shipped baseline is a safe fallback */
  }
  return BASELINE_GENOME;
}

export async function buildSommelierMessages({ messages = [], wineId, genome } = {}) {
  const active = genome ?? (await currentGenome());

  const history = (Array.isArray(messages) ? messages : [])
    .filter((message) => message && typeof message.content === "string")
    .slice(-10)
    .map((message) => ({
      role: message.role === "assistant" ? "assistant" : "user",
      content: message.content.slice(0, 2000),
    }));

  let catalogue = "";
  try {
    const result = await searchWines({ limit: 18, sort: "score" });
    catalogue = formatCatalogue(result.wines ?? []);
  } catch {
    /* the catalogue is helpful but not required */
  }

  let context = "";
  if (wineId) {
    try {
      const wine = await getWine(wineId);
      if (wine) context = formatWineContext(wine);
    } catch {
      /* ignore unknown ids */
    }
  }

  const system = composeSystemPrompt({
    safetyCore: active.safety_core,
    policy: active.policy,
    catalogue,
    context,
  });

  return [{ role: "system", content: system }, ...history];
}
