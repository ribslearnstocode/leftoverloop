import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, HandHeart, Leaf, Scale, ShieldCheck } from "lucide-react";

export const metadata: Metadata = { title: "About" };

const values = [
  { Icon: Leaf, title: "Reduce waste", text: "Edible food that's left over after mess service, café closing or campus events gets a second chance instead of the bin." },
  { Icon: HandHeart, title: "Share with the community", text: "Anyone on campus can browse without an account. Surplus food is free or offered at a discount." },
  { Icon: Scale, title: "Measure real impact", text: "Every collection is recorded, so the numbers we show are real data, never estimates dressed up as facts." },
  { Icon: ShieldCheck, title: "Collect responsibly", text: "Check allergen and storage information, respect deadlines, and take only what you can eat." },
];

export default function AboutPage() {
  return (
    <div className="container-page py-12 sm:py-16">
      <div className="mx-auto max-w-3xl space-y-6 text-center">
        <span className="chip bg-forest-100 text-forest-800">Our mission</span>
        <h1 className="text-4xl font-semibold text-forest-900 sm:text-5xl">A zero-waste campus, one meal at a time.</h1>
        <p className="text-lg text-muted">
          LeftoverLoop is a campus initiative to reduce food waste at Ashoka University. We make surplus edible food from campus food outlets, mess facilities and events
          visible and accessible to the campus community, so it&apos;s eaten instead of thrown away.
        </p>
      </div>

      <div className="mt-14 grid gap-5 sm:grid-cols-2">
        {values.map(({ Icon, title, text }) => (
          <div key={title} className="card p-6">
            <span className="inline-flex rounded-2xl bg-forest-50 p-3">
              <Icon className="h-6 w-6 text-forest-600" aria-hidden />
            </span>
            <h2 className="mt-4 text-xl font-semibold text-forest-900">{title}</h2>
            <p className="mt-2 text-sm text-muted">{text}</p>
          </div>
        ))}
      </div>

      <div className="card mx-auto mt-14 max-w-3xl space-y-3 p-8">
        <h2 className="text-2xl font-semibold text-forest-900">Are you a campus outlet or event organiser?</h2>
        <p className="text-muted">
          If you have surplus food that&apos;s still safe to eat, get in touch with the LeftoverLoop administrator. We&apos;ll list it with clear pickup details, quantity and
          deadline. You don&apos;t need an account.
        </p>
        <Link href="/food/" className="btn-primary mt-2">
          Explore Available Food <ArrowRight className="h-4 w-4" aria-hidden />
        </Link>
      </div>
    </div>
  );
}
