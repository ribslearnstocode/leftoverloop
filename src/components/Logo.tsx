export function LogoMark({ className = "h-9 w-9" }: { className?: string }) {
  return (
    <svg viewBox="0 0 64 64" className={className} aria-hidden="true">
      <rect width="64" height="64" rx="16" fill="#1d5134" />
      <path d="M32 14c-9.9 0-18 8.1-18 18s8.1 18 18 18c7.4 0 13.8-4.5 16.6-11" fill="none" stroke="#fbf7ec" strokeWidth="5" strokeLinecap="round" />
      <path d="M44 31l5 7 6-8" fill="none" stroke="#fbf7ec" strokeWidth="5" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M32 23c5 2 7 6 6 12-6 1-10-2-11-7" fill="#7fba92" />
    </svg>
  );
}

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <span className="flex items-center gap-2.5">
      <LogoMark />
      <span className={`font-display text-xl font-semibold tracking-tight ${light ? "text-cream-50" : "text-forest-800"}`}>
        Leftover<span className={light ? "text-forest-300" : "text-forest-500"}>Loop</span>
      </span>
    </span>
  );
}
