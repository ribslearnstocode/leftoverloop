import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { DailyFoodEffect } from "@/components/DailyFoodEffect";

export const metadata: Metadata = {
  title: "What will happen if you eat our daily food?",
  description: "Take a selfie and see your Gigachad face after a semester of campus mess food. Just for fun!",
};

export default function DailyFoodEffectPage() {
  return (
    <div className="container-page py-10 sm:py-14">
      <header className="mx-auto mb-10 max-w-2xl space-y-3 text-center">
        <span className="chip bg-amber-100 text-amber-900">Just for fun 🍛</span>
        <h1 className="text-4xl font-semibold text-forest-900 sm:text-5xl">What will happen if you eat our daily food?</h1>
        <p className="text-muted">
          Take a live selfie or upload a photo, and our AI (Google Gemini) will show you your face after one semester of daily mess food: the full Gigachad
          treatment. Download it, share it, or email it to yourself.
        </p>
      </header>

      <DailyFoodEffect />

      <div className="mx-auto mt-12 max-w-2xl text-center">
        <p className="text-muted">Jokes aside, the food really is that good. That&apos;s why we don&apos;t want any of it wasted.</p>
        <Link href="/food/" className="btn-primary mt-4">
          See what&apos;s available now <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
