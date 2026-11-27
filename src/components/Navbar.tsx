"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X, LayoutDashboard, LogIn } from "lucide-react";
import { Logo } from "./Logo";
import { useAdminSession } from "@/lib/auth";

const links = [
  { href: "/", label: "Home" },
  { href: "/food/", label: "Available Food" },
  { href: "/daily-food-effect/", label: "Daily Food Effect" },
  { href: "/about/", label: "About" },
];

export function Navbar() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const { isAdmin } = useAdminSession();
  const norm = (p: string) => (p.endsWith("/") ? p : `${p}/`);
  const active = (href: string) => (href === "/" ? pathname === "/" : norm(pathname).startsWith(href));

  const adminLink = isAdmin
    ? { href: "/admin/", label: "Dashboard", Icon: LayoutDashboard }
    : { href: "/admin/login/", label: "Admin Login", Icon: LogIn };

  return (
    <header className="sticky top-0 z-40 border-b border-forest-100/70 bg-cream-100/85 backdrop-blur-md">
      <nav className="container-page flex h-16 items-center justify-between" aria-label="Main">
        <Link href="/" onClick={() => setOpen(false)} aria-label="LeftoverLoop home">
          <Logo />
        </Link>

        <div className="hidden items-center gap-1 md:flex">
          {links.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={active(l.href) ? "page" : undefined}
              className={`rounded-full px-3.5 py-2 text-sm font-medium transition-colors ${
                active(l.href) ? "bg-forest-100 text-forest-900" : "text-forest-800/80 hover:bg-forest-50 hover:text-forest-900"
              }`}
            >
              {l.label}
            </Link>
          ))}
          <Link href={adminLink.href} className="btn-primary ml-2 !py-2">
            <adminLink.Icon className="h-4 w-4" aria-hidden />
            {adminLink.label}
          </Link>
        </div>

        <button
          type="button"
          className="rounded-full p-2 text-forest-800 hover:bg-forest-50 md:hidden"
          onClick={() => setOpen((o) => !o)}
          aria-expanded={open}
          aria-controls="mobile-menu"
          aria-label={open ? "Close menu" : "Open menu"}
        >
          {open ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
        </button>
      </nav>

      {open && (
        <div id="mobile-menu" className="border-t border-forest-100 bg-cream-50 md:hidden">
          <div className="container-page flex flex-col gap-1 py-3">
            {links.map((l) => (
              <Link
                key={l.href}
                href={l.href}
                onClick={() => setOpen(false)}
                className={`rounded-xl px-3 py-3 text-base font-medium ${active(l.href) ? "bg-forest-100 text-forest-900" : "text-forest-800"}`}
              >
                {l.label}
              </Link>
            ))}
            <Link href={adminLink.href} onClick={() => setOpen(false)} className="btn-primary mt-2">
              <adminLink.Icon className="h-4 w-4" aria-hidden />
              {adminLink.label}
            </Link>
          </div>
        </div>
      )}
    </header>
  );
}
