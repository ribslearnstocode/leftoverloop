import Link from "next/link";
import { Logo } from "./Logo";

export function Footer() {
  return (
    <footer className="mt-20 bg-forest-900 text-cream-100">
      <div className="container-page grid gap-8 py-12 sm:grid-cols-3">
        <div className="space-y-3">
          <Logo light />
          <p className="text-sm text-cream-200/80">Good Food. Less Waste. Shared Campus.</p>
        </div>
        <div className="text-sm">
          <p className="mb-3 font-semibold text-cream-50">Explore</p>
          <ul className="space-y-2 text-cream-200/80">
            <li><Link className="hover:text-white" href="/food/">Available Food</Link></li>
            <li><Link className="hover:text-white" href="/daily-food-effect/">What happens if you eat our daily food?</Link></li>
            <li><Link className="hover:text-white" href="/about/">About LeftoverLoop</Link></li>
          </ul>
        </div>
        <div className="text-sm text-cream-200/80">
          <p className="mb-3 font-semibold text-cream-50">Collect responsibly</p>
          <p>Take only what you can eat, bring your own container, and check allergen information before eating.</p>
        </div>
      </div>
      <div className="border-t border-white/10">
        <p className="container-page py-5 text-xs text-cream-200/60">
          © {new Date().getFullYear()} LeftoverLoop · A campus initiative to reduce food waste at Ashoka University.
        </p>
      </div>
    </footer>
  );
}
