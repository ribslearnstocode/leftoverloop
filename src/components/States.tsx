import { AlertTriangle, Loader2, RefreshCw, Settings, type LucideIcon } from "lucide-react";
import { isSupabaseConfigured } from "@/lib/supabase";

export function Spinner({ label = "Loading…" }: { label?: string }) {
  return (
    <div role="status" className="flex items-center justify-center gap-2 py-12 text-muted">
      <Loader2 className="h-5 w-5 animate-spin text-forest-500" aria-hidden />
      <span className="text-sm">{label}</span>
    </div>
  );
}

export function CardSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3" aria-hidden>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card overflow-hidden">
          <div className="aspect-[4/3] animate-pulse bg-cream-200" />
          <div className="space-y-3 p-5">
            <div className="h-5 w-2/3 animate-pulse rounded bg-cream-200" />
            <div className="h-4 w-1/2 animate-pulse rounded bg-cream-200" />
            <div className="h-4 w-3/4 animate-pulse rounded bg-cream-200" />
          </div>
        </div>
      ))}
      <span className="sr-only" role="status">Loading listings…</span>
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div role="alert" className="card flex flex-col items-center gap-3 px-6 py-10 text-center">
      <AlertTriangle className="h-8 w-8 text-amber-500" aria-hidden />
      <p className="font-semibold text-forest-900">Something went wrong</p>
      <p className="max-w-md text-sm text-muted">{message}</p>
      {onRetry && (
        <button type="button" onClick={onRetry} className="btn-secondary mt-1">
          <RefreshCw className="h-4 w-4" aria-hidden /> Try again
        </button>
      )}
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children }: { icon: LucideIcon; title: string; children?: React.ReactNode }) {
  return (
    <div className="card flex flex-col items-center gap-3 px-6 py-12 text-center">
      <span className="rounded-full bg-forest-50 p-4">
        <Icon className="h-8 w-8 text-forest-500" aria-hidden />
      </span>
      <p className="font-display text-xl font-semibold text-forest-900">{title}</p>
      {children && <div className="max-w-md text-sm text-muted">{children}</div>}
    </div>
  );
}

/** Shown when the site was built without Supabase credentials. */
export function SetupBanner() {
  if (isSupabaseConfigured) return null;
  return (
    <div className="bg-amber-100 text-amber-900">
      <p className="container-page flex items-center gap-2 py-2 text-sm">
        <Settings className="h-4 w-4 shrink-0" aria-hidden />
        Database not connected: set <code className="font-mono">NEXT_PUBLIC_SUPABASE_URL</code> and{" "}
        <code className="font-mono">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> and rebuild. See README.
      </p>
    </div>
  );
}

export function NotConfigured() {
  return (
    <EmptyState icon={Settings} title="Database not connected yet">
      This copy of LeftoverLoop was built without Supabase credentials, so no live data can be shown. Follow the setup steps in the README.
    </EmptyState>
  );
}
