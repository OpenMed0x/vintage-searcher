"use client";

import Link from "next/link";
import { useAuth } from "./AuthProvider";

export default function AuthGate({ children, title, description, action = "signin" }) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="gate-block">
        <p className="gate-loading">Loading your account…</p>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="gate-block">
        <span className="kicker">Members</span>
        <h2>{title || "Sign in to continue"}</h2>
        <p>{description || "This area stores your own cellar and tasting notes, so it needs an account."}</p>
        <div className="gate-actions">
          <Link href="/login" className="button-primary">
            Sign in
          </Link>
          <Link href="/register" className="button-ghost">
            Create a free account
          </Link>
        </div>
        {action === "membership" ? (
          <p className="gate-note">
            Free accounts include 20 cellar slots, 5 tasting notes a month and 5
            sommelier questions a day.
          </p>
        ) : null}
      </div>
    );
  }

  return children;
}
