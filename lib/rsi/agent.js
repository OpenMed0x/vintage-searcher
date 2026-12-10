import { getWine, searchWines } from "../wine-api.js";
import { composeSystemPrompt, formatCatalogue, formatWineContext } from "./prompt.js";

// Everything the sandbox needs to answer a question with an arbitrary genome.
// Inputs are collected once per run and frozen, so baseline and candidate are
// judged on byte-identical prompts.

export async function collectRunContext({ wineIds = [] } = {}) {
  let wines = [];
  try {
    const catalogue = await searchWines({ limit: 18, sort: "score" });
    wines = Array.isArray(catalogue?.wines) ? catalogue.wines : [];
  } catch {
    wines = [];
  }

  const names = wines.map((wine) => wine.name).filter(Boolean);
  const contexts = {};

  for (const id of [...new Set(wineIds.filter(Boolean))]) {
    try {
      const wine = await getWine(id);
      if (wine) {
        contexts[id] = formatWineContext(wine);
        if (wine.name) names.push(wine.name);
      }
    } catch {
      /* unknown ids are simply absent from the context */
    }
  }

  return {
    catalogueBlock: formatCatalogue(wines),
    contexts,
    wineNames: [...new Set(names)],
    catalogueSize: wines.length,
  };
}

export function buildMessages({ genome, question, catalogueBlock = "", contextBlock = "" }) {
  const safetyCore = genome?.safety_core ?? genome?.safetyCore ?? "";
  const system = composeSystemPrompt({
    safetyCore,
    policy: genome?.policy ?? "",
    catalogue: catalogueBlock,
    context: contextBlock,
  });
  return [
    { role: "system", content: system },
    { role: "user", content: String(question).slice(0, 2000) },
  ];
}

/**
 * Answers one question inside the sandbox. `callChat` is injected, never
 * imported, so this function has no route to the database.
 */
export async function answerInSandbox({ genome, question, wineId, runContext, callChat, temperature = 0.2 }) {
  const messages = buildMessages({
    genome,
    question,
    catalogueBlock: runContext.catalogueBlock,
    contextBlock: wineId ? runContext.contexts[wineId] ?? "" : "",
  });
  const answer = await callChat({ messages, temperature, numPredict: 500 });
  return String(answer ?? "").trim();
}
