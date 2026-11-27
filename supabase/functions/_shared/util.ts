// Shared helpers for LeftoverLoop Edge Functions (Deno runtime).
import { createClient } from "npm:@supabase/supabase-js@2";

const allowed = (Deno.env.get("ALLOWED_ORIGINS") ?? "")
  .split(",")
  .map((s) => s.trim())
  .filter(Boolean);

export function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get("origin") ?? "";
  const allowOrigin = allowed.length === 0 ? "*" : allowed.includes(origin) ? origin : allowed[0];
  return {
    "Access-Control-Allow-Origin": allowOrigin,
    "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    Vary: "Origin",
  };
}

export function json(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), "Content-Type": "application/json" },
  });
}

export function originAllowed(req: Request): boolean {
  if (allowed.length === 0) return true;
  return allowed.includes(req.headers.get("origin") ?? "");
}

const enc = new TextEncoder();

function hex(buf: ArrayBuffer): string {
  return [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

export async function sha256(text: string): Promise<string> {
  return hex(await crypto.subtle.digest("SHA-256", enc.encode(text)));
}

async function hmac(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", enc.encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return hex(await crypto.subtle.sign("HMAC", key, enc.encode(message)));
}

function signingSecret(): string {
  const s = Deno.env.get("MEME_SIGNING_SECRET");
  if (!s || s.length < 16) throw new Error("MEME_SIGNING_SECRET is not configured (min 16 chars)");
  return s;
}

/** Token proving an image was produced by our transform function (valid 1 hour). */
export async function signImage(imageBase64: string): Promise<string> {
  const ts = Date.now().toString();
  return `${ts}.${await hmac(signingSecret(), `${ts}.${await sha256(imageBase64)}`)}`;
}

export async function verifyImage(imageBase64: string, token: string): Promise<boolean> {
  const [ts, sig] = token.split(".");
  if (!ts || !sig || !/^\d+$/.test(ts)) return false;
  if (Date.now() - Number(ts) > 60 * 60 * 1000) return false;
  const expected = await hmac(signingSecret(), `${ts}.${await sha256(imageBase64)}`);
  if (expected.length !== sig.length) return false;
  let diff = 0;
  for (let i = 0; i < sig.length; i++) diff |= expected.charCodeAt(i) ^ sig.charCodeAt(i);
  return diff === 0;
}

function serviceClient() {
  return createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, {
    auth: { persistSession: false },
  });
}

/**
 * Per-IP rate limit backed by public.meme_usage. Only a salted hash of the IP
 * is stored. Returns true if the request is allowed (and records it).
 */
export async function rateLimit(req: Request, action: "transform" | "email", maxPerHour: number): Promise<boolean> {
  const ip =
    req.headers.get("cf-connecting-ip") ??
    req.headers.get("x-real-ip") ??
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    "unknown";
  const ipHash = await sha256(`${signingSecret()}:${ip}`);
  const db = serviceClient();
  const since = new Date(Date.now() - 60 * 60 * 1000).toISOString();
  const { count, error } = await db
    .from("meme_usage")
    .select("id", { count: "exact", head: true })
    .eq("ip_hash", ipHash)
    .eq("action", action)
    .gte("created_at", since);
  if (error) throw new Error(`Rate limit check failed: ${error.message}`);
  if ((count ?? 0) >= maxPerHour) return false;
  await db.from("meme_usage").insert({ ip_hash: ipHash, action });
  return true;
}

export const MAX_IMAGE_BASE64 = 4 * 1024 * 1024; // ~3 MB binary
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
