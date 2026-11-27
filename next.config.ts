import type { NextConfig } from "next";

/**
 * LeftoverLoop is exported as a fully static site so it can be hosted on
 * GitHub Pages or Cloudflare (Pages / Workers static assets). All data and
 * authorization live in Supabase (Postgres RLS + Edge Functions).
 *
 * NEXT_PUBLIC_BASE_PATH is only needed for GitHub Pages project sites, which
 * are served from https://<user>.github.io/<repo>/ — set it to "/<repo>".
 */
const basePath = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/$/, "");

const nextConfig: NextConfig = {
  output: "export",
  trailingSlash: true,
  basePath: basePath || undefined,
  images: { unoptimized: true },
  reactStrictMode: true,
};

export default nextConfig;
