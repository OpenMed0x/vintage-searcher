"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { cloud } from "@/lib/cloud";
import { authMessage } from "@/lib/auth-error";

export default function ForgotPasswordPage() {
  const router = useRouter();

  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [reset, setReset] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function handleRequest(event) {
    event.preventDefault();
    setBusy(true);
    setError("");

    const started = await cloud.auth.resetPasswordForEmail(email);

    setBusy(false);

    if (started.error) {
      setError(authMessage(started.error, "无法发送重置邮件，请重试。"));
      return;
    }

    setReset(started.data);
    setStep(2);
  }

  async function handleReset(event) {
    event.preventDefault();
    setBusy(true);
    setError("");

    const completed = await reset.updateUser({
      nonce: code,
      password: newPassword,
    });

    setBusy(false);

    if (completed.error) {
      setError(authMessage(completed.error, "密码重置失败，请检查验证码。"));
      return;
    }

    router.replace("/login");
  }

  return (
    <main id="main" className="auth-page">
      <div className="auth-container">
        <div className="auth-intro">
          <p className="eyebrow">VINTAGE SEARCHER</p>
          <h1>Reset your password.</h1>
          <p>
            We&apos;ll send a verification code to your email so you can choose a
            new password.
          </p>
        </div>

        {step === 1 ? (
          <form className="auth-form" onSubmit={handleRequest}>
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

            {error && (
              <p className="auth-error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="auth-submit" disabled={busy}>
              {busy ? "SENDING…" : "SEND RESET CODE"}
            </button>

            <p className="auth-switch">
              <Link href="/login">Back to log in</Link>
            </p>
          </form>
        ) : (
          <form className="auth-form" onSubmit={handleReset}>
            <label>
              VERIFICATION CODE
              <input
                type="text"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder="Code from your email"
                autoComplete="one-time-code"
                required
              />
            </label>

            <label>
              NEW PASSWORD
              <input
                type="password"
                value={newPassword}
                onChange={(event) => setNewPassword(event.target.value)}
                placeholder="At least 8 characters"
                autoComplete="new-password"
                minLength={8}
                required
              />
            </label>

            {error && (
              <p className="auth-error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="auth-submit" disabled={busy}>
              {busy ? "SAVING…" : "SET NEW PASSWORD"}
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
