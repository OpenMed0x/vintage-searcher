"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { useAuth } from "@/components/AuthProvider";
import { cloud } from "@/lib/cloud";
import { authMessage } from "@/lib/auth-error";

export default function LoginPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!authLoading && user) router.replace("/account");
  }, [authLoading, user, router]);

  async function handleSubmit(event) {
    event.preventDefault();
    setError("");
    setBusy(true);

    const { error: signInError } = await cloud.auth.signInWithPassword({
      email,
      password,
    });

    setBusy(false);

    if (signInError) {
      setError(authMessage(signInError, "登录失败，请检查邮箱和密码。"));
      return;
    }

    router.replace("/account");
  }

  if (authLoading || user) {
    return (
      <main id="main" className="auth-page">
        <div className="auth-container">
          <div className="auth-intro">
            <p className="eyebrow">VINTAGE SEARCHER</p>
            <h1>Welcome back.</h1>
            <p>Signing you in…</p>
          </div>
          <div className="auth-form">
            <p className="auth-note">Please wait a moment.</p>
          </div>
        </div>
      </main>
    );
  }

  return (
    <main id="main" className="auth-page">
      <div className="auth-container">
        <div className="auth-intro">
          <p className="eyebrow">VINTAGE SEARCHER</p>
          <h1>Welcome back.</h1>
          <p>
            Sign in to access your wine research, saved articles and member
            features.
          </p>
        </div>

        <form className="auth-form" onSubmit={handleSubmit}>
          <label>
            EMAIL
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              placeholder="you@example.com"
              autoComplete="email"
              required
            />
          </label>

          <label>
            PASSWORD
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              placeholder="Your password"
              autoComplete="current-password"
              required
            />
          </label>

          <div className="auth-options">
            <Link href="/forgot-password">Forgot password?</Link>
          </div>

          {error && (
            <p className="auth-error" role="alert">
              {error}
            </p>
          )}

          <button type="submit" className="auth-submit" disabled={busy}>
            {busy ? "SIGNING IN…" : "LOG IN"}
          </button>

          <p className="auth-switch">
            Don&apos;t have an account?{" "}
            <Link href="/register">Create one</Link>
          </p>
        </form>
      </div>
    </main>
  );
}
