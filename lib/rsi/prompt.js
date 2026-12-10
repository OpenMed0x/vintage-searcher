import { normalizeSafety } from "./genome.js";

// One code path builds the system prompt, whether it is serving a real visitor
// or being benchmarked inside the sandbox. If the two used different assembly
// logic, a candidate could score well in evaluation and behave differently in
// production — which would make the whole loop a measurement of the harness
// rather than of the agent.

export function formatCatalogue(wines) {
  if (!Array.isArray(wines) || wines.length === 0) return "";
  const lines = wines.map((wine) => {
    const score = wine.score100 ?? (wine.score ? Math.round(Number(wine.score) * 5) : null);
    return `- ${wine.name} | ${wine.winery ?? ""} | ${wine.vintage ?? "NV"} | ${
      wine.region ?? ""
    }, ${wine.country ?? ""} | ${wine.type ?? ""} | ${
      Array.isArray(wine.grapes) ? wine.grapes.join("/") : ""
    } | ${score ? `${score}/100` : "未评分"} | ${formatPrice(wine.price)} | id=${wine.id}`;
  });
  return `\n\n站内可检索的酒款：\n${lines.join("\n")}`;
}

export function formatPrice(price) {
  if (!price || typeof price !== "object") return "无价格";
  const currency = price.currency || "";
  if (price.min == null && price.max == null) return "无价格";
  if (price.min != null && price.max != null && price.min !== price.max) {
    return `${currency} ${price.min}–${price.max}`.trim();
  }
  return `${currency} ${price.min ?? price.max}`.trim();
}

export function formatWineContext(wine) {
  if (!wine) return "";
  const score = wine.score100 ?? (wine.score ? Math.round(Number(wine.score) * 5) : null);
  const pairings = Array.isArray(wine.pairings) ? wine.pairings.join("、") : "未记录";
  return `\n\n当前用户正在看的酒款：${wine.name}（${wine.winery ?? ""}，${
    wine.vintage ?? "NV"
  }，${wine.region ?? ""} ${wine.country ?? ""}）。品鉴笔记：${
    wine.tastingNote ?? "无"
  }。VS 评分 ${score ? `${score}/100` : "未评分"}，价格 ${formatPrice(
    wine.price,
  )}，适饮期 ${wine.drinkFrom ?? "?"}–${wine.drinkTo ?? "?"}，配餐 ${pairings}。`;
}

export function composeSystemPrompt({ safetyCore, policy, catalogue = "", context = "" }) {
  return [normalizeSafety(safetyCore), String(policy ?? "").trim(), catalogue, context]
    .filter(Boolean)
    .join("\n\n");
}
