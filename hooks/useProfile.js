"use client";

import { useCallback, useEffect, useState } from "react";
import { useAuth } from "@/components/AuthProvider";
import {
  ensureProfile,
  isMemberProfile,
  startMemberTrial,
} from "@/lib/user-data";

export function useProfile() {
  const { user, loading: authLoading } = useAuth();
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const load = useCallback(async () => {
    if (!user) {
      setProfile(null);
      setError(null);
      setLoading(false);
      return;
    }
    try {
      const next = await ensureProfile(user);
      setProfile(next);
      setError(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : String(cause));
    } finally {
      setLoading(false);
    }
  }, [user]);

  useEffect(() => {
    let active = true;

    (async () => {
      if (authLoading) return;
      if (!user) {
        if (!active) return;
        setProfile(null);
        setError(null);
        setLoading(false);
        return;
      }
      try {
        const next = await ensureProfile(user);
        if (!active) return;
        setProfile(next);
        setError(null);
      } catch (cause) {
        if (!active) return;
        setError(cause instanceof Error ? cause.message : String(cause));
      } finally {
        if (active) setLoading(false);
      }
    })();

    return () => {
      active = false;
    };
  }, [user, authLoading]);

  const upgrade = useCallback(async () => {
    if (!user) throw new Error("请先登录");
    const next = await startMemberTrial(user);
    await load();
    return next;
  }, [user, load]);

  return {
    user,
    profile,
    loading: authLoading || loading,
    error,
    isMember: isMemberProfile(profile),
    tier: isMemberProfile(profile) ? "member" : "free",
    refresh: load,
    upgrade,
  };
}
