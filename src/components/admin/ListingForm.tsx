"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { ImagePlus, Loader2, Save, Trash2 } from "lucide-react";
import { getSupabase, friendlyError, FOOD_IMAGE_BUCKET } from "@/lib/supabase";
import { fetchOutlets, useLiveQuery } from "@/lib/data";
import { fromLocalInput, toLocalInput } from "@/lib/format";
import { CATEGORIES, DEFAULT_WEIGHT_KG, UNITS, type FoodListing, type Unit } from "@/lib/types";
import { fieldErrors, listingSchema, validateImage } from "@/lib/validation";
import { ErrorState, Spinner } from "../States";

type FormState = Record<string, string | boolean>;

function initialState(l?: FoodListing | null): FormState {
  const now = new Date();
  const inTwoHours = new Date(now.getTime() + 2 * 60 * 60 * 1000);
  return {
    name: l?.name ?? "",
    description: l?.description ?? "",
    category: l?.category ?? "meals",
    outlet_id: l?.outlet_id ?? "",
    campus_location: l?.campus_location ?? "",
    collection_instructions: l?.collection_instructions ?? "",
    quantity_available: l ? String(Number(l.quantity_available)) : "",
    quantity_unit: l?.quantity_unit ?? "portions",
    weight_per_unit_kg: l?.weight_per_unit_kg != null ? String(Number(l.weight_per_unit_kg)) : l ? "" : String(DEFAULT_WEIGHT_KG.portions),
    availability_type: l?.availability_type ?? "free",
    price: l?.price != null ? String(Number(l.price)) : "",
    available_from: toLocalInput(l?.available_from ?? now.toISOString()),
    collection_deadline: toLocalInput(l?.collection_deadline ?? inTwoHours.toISOString()),
    prepared_at: toLocalInput(l?.prepared_at ?? null),
    allergens: l?.allergens ?? "",
    storage_instructions: l?.storage_instructions ?? "",
    is_published: l?.is_published ?? true,
  };
}

function Field({ id, label, hint, error, children, className = "" }: { id: string; label: string; hint?: string; error?: string; children: React.ReactNode; className?: string }) {
  return (
    <div className={className}>
      <label htmlFor={id} className="label">{label}</label>
      {children}
      {error ? <p id={`${id}-error`} className="mt-1 text-sm text-red-700">{error}</p> : hint ? <p className="mt-1 text-xs text-muted">{hint}</p> : null}
    </div>
  );
}

