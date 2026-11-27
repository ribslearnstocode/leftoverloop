import type { Metadata } from "next";
import { Suspense } from "react";
import { FoodDetail } from "@/components/food/FoodDetail";
import { Spinner } from "@/components/States";

export const metadata: Metadata = { title: "Food details" };

// Static export: one page that loads the listing from ?id=… in the browser,
// so listings created after deployment work without a rebuild.
export default function FoodDetailPage() {
  return (
    <Suspense fallback={<Spinner />}>
      <FoodDetail />
    </Suspense>
  );
}
