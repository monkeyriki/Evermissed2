"use client";

import { useRouter } from "next/navigation";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import type { ManualAwardedTributeRow } from "./actions";
import {
  deleteManualAwardedTributeAction,
  deleteMemorialAsAdminAction,
  manualAwardTributeAction,
  manualGrantPlanAction,
  revokeHostingPlanAsAdminAction
} from "./actions";

function buildQs(q: string, pageNum: number) {
  const p = new URLSearchParams();
  if (q.trim()) p.set("q", q.trim());
  if (pageNum > 1) p.set("page", String(pageNum));
  const s = p.toString();
  return s ? `?${s}` : "";
}

function groupTributesByMemorialId(
  rows: ManualAwardedTributeRow[]
): Record<string, ManualAwardedTributeRow[]> {
  const out: Record<string, ManualAwardedTributeRow[]> = {};
  for (const r of rows) {
    if (!out[r.memorial_id]) out[r.memorial_id] = [];
    out[r.memorial_id].push(r);
  }
  return out;
}

type MemorialRow = {
  id: string;
  slug: string;
  full_name: string;
  owner_id: string;
  visibility: string;
  is_draft: boolean;
  created_at: string;
  hosting_plan: "basic" | "premium" | "lifetime" | null;
  plan_expires_at: string | null;
};

type StoreItemOption = {
  id: string;
  name: string | null;
  is_premium: boolean | null;
};

type Props = {
  initialMemorials: MemorialRow[];
  initialManualTributes: ManualAwardedTributeRow[];
  storeItems: StoreItemOption[];
  total: number;
  page: number;
  totalPages: number;
  initialQuery: string;
};

