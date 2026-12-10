"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { useAuth } from "@/components/AuthProvider";
import { useProfile } from "@/hooks/useProfile";
import { authMessage } from "@/lib/auth-error";
import {
  FREE_LIMITS,
  countMyNotesThisMonth,
  countSavedWines,
  deleteMyAccount,
  exportMyData,
  readableError,
} from "@/lib/user-data";

export default function AccountPage() {
  const router = useRouter();
  const { user, loading, signOut } = useAuth();
  const { profile, isMember, upgrade } = useProfile();
  const [busy, setBusy] = useState(false);
  const [upgrading, setUpgrading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [stats, setStats] = useState({ saved: 0, notes: 0 });
  const [exporting, setExporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const loadStats = useCallback(async () => {
    try {
      const [saved, notes] = await Promise.all([
        countSavedWines(),
        countMyNotesThisMonth(),
      ]);
      setStats({ saved, notes });
    } catch {
      /* stats are optional */
    }
  }, []);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  useEffect(() => {
    if (!user) return undefined;
    let active = true;

    (async () => {
      try {
        const [saved, notes] = await Promise.all([
          countSavedWines(),
          countMyNotesThisMonth(),
        ]);
        if (active) setStats({ saved, notes });
      } catch {
        /* ignore */
      }
    })();

    return () => {
      active = false;
    };
  }, [user]);

  async function handleSignOut() {
    setBusy(true);
    setError("");
    try {
      await signOut();
      router.replace("/");
    } catch (signOutError) {
      setError(authMessage(signOutError, "退出登录失败，请重试。"));
      setBusy(false);
    }
  }

  async function handleTrial() {
    setUpgrading(true);
    setError("");
    setNotice("");
    try {
      await upgrade();
      await loadStats();
      setNotice("已开通 14 天会员试用，酒窖与笔记额度已解除限制。");
    } catch (upgradeError) {
      const message = readableError(upgradeError);
      setError(
        /trial already used/i.test(message)
          ? "这个账号已经用掉过一次试用，每人只能试用一次。"
          : message,
      );
    } finally {
      setUpgrading(false);
    }
  }

  async function handleExport() {
    setExporting(true);
    setError("");
    setNotice("");
    try {
      const data = await exportMyData(user);
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: "application/json",
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `vintage-searcher-${new Date().toISOString().slice(0, 10)}.json`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      URL.revokeObjectURL(url);
      setNotice("数据已导出为 JSON 文件。");
    } catch (exportError) {
      setError(readableError(exportError));
    } finally {
      setExporting(false);
    }
  }

  async function handleDelete() {
    setDeleting(true);
    setError("");
    setNotice("");
    try {
      await deleteMyAccount();
      await signOut();
      router.replace("/");
    } catch (deleteError) {
      setError(readableError(deleteError));
      setDeleting(false);
    }
  }

  if (loading || !user) {
    return (
      <main id="main" className="account-page">
        <div className="container">
          <p className="auth-note">Loading your account…</p>
        </div>
      </main>
    );
  }

  const displayName = user.name || user.email?.split("@")[0] || "Member";
  const expires = profile?.tier_expires_at
    ? new Date(profile.tier_expires_at).toLocaleDateString("en-GB", {
        day: "numeric",
        month: "long",
        year: "numeric",
      })
    : null;

  return (
    <main id="main" className="account-page">
      <div className="container">
        <div className="page-heading">
          <p className="eyebrow">YOUR ACCOUNT</p>
          <h1>Welcome, {displayName}.</h1>
          <p>
            Everything you save, taste and publish lives in this account —
            cellar, tasting diary and editorial drafts.
          </p>
        </div>

        <div className="account-card">
          <div className="account-row">
            <span>Display name</span>
            <strong>{displayName}</strong>
          </div>
          <div className="account-row">
            <span>Email</span>
            <strong>{user.email || "—"}</strong>
          </div>
          <div className="account-row">
            <span>Membership</span>
            <strong>
              {isMember ? "Member" : "Free member"}
              {isMember && expires ? ` · until ${expires}` : ""}
            </strong>
          </div>
          <div className="account-row">
            <span>Cellar</span>
            <strong>
              {stats.saved} saved
              {isMember ? "" : ` / ${FREE_LIMITS.savedWines}`}
            </strong>
          </div>
          <div className="account-row">
            <span>Notes this month</span>
            <strong>
              {stats.notes}
              {isMember ? "" : ` / ${FREE_LIMITS.notesPerMonth}`}
            </strong>
          </div>
          <div className="account-row">
            <span>Sommelier quota</span>
            <strong>
              {isMember ? "Unlimited" : `${FREE_LIMITS.sommelierPerDay} questions a day`}
            </strong>
          </div>
        </div>

        {error && (
          <p className="auth-error" role="alert">
            {error}
          </p>
        )}
        {notice && <p className="auth-note">{notice}</p>}

        <div className="account-links">
          <Link href="/saved">
            <span className="kicker">Cellar</span>
            <strong>我的酒窖</strong>
            <em>{stats.saved} 款已收藏</em>
          </Link>
          <Link href="/notes">
            <span className="kicker">Tasting diary</span>
            <strong>我的品鉴笔记</strong>
            <em>本月 {stats.notes} 篇</em>
          </Link>
          <Link href="/studio">
            <span className="kicker">Editorial</span>
            <strong>编辑室</strong>
            <em>写文章并直接发布</em>
          </Link>
          <Link href="/sommelier">
            <span className="kicker">AI</span>
            <strong>AI 侍酒师</strong>
            <em>本地 qwen3.5 驱动</em>
          </Link>
        </div>

        <div className="account-card account-data">
          <div className="account-row">
            <span>Your data</span>
            <strong>Export or erase</strong>
          </div>
          <p className="account-data-note">
            导出会把本账号拥有的所有记录打包成 JSON。删除会立即清空酒窖、品鉴笔记、
            个人资料与草稿；已发布的文章会留在站上，但会去掉与你的任何关联。登录凭据由认证
            服务商保存，浏览器端无法删除——需要彻底抹除时联系我们完成。
          </p>
          <div className="account-data-actions">
            <button type="button" onClick={handleExport} disabled={exporting}>
              {exporting ? "PREPARING…" : "DOWNLOAD MY DATA"}
            </button>

            {!confirmDelete ? (
              <button
                type="button"
                className="danger"
                onClick={() => setConfirmDelete(true)}
                disabled={deleting}
              >
                DELETE MY ACCOUNT
              </button>
            ) : (
              <span className="account-confirm">
                立即删除全部内容，无法撤销。
                <button
                  type="button"
                  className="danger"
                  onClick={handleDelete}
                  disabled={deleting}
                >
                  {deleting ? "DELETING…" : "CONFIRM DELETE"}
                </button>
                <button
                  type="button"
                  className="auth-secondary"
                  onClick={() => setConfirmDelete(false)}
                  disabled={deleting}
                >
                  CANCEL
                </button>
              </span>
            )}
          </div>
        </div>

        <div className="account-actions">
          {!isMember && !profile?.trial_used_at ? (
            <button
              type="button"
              className="plan-cta"
              onClick={handleTrial}
              disabled={upgrading}
            >
              {upgrading ? "ACTIVATING…" : "START 14-DAY MEMBER TRIAL"}
            </button>
          ) : (
            <Link href="/membership" className="plan-cta">
              MEMBERSHIP DETAILS
            </Link>
          )}
          <Link href="/membership" className="auth-secondary">
            COMPARE PLANS
          </Link>
          <button
            type="button"
            className="auth-secondary"
            onClick={handleSignOut}
            disabled={busy}
          >
            {busy ? "SIGNING OUT…" : "SIGN OUT"}
          </button>
        </div>
      </div>
    </main>
  );
}
