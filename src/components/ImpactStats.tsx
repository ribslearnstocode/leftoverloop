"use client";

import { Leaf, ListChecks, Store, UtensilsCrossed } from "lucide-react";
import { fetchStats, useLiveQuery } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase";

export function ImpactStats() {
  const { data, error, loading } = useLiveQuery(fetchStats);

  const items = [
    { label: "Food rescued", value: data ? `${Number(data.total_kg_rescued).toLocaleString("en-IN")} kg` : "0 kg", Icon: Leaf },
    { label: "Food listings shared", value: data ? Number(data.total_listings).toLocaleString("en-IN") : "0", Icon: ListChecks },
    { label: "Portions redistributed", value: data ? Number(data.portions_redistributed).toLocaleString("en-IN") : "0", Icon: UtensilsCrossed },
    { label: "Participating outlets", value: data ? Number(data.participating_outlets).toLocaleString("en-IN") : "0", Icon: Store },
  ];
  const empty = data && data.total_listings === 0 && data.collection_count === 0;

  return (
    <div>
      <dl className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {items.map(({ label, value, Icon }) => (
          <div key={label} className="card flex flex-col gap-2 p-5">
            <Icon className="h-6 w-6 text-forest-500" aria-hidden />
            <dd className={`font-display text-3xl font-semibold text-forest-900 ${loading ? "animate-pulse text-forest-200" : ""}`}>
              {loading ? "—" : value}
            </dd>
            <dt className="text-sm text-muted">{label}</dt>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-center text-xs text-muted" aria-live="polite">
        {!isSupabaseConfigured
          ? "Statistics will appear once the database is connected."
          : error
            ? `Couldn't load live statistics: ${error}`
            : empty
              ? "We're just getting started — these numbers grow with every meal collected."
              : "Live figures from collection records. Weight is estimated from each listing's weight per unit; demo data is excluded."}
      </p>
    </div>
  );
}