export default function MemorialsAdminClient({
  initialMemorials,
  initialManualTributes,
  storeItems,
  total,
  page,
  totalPages,
  initialQuery
}: Props) {
  const router = useRouter();
  const [memorials, setMemorials] = useState(initialMemorials);
  const [tributesByMemorialId, setTributesByMemorialId] = useState<
    Record<string, ManualAwardedTributeRow[]>
  >(() => groupTributesByMemorialId(initialManualTributes));

  useEffect(() => {
    setMemorials(initialMemorials);
    setTributesByMemorialId(groupTributesByMemorialId(initialManualTributes));
  }, [initialMemorials, initialManualTributes]);

  const [pendingId, setPendingId] = useState<string | null>(null);
  const [grantPlanById, setGrantPlanById] = useState<
    Record<string, "" | "premium" | "lifetime">
  >({});
  const [awardItemById, setAwardItemById] = useState<Record<string, string>>({});
  const [grantingPlanId, setGrantingPlanId] = useState<string | null>(null);
  const [awardingId, setAwardingId] = useState<string | null>(null);
  const [revokingPlanId, setRevokingPlanId] = useState<string | null>(null);
  const [removingTributeId, setRemovingTributeId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [isPending, startTransition] = useTransition();
  /** Short-lived success line per memorial after grant/award (fields reset; avoids double-submit confusion). */
  const [actionSuccessByMemorialId, setActionSuccessByMemorialId] = useState<
    Record<string, string>
  >({});
  const successClearTimers = useRef<Map<string, ReturnType<typeof setTimeout>>>(
    new Map()
  );

  const setMemorialSuccess = (memorialId: string, message: string) => {
    const prevTimer = successClearTimers.current.get(memorialId);
    if (prevTimer) clearTimeout(prevTimer);
    setActionSuccessByMemorialId((prev) => ({ ...prev, [memorialId]: message }));
    const t = setTimeout(() => {
      setActionSuccessByMemorialId((prev) => {
        const next = { ...prev };
        delete next[memorialId];
        return next;
      });
      successClearTimers.current.delete(memorialId);
    }, 5000);
    successClearTimers.current.set(memorialId, t);
  };

  useEffect(() => {
    return () => {
      for (const t of successClearTimers.current.values()) clearTimeout(t);
      successClearTimers.current.clear();
    };
  }, []);

  const onSearch = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const q = String(fd.get("q") ?? "").trim();
    startTransition(() => {
      router.push(`/admin/memorials${buildQs(q, 1)}`);
    });
  };

  const onDelete = async (id: string, name: string) => {
    if (
      !window.confirm(
        `Permanently delete memorial “${name}” and all related data? This cannot be undone.`
      )
    ) {
      return;
    }
    setError(null);
    setPendingId(id);
    const res = await deleteMemorialAsAdminAction(id);
    setPendingId(null);
    if (!res.ok) {
      setError(res.error ?? "Delete failed.");
      return;
    }
    setMemorials((prev) => prev.filter((m) => m.id !== id));
    setTributesByMemorialId((prev) => {
      const next = { ...prev };
      delete next[id];
      return next;
    });
  };

  const onGrantPlan = async (m: MemorialRow) => {
    const plan = grantPlanById[m.id];
    if (plan !== "premium" && plan !== "lifetime") {
      setError("Select a hosting plan before granting.");
      return;
    }
    if (
      !window.confirm(
        `Grant ${plan} hosting to “${m.full_name}”? This bypasses payment and applies immediately.`
      )
    ) {
      return;
    }
    setError(null);
    setGrantingPlanId(m.id);
    const res = await manualGrantPlanAction({ memorialId: m.id, plan });
    setGrantingPlanId(null);
    if (!res.ok) {
      setError(res.error ?? "Failed to grant plan.");
      return;
    }
    setError(null);
    setGrantPlanById((prev) => ({ ...prev, [m.id]: "" }));
    setMemorialSuccess(m.id, "Hosting plan granted successfully.");
    setMemorials((prev) =>
      prev.map((row) =>
        row.id === res.memorial.id
          ? {
              ...row,
              hosting_plan: res.memorial.hosting_plan,
              plan_expires_at: res.memorial.plan_expires_at
            }
          : row
      )
    );
  };

  const onRevokePlan = async (m: MemorialRow) => {
    if (
      !window.confirm(
        `Revoke premium hosting for “${m.full_name}” and reset to Basic?`
      )
    ) {
      return;
    }
    setError(null);
    setRevokingPlanId(m.id);
    const res = await revokeHostingPlanAsAdminAction(m.id);
    setRevokingPlanId(null);
    if (!res.ok) {
      setError(res.error ?? "Failed to revoke plan.");
      return;
    }
    setMemorials((prev) =>
      prev.map((row) =>
        row.id === res.memorial.id
          ? {
              ...row,
              hosting_plan: res.memorial.hosting_plan,
              plan_expires_at: res.memorial.plan_expires_at
            }
          : row
      )
    );
  };

  const onAwardTribute = async (m: MemorialRow) => {
    const storeItemId = awardItemById[m.id] ?? "";
    if (!storeItemId) {
      setError("Select a store item before awarding a tribute.");
      return;
    }
    if (
      !window.confirm(
        `Award the selected tribute item to “${m.full_name}”? This bypasses payment.`
      )
    ) {
      return;
    }
    setError(null);
    setAwardingId(m.id);
    const res = await manualAwardTributeAction({ memorialId: m.id, storeItemId });
    setAwardingId(null);
    if (!res.ok) {
      setError(res.error ?? "Failed to award tribute.");
      return;
    }
    setError(null);
    setAwardItemById((prev) => ({ ...prev, [m.id]: "" }));
    setMemorialSuccess(m.id, "Virtual tribute awarded successfully.");
    const t = res.tribute;
    setTributesByMemorialId((prev) => ({
      ...prev,
      [t.memorial_id]: [...(prev[t.memorial_id] ?? []), t]
    }));
  };

  const onRemoveTribute = async (tributeId: string, memorialId: string) => {
    if (!window.confirm("Remove this admin-awarded tribute?")) return;
    setError(null);
    setRemovingTributeId(tributeId);
    const res = await deleteManualAwardedTributeAction(tributeId);
    setRemovingTributeId(null);
    if (!res.ok) {
      setError(res.error ?? "Could not remove tribute.");
      return;
    }
    setTributesByMemorialId((prev) => {
      const list = prev[memorialId] ?? [];
      return {
        ...prev,
        [memorialId]: list.filter((x) => x.id !== tributeId)
      };
    });
  };

  const canRevokeHosting = (plan: MemorialRow["hosting_plan"]) =>
    plan === "premium" || plan === "lifetime";

  const grantSelection = (m: MemorialRow) => grantPlanById[m.id] ?? "";
  const awardSelection = (m: MemorialRow) => (awardItemById[m.id] ?? "").trim();
  const canGrantPlan = (m: MemorialRow) =>
    grantSelection(m) === "premium" || grantSelection(m) === "lifetime";
  const canAwardTribute = (m: MemorialRow) => awardSelection(m).length > 0;

  return (
    <div className="space-y-4">
      <form
        onSubmit={onSearch}
        className="flex flex-wrap items-end gap-2"
      >
        <div>
          <label className="mb-1 block text-xs font-medium text-slate-600">
            Search name, slug, or owner email
          </label>
          <input
            key={initialQuery.length ? initialQuery : "__q_empty__"}
            name="q"
            type="search"
            defaultValue={initialQuery}
            placeholder="e.g. Smith, slug, or email"
            className="w-full min-w-[200px] rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900 sm:w-72"
          />
        </div>
        <button
          type="submit"
          disabled={isPending}
          className="rounded-lg bg-slate-900 px-4 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
        >
          Search
        </button>
        {initialQuery && (
          <Link
            href="/admin/memorials"
            className="text-sm text-amber-800 underline"
          >
            Clear
          </Link>
        )}
      </form>

      <p className="text-sm text-slate-600">
        <span className="font-medium text-slate-800">{total}</span> memorial(s)
        {totalPages > 1 && (
          <>
            {" "}
            · page {page} of {totalPages}
          </>
        )}
      </p>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}

      {memorials.length === 0 ? (
        <p className="rounded-xl border border-slate-200 bg-white p-6 text-sm text-slate-600">
          No memorials match your search.
        </p>
      ) : (
        <ul className="space-y-2">
          {memorials.map((m) => {
            const manualTributes = tributesByMemorialId[m.id] ?? [];
            return (
            <li
              key={m.id}
              className="rounded-xl border border-slate-200 bg-white p-4 shadow-sm"
            >
              <div className="min-w-0">
                <Link
                  href={`/memorials/${m.slug}`}
                  className="font-medium text-amber-800 hover:underline"
                  target="_blank"
                  rel="noreferrer"
                >
                  {m.full_name}
                </Link>
                <p className="mt-0.5 text-xs text-slate-500">
                  /{m.slug} · {m.visibility}
                  {m.is_draft ? " · draft" : ""} ·{" "}
                  {new Date(m.created_at).toLocaleDateString()}
                </p>
                <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                  <span>
                    Hosting: {m.hosting_plan ?? "basic"}
                    {m.plan_expires_at
                      ? ` · expires ${new Date(m.plan_expires_at).toLocaleDateString()}`
                      : ""}
                  </span>
                  {canRevokeHosting(m.hosting_plan) && (
                    <button
                      type="button"
                      onClick={() => void onRevokePlan(m)}
                      disabled={revokingPlanId === m.id}
                      className="rounded border border-slate-300 bg-slate-50 px-2 py-0.5 text-[11px] font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-50"
                    >
                      {revokingPlanId === m.id ? "Revoking…" : "Revoke Plan"}
                    </button>
                  )}
                </div>

                {manualTributes.length > 0 && (
                  <div className="mt-2 rounded-md border border-slate-100 bg-slate-50/80 p-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-600">
                      Admin-awarded tributes
                    </p>
                    <ul className="mt-1.5 space-y-1.5">
                      {manualTributes.map((t) => (
                        <li
                          key={t.id}
                          className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-700"
                        >
                          <span className="min-w-0">
                            <span className="font-medium text-slate-800">
                              {t.store_item_name ?? "Store item"}
                            </span>
                            {t.highlight_until && (
                              <span className="text-slate-500">
                                {" "}
                                · highlight until{" "}
                                {new Date(t.highlight_until).toLocaleDateString()}
                              </span>
                            )}
                          </span>
                          <button
                            type="button"
                            onClick={() => void onRemoveTribute(t.id, m.id)}
                            disabled={removingTributeId === t.id}
                            className="shrink-0 rounded border border-red-200 bg-red-50 px-2 py-0.5 text-[11px] font-semibold text-red-800 hover:bg-red-100 disabled:opacity-50"
                          >
                            {removingTributeId === t.id ? "Removing…" : "Remove"}
                          </button>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <Link
                  href={`/memorials/${m.slug}/edit`}
                  className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100"
                >
                  Edit
                </Link>
                <button
                  type="button"
                  disabled={pendingId === m.id}
                  onClick={() => void onDelete(m.id, m.full_name)}
                  className="rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-800 hover:bg-red-100 disabled:opacity-50"
                >
                  {pendingId === m.id ? "Deleting…" : "Delete memorial"}
                </button>
              </div>

              <div className="mt-4 rounded-lg border border-red-200/90 bg-red-50/50 p-3">
                <p className="text-xs font-semibold uppercase tracking-wide text-red-700">
                  Admin Actions (Bypass Payment)
                </p>

                {actionSuccessByMemorialId[m.id] && (
                  <p
                    className="mt-2 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-900"
                    role="status"
                  >
                    {actionSuccessByMemorialId[m.id]}
                  </p>
                )}

                <div className="mt-2 grid gap-3 lg:grid-cols-2">
                  <div className="rounded-md border border-red-100 bg-white p-3">
                    <p className="text-xs font-semibold text-slate-800">Grant Hosting Plan</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <select
                        value={grantPlanById[m.id] ?? ""}
                        onChange={(e) => {
                          const v = e.target.value;
                          setGrantPlanById((prev) => ({
                            ...prev,
                            [m.id]:
                              v === ""
                                ? ""
                                : v === "lifetime"
                                  ? "lifetime"
                                  : "premium"
                          }));
                        }}
                        disabled={grantingPlanId === m.id}
                        className="rounded-md border border-slate-200 px-2 py-1.5 text-xs disabled:opacity-60"
                      >
                        <option value="">Select a plan…</option>
                        <option value="premium">Premium (30 days)</option>
                        <option value="lifetime">Lifetime (2099)</option>
                      </select>
                      <button
                        type="button"
                        onClick={() => void onGrantPlan(m)}
                        disabled={
                          grantingPlanId === m.id ||
                          !canGrantPlan(m)
                        }
                        className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        {grantingPlanId === m.id ? "Granting…" : "Grant"}
                      </button>
                    </div>
                  </div>

                  <div className="rounded-md border border-red-100 bg-white p-3">
                    <p className="text-xs font-semibold text-slate-800">Award Virtual Tribute</p>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <select
                        value={awardItemById[m.id] ?? ""}
                        onChange={(e) =>
                          setAwardItemById((prev) => ({
                            ...prev,
                            [m.id]: e.target.value
                          }))
                        }
                        disabled={awardingId === m.id}
                        className="min-w-[180px] rounded-md border border-slate-200 px-2 py-1.5 text-xs disabled:opacity-60"
                      >
                        <option value="">Select a store item…</option>
                        {storeItems.map((s) => (
                          <option key={s.id} value={s.id}>
                            {s.name ?? "Untitled item"}
                            {s.is_premium ? " · Premium" : ""}
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() => void onAwardTribute(m)}
                        disabled={
                          awardingId === m.id ||
                          !canAwardTribute(m)
                        }
                        className="rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50"
                      >
                        {awardingId === m.id ? "Awarding…" : "Award"}
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            </li>
            );
          })}
        </ul>
      )}

      {totalPages > 1 && (
        <div className="flex flex-wrap gap-2 pt-2">
          {page > 1 && (
            <Link
              href={`/admin/memorials${buildQs(initialQuery, page - 1)}`}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
            >
              Previous
            </Link>
          )}
          {page < totalPages && (
            <Link
              href={`/admin/memorials${buildQs(initialQuery, page + 1)}`}
              className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50"
            >
              Next
            </Link>
          )}
        </div>
      )}
    </div>
  );
}
