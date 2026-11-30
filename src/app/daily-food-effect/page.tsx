import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DailyFoodEffect } from "@/components/DailyFoodEffect";

export const metadata: Metadata = {
  title: "Chiseled Hero Portrait · LeftoverLoop",
  description: "Transform a photo into a dramatic monochrome chiseled-hero portrait while preserving the person's identity.",
};

export default function DailyFoodEffectPage() {
  return (
    <div className="container-page py-10 sm:py-14">
      <header className="mx-auto mb-10 max-w-2xl space-y-3 text-center">
        <span className="chip bg-amber-100 text-amber-900">Just for fun 🍛</span>
        <h1 className="text-4xl font-semibold text-forest-900 sm:text-5xl">Chiseled Hero Portrait</h1>
        <p className="text-muted">
          Upload a photo to create a dramatic black-and-white portrait while keeping the person recognizable. Choose the male or female style if the photo is ambiguous or includes more than one person. Download, share, or email your portrait.
        </p>
      </header>

      <DailyFoodEffect />

      <div className="mx-auto mt-12 max-w-2xl text-center">
        <p className="text-muted">Explore campus food listings and help good food find a home.</p>
        <Link href="/food/" className="btn-primary mt-4">
          See what&apos;s available now <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
