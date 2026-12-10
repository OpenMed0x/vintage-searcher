"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useLocale } from "next-intl";
import { useAuth } from "./AuthProvider";
import { useProfile } from "@/hooks/useProfile";
import { FREE_LIMITS } from "@/lib/user-data";

const STORAGE_KEY = "vs_sommelier_usage";

function todayKey() {
  return new Date().toISOString().slice(0, 10);
}

function readUsage() {
  if (typeof window === "undefined") return { day: todayKey(), count: 0 };
  try {
    const raw = JSON.parse(window.localStorage.getItem(STORAGE_KEY) || "null");
    if (raw && raw.day === todayKey()) return raw;
  } catch {
    /* ignore */
  }
  return { day: todayKey(), count: 0 };
}

function writeUsage(next) {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
  } catch {
    /* ignore */
  }
}

export default function SommelierChat({ wineId, wineName }) {
  const { user } = useAuth();
  const { isMember } = useProfile();
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [engine, setEngine] = useState(null);
  const [usage, setUsage] = useState(null);
  const [rated, setRated] = useState({});
  const locale = useLocale();
  const listRef = useRef(null);

  useEffect(() => {
    let active = true;

    (async () => {
      try {
        const res = await fetch("/api/sommelier");
        const data = await res.json();
        if (active) setEngine(data);
      } catch {
        if (active) setEngine({ available: false });
      }
    })();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;

    (async () => {
      // Read the local quota after paint so server and client markup match.
      await new Promise((resolve) => requestAnimationFrame(resolve));
      if (!active) return;
      setUsage(readUsage());
    })();

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    const node = listRef.current;
    if (node) node.scrollTop = node.scrollHeight;
  }, [messages]);

  const used = usage?.count ?? 0;
  const remaining = isMember ? Infinity : Math.max(0, FREE_LIMITS.sommelierPerDay - used);

  async function send(question) {
    const prompt = (question ?? input).trim();
    if (!prompt || busy) return;

    const current = usage ?? readUsage();
    if (!isMember && current.count >= FREE_LIMITS.sommelierPerDay) {
      setError(
        `免费账户每天可以问 ${FREE_LIMITS.sommelierPerDay} 个问题，今天的额度已经用完了。`,
      );
      return;
    }

    const nextMessages = [...messages, { role: "user", content: prompt }];
    setMessages([...nextMessages, { role: "assistant", content: "" }]);
    setInput("");
    setBusy(true);
    setError("");

    const counted = { day: todayKey(), count: current.count + 1 };
    setUsage(counted);
    writeUsage(counted);

    try {
      const res = await fetch("/api/sommelier", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ messages: nextMessages, wineId }),
      });

      if (!res.ok) {
        const data = await res.json().catch(() => ({}));
        throw new Error(data.error || `请求失败（${res.status}）`);
      }

      const reader = res.body?.getReader();
      if (!reader) throw new Error("浏览器不支持流式响应");
      const decoder = new TextDecoder();
      let answer = "";

      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        answer += decoder.decode(value, { stream: true });
        setMessages([...nextMessages, { role: "assistant", content: answer }]);
      }

      if (!answer.trim()) {
        setMessages([
          ...nextMessages,
          { role: "assistant", content: "（模型没有返回内容，可以换个问法再试一次）" },
        ]);
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
      setMessages(nextMessages);
    } finally {
      setBusy(false);
    }
  }

  const suggestions = wineId
    ? ["这款酒现在适合喝吗？", "和什么菜最搭？", "和同产区的酒比，它强在哪？"]
    : ["配烤羊排喝什么？", "200 元以内有什么值得买的红酒？", "勃艮第和波尔多有什么区别？"];

  // Real feedback is the only signal in the evolution loop that was not invented
  // by the evaluation set. A thumbs-down is written to memory immediately, so the
  // next reflection sees it even before it becomes a formal case.
  const rate = async (index, message, rating) => {
    const question =
      [...messages.slice(0, index)].reverse().find((item) => item.role === "user")?.content ?? "";
    setRated((previous) => ({ ...previous, [index]: rating }));
    try {
      await fetch("/api/rsi/feedback", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ question, answer: message.content, rating, locale }),
      });
    } catch {
      /* feedback is best effort and must never block the conversation */
    }
  };

  return (
    <div className="sommelier">
      <div className="sommelier-status">
        <span className={`status-dot${engine?.available ? " on" : ""}`} />
        {engine === null
          ? "正在检查本地模型…"
          : engine.available
            ? `本地模型已就绪：${engine.model}`
            : `本地模型未响应（${engine.model || "ollama"}），请确认 Ollama 正在运行`}
        {wineId ? <span className="sommelier-context">· 当前酒款：{wineName}</span> : null}
      </div>

      <div className="sommelier-log" ref={listRef}>
        {messages.length === 0 ? (
          <div className="sommelier-empty">
            <p className="kicker">Ask anything</p>
            <h3>配餐、选酒、年份判断，直接问。</h3>
            <div className="sommelier-suggestions">
              {suggestions.map((item) => (
                <button key={item} type="button" onClick={() => send(item)}>
                  {item}
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((message, index) => (
            <div key={index} className={`chat-bubble ${message.role}`}>
              <span className="chat-role">
                {message.role === "user" ? "你" : "侍酒师"}
              </span>
              <p>{message.content || (busy && index === messages.length - 1 ? "…" : "")}</p>
              {message.role === "assistant" && message.content && !rated[index] ? (
                <div className="chat-feedback">
                  <span>这个回答</span>
                  <button type="button" onClick={() => rate(index, message, 1)} aria-label="这个回答有用">
                    ↑ 有用
                  </button>
                  <button type="button" onClick={() => rate(index, message, -1)} aria-label="这个回答没用">
                    ↓ 没用
                  </button>
                </div>
              ) : null}
              {message.role === "assistant" && rated[index] ? (
                <p className="chat-feedback-thanks">已记录，谢谢。差评会进入它的复盘记忆。</p>
              ) : null}
            </div>
          ))
        )}
      </div>

      {error ? <p className="sommelier-error">{error}</p> : null}

      <form
        className="sommelier-form"
        onSubmit={(event) => {
          event.preventDefault();
          send();
        }}
      >
        <input
          value={input}
          onChange={(event) => setInput(event.target.value)}
          placeholder={wineId ? "问这款酒的问题…" : "例如：今晚吃牛排，开什么酒？"}
          disabled={busy}
        />
        <button type="submit" disabled={busy || !input.trim()}>
          {busy ? "思考中…" : "提问"}
        </button>
      </form>

      <div className="sommelier-foot">
        {user ? (
          <span>
            {isMember
              ? "会员：提问不限次数。"
              : `免费额度：今天还剩 ${remaining} / ${FREE_LIMITS.sommelierPerDay} 次。`}
          </span>
        ) : (
          <span>
            未登录也可以试问，<Link href="/login">登录</Link> 后额度会更稳定。
          </span>
        )}
        {!isMember ? (
          <Link href="/membership" className="sommelier-upgrade">
            升级会员 →
          </Link>
        ) : null}
      </div>
    </div>
  );
}