export function ListingForm({ listing }: { listing?: FoodListing | null }) {
  const router = useRouter();
  const outlets = useLiveQuery(fetchOutlets, [], false);
  const [form, setForm] = useState<FormState>(() => initialState(listing));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const preview = useMemo(() => (file ? URL.createObjectURL(file) : null), [file]);
  useEffect(() => () => void (preview && URL.revokeObjectURL(preview)), [preview]);

  const set = (key: string, value: string | boolean) => {
    setForm((f) => ({ ...f, [key]: value }));
    setErrors((e) => ({ ...e, [key]: "" }));
  };

  const onOutletChange = (id: string) => {
    set("outlet_id", id);
    const o = outlets.data?.find((x) => x.id === id);
    if (o && !String(form.campus_location).trim()) set("campus_location", o.campus_location);
  };

  const onUnitChange = (unit: Unit) => {
    set("quantity_unit", unit);
    const def = DEFAULT_WEIGHT_KG[unit];
    if (def == null) set("weight_per_unit_kg", "");
    else if (!form.weight_per_unit_kg) set("weight_per_unit_kg", String(def));
  };

  const currentImage = removeImage ? null : (preview ?? listing?.image_url ?? null);
  const isBulk = form.quantity_unit === "kg" || form.quantity_unit === "litres";

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setSubmitError(null);
    const parsed = listingSchema.safeParse({
      ...form,
      weight_per_unit_kg: isBulk ? "" : form.weight_per_unit_kg,
      price: form.availability_type === "free" ? "" : form.price,
      available_from: fromLocalInput(String(form.available_from)) ?? "",
      collection_deadline: fromLocalInput(String(form.collection_deadline)) ?? "",
      prepared_at: fromLocalInput(String(form.prepared_at)),
    });
    if (!parsed.success) {
      setErrors(fieldErrors(parsed.error));
      setSubmitError("Please fix the highlighted fields.");
      document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus();
      return;
    }
    if (file) {
      const imgErr = validateImage(file);
      if (imgErr) {
        setErrors((x) => ({ ...x, image: imgErr }));
        return;
      }
    }

    setSaving(true);
    const sb = getSupabase();
    let uploadedPath: string | null = null;
    try {
      const values: Record<string, unknown> = { ...parsed.data };
      if (!listing) values.initial_quantity = parsed.data.quantity_available;

      if (file) {
        const ext = file.type === "image/png" ? "png" : file.type === "image/webp" ? "webp" : "jpg";
        uploadedPath = `listings/${crypto.randomUUID()}.${ext}`;
        const { error } = await sb.storage.from(FOOD_IMAGE_BUCKET).upload(uploadedPath, file, { contentType: file.type, cacheControl: "31536000" });
        if (error) throw error;
        values.image_path = uploadedPath;
        values.image_url = sb.storage.from(FOOD_IMAGE_BUCKET).getPublicUrl(uploadedPath).data.publicUrl;
      } else if (removeImage) {
        values.image_path = null;
        values.image_url = null;
      }

      const { error } = listing
        ? await sb.from("food_listings").update(values).eq("id", listing.id)
        : await sb.from("food_listings").insert(values);
      if (error) throw error;

      // Clean up the previous photo once the new one is saved.
      if (listing?.image_path && (file || removeImage)) {
        await sb.storage.from(FOOD_IMAGE_BUCKET).remove([listing.image_path]);
      }
      router.push("/admin/");
    } catch (err) {
      if (uploadedPath) await sb.storage.from(FOOD_IMAGE_BUCKET).remove([uploadedPath]);
      setSubmitError(friendlyError(err));
      setSaving(false);
    }
  }

  if (outlets.loading) return <Spinner label="Loading outlets…" />;
  if (outlets.error) return <ErrorState message={outlets.error} onRetry={outlets.reload} />;
  if (!outlets.data?.length) {
    return (
      <div className="card p-8 text-center">
        <p className="font-semibold text-forest-900">Add an outlet first</p>
        <p className="mt-1 text-sm text-muted">Every listing belongs to a mess, café, outlet or event.</p>
        <Link href="/admin/outlets/" className="btn-primary mt-4">Manage outlets</Link>
      </div>
    );
  }

  const inv = (k: string) => ({ "aria-invalid": !!errors[k], "aria-describedby": errors[k] ? `${k}-error` : undefined });
  const str = (k: string) => String(form[k] ?? "");

  return (
    <form onSubmit={onSubmit} noValidate className="grid gap-6 lg:grid-cols-3">
      <div className="space-y-6 lg:col-span-2">
        <fieldset className="card space-y-4 p-6">
          <legend className="sr-only">Food</legend>
          <h2 className="font-sans text-base font-semibold text-forest-900">Food</h2>
          <Field id="name" label="Food name *" error={errors.name}>
            <input id="name" className="input" maxLength={120} value={str("name")} onChange={(e) => set("name", e.target.value)} {...inv("name")} />
          </Field>
          <Field id="description" label="Description *" error={errors.description}>
            <textarea id="description" rows={3} className="input" maxLength={2000} value={str("description")} onChange={(e) => set("description", e.target.value)} {...inv("description")} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="category" label="Category *" error={errors.category}>
              <select id="category" className="input capitalize" value={str("category")} onChange={(e) => set("category", e.target.value)} {...inv("category")}>
                {CATEGORIES.map((c) => <option key={c} value={c}>{c}</option>)}
              </select>
            </Field>
            <Field id="allergens" label="Allergen information" hint="e.g. Gluten, dairy, nuts. Leave blank if unknown." error={errors.allergens}>
              <input id="allergens" className="input" maxLength={300} value={str("allergens")} onChange={(e) => set("allergens", e.target.value)} {...inv("allergens")} />
            </Field>
          </div>
          <Field id="storage_instructions" label="Storage instructions" error={errors.storage_instructions}>
            <input id="storage_instructions" className="input" maxLength={500} placeholder="e.g. Refrigerate and eat within 4 hours" value={str("storage_instructions")} onChange={(e) => set("storage_instructions", e.target.value)} {...inv("storage_instructions")} />
          </Field>
        </fieldset>

        <fieldset className="card space-y-4 p-6">
          <legend className="sr-only">Where</legend>
          <h2 className="font-sans text-base font-semibold text-forest-900">Where to collect</h2>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field id="outlet_id" label="Outlet / mess / event *" error={errors.outlet_id}>
              <select id="outlet_id" className="input" value={str("outlet_id")} onChange={(e) => onOutletChange(e.target.value)} {...inv("outlet_id")}>
                <option value="">Choose…</option>
                {outlets.data.map((o) => <option key={o.id} value={o.id}>{o.name}</option>)}
              </select>
            </Field>
            <Field id="campus_location" label="Exact pickup location *" error={errors.campus_location}>
              <input id="campus_location" className="input" maxLength={160} placeholder="e.g. Mess Block – Counter 3" value={str("campus_location")} onChange={(e) => set("campus_location", e.target.value)} {...inv("campus_location")} />
            </Field>
          </div>
          <Field id="collection_instructions" label="Collection instructions *" error={errors.collection_instructions}>
            <textarea id="collection_instructions" rows={2} className="input" maxLength={1000} placeholder="e.g. Bring your own container. Ask for the LeftoverLoop tray." value={str("collection_instructions")} onChange={(e) => set("collection_instructions", e.target.value)} {...inv("collection_instructions")} />
          </Field>
        </fieldset>

        <fieldset className="card space-y-4 p-6">
          <legend className="sr-only">Quantity and price</legend>
          <h2 className="font-sans text-base font-semibold text-forest-900">Quantity & price</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field id="quantity_available" label={listing ? "Quantity remaining *" : "Quantity available *"} hint={listing ? "Use “Log pickup” on the dashboard to record collections." : undefined} error={errors.quantity_available}>
              <input id="quantity_available" type="number" inputMode="decimal" min="0" step="any" className="input" value={str("quantity_available")} onChange={(e) => set("quantity_available", e.target.value)} {...inv("quantity_available")} />
            </Field>
            <Field id="quantity_unit" label="Unit *" error={errors.quantity_unit}>
              <select id="quantity_unit" className="input" value={str("quantity_unit")} onChange={(e) => onUnitChange(e.target.value as Unit)} {...inv("quantity_unit")}>
                {UNITS.map((u) => <option key={u} value={u}>{u}</option>)}
              </select>
            </Field>
            {!isBulk && (
              <Field id="weight_per_unit_kg" label="Est. weight per unit (kg) *" hint="Used for “food rescued” stats." error={errors.weight_per_unit_kg}>
                <input id="weight_per_unit_kg" type="number" inputMode="decimal" min="0" step="0.01" className="input" value={str("weight_per_unit_kg")} onChange={(e) => set("weight_per_unit_kg", e.target.value)} {...inv("weight_per_unit_kg")} />
              </Field>
            )}
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <span className="label">Availability type *</span>
              <div className="flex gap-2" role="radiogroup" aria-label="Availability type">
                {(["free", "discounted"] as const).map((t) => (
                  <label key={t} className={`flex flex-1 cursor-pointer items-center justify-center rounded-xl border px-3 py-2.5 text-sm font-semibold uppercase transition ${form.availability_type === t ? "border-forest-600 bg-forest-700 text-white" : "border-forest-100 bg-white text-forest-800 hover:bg-forest-50"}`}>
                    <input type="radio" name="availability_type" value={t} checked={form.availability_type === t} onChange={() => set("availability_type", t)} className="sr-only" />
                    {t}
                  </label>
                ))}
              </div>
            </div>
            {form.availability_type === "discounted" && (
              <Field id="price" label="Discounted price (₹) *" error={errors.price}>
                <input id="price" type="number" inputMode="decimal" min="1" step="any" className="input" value={str("price")} onChange={(e) => set("price", e.target.value)} {...inv("price")} />
              </Field>
            )}
          </div>
        </fieldset>

        <fieldset className="card space-y-4 p-6">
          <legend className="sr-only">Timing</legend>
          <h2 className="font-sans text-base font-semibold text-forest-900">Timing</h2>
          <div className="grid gap-4 sm:grid-cols-3">
            <Field id="available_from" label="Available from *" hint="Hidden from students until then." error={errors.available_from}>
              <input id="available_from" type="datetime-local" className="input" value={str("available_from")} onChange={(e) => set("available_from", e.target.value)} {...inv("available_from")} />
            </Field>
            <Field id="collection_deadline" label="Collection deadline *" hint="Expires automatically after this." error={errors.collection_deadline}>
              <input id="collection_deadline" type="datetime-local" className="input" value={str("collection_deadline")} onChange={(e) => set("collection_deadline", e.target.value)} {...inv("collection_deadline")} />
            </Field>
            <Field id="prepared_at" label="Prepared at" hint="When the food was cooked/made." error={errors.prepared_at}>
              <input id="prepared_at" type="datetime-local" className="input" value={str("prepared_at")} onChange={(e) => set("prepared_at", e.target.value)} {...inv("prepared_at")} />
            </Field>
          </div>
        </fieldset>
      </div>

      <div className="space-y-6">
        <div className="card space-y-3 p-6">
          <h2 className="font-sans text-base font-semibold text-forest-900">Photo</h2>
          <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border-2 border-dashed border-forest-200 bg-cream-50">
            {currentImage ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={currentImage} alt="Listing preview" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full flex-col items-center justify-center gap-2 text-muted">
                <ImagePlus className="h-8 w-8" aria-hidden />
                <span className="text-sm">No photo yet</span>
              </div>
            )}
          </div>
          <label className="btn-secondary w-full cursor-pointer">
            <ImagePlus className="h-4 w-4" aria-hidden /> {currentImage ? "Replace photo" : "Upload photo"}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              onChange={(e) => {
                const f = e.target.files?.[0] ?? null;
                const err = f ? validateImage(f) : null;
                setErrors((x) => ({ ...x, image: err ?? "" }));
                if (!err) {
                  setFile(f);
                  setRemoveImage(false);
                }
                e.target.value = "";
              }}
            />
          </label>
          {currentImage && (
            <button type="button" className="btn-ghost w-full text-sm !text-red-700" onClick={() => { setFile(null); setRemoveImage(true); }}>
              <Trash2 className="h-4 w-4" aria-hidden /> Remove photo
            </button>
          )}
          {errors.image ? <p className="text-sm text-red-700">{errors.image}</p> : <p className="text-xs text-muted">JPEG, PNG or WebP, up to 5 MB.</p>}
        </div>

        <div className="card space-y-4 p-6">
          <label className="flex cursor-pointer items-start gap-3">
            <input type="checkbox" className="mt-1 h-4 w-4 accent-forest-700" checked={!!form.is_published} onChange={(e) => set("is_published", e.target.checked)} />
            <span>
              <span className="block text-sm font-semibold text-forest-900">Published</span>
              <span className="text-xs text-muted">Untick to save as hidden. Students won&apos;t see it.</span>
            </span>
          </label>
          {submitError && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{submitError}</p>}
          <button type="submit" className="btn-primary w-full !py-3" disabled={saving}>
            {saving ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Save className="h-4 w-4" aria-hidden />}
            {saving ? "Saving…" : listing ? "Save changes" : "Publish listing"}
          </button>
          <Link href="/admin/" className="btn-ghost w-full">Cancel</Link>
        </div>
      </div>
    </form>
  );
}
