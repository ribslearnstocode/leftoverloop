"use client";

import { useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import { Search, SearchX, SlidersHorizontal, Salad, X } from "lucide-react";
import { fetchActiveListings, useLiveQuery } from "@/lib/data";
import { effectiveStatus, isActive } from "@/lib/format";
import { isSupabaseConfigured } from "@/lib/supabase";
import { CardSkeleton, EmptyState, ErrorState, NotConfigured } from "../States";
import { FoodCard } from "./FoodCard";

type PriceFilter = "all" | "free" | "discounted";
type AvailFilter = "all" | "available" | "running_low" | "ending_soon";

export function FoodBrowser() {
  const params = useSearchParams();
  const [query, setQuery] = useState(params.get("q") ?? "");
  const [location, setLocation] = useState(params.get("location") ?? "all");
  const [price, setPrice] = useState<PriceFilter>((["free", "discounted"].includes(params.get("type") ?? "") ? params.get("type") : "all") as PriceFilter);
  const [avail, setAvail] = useState<AvailFilter>("all");

  const { data, error, loading, reload } = useLiveQuery(() => fetchActiveListings());

  const locations = useMemo(() => {
    const set = new Map<string, string>();
    for (const l of data ?? []) {
      const key = l.outlet?.name ?? l.campus_location;
      set.set(key, key);
    }
    return [...set.keys()].sort();
  }, [data]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    // eslint-disable-next-line react-hooks/purity -- filtering relative to "now" is intended; list refreshes every minute
    const now = Date.now();
    return (data ?? []).filter((l) => {
      if (!isActive(l)) return false;
      if (q && ![l.name, l.description, l.category, l.outlet?.name, l.campus_location, l.allergens].some((f) => f?.toLowerCase().includes(q))) return false;
      if (location !== "all" && (l.outlet?.name ?? l.campus_location) !== location) return false;
      if (price !== "all" && l.availability_type !== price) return false;
      const s = effectiveStatus(l, now);
      if (avail === "available" && s !== "available") return false;
      if (avail === "running_low" && s !== "running_low") return false;
      if (avail === "ending_soon" && new Date(l.collection_deadline).getTime() - now > 60 * 60 * 1000) return false;
      return true;
    });
  }, [data, query, location, price, avail]);

  const hasFilters = query !== "" || location !== "all" || price !== "all" || avail !== "all";
  const reset = () => {
    setQuery("");
    setLocation("all");
    setPrice("all");
    setAvail("all");
  };

  if (!isSupabaseConfigured) return <NotConfigured />;

  return (
    <div className="space-y-6">
      <div className="card space-y-4 p-4 sm:p-5">
        <div className="relative">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 h-5 w-5 -translate-y-1/2 text-muted" aria-hidden />
          <label htmlFor="food-search" className="sr-only">Search food</label>
          <input
            id="food-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search for pulao, croissants, fruit…"
            className="input !rounded-full !py-3 !pl-11"
            maxLength={80}
          />
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <SlidersHorizontal className="mb-2.5 hidden h-4 w-4 text-muted sm:block" aria-hidden />
          <div className="min-w-[10rem] flex-1">
            <label htmlFor="f-location" className="label !text-xs">Location / outlet</label>
            <select id="f-location" className="input" value={location} onChange={(e) => setLocation(e.target.value)}>
              <option value="all">All locations</option>
              {locations.map((l) => (
                <option key={l} value={l}>{l}</option>
              ))}
            </select>
          </div>
          <div className="min-w-[9rem] flex-1">
            <label htmlFor="f-price" className="label !text-xs">Price</label>
            <select id="f-price" className="input" value={price} onChange={(e) => setPrice(e.target.value as PriceFilter)}>
              <option value="all">Free & discounted</option>
              <option value="free">Free only</option>
              <option value="discounted">Discounted only</option>
            </select>
          </div>
          <div className="min-w-[10rem] flex-1">
            <label htmlFor="f-avail" className="label !text-xs">Availability</label>
            <select id="f-avail" className="input" value={avail} onChange={(e) => setAvail(e.target.value as AvailFilter)}>
              <option value="all">All available</option>
              <option value="available">Plenty left</option>
              <option value="running_low">Running low</option>
              <option value="ending_soon">Ending within 1 hour</option>
            </select>
          </div>
          {hasFilters && (
            <button type="button" onClick={reset} className="btn-ghost !px-3">
              <X className="h-4 w-4" aria-hidden /> Clear
            </button>
          )}
        </div>
      </div>

      {loading ? (
        <CardSkeleton />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : !data?.length ? (
        <EmptyState icon={Salad} title="No surplus food right now">
          All clear for now, so nothing is going to waste. New listings show up here automatically.
        </EmptyState>
      ) : !filtered.length ? (
        <EmptyState icon={SearchX} title="No matches">
          No food matches these filters.{" "}
          <button type="button" className="font-semibold text-forest-700 underline" onClick={reset}>
            Clear filters
          </button>
        </EmptyState>
      ) : (
        <>
          <p className="text-sm text-muted" aria-live="polite">
            {filtered.length} {filtered.length === 1 ? "listing" : "listings"} available
          </p>
          <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {filtered.map((l) => (
              <FoodCard key={l.id} listing={l} />
            ))}
          </div>
        </>
      )}
    </div>
  );
}
