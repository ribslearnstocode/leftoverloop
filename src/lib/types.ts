export const CATEGORIES = ["meals", "snacks", "bakery", "beverages", "desserts", "fruits", "other"] as const;
export type Category = (typeof CATEGORIES)[number];

export const UNITS = ["portions", "plates", "pieces", "boxes", "packets", "kg", "litres"] as const;
export type Unit = (typeof UNITS)[number];

export const OUTLET_TYPES = ["mess", "cafe", "outlet", "event", "other"] as const;
export type OutletType = (typeof OUTLET_TYPES)[number];

export type ListingStatus = "available" | "running_low" | "fully_collected" | "expired";
export type AvailabilityType = "free" | "discounted";

export interface Outlet {
  id: string;
  name: string;
  outlet_type: OutletType;
  campus_location: string;
  description: string | null;
  is_demo: boolean;
  created_at: string;
}

export interface FoodListing {
  id: string;
  name: string;
  description: string;
  image_url: string | null;
  image_path: string | null;
  category: Category;
  outlet_id: string;
  campus_location: string;
  collection_instructions: string;
  initial_quantity: number;
  quantity_available: number;
  quantity_unit: Unit;
  weight_per_unit_kg: number | null;
  availability_type: AvailabilityType;
  price: number | null;
  available_from: string;
  collection_deadline: string;
  prepared_at: string | null;
  allergens: string | null;
  storage_instructions: string | null;
  status: ListingStatus;
  is_published: boolean;
  is_demo: boolean;
  created_at: string;
  updated_at: string;
  outlet?: Pick<Outlet, "id" | "name" | "outlet_type" | "campus_location"> | null;
}

export interface ImpactStats {
  total_kg_rescued: number;
  portions_redistributed: number;
  collection_count: number;
  total_listings: number;
  participating_outlets: number;
  active_listings: number;
  fully_collected_listings: number;
  expired_listings: number;
  demo_listings: number;
}

/** Typical weights used to pre-fill the form; the admin can always change them. */
export const DEFAULT_WEIGHT_KG: Record<Unit, number | null> = {
  portions: 0.35,
  plates: 0.4,
  pieces: 0.1,
  boxes: 0.3,
  packets: 0.15,
  kg: null,
  litres: null,
};
