"use client";

import Link from "next/link";
import { useEffect } from "react";
import { useSearchParams } from "next/navigation";
import { AlertTriangle, ArrowLeft, CheckCircle2, Clock, Footprints, Heart, Info, MapPin, Package, Refrigerator, SearchX, Store, Timer, Wheat } from "lucide-react";
import { fetchListing, useLiveQuery } from "@/lib/data";
import { effectiveStatus, formatDateTime, formatPrice, formatQuantity, timeUntil } from "@/lib/format";
import { isSupabaseConfigured } from "@/lib/supabase";
import { EmptyState, ErrorState, NotConfigured, Spinner } from "../States";
import { FoodImage } from "./FoodImage";
import { DemoBadge, PriceBadge, StatusBadge } from "./Badges";

function Detail({ icon: Icon, label, children }: { icon: typeof Clock; label: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3">
      <span className="mt-0.5 h-fit rounded-xl bg-forest-50 p-2">
        <Icon className="h-5 w-5 text-forest-600" aria-hidden />
      </span>
      <div>
        <dt className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</dt>
        <dd className="mt-0.5 text-ink">{children}</dd>
      </div>
    </div>
  );
}

export function FoodDetail() {
  const id = useSearchParams().get("id") ?? "";
  const validId = /^[0-9a-f-]{36}$/i.test(id);
  const { data: l, error, loading, reload } = useLiveQuery(() => (validId ? fetchListing(id) : Promise.resolve(null)), [id]);

  useEffect(() => {
    if (l) document.title = `${l.name} · LeftoverLoop`;
  }, [l]);

  const back = (
    <Link href="/food/" className="btn-ghost -ml-3 mb-4 !px-3">
      <ArrowLeft className="h-4 w-4" aria-hidden /> All available food
    </Link>
  );

  if (!isSupabaseConfigured) return <div className="container-page py-10">{back}<NotConfigured /></div>;
  if (loading) return <Spinner label="Loading food details…" />;
  if (error) return <div className="container-page py-10">{back}<ErrorState message={error} onRetry={reload} /></div>;
  if (!l) {
    return (
      <div className="container-page py-10">
        {back}
        <EmptyState icon={SearchX} title="Listing not found">
          This food listing doesn&apos;t exist or is no longer published.
        </EmptyState>
      </div>
    );
  }

  const status = effectiveStatus(l);
  const available = status === "available" || status === "running_low";

  return (
    <div className="container-page py-8 sm:py-12">
      {back}
      <div className="grid gap-8 lg:grid-cols-2">
        <div className="space-y-4">
          <div className="card relative aspect-[4/3] overflow-hidden">
            <FoodImage src={l.image_url} alt={l.name} category={l.category} />
            <div className="absolute left-4 top-4 flex flex-wrap gap-2">
              <PriceBadge type={l.availability_type} price={l.price} />
              {l.is_demo && <DemoBadge />}
            </div>
          </div>
          <div className="flex items-start gap-3 rounded-3xl border border-forest-200 bg-forest-50 p-5 text-forest-900">
            <Heart className="mt-0.5 h-5 w-5 shrink-0 text-forest-600" aria-hidden />
            <p className="font-semibold">Help us reduce food waste. Collect only what you can consume.</p>
          </div>
        </div>

        <div className="space-y-6">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              <StatusBadge status={status} />
              <span className="chip bg-cream-200 capitalize text-forest-800">{l.category}</span>
            </div>
            <h1 className="text-3xl font-semibold text-forest-900 sm:text-4xl">{l.name}</h1>
            <p className="whitespace-pre-line text-muted">{l.description}</p>
          </div>

          <div
            role="status"
            className={`flex items-center gap-3 rounded-2xl p-4 ${available ? "bg-forest-700 text-white" : status === "expired" ? "bg-red-50 text-red-800" : "bg-stone-100 text-stone-700"}`}
          >
            {available ? <CheckCircle2 className="h-6 w-6 shrink-0" aria-hidden /> : <AlertTriangle className="h-6 w-6 shrink-0" aria-hidden />}
            <div>
              <p className="font-semibold">
                {available
                  ? status === "running_low"
                    ? "Still available, but running low. Hurry!"
                    : "Available for collection now"
                  : status === "expired"
                    ? "No longer available. The collection deadline has passed."
                    : "No longer available. All of it has been collected."}
              </p>
              {available && <p className="text-sm opacity-85">Collect before {formatDateTime(l.collection_deadline)} ({timeUntil(l.collection_deadline)})</p>}
            </div>
          </div>

          <dl className="card grid gap-5 p-6 sm:grid-cols-2">
            <Detail icon={Store} label="Outlet">{l.outlet?.name ?? "Campus outlet"}</Detail>
            <Detail icon={MapPin} label="Pickup location">{l.campus_location}</Detail>
            <Detail icon={Package} label="Remaining">
              <strong>{formatQuantity(l.quantity_available, l.quantity_unit)}</strong>
              <span className="text-muted"> of {formatQuantity(l.initial_quantity, l.quantity_unit)}</span>
            </Detail>
            <Detail icon={Info} label="Price">{formatPrice(l)}</Detail>
            <Detail icon={Clock} label="Collection deadline">{formatDateTime(l.collection_deadline)}</Detail>
            <Detail icon={Timer} label={l.prepared_at ? "Prepared at" : "Available since"}>{formatDateTime(l.prepared_at ?? l.available_from)}</Detail>
            <Detail icon={Wheat} label="Allergens">{l.allergens || "Not specified. Ask staff if unsure."}</Detail>
            <Detail icon={Refrigerator} label="Storage">{l.storage_instructions || "Best eaten soon after collection."}</Detail>
          </dl>

          <div className="card p-6">
            <h2 className="flex items-center gap-2 font-sans text-base font-semibold text-forest-900">
              <Footprints className="h-5 w-5 text-forest-600" aria-hidden /> Pickup instructions
            </h2>
            <p className="mt-2 whitespace-pre-line text-muted">{l.collection_instructions}</p>
          </div>

          <p className="text-xs text-muted">
            No online ordering or payment. Just go to the pickup location before the deadline. {l.availability_type === "discounted" && "Pay the discounted price at the counter."}
          </p>
        </div>
      </div>
    </div>
  );
}
