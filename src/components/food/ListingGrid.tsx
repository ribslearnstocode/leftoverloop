"use client";

import Link from "next/link";
import { ArrowRight, Salad } from "lucide-react";
import { fetchActiveListings, useLiveQuery } from "@/lib/data";
import { isSupabaseConfigured } from "@/lib/supabase";
import { CardSkeleton, EmptyState, ErrorState, NotConfigured } from "../States";
import { FoodCard } from "./FoodCard";

/** Latest active listings for the homepage, soonest deadline first. */
export function LatestListings({ limit = 6 }: { limit?: number }) {
  const { data, error, loading, reload } = useLiveQuery(() => fetchActiveListings(limit), [limit]);

  if (!isSupabaseConfigured) return <NotConfigured />;
  if (loading) return <CardSkeleton count={3} />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data?.length) {
    return (
      <EmptyState icon={Salad} title="No surplus food right now">
        Nothing is waiting to be collected at the moment — which means less waste! Check back after lunch and dinner service.
      </EmptyState>
    );
  }
  return (
    <>
      <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {data.map((l) => (
          <FoodCard key={l.id} listing={l} />
        ))}
      </div>
      <div className="mt-8 text-center">
        <Link href="/food/" className="btn-secondary">
          See all available food <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </>
  );
}
