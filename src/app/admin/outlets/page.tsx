"use client";

import { useState } from "react";
import { Plus, Store, Trash2 } from "lucide-react";
import { AdminShell } from "@/components/admin/AdminShell";
import { ConfirmDialog } from "@/components/admin/Dialog";
import { DemoBadge } from "@/components/food/Badges";
import { EmptyState, ErrorState, Spinner } from "@/components/States";
import { fetchOutlets, useLiveQuery } from "@/lib/data";
import { friendlyError, getSupabase } from "@/lib/supabase";
import { OUTLET_TYPES, type Outlet } from "@/lib/types";
import { fieldErrors, outletSchema } from "@/lib/validation";

const empty = { name: "", outlet_type: "mess", campus_location: "", description: "" };

function Outlets() {
  const { data, error, loading, reload } = useLiveQuery(fetchOutlets, [], false);
  const [form, setForm] = useState(empty);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [toDelete, setToDelete] = useState<Outlet | null>(null);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const parsed = outletSchema.safeParse(form);
    if (!parsed.success) return setErrors(fieldErrors(parsed.error));
    setBusy(true);
    const { error } = await getSupabase().from("outlets").insert(parsed.data);
    setBusy(false);
    if (error) return setMsg(friendlyError(error));
    setForm(empty);
    setErrors({});
    reload();
  }

  async function remove() {
    if (!toDelete) return;
    setBusy(true);
    const { error } = await getSupabase().from("outlets").delete().eq("id", toDelete.id);
    setBusy(false);
    setToDelete(null);
    if (error) setMsg(friendlyError(error));
    else reload();
  }

  const set = (k: keyof typeof empty, v: string) => {
    setForm((f) => ({ ...f, [k]: v }));
    setErrors((x) => ({ ...x, [k]: "" }));
  };

  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <form onSubmit={add} noValidate className="card h-fit space-y-4 p-6">
        <h2 className="font-sans text-base font-semibold text-forest-900">Add an outlet</h2>
        <div>
          <label htmlFor="o-name" className="label">Name *</label>
          <input id="o-name" className="input" maxLength={120} value={form.name} onChange={(e) => set("name", e.target.value)} aria-invalid={!!errors.name} placeholder="e.g. Main Mess" />
          {errors.name && <p className="mt-1 text-sm text-red-700">{errors.name}</p>}
        </div>
        <div>
          <label htmlFor="o-type" className="label">Type *</label>
          <select id="o-type" className="input capitalize" value={form.outlet_type} onChange={(e) => set("outlet_type", e.target.value)}>
            {OUTLET_TYPES.map((t) => <option key={t} value={t}>{t}</option>)}
          </select>
        </div>
        <div>
          <label htmlFor="o-loc" className="label">Campus location *</label>
          <input id="o-loc" className="input" maxLength={160} value={form.campus_location} onChange={(e) => set("campus_location", e.target.value)} aria-invalid={!!errors.campus_location} placeholder="e.g. Mess Block, Ground Floor" />
          {errors.campus_location && <p className="mt-1 text-sm text-red-700">{errors.campus_location}</p>}
        </div>
        <div>
          <label htmlFor="o-desc" className="label">Description</label>
          <input id="o-desc" className="input" maxLength={500} value={form.description} onChange={(e) => set("description", e.target.value)} />
        </div>
        {msg && <p role="alert" className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700">{msg}</p>}
        <button type="submit" className="btn-primary w-full" disabled={busy}>
          <Plus className="h-4 w-4" aria-hidden /> Add outlet
        </button>
      </form>

      <div className="lg:col-span-2">
        {loading ? (
          <Spinner />
        ) : error ? (
          <ErrorState message={error} onRetry={reload} />
        ) : !data?.length ? (
          <EmptyState icon={Store} title="No outlets yet">Add the mess, cafés and outlets that share surplus food.</EmptyState>
        ) : (
          <ul className="card divide-y divide-forest-50">
            {data.map((o) => (
              <li key={o.id} className="flex items-center justify-between gap-3 p-4">
                <div>
                  <p className="flex flex-wrap items-center gap-2 font-semibold text-forest-900">
                    {o.name} <span className="chip bg-cream-200 capitalize text-forest-800">{o.outlet_type}</span> {o.is_demo && <DemoBadge />}
                  </p>
                  <p className="text-sm text-muted">{o.campus_location}</p>
                </div>
                <button type="button" className="btn-ghost !px-2.5 !text-red-700 hover:!bg-red-50" onClick={() => setToDelete(o)} aria-label={`Delete ${o.name}`}>
                  <Trash2 className="h-4 w-4" />
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>

      <ConfirmDialog
        open={!!toDelete}
        title="Delete outlet?"
        message={<><strong className="text-ink">{toDelete?.name}</strong> will be removed. Outlets that still have listings can&apos;t be deleted.</>}
        confirmLabel="Delete"
        danger
        busy={busy}
        onConfirm={remove}
        onClose={() => setToDelete(null)}
      />
    </div>
  );
}

export default function OutletsPage() {
  return (
    <AdminShell title="Outlets & locations">
      <Outlets />
    </AdminShell>
  );
}
