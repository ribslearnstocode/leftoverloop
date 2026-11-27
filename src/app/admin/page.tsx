import type { Metadata } from "next";
import { AddListingButton, AdminShell } from "@/components/admin/AdminShell";
import { AdminDashboard } from "@/components/admin/AdminDashboard";

export const metadata: Metadata = { title: "Admin dashboard", robots: { index: false } };

export default function AdminPage() {
  return (
    <AdminShell title="Dashboard" actions={<AddListingButton />}>
      <AdminDashboard />
    </AdminShell>
  );
}
