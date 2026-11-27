"use client";

import Link from "next/link";
import { ArrowRight, Clock, MapPin, Package, Store } from "lucide-react";
import type { FoodListing } from "@/lib/types";
import { effectiveStatus, formatQuantity, formatTime, timeUntil } from "@/lib/format";
import { useNow } from "@/lib/data";
import { FoodImage } from "./FoodImage";
import { DemoBadge, PriceBadge, StatusBadge } from "./Badges";

export function FoodCard({ listing }: { listing: FoodListing }) {
  const now = useNow();
  const status = effectiveStatus(listing, now);
  const soon = new Date(listing.collection_deadline).getTime() - now < 60 * 60 * 1000;
  const href = `/food/details/?id=${listing.id}`;

  return (
    <article className="card group flex flex-col overflow-hidden transition-all duration-300 hover:-translate-y-1 hover:shadow-card-hover">
      <Link href={href} className="relative block aspect-[4/3] overflow-hidden" tabIndex={-1} aria-hidden>
        <div className="h-full w-full transition-transform duration-500 group-hover:scale-105">
          <FoodImage src={listing.image_url} alt={listing.name} category={listing.category} />
        </div>
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <PriceBadge type={listing.availability_type} price={listing.price} />
          {listing.is_demo && <DemoBadge />}
        </div>
      </Link>

      <div className="flex flex-1 flex-col gap-3 p-5">
        <div className="flex items-start justify-between gap-2">
          <h3 className="text-lg font-semibold leading-snug text-forest-900">
            <Link href={href} className="hover:underline">
              {listing.name}
            </Link>
          </h3>
          <StatusBadge status={status} />
        </div>

        <ul className="space-y-1.5 text-sm text-muted">
          <li className="flex items-center gap-2">
            <Store className="h-4 w-4 shrink-0 text-forest-500" aria-hidden />
            <span className="truncate">{listing.outlet?.name ?? "Campus outlet"}</span>
          </li>
          <li className="flex items-center gap-2">
            <MapPin className="h-4 w-4 shrink-0 text-forest-500" aria-hidden />
            <span className="truncate">{listing.campus_location}</span>
          </li>
          <li className="flex items-center gap-2">
            <Package className="h-4 w-4 shrink-0 text-forest-500" aria-hidden />
            <span>
              <strong className="font-semibold text-ink">{formatQuantity(listing.quantity_available, listing.quantity_unit)}</strong> left
            </span>
          </li>
          <li className={`flex items-center gap-2 ${soon ? "font-semibold text-amber-700" : ""}`}>
            <Clock className="h-4 w-4 shrink-0" aria-hidden />
            <span>
              Until {formatTime(listing.collection_deadline)} <span className="font-normal">({timeUntil(listing.collection_deadline, now)})</span>
            </span>
          </li>
        </ul>

        <Link href={href} className="btn-secondary mt-auto w-full group-hover:border-forest-400">
          View details <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" aria-hidden />
        </Link>
      </div>
    </article>
  );
}
