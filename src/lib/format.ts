import type { FoodListing, ListingStatus } from "./types";

export function formatQuantity(q: number | string, unit: string): string {
  const n = Number(q);
  const value = Number.isInteger(n) ? n.toString() : n.toFixed(n < 10 ? 2 : 1).replace(/\.?0+$/, "");
  const singular = n === 1 && unit.endsWith("s") ? unit.slice(0, -1) : unit;
  return `${value} ${singular}`;
}

export function formatPrice(l: Pick<FoodListing, "availability_type" | "price">): string {
  if (l.availability_type === "free" || !l.price) return "FREE";
  return `₹${Number(l.price).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
}

export function formatDateTime(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-IN", {
    weekday: "short",
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
  });
}

export function formatTime(iso: string): string {
  return new Date(iso).toLocaleTimeString("en-IN", { hour: "numeric", minute: "2-digit" });
}

/** "in 45 min", "in 2 h 10 min", "ended 5 min ago" */
export function timeUntil(iso: string, now = Date.now()): string {
  const diff = new Date(iso).getTime() - now;
  const mins = Math.round(Math.abs(diff) / 60000);
  const text =
    mins < 1 ? "less than a minute" : mins < 60 ? `${mins} min` : mins < 60 * 24 ? `${Math.floor(mins / 60)} h ${mins % 60 ? `${mins % 60} min` : ""}`.trim() : `${Math.floor(mins / 1440)} d`;
  return diff >= 0 ? `in ${text}` : `ended ${text} ago`;
}

/**
 * Status as students should see it right now. The database expires listings
 * on a schedule; this closes the gap between runs.
 */
export function effectiveStatus(l: Pick<FoodListing, "status" | "collection_deadline" | "quantity_available">, now = Date.now()): ListingStatus {
  if (l.status === "fully_collected" || Number(l.quantity_available) <= 0) return "fully_collected";
  if (l.status === "expired" || new Date(l.collection_deadline).getTime() <= now) return "expired";
  return l.status;
}

export function isActive(l: Pick<FoodListing, "status" | "collection_deadline" | "quantity_available">): boolean {
  const s = effectiveStatus(l);
  return s === "available" || s === "running_low";
}

export const STATUS_LABEL: Record<ListingStatus, string> = {
  available: "Available",
  running_low: "Running Low",
  fully_collected: "Fully Collected",
  expired: "Expired",
};

/** ISO → value for <input type="datetime-local"> in the browser's timezone. */
export function toLocalInput(iso: string | null | undefined): string {
  if (!iso) return "";
  const d = new Date(iso);
  const pad = (n: number) => n.toString().padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

export function fromLocalInput(v: string): string | null {
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d.toISOString();
}

export function withBasePath(path: string): string {
  const base = (process.env.NEXT_PUBLIC_BASE_PATH ?? "").replace(/\/$/, "");
  return `${base}${path}`;
}
