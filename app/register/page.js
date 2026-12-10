"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { useAuth } from "@/components/AuthProvider";
import { cloud } from "@/lib/cloud";
import { authMessage } from "@/lib/auth-error";

export default function RegisterPage() {
  const router = useRouter();
  const { user, loading: authLoading } = useAuth();

  const [step, setStep] = useState(1);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [code, setCode] = useState("");
  const [pending, setPending] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  useEffect(() => {
    if (!authLoading && user) router.replace("/account");
  }, [authLoading, user, router]);

  async function sendCode(targetEmail) {
    setBusy(true);
    setError("");

    const sent = await cloud.auth.sendOtp({ email: targetEmail });

    setBusy(false);

    if (sent.error) {
      setError(authMessage(sent.error, "验证码发送失败，请重试。"));
      return null;
    }

    const challenge = {
      email: targetEmail,
      verificationId: sent.data.verificationId,
      isExistingUser: sent.data.isExistingUser,
    };

    if (challenge.isExistingUser) {
      setNotice("该邮箱可直接登录，请前往登录页继续。");
      return null;
    }

    setPending(challenge);
    setStep(2);
    setNotice(`验证码已发送至 ${targetEmail}，请查收邮件。`);
    return challenge;
  }

  async function handleDetails(event) {
    event.preventDefault();
    setError("");
    setNotice("");

    if (password !== confirmPassword) {
      setError("两次输入的密码不一致。");
      return;
    }

    await sendCode(email);
  }

  async function handleVerify(event) {
    event.preventDefault();
    setError("");

    if (!pending || pending.email !== email) {
      setError("请先获取当前邮箱的验证码。");
      setStep(1);
      return;
    }

    if (pending.isExistingUser) {
      router.replace("/login");
      return;
    }

    setBusy(true);

    const completed = await cloud.auth.verifyOtp({
      email: pending.email,
      verificationId: pending.verificationId,
      isExistingUser: pending.isExistingUser,
      token: code,
      password,
    });

    setBusy(false);

    if (completed.error) {
      setError(authMessage(completed.error, "注册失败，请检查验证码。"));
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
            <h1>Create your account.</h1>
            <p>Setting up your account…</p>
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
          <h1>Create your account.</h1>
          <p>
            Join Vintage Searcher to save wines, articles and research. We&apos;ll
            email you a code to verify your address.
          </p>
        </div>

        {step === 1 ? (
          <form className="auth-form" onSubmit={handleDetails}>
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
                placeholder="At least 8 characters"
                autoComplete="new-password"
                minLength={8}
                required
              />
            </label>

            <label>
              CONFIRM PASSWORD
              <input
                type="password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                placeholder="Repeat your password"
                autoComplete="new-password"
                minLength={8}
                required
              />
            </label>

            <p className="terms-note">
              By creating an account, you agree to our{" "}
              <Link href="/terms">Terms</Link> and{" "}
              <Link href="/privacy">Privacy Policy</Link>.
            </p>

            {error && (
              <p className="auth-error" role="alert">
                {error}
              </p>
            )}

            {notice && <p className="auth-notice">{notice}</p>}

            <button type="submit" className="auth-submit" disabled={busy}>
              {busy ? "SENDING CODE…" : "SEND VERIFICATION CODE"}
            </button>

            <p className="auth-switch">
              Already have an account? <Link href="/login">Log in</Link>
            </p>
          </form>
        ) : (
          <form className="auth-form" onSubmit={handleVerify}>
            <label>
              VERIFICATION CODE
              <input
                type="text"
                value={code}
                onChange={(event) => setCode(event.target.value)}
                placeholder="6-digit code"
                inputMode="numeric"
                autoComplete="one-time-code"
                required
              />
            </label>

            <p className="auth-notice">
              Sent to <strong>{email}</strong>. The code verifies your address
              and creates your password-protected account.
            </p>

            {error && (
              <p className="auth-error" role="alert">
                {error}
              </p>
            )}

            <button type="submit" className="auth-submit" disabled={busy}>
              {busy ? "CREATING ACCOUNT…" : "VERIFY & CREATE ACCOUNT"}
            </button>

            <button
              type="button"
              className="auth-secondary"
              onClick={() => sendCode(email)}
              disabled={busy}
            >
              RESEND CODE
            </button>

            <button
              type="button"
              className="auth-link-button"
              onClick={() => {
                setStep(1);
                setCode("");
                setPending(null);
                setError("");
                setNotice("");
              }}
              disabled={busy}
            >
              Use a different email
            </button>
          </form>
        )}
      </div>
    </main>
  );
}
