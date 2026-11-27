"use client";

import { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { SearchX } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { ListingForm } from "@/components/admin/ListingForm";
import { EmptyState, ErrorState, Spinner } from "@/components/States";
import { fetchListing, useLiveQuery } from "@/lib/data";

function EditListing() {
  const id = useSearchParams().get("id") ?? "";
  const { data, error, loading, reload } = useLiveQuery(() => fetchListing(id), [id], false);
  if (loading) return <Spinner label="Loading listing…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return <EmptyState icon={SearchX} title="Listing not found" />;
  return <ListingForm key={data.id} listing={data} />;
}

export default function EditListingPage() {
  return (
    <AdminShell title="Edit listing">
      <Suspense fallback={<Spinner />}>
        <EditListing />
      </Suspense>
    </AdminShell>
  );
}
