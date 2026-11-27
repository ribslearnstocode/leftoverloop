import Link from "next/link";
import { ArrowRight, CalendarClock, ClipboardList, Megaphone, Recycle, ShoppingBag, Sparkles, Users } from "lucide-react";
import { ImpactStats } from "@/components/ImpactStats";
import { LatestListings } from "@/components/food/ListingGrid";

function HeroIllustration() {
  return (
    <svg viewBox="0 0 420 360" className="h-auto w-full max-w-md" role="img" aria-label="Illustration of a shared meal bowl surrounded by leaves">
      <circle cx="210" cy="190" r="150" fill="#d6eadb" />
      <circle cx="210" cy="190" r="118" fill="#fffdf7" />
      {/* bowl */}
      <path d="M110 190h200c0 60-45 100-100 100s-100-40-100-100z" fill="#1d5134" />
      <path d="M118 190h184c-4 18-12 32-24 44H142c-12-12-20-26-24-44z" fill="#22653f" />
      {/* food */}
      <ellipse cx="210" cy="188" rx="98" ry="16" fill="#f4ecd6" />
      <circle cx="170" cy="176" r="18" fill="#e8a33a" />
      <circle cx="205" cy="170" r="20" fill="#f2c94c" />
      <circle cx="243" cy="177" r="17" fill="#d9572b" />
      <path d="M180 160c8-18 22-24 36-20-8 14-20 22-36 20z" fill="#4f9a6b" />
      <path d="M228 158c6-14 18-20 30-17-6 11-16 18-30 17z" fill="#7fba92" />
      {/* steam */}
      <path d="M185 130c-8-10 8-18 0-30M210 124c-8-10 8-18 0-30M235 130c-8-10 8-18 0-30" stroke="#aed5ba" strokeWidth="5" fill="none" strokeLinecap="round" />
      {/* loop arrow */}
      <path d="M70 120a150 150 0 0 1 90-70" stroke="#2f7d4f" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M150 38l14 12-17 8" stroke="#2f7d4f" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M350 260a150 150 0 0 1-90 70" stroke="#2f7d4f" strokeWidth="6" fill="none" strokeLinecap="round" />
      <path d="M270 342l-14-12 17-8" stroke="#2f7d4f" strokeWidth="6" fill="none" strokeLinecap="round" strokeLinejoin="round" />
      {/* leaves */}
      <path d="M340 90c-30 0-50 20-50 50 30 0 50-20 50-50z" fill="#4f9a6b" />
      <path d="M60 250c25-5 45 8 50 33-25 5-45-8-50-33z" fill="#7fba92" />
    </svg>
  );
}

const steps = [
  { Icon: ClipboardList, title: "Outlets identify surplus food", text: "Mess staff, cafés and event organisers flag edible food that would otherwise be thrown away." },
  { Icon: Megaphone, title: "We publish the listing", text: "The LeftoverLoop administrator posts what's available, how much, where, and until when." },
  { Icon: ShoppingBag, title: "Students collect before the deadline", text: "You browse, walk over, and collect it — free or at a discount. Good food, eaten instead of wasted." },
];

