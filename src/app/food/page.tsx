import type { Metadata } from "next";
import { Suspense } from "react";
import { FoodBrowser } from "@/components/food/FoodBrowser";
import { CardSkeleton } from "@/components/States";

export const metadata: Metadata = { title: "Available Food" };

export default function FoodPage() {
  return (
    <div className="container-page py-10 sm:py-14">
      <header className="mb-8 space-y-2">
        <h1 className="text-4xl font-semibold text-forest-900">Available food</h1>
        <p className="text-muted">Surplus food across campus right now, soonest deadline first. Collect only what you can eat.</p>
      </header>
      <Suspense fallback={<CardSkeleton />}>
        <FoodBrowser />
      </Suspense>
    </div>
  );
}
