"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { CheckCheck, CircleSlash, Clock4, Eye, EyeOff, FlaskConical, Leaf, ListChecks, MinusCircle, Pencil, Salad, Search, Trash2, UtensilsCrossed } from "lucide-react";
import { getSupabase, friendlyError, FOOD_IMAGE_BUCKET } from "@/lib/supabase";
import { fetchStats, LISTING_SELECT, runExpiry, useLiveQuery } from "@/lib/data";
import { effectiveStatus, formatDateTime, formatPrice, formatQuantity, isActive } from "@/lib/format";
import type { FoodListing } from "@/lib/types";
import { EmptyState, ErrorState, Spinner } from "../States";
import { DemoBadge, StatusBadge } from "../food/Badges";
import { ConfirmDialog, Dialog } from "./Dialog";

type Tab = "all" | "active" | "collected" | "expired" | "hidden";

async function fetchAllListings(): Promise<FoodListing[]> {
  await runExpiry().catch(() => {});
  const { data, error } = await getSupabase().from("food_listings").select(LISTING_SELECT).order("collection_deadline", { ascending: true });
  if (error) throw error;
  return (data ?? []) as FoodListing[];
}

function matchesTab(l: FoodListing, tab: Tab) {
  const s = effectiveStatus(l);
  switch (tab) {
    case "active":
      return l.is_published && isActive(l);
    case "collected":
      return s === "fully_collected";
    case "expired":
      return s === "expired";
    case "hidden":
      return !l.is_published;
    default:
      return true;
  }
}