export default function HomePage() {
  return (
    <>
      {/* Hero */}
      <section className="relative overflow-hidden">
        <div className="container-page grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-2 lg:py-24">
          <div className="space-y-6">
            <span className="chip bg-forest-100 text-forest-800">
              <Recycle className="h-3.5 w-3.5" aria-hidden /> Good Food. Less Waste. Shared Campus.
            </span>
            <h1 className="text-4xl font-semibold leading-[1.1] text-forest-900 sm:text-5xl lg:text-6xl">
              Don&apos;t Let Good Food Go to Waste.
            </h1>
            <p className="max-w-xl text-lg text-muted">
              Discover surplus food available across campus. Find it, collect it, and help us build a zero-waste campus.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link href="/food/" className="btn-primary !px-7 !py-3.5 text-base">
                Explore Available Food <ArrowRight className="h-5 w-5" aria-hidden />
              </Link>
              <Link href="/#how-it-works" className="btn-ghost !py-3.5 text-base">
                How it works
              </Link>
            </div>
          </div>
          <div className="flex justify-center lg:justify-end">
            <HeroIllustration />
          </div>
        </div>
      </section>

      {/* Impact */}
      <section aria-labelledby="impact-title" className="container-page">
        <h2 id="impact-title" className="sr-only">Our impact so far</h2>
        <ImpactStats />
      </section>

      {/* Available food */}
      <section aria-labelledby="available-title" className="container-page mt-20">
        <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
          <div>
            <h2 id="available-title" className="text-3xl font-semibold text-forest-900">Available right now</h2>
            <p className="mt-1 flex items-center gap-1.5 text-muted">
              <CalendarClock className="h-4 w-4" aria-hidden /> Sorted by collection deadline — grab the soonest first.
            </p>
          </div>
        </div>
        <LatestListings />
      </section>

      {/* How it works */}
      <section id="how-it-works" aria-labelledby="how-title" className="container-page mt-24 scroll-mt-24">
        <h2 id="how-title" className="text-center text-3xl font-semibold text-forest-900">How it works</h2>
        <ol className="mt-8 grid gap-5 md:grid-cols-3">
          {steps.map(({ Icon, title, text }, i) => (
            <li key={title} className="card relative p-6">
              <span className="absolute right-5 top-4 font-display text-5xl font-semibold text-forest-100">{i + 1}</span>
              <span className="inline-flex rounded-2xl bg-forest-50 p-3">
                <Icon className="h-6 w-6 text-forest-600" aria-hidden />
              </span>
              <h3 className="mt-4 text-xl font-semibold text-forest-900">{title}</h3>
              <p className="mt-2 text-sm text-muted">{text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Daily food effect teaser */}
      <section className="container-page mt-24">
        <div className="card flex flex-col items-start gap-5 bg-forest-800 p-8 text-cream-50 sm:flex-row sm:items-center sm:justify-between sm:p-10">
          <div className="space-y-2">
            <span className="chip bg-white/10 text-cream-100">
              <Sparkles className="h-3.5 w-3.5" aria-hidden /> Just for fun
            </span>
            <h2 className="text-2xl font-semibold sm:text-3xl">What will happen if you eat our daily food?</h2>
            <p className="max-w-xl text-cream-200/85">Snap a live selfie or upload one and find out. Our AI shows you your post-mess-food Gigachad face. Then share it with your friends.</p>
          </div>
          <Link href="/daily-food-effect/" className="btn shrink-0 bg-cream-50 text-forest-900 hover:bg-white">
            Try it <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </section>

      {/* About */}
      <section id="about" aria-labelledby="about-title" className="container-page mt-24">
        <div className="grid gap-8 lg:grid-cols-2 lg:items-center">
          <div className="space-y-4">
            <h2 id="about-title" className="text-3xl font-semibold text-forest-900">About LeftoverLoop</h2>
            <p className="text-muted">
              Every day, perfectly good food is left over after mess service, café closing time and campus events. LeftoverLoop makes that surplus visible to the Ashoka
              University community, so edible food gets eaten instead of thrown away.
            </p>
            <p className="text-muted">
              We&apos;re not a delivery or ordering service. We just tell you what&apos;s available, where it is and until when, so you can collect it yourself.
            </p>
            <Link href="/about/" className="btn-secondary">
              Read our mission <ArrowRight className="h-4 w-4" aria-hidden />
            </Link>
          </div>
          <div className="grid grid-cols-2 gap-4">
            {[
              { Icon: Recycle, t: "Zero-waste campus", d: "Surplus food feeds people, not landfills." },
              { Icon: Users, t: "Community first", d: "Open to every student, no account needed." },
            ].map(({ Icon, t, d }) => (
              <div key={t} className="card p-5">
                <Icon className="h-6 w-6 text-forest-500" aria-hidden />
                <p className="mt-3 font-semibold text-forest-900">{t}</p>
                <p className="mt-1 text-sm text-muted">{d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </>
  );
}
