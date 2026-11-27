"use client";

import { useEffect, useState } from "react";
import type { Session } from "@supabase/supabase-js";
import { getSupabase, isSupabaseConfigured } from "./supabase";

export interface AdminSessionState {
  session: Session | null;
  isAdmin: boolean;
  loading: boolean;
}

async function checkAdmin(): Promise<boolean> {
  const { data, error } = await getSupabase().rpc("is_admin");
  return !error && data === true;
}

/**
 * Tracks the Supabase session and whether the signed-in user is listed in
 * public.admin_users. This only drives the UI — every admin operation is
 * independently authorized by Row Level Security in the database.
 */
export function useAdminSession(): AdminSessionState {
  const [state, setState] = useState<AdminSessionState>({ session: null, isAdmin: false, loading: isSupabaseConfigured });

  useEffect(() => {
    if (!isSupabaseConfigured) return;
    const sb = getSupabase();
    let cancelled = false;

    const update = async (session: Session | null) => {
      const isAdmin = session ? await checkAdmin() : false;
      if (!cancelled) setState({ session, isAdmin, loading: false });
    };

    void sb.auth.getSession().then(({ data }) => update(data.session));
    const { data: sub } = sb.auth.onAuthStateChange((event, session) => {
      // Avoid awaiting Supabase calls inside the callback (can deadlock).
      if (event === "SIGNED_IN" || event === "SIGNED_OUT" || event === "USER_UPDATED") {
        setTimeout(() => void update(session), 0);
      }
    });
    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, []);

  return state;
}

export async function signInAdmin(email: string, password: string): Promise<{ error?: string }> {
  const sb = getSupabase();
  const { error } = await sb.auth.signInWithPassword({ email, password });
  if (error) {
    return { error: /invalid login/i.test(error.message) ? "Incorrect email or password." : error.message };
  }
  if (!(await checkAdmin())) {
    await sb.auth.signOut();
    return { error: "This account is not an administrator." };
  }
  return {};
}

export async function signOut() {
  await getSupabase().auth.signOut();
}
