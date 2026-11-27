"use client";

import { useState } from "react";
import { Apple, Coffee, Croissant, IceCreamCone, Sandwich, Soup, Utensils, type LucideIcon } from "lucide-react";
import type { Category } from "@/lib/types";

const ICONS: Record<Category, LucideIcon> = {
  meals: Soup,
  snacks: Sandwich,
  bakery: Croissant,
  beverages: Coffee,
  desserts: IceCreamCone,
  fruits: Apple,
  other: Utensils,
};

const TINTS: Record<Category, string> = {
  meals: "bg-amber-50 text-amber-600",
  snacks: "bg-orange-50 text-orange-500",
  bakery: "bg-yellow-50 text-yellow-700",
  beverages: "bg-stone-100 text-stone-600",
  desserts: "bg-pink-50 text-pink-500",
  fruits: "bg-lime-50 text-lime-600",
  other: "bg-forest-50 text-forest-500",
};

/** Food photo with a friendly illustrated fallback when no image is available. */
export function FoodImage({ src, alt, category, className = "" }: { src: string | null; alt: string; category: Category; className?: string }) {
  const [failed, setFailed] = useState(false);
  if (src && !failed) {
    return (
      // eslint-disable-next-line @next/next/no-img-element -- static export; images come from Supabase Storage
      <img src={src} alt={alt} loading="lazy" decoding="async" onError={() => setFailed(true)} className={`h-full w-full object-cover ${className}`} />
    );
  }
  const Icon = ICONS[category] ?? Utensils;
  return (
    <div role="img" aria-label={`${alt} (no photo)`} className={`relative flex h-full w-full items-center justify-center overflow-hidden ${TINTS[category] ?? TINTS.other} ${className}`}>
      <svg className="absolute -bottom-6 -right-6 h-32 w-32 opacity-20" viewBox="0 0 100 100" aria-hidden>
        <path d="M50 5C30 25 20 45 25 70c3 15 15 25 25 25s22-10 25-25C80 45 70 25 50 5z" fill="currentColor" />
      </svg>
      <svg className="absolute -left-4 -top-4 h-20 w-20 opacity-15" viewBox="0 0 100 100" aria-hidden>
        <circle cx="50" cy="50" r="45" fill="currentColor" />
      </svg>
      <Icon className="relative h-14 w-14" strokeWidth={1.5} aria-hidden />
    </div>
  );
}
