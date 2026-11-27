"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Lock } from "lucide-react";
import { signInAdmin, useAdminSession } from "@/lib/auth";
import { loginSchema } from "@/lib/validation";
import { isSupabaseConfigured } from "@/lib/supabase";
import { NotConfigured } from "@/components/States";

export default function AdminLoginPage() {
  const router = useRouter();
  const { isAdmin, loading } = useAdminSession();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!loading && isAdmin) router.replace("/admin/");
  }, [isAdmin, loading, router]);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    const parsed = loginSchema.safeParse({ email: email.trim(), password });
    if (!parsed.success) {
      setError(parsed.error.issues[0].message);
      return;
    }
    setBusy(true);
    const res = await signInAdmin(parsed.data.email, parsed.data.password);
    setBusy(false);
    if (res.error) setError(res.error);
    else router.replace("/admin/");
  }

  if (!isSupabaseConfigured) {
    return (
      <div className="container-page max-w-md py-16">
        <NotConfigured />
      </div>
    );
  }

  return (
    <div className="container-page flex max-w-md flex-col py-16">
      <div className="card p-8">
        <span className="inline-flex rounded-2xl bg-forest-50 p-3">
          <Lock className="h-6 w-6 text-forest-600" aria-hidden />
        </span>
        <h1 className="mt-4 text-3xl font-semibold text-forest-900">Admin login</h1>
        <p className="mt-1 text-sm text-muted">For the LeftoverLoop administrator only. Students don&apos;t need an account.</p>

        <form onSubmit={onSubmit} className="mt-6 space-y-4" noValidate>
          <div>
            <label htmlFor="email" className="label">Email</label>
            <input id="email" type="email" autoComplete="username" className="input" value={email} onChange={(e) => setEmail(e.target.value)} required />
          </div>
          <div>
            <label htmlFor="password" className="label">Password</label>
            <input id="password" type="password" autoComplete="current-password" className="input" value={password} onChange={(e) => setPassword(e.target.value)} required />
          </div>
          {error && (
            <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">
              {error}
            </p>
          )}
          <button type="submit" className="btn-primary w-full !py-3" disabled={busy}>
            {busy && <Loader2 className="h-4 w-4 animate-spin" aria-hidden />}
            {busy ? "Signing in…" : "Sign in"}
          </button>
        </form>
      </div>
    </div>
  );
}
