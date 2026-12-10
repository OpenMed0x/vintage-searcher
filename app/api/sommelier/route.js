import { ndjsonToText, resolveModel, chatStream, OLLAMA_MODEL } from "@/lib/ollama";
import { buildSommelierMessages } from "@/lib/sommelier";
import { clientKey, rateLimitRequest, tooManyRequests } from "@/lib/rate-limit";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const model = await resolveModel();
  return Response.json({
    available: Boolean(model),
    model: model || OLLAMA_MODEL,
    engine: "ollama",
  });
}

export async function POST(request) {
  // The local model is the expensive resource here — keep a tight ceiling.
  const limit = await rateLimitRequest(clientKey(request, "sommelier"), 20, 60_000);
  if (!limit.ok) return tooManyRequests(limit.retryAfter);

  let body;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "请求格式不正确" }, { status: 400 });
  }

  const messages = await buildSommelierMessages(body);
  if (messages.length < 2) {
    return Response.json({ error: "请先输入你的问题" }, { status: 400 });
  }

  const model = await resolveModel();
  if (!model) {
    return Response.json(
      {
        error: "本地 Ollama 没有响应，请确认 Ollama 已启动且已安装模型。",
        model: OLLAMA_MODEL,
      },
      { status: 503 },
    );
  }

  try {
    const upstream = await chatStream({ messages, model });
    return new Response(ndjsonToText(upstream), {
      headers: {
        "content-type": "text/plain; charset=utf-8",
        "cache-control": "no-store, no-transform",
        "x-sommelier-model": model,
      },
    });
  } catch (error) {
    return Response.json(
      { error: error instanceof Error ? error.message : "生成回答失败" },
      { status: 502 },
    );
  }
}
