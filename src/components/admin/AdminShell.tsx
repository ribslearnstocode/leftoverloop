"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { LayoutDashboard, LogOut, Plus, Store } from "lucide-react";
import { AdminGuard } from "./AdminGuard";
import { signOut } from "@/lib/auth";

const tabs = [
  { href: "/admin/", label: "Dashboard", Icon: LayoutDashboard },
  { href: "/admin/outlets/", label: "Outlets", Icon: Store },
];

export function AdminShell({ title, actions, children }: { title: string; actions?: React.ReactNode; children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const norm = pathname.endsWith("/") ? pathname : `${pathname}/`;

  return (
    <AdminGuard>
      <div className="container-page py-8 sm:py-10">
        <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-forest-100 pb-4">
          <nav className="flex gap-1" aria-label="Admin">
            {tabs.map(({ href, label, Icon }) => (
              <Link
                key={href}
                href={href}
                aria-current={norm === href ? "page" : undefined}
                className={`flex items-center gap-1.5 rounded-full px-3.5 py-2 text-sm font-medium ${norm === href ? "bg-forest-100 text-forest-900" : "text-forest-800/80 hover:bg-forest-50"}`}
              >
                <Icon className="h-4 w-4" aria-hidden /> {label}
              </Link>
            ))}
          </nav>
          <button
            type="button"
            className="btn-ghost !px-3 text-sm"
            onClick={async () => {
              await signOut();
              router.replace("/admin/login/");
            }}
          >
            <LogOut className="h-4 w-4" aria-hidden /> Sign out
          </button>
        </div>
        <div className="mb-8 flex flex-wrap items-center justify-between gap-4">
          <h1 className="text-3xl font-semibold text-forest-900 sm:text-4xl">{title}</h1>
          {actions}
        </div>
        {children}
      </div>
    </AdminGuard>
  );
}

export function AddListingButton() {
  return (
    <Link href="/admin/listings/new/" className="btn-primary !px-6 !py-3 text-base">
      <Plus className="h-5 w-5" aria-hidden /> Add New Food Listing
    </Link>
  );
}
