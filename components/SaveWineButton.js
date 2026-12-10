"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useAuth } from "./AuthProvider";
import { useProfile } from "@/hooks/useProfile";
import {
  FREE_LIMITS,
  countSavedWines,
  isWineSaved,
  readableError,
  saveWineToCellar,
  removeWineFromCellar,
} from "@/lib/user-data";

export default function SaveWineButton({ wine }) {
  const { user, loading: authLoading } = useAuth();
  const { isMember } = useProfile();
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [needSignIn, setNeedSignIn] = useState(false);

  useEffect(() => {
    let active = true;
    if (!user) return undefined;

    (async () => {
      try {
        const next = await isWineSaved(wine.id);
        if (active) setSaved(next);
      } catch {
        /* treat unknown as not saved */
      }
    })();

    return () => {
      active = false;
    };
  }, [user, wine.id]);

  async function toggle() {
    if (!user) {
      setNeedSignIn(true);
      return;
    }

    setBusy(true);
    setMessage("");
    try {
      if (saved) {
        await removeWineFromCellar(wine.id);
        setSaved(false);
        setMessage("已从酒窖移除");
      } else {
        if (!isMember) {
          const total = await countSavedWines();
          if (total >= FREE_LIMITS.savedWines) {
            setMessage(
              `免费账户最多收藏 ${FREE_LIMITS.savedWines} 款酒，升级会员可无限收藏。`,
            );
            setBusy(false);
            return;
          }
        }
        const result = await saveWineToCellar(wine, user);
        setSaved(true);
        setMessage(result.already ? "这款酒已经在酒窖里了" : "已加入酒窖");
      }
    } catch (error) {
      setMessage(readableError(error));
    } finally {
      setBusy(false);
    }
  }

  if (authLoading) return null;

  return (
    <div className="save-block">
      <button
        type="button"
        className={`save-button${saved ? " is-saved" : ""}`}
        onClick={toggle}
        disabled={busy}
      >
        {busy ? "…" : saved ? "★ 已在酒窖" : "☆ 加入我的酒窖"}
      </button>

      {saved ? (
        <Link href="/saved" className="save-link">
          查看酒窖 →
        </Link>
      ) : null}

      {message ? <p className="save-message">{message}</p> : null}

      {needSignIn ? (
        <p className="save-message">
          需要登录后才能收藏一瓶酒。
          <Link href="/login"> 登录</Link> 或 <Link href="/register">注册</Link>
        </p>
      ) : null}
    </div>
  );
}
