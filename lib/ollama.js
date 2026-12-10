// Local Ollama client. The sommelier runs on the model installed on this machine,
// so no API key or cloud quota is involved.
const BASE_URL = (process.env.OLLAMA_BASE_URL || "http://127.0.0.1:11434").replace(/\/+$/, "");

export const OLLAMA_MODEL = process.env.OLLAMA_MODEL || "qwen3.5:latest";

export async function resolveModel() {
  try {
    const res = await fetch(`${BASE_URL}/api/tags`, {
      signal: AbortSignal.timeout(3000),
    });
    if (!res.ok) return null;
    const data = await res.json();
    const names = (data.models ?? []).map((model) => model.name);
    if (names.includes(OLLAMA_MODEL)) return OLLAMA_MODEL;
    const base = OLLAMA_MODEL.split(":")[0];
    return names.find((name) => name.split(":")[0] === base) ?? null;
  } catch {
    return null;
  }
}

export async function chatStream({ messages, model, temperature = 0.6, numPredict = 700 }) {
  const res = await fetch(`${BASE_URL}/api/chat`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model: model || OLLAMA_MODEL,
      think: false,
      stream: true,
      messages,
      options: { temperature, num_predict: numPredict },
    }),
  });
  if (!res.ok || !res.body) {
    const detail = await res.text().catch(() => "");
    throw new Error(`Ollama ${res.status}${detail ? `: ${detail.slice(0, 200)}` : ""}`);
  }
  return res.body;
}

// Turns Ollama's NDJSON stream into plain text chunks the browser can consume.
export function ndjsonToText(upstream) {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  let buffer = "";

  return upstream.pipeThrough(
    new TransformStream({
      transform(chunk, controller) {
        buffer += decoder.decode(chunk, { stream: true });
        const lines = buffer.split("\n");
        buffer = lines.pop() ?? "";
        for (const line of lines) {
          const trimmed = line.trim();
          if (!trimmed) continue;
          try {
            const payload = JSON.parse(trimmed);
            const piece = payload.message?.content;
            if (piece) controller.enqueue(encoder.encode(piece));
          } catch {
            /* ignore malformed keep-alive lines */
          }
        }
      },
      flush(controller) {
        if (!buffer.trim()) return;
        try {
          const payload = JSON.parse(buffer.trim());
          const piece = payload.message?.content;
          if (piece) controller.enqueue(encoder.encode(piece));
        } catch {
          /* nothing left to flush */
        }
      },
    }),
  );
}

export async function chatOnce({ messages, model, temperature = 0.6, numPredict = 700 }) {
  const res = await fetch(`${BASE_URL}/api/chat`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      model: model || OLLAMA_MODEL,
      think: false,
      stream: false,
      messages,
      options: { temperature, num_predict: numPredict },
    }),
  });
  if (!res.ok) throw new Error(`Ollama ${res.status}`);
  const data = await res.json();
  return data.message?.content?.trim() ?? "";
}
