import type { Metadata } from "next";
import { AdminShell } from "@/components/admin/AdminShell";
import { ListingForm } from "@/components/admin/ListingForm";

export const metadata: Metadata = { title: "New listing", robots: { index: false } };

export default function NewListingPage() {
  return (
    <AdminShell title="Add new food listing">
      <ListingForm />
    </AdminShell>
  );
}
