import { z } from "zod";
import { CATEGORIES, OUTLET_TYPES, UNITS } from "./types";

const text = (min: number, max: number, label: string) =>
  z.string().trim().min(min, `${label} must be at least ${min} characters`).max(max, `${label} must be at most ${max} characters`);

const optionalText = (max: number, label: string) =>
  z
    .string()
    .trim()
    .max(max, `${label} must be at most ${max} characters`)
    .transform((v) => (v === "" ? null : v));

const isoDate = (label: string) =>
  z.string({ error: `${label} is required` }).refine((v) => !Number.isNaN(Date.parse(v)), `${label} is not a valid date`);

/**
 * Client-side validation for the listing form. The same rules are enforced
 * again by CHECK constraints and triggers in Postgres (see the migration).
 */
export const listingSchema = z
  .object({
    name: text(2, 120, "Food name"),
    description: text(5, 2000, "Description"),
    category: z.enum(CATEGORIES, { error: "Choose a category" }),
    outlet_id: z.uuid({ error: "Choose an outlet" }),
    campus_location: text(2, 160, "Location"),
    collection_instructions: text(5, 1000, "Collection instructions"),
    quantity_available: z.coerce.number({ error: "Quantity must be a number" }).min(0, "Quantity can't be negative").max(100000, "Quantity is too large"),
    quantity_unit: z.enum(UNITS, { error: "Choose a unit" }),
    weight_per_unit_kg: z.union([z.literal("").transform(() => null), z.coerce.number().positive("Weight must be above 0").max(50, "Weight per unit looks too large")]).nullable(),
    availability_type: z.enum(["free", "discounted"]),
    price: z.union([z.literal("").transform(() => null), z.coerce.number().min(0).max(10000, "Price looks too high")]).nullable(),
    available_from: isoDate("Available from"),
    collection_deadline: isoDate("Collection deadline"),
    prepared_at: z.string().nullable().refine((v) => v === null || !Number.isNaN(Date.parse(v)), "Invalid preparation time"),
    allergens: optionalText(300, "Allergen information"),
    storage_instructions: optionalText(500, "Storage instructions"),
    is_published: z.boolean(),
  })
  .superRefine((v, ctx) => {
    if (v.availability_type === "discounted" && (!v.price || v.price <= 0)) {
      ctx.addIssue({ code: "custom", path: ["price"], message: "Enter the discounted price (above ₹0)" });
    }
    if (Date.parse(v.collection_deadline) <= Date.parse(v.available_from)) {
      ctx.addIssue({ code: "custom", path: ["collection_deadline"], message: "Deadline must be after the availability time" });
    }
    if (v.prepared_at && Date.parse(v.prepared_at) > Date.parse(v.collection_deadline)) {
      ctx.addIssue({ code: "custom", path: ["prepared_at"], message: "Preparation time can't be after the deadline" });
    }
    if (!["kg", "litres"].includes(v.quantity_unit) && v.weight_per_unit_kg == null) {
      ctx.addIssue({ code: "custom", path: ["weight_per_unit_kg"], message: "Estimate the weight per unit so we can measure food rescued" });
    }
  });

export type ListingInput = z.output<typeof listingSchema>;

export const outletSchema = z.object({
  name: text(2, 120, "Name"),
  outlet_type: z.enum(OUTLET_TYPES),
  campus_location: text(2, 160, "Location"),
  description: optionalText(500, "Description"),
});

export const loginSchema = z.object({
  email: z.email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});

export const IMAGE_MAX_BYTES = 5 * 1024 * 1024;
export const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];

export function validateImage(file: File): string | null {
  if (!IMAGE_TYPES.includes(file.type)) return "Please upload a JPEG, PNG or WebP image.";
  if (file.size > IMAGE_MAX_BYTES) return "Image must be smaller than 5 MB.";
  return null;
}

export function fieldErrors(error: z.ZodError): Record<string, string> {
  const out: Record<string, string> = {};
  for (const issue of error.issues) {
    const key = issue.path.join(".");
    if (!out[key]) out[key] = issue.message;
  }
  return out;
}
