import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";

/** True when the public Supabase env vars were provided at build time. */
export const isSupabaseConfigured = /^https:\/\/|^http:\/\/(localhost|127\.0\.0\.1)/.test(url) && anonKey.length > 20;

let client: SupabaseClient | null = null;

/**
 * Browser Supabase client. Uses only the public anon key — every read/write is
 * authorized by Postgres Row Level Security on the server.
 */
export function getSupabase(): SupabaseClient {
  if (!isSupabaseConfigured) {
    throw new Error("Supabase is not configured. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY.");
  }
  if (!client) {
    client = createClient(url, anonKey, {
      auth: { persistSession: true, autoRefreshToken: true, storageKey: "leftoverloop-auth" },
    });
  }
  return client;
}

export const FOOD_IMAGE_BUCKET = "food-images";

/** Turns Supabase/Postgres errors into messages a person can act on. */
export function friendlyError(err: unknown): string {
  const e = err as { message?: string; code?: string } | null;
  const msg = e?.message ?? String(err ?? "Unknown error");
  if (e?.code === "42501" || /row-level security|permission denied/i.test(msg)) {
    return "You don't have permission to do that. Please sign in as an administrator.";
  }
  if (/Failed to fetch|NetworkError|fetch failed/i.test(msg)) {
    return "Can't reach the server. Check your internet connection and try again.";
  }
  if (/violates check constraint "price_matches_type"/.test(msg)) return "Discounted food needs a price above ₹0.";
  if (/deadline_after_start/.test(msg)) return "The collection deadline must be after the availability time.";
  if (e?.code === "23503" || /foreign key constraint.*outlet/i.test(msg)) return "This outlet still has listings. Delete or reassign them first.";
  if (/duplicate key value.*outlets_name/i.test(msg)) return "An outlet with this name already exists.";
  return msg;
}
