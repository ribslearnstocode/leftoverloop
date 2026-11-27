import { FlaskConical, Tag, Gift } from "lucide-react";
import { STATUS_LABEL } from "@/lib/format";
import type { AvailabilityType, ListingStatus } from "@/lib/types";

export function PriceBadge({ type, price }: { type: AvailabilityType; price: number | null }) {
  if (type === "free" || !price) {
    return (
      <span className="chip bg-forest-700 text-white">
        <Gift className="h-3.5 w-3.5" aria-hidden /> FREE
      </span>
    );
  }
  return (
    <span className="chip bg-amber-400 text-amber-950">
      <Tag className="h-3.5 w-3.5" aria-hidden /> DISCOUNTED · ₹{Number(price).toLocaleString("en-IN")}
    </span>
  );
}

const STATUS_STYLE: Record<ListingStatus, string> = {
  available: "bg-forest-100 text-forest-800",
  running_low: "bg-amber-100 text-amber-800",
  fully_collected: "bg-stone-200 text-stone-700",
  expired: "bg-red-100 text-red-700",
};

export function StatusBadge({ status }: { status: ListingStatus }) {
  return (
    <span className={`chip ${STATUS_STYLE[status]}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${status === "available" ? "bg-forest-500" : status === "running_low" ? "bg-amber-500" : status === "expired" ? "bg-red-500" : "bg-stone-500"}`} aria-hidden />
      {STATUS_LABEL[status]}
    </span>
  );
}

export function DemoBadge() {
  return (
    <span className="chip border border-dashed border-violet-300 bg-violet-50 text-violet-700" title="Sample data for development — not a real listing">
      <FlaskConical className="h-3.5 w-3.5" aria-hidden /> Demo data
    </span>
  );
}
