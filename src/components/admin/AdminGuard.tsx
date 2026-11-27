"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAdminSession } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/supabase";
import { NotConfigured, Spinner } from "../States";

export function AdminGuard({ children }: { children: React.ReactNode }) {
  const { isAdmin, loading } = useAdminSession();
  const router = useRouter();

  useEffect(() => {
    if (isSupabaseConfigured && !loading && !isAdmin) router.replace("/admin/login/");
  }, [isAdmin, loading, router]);

  if (!isSupabaseConfigured) {
    return (
      <div className="container-page py-12">
        <NotConfigured />
      </div>
    );
  }
  if (loading || !isAdmin) return <Spinner label="Checking administrator access…" />;
  return <>{children}</>;
}