export function AdminDashboard() {
  const listings = useLiveQuery(fetchAllListings);
  const stats = useLiveQuery(fetchStats);
  const [tab, setTab] = useState<Tab>("active");
  const [search, setSearch] = useState("");
  const [toast, setToast] = useState<{ kind: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<FoodListing | null>(null);
  const [confirmCollected, setConfirmCollected] = useState<FoodListing | null>(null);
  const [collectFor, setCollectFor] = useState<FoodListing | null>(null);
  const [collectQty, setCollectQty] = useState("");
  const [collectErr, setCollectErr] = useState<string | null>(null);

  const refresh = () => {
    listings.reload();
    stats.reload();
  };
  const notify = (kind: "ok" | "error", text: string) => {
    setToast({ kind, text });
    window.setTimeout(() => setToast(null), 4000);
  };

  const rows = useMemo(() => {
    const q = search.trim().toLowerCase();
    return (listings.data ?? []).filter((l) => matchesTab(l, tab) && (!q || l.name.toLowerCase().includes(q) || l.outlet?.name.toLowerCase().includes(q)));
  }, [listings.data, tab, search]);

  const counts = useMemo(() => {
    const all = listings.data ?? [];
    return Object.fromEntries((["all", "active", "collected", "expired", "hidden"] as Tab[]).map((t) => [t, all.filter((l) => matchesTab(l, t)).length])) as Record<Tab, number>;
  }, [listings.data]);

  async function logCollection(l: FoodListing, qty: number, note?: string) {
    const { error } = await getSupabase().rpc("log_collection", { p_listing_id: l.id, p_quantity: qty, p_note: note ?? null });
    if (error) throw error;
  }

  async function doMarkCollected() {
    if (!confirmCollected) return;
    setBusy(true);
    try {
      await logCollection(confirmCollected, Number(confirmCollected.quantity_available), "Marked as fully collected");
      notify("ok", `“${confirmCollected.name}” marked as fully collected.`);
      setConfirmCollected(null);
      refresh();
    } catch (e) {
      notify("error", friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  async function doCollect(e: React.FormEvent) {
    e.preventDefault();
    if (!collectFor) return;
    const qty = Number(collectQty);
    if (!Number.isFinite(qty) || qty <= 0) return setCollectErr("Enter a quantity above 0.");
    if (qty > Number(collectFor.quantity_available)) return setCollectErr(`Only ${formatQuantity(collectFor.quantity_available, collectFor.quantity_unit)} left.`);
    setBusy(true);
    try {
      await logCollection(collectFor, qty);
      notify("ok", `Recorded ${formatQuantity(qty, collectFor.quantity_unit)} collected.`);
      setCollectFor(null);
      refresh();
    } catch (err) {
      setCollectErr(friendlyError(err));
    } finally {
      setBusy(false);
    }
  }

  async function doDelete() {
    if (!confirmDelete) return;
    setBusy(true);
    try {
      const sb = getSupabase();
      const { error } = await sb.from("food_listings").delete().eq("id", confirmDelete.id);
      if (error) throw error;
      if (confirmDelete.image_path) await sb.storage.from(FOOD_IMAGE_BUCKET).remove([confirmDelete.image_path]);
      notify("ok", `“${confirmDelete.name}” deleted.`);
      setConfirmDelete(null);
      refresh();
    } catch (e) {
      notify("error", friendlyError(e));
    } finally {
      setBusy(false);
    }
  }

  async function togglePublished(l: FoodListing) {
    const { error } = await getSupabase().from("food_listings").update({ is_published: !l.is_published }).eq("id", l.id);
    if (error) notify("error", friendlyError(error));
    else {
      notify("ok", l.is_published ? `“${l.name}” hidden from students (marked unavailable).` : `“${l.name}” is visible to students again.`);
      refresh();
    }
  }

  const s = stats.data;
  const statCards = [
    { label: "Active listings", value: s?.active_listings ?? 0, Icon: ListChecks },
    { label: "Fully collected", value: s?.fully_collected_listings ?? 0, Icon: CheckCheck },
    { label: "Expired listings", value: s?.expired_listings ?? 0, Icon: Clock4 },
    { label: "Food rescued", value: `${Number(s?.total_kg_rescued ?? 0).toLocaleString("en-IN")} kg`, Icon: Leaf },
    { label: "Portions redistributed", value: Number(s?.portions_redistributed ?? 0).toLocaleString("en-IN"), Icon: UtensilsCrossed },
  ];

  const tabs: { id: Tab; label: string }[] = [
    { id: "active", label: "Active" },
    { id: "collected", label: "Collected" },
    { id: "expired", label: "Expired" },
    { id: "hidden", label: "Hidden" },
    { id: "all", label: "All" },
  ];

  const actions = (l: FoodListing) => {
    const active = isActive(l);
    return (
      <div className="flex flex-wrap justify-end gap-1">
        <Link href={`/admin/listings/edit/?id=${l.id}`} className="btn-ghost !px-2.5 !py-1.5 text-xs" title="Edit">
          <Pencil className="h-4 w-4" aria-hidden /> Edit
        </Link>
        {active && (
          <>
            <button
              type="button"
              className="btn-ghost !px-2.5 !py-1.5 text-xs"
              onClick={() => {
                setCollectFor(l);
                setCollectQty("");
                setCollectErr(null);
              }}
            >
              <MinusCircle className="h-4 w-4" aria-hidden /> Log pickup
            </button>
            <button type="button" className="btn-ghost !px-2.5 !py-1.5 text-xs" onClick={() => setConfirmCollected(l)}>
              <CheckCheck className="h-4 w-4" aria-hidden /> Mark collected
            </button>
          </>
        )}
        <button type="button" className="btn-ghost !px-2.5 !py-1.5 text-xs" onClick={() => togglePublished(l)} title={l.is_published ? "Hide from students" : "Show to students"}>
          {l.is_published ? <EyeOff className="h-4 w-4" aria-hidden /> : <Eye className="h-4 w-4" aria-hidden />}
          {l.is_published ? "Hide" : "Publish"}
        </button>
        <button type="button" className="btn-ghost !px-2.5 !py-1.5 text-xs !text-red-700 hover:!bg-red-50" onClick={() => setConfirmDelete(l)}>
          <Trash2 className="h-4 w-4" aria-hidden /> Delete
        </button>
      </div>
    );
  };

  return (
    <div className="space-y-8">
      {toast && (
        <div role="status" className={`fixed bottom-5 left-1/2 z-50 -translate-x-1/2 rounded-full px-5 py-3 text-sm font-medium shadow-lg ${toast.kind === "ok" ? "bg-forest-800 text-white" : "bg-red-600 text-white"}`}>
          {toast.text}
        </div>
      )}

      <section aria-label="Overview">
        <dl className="grid grid-cols-2 gap-3 md:grid-cols-5">
          {statCards.map(({ label, value, Icon }) => (
            <div key={label} className="card p-4">
              <Icon className="h-5 w-5 text-forest-500" aria-hidden />
              <dd className={`mt-2 font-display text-2xl font-semibold text-forest-900 ${stats.loading ? "animate-pulse text-forest-200" : ""}`}>{stats.loading ? "—" : value}</dd>
              <dt className="text-xs text-muted">{label}</dt>
            </div>
          ))}
        </dl>
        {stats.error && <p className="mt-2 text-sm text-red-700">Couldn&apos;t load statistics: {stats.error}</p>}
        {!!s?.demo_listings && (
          <p className="mt-3 flex items-center gap-1.5 text-xs text-violet-700">
            <FlaskConical className="h-3.5 w-3.5" aria-hidden /> {s.demo_listings} demo listing(s) exist. They&apos;re labelled on the public site and excluded from these statistics.
          </p>
        )}
      </section>

      <section aria-label="Listings" className="space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap gap-1 rounded-full bg-white p-1 shadow-card" role="tablist">
            {tabs.map((t) => (
              <button
                key={t.id}
                role="tab"
                aria-selected={tab === t.id}
                onClick={() => setTab(t.id)}
                className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition ${tab === t.id ? "bg-forest-700 text-white" : "text-forest-800 hover:bg-forest-50"}`}
              >
                {t.label} <span className="opacity-70">{counts[t.id]}</span>
              </button>
            ))}
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted" aria-hidden />
            <input type="search" aria-label="Search listings" className="input !pl-9" placeholder="Search listings" value={search} onChange={(e) => setSearch(e.target.value)} />
          </div>
        </div>

        {listings.loading ? (
          <Spinner label="Loading listings…" />
        ) : listings.error ? (
          <ErrorState message={listings.error} onRetry={listings.reload} />
        ) : !rows.length ? (
          <EmptyState icon={tab === "active" ? Salad : CircleSlash} title={listings.data?.length ? "No listings in this view" : "No listings yet"}>
            {listings.data?.length ? "Try another filter." : "Add your first surplus food listing. It appears on the public site straight away."}
          </EmptyState>
        ) : (
          <>
            {/* Desktop table */}
            <div className="card hidden overflow-x-auto lg:block">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-forest-100 text-xs uppercase tracking-wide text-muted">
                  <tr>
                    <th className="px-4 py-3 font-semibold">Food</th>
                    <th className="px-4 py-3 font-semibold">Outlet</th>
                    <th className="px-4 py-3 font-semibold">Quantity</th>
                    <th className="px-4 py-3 font-semibold">Price</th>
                    <th className="px-4 py-3 font-semibold">Deadline</th>
                    <th className="px-4 py-3 font-semibold">Status</th>
                    <th className="px-4 py-3 text-right font-semibold">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-forest-50">
                  {rows.map((l) => (
                    <tr key={l.id} className={`align-middle hover:bg-cream-50 ${l.is_published ? "" : "opacity-60"}`}>
                      <td className="px-4 py-3">
                        <Link href={`/food/details/?id=${l.id}`} className="font-semibold text-forest-900 hover:underline">{l.name}</Link>
                        <div className="mt-1 flex gap-1">
                          {l.is_demo && <DemoBadge />}
                          {!l.is_published && <span className="chip bg-stone-100 text-stone-600">Hidden</span>}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-muted">{l.outlet?.name}</td>
                      <td className="whitespace-nowrap px-4 py-3">
                        {formatQuantity(l.quantity_available, l.quantity_unit)}
                        <span className="text-muted"> / {Number(l.initial_quantity)}</span>
                      </td>
                      <td className="px-4 py-3">{formatPrice(l)}</td>
                      <td className="whitespace-nowrap px-4 py-3 text-muted">{formatDateTime(l.collection_deadline)}</td>
                      <td className="px-4 py-3"><StatusBadge status={effectiveStatus(l)} /></td>
                      <td className="px-4 py-3">{actions(l)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Mobile cards */}
            <ul className="space-y-3 lg:hidden">
              {rows.map((l) => (
                <li key={l.id} className={`card space-y-3 p-4 ${l.is_published ? "" : "opacity-70"}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-semibold text-forest-900">{l.name}</p>
                      <p className="text-sm text-muted">{l.outlet?.name}</p>
                    </div>
                    <StatusBadge status={effectiveStatus(l)} />
                  </div>
                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted">
                    <span>{formatQuantity(l.quantity_available, l.quantity_unit)} left</span>
                    <span>{formatPrice(l)}</span>
                    <span>Until {formatDateTime(l.collection_deadline)}</span>
                  </div>
                  <div className="flex gap-1">
                    {l.is_demo && <DemoBadge />}
                    {!l.is_published && <span className="chip bg-stone-100 text-stone-600">Hidden</span>}
                  </div>
                  {actions(l)}
                </li>
              ))}
            </ul>
          </>
        )}
      </section>

      <ConfirmDialog
        open={!!confirmDelete}
        title="Delete this listing?"
        message={
          <>
            <strong className="text-ink">{confirmDelete?.name}</strong> and its photo will be permanently removed. Collection records already logged are kept for impact
            statistics. This can&apos;t be undone.
          </>
        }
        confirmLabel="Delete listing"
        danger
        busy={busy}
        onConfirm={doDelete}
        onClose={() => setConfirmDelete(null)}
      />

      <ConfirmDialog
        open={!!confirmCollected}
        title="Mark as fully collected?"
        message={
          <>
            This records the remaining{" "}
            <strong className="text-ink">{confirmCollected && formatQuantity(confirmCollected.quantity_available, confirmCollected.quantity_unit)}</strong> as collected
            and removes <strong className="text-ink">{confirmCollected?.name}</strong> from the available food list.
          </>
        }
        confirmLabel="Mark collected"
        busy={busy}
        onConfirm={doMarkCollected}
        onClose={() => setConfirmCollected(null)}
      />

      <Dialog open={!!collectFor} onClose={() => setCollectFor(null)} title="Log a pickup">
        {collectFor && (
          <form onSubmit={doCollect} className="space-y-4" noValidate>
            <p className="text-sm text-muted">
              How much <strong className="text-ink">{collectFor.name}</strong> was collected? {formatQuantity(collectFor.quantity_available, collectFor.quantity_unit)} currently
              remaining.
            </p>
            <div>
              <label htmlFor="collect-qty" className="label">Quantity collected ({collectFor.quantity_unit})</label>
              <input
                id="collect-qty"
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                max={Number(collectFor.quantity_available)}
                className="input"
                value={collectQty}
                onChange={(e) => {
                  setCollectQty(e.target.value);
                  setCollectErr(null);
                }}
                aria-invalid={!!collectErr}
                autoFocus
              />
              {collectErr && <p className="mt-1 text-sm text-red-700">{collectErr}</p>}
            </div>
            <div className="flex justify-end gap-2">
              <button type="button" className="btn-secondary" onClick={() => setCollectFor(null)}>
                Cancel
              </button>
              <button type="submit" className="btn-primary" disabled={busy}>
                {busy ? "Saving…" : "Record pickup"}
              </button>
            </div>
          </form>
        )}
      </Dialog>
    </div>
  );
}
