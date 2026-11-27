"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { getSupabase, isSupabaseConfigured, friendlyError } from "./supabase";
import type { FoodListing, ImpactStats, Outlet } from "./types";

export const LISTING_SELECT = "*, outlet:outlets(id, name, outlet_type, campus_location)";

let lastExpiryRun = 0;
/** Apply the deadline rule in the database (idempotent, at most once a minute). */
export async function runExpiry() {
  if (!isSupabaseConfigured || Date.now() - lastExpiryRun < 60_000) return;
  lastExpiryRun = Date.now();
  await getSupabase().rpc("expire_listings");
}

/** Active listings for students, soonest deadline first. */
export async function fetchActiveListings(limit?: number): Promise<FoodListing[]> {
  await runExpiry().catch(() => {});
  let q = getSupabase()
    .from("food_listings")
    .select(LISTING_SELECT)
    .eq("is_published", true)
    .in("status", ["available", "running_low"])
    .gt("collection_deadline", new Date().toISOString())
    .gt("quantity_available", 0)
    .order("collection_deadline", { ascending: true });
  if (limit) q = q.limit(limit);
  const { data, error } = await q;
  if (error) throw error;
  return (data ?? []) as FoodListing[];
}

export async function fetchListing(id: string): Promise<FoodListing | null> {
  await runExpiry().catch(() => {});
  const { data, error } = await getSupabase().from("food_listings").select(LISTING_SELECT).eq("id", id).maybeSingle();
  if (error) throw error;
  return data as FoodListing | null;
}

export async function fetchStats(): Promise<ImpactStats> {
  const { data, error } = await getSupabase().rpc("get_impact_stats");
  if (error) throw error;
  return data as ImpactStats;
}

export async function fetchOutlets(): Promise<Outlet[]> {
  const { data, error } = await getSupabase().from("outlets").select("*").order("name");
  if (error) throw error;
  return (data ?? []) as Outlet[];
}

interface AsyncState<T> {
  data: T | null;
  error: string | null;
  loading: boolean;
  reload: () => void;
}

/**
 * Loads data on mount and reloads it when the tab regains focus or when
 * food_listings changes (Supabase Realtime), so admin edits show up on open
 * public pages straight away.
 */
export function useLiveQuery<T>(fetcher: () => Promise<T>, deps: unknown[] = [], live = true): AsyncState<T> {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(isSupabaseConfigured);
  const fetcherRef = useRef(fetcher);
  useEffect(() => {
    fetcherRef.current = fetcher;
  });

  const load = useCallback(async (showSpinner: boolean) => {
    if (!isSupabaseConfigured) return;
    if (showSpinner) setLoading(true);
    try {
      setData(await fetcherRef.current());
      setError(null);
    } catch (e) {
      setError(friendlyError(e));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    // Initial fetch is the point of this hook.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    void load(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  useEffect(() => {
    if (!isSupabaseConfigured || !live) return;
    const onFocus = () => void load(false);
    window.addEventListener("focus", onFocus);
    const sb = getSupabase();
    const channel = sb
      .channel(`listings-${Math.random().toString(36).slice(2)}`)
      .on("postgres_changes", { event: "*", schema: "public", table: "food_listings" }, () => void load(false))
      .subscribe();
    // Re-check periodically so items disappear when their deadline passes.
    const timer = window.setInterval(() => void load(false), 60_000);
    return () => {
      window.removeEventListener("focus", onFocus);
      window.clearInterval(timer);
      void sb.removeChannel(channel);
    };
  }, [load, live]);

  return { data, error, loading, reload: () => void load(true) };
}

/** Current time, re-rendering every `intervalMs` so countdowns stay fresh. */
export function useNow(intervalMs = 30_000): number {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const t = window.setInterval(() => setNow(Date.now()), intervalMs);
    return () => window.clearInterval(t);
  }, [intervalMs]);
  return now;
}
