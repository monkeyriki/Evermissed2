"use client";

import { Info } from "lucide-react";
import { useMemo, useState } from "react";
import {
  createAdSlotAction,
  setAdsEnabledAction,
  updateAdSlotAction
} from "./actions";
import {
  AD_SLOT_CUSTOM_SENTINEL,
  AD_SLOT_PREDEFINED,
  adSlotLabelForKey
} from "@/lib/adSlotPositions";

export type AdSlotRow = {
  id: string;
  slot_key: string;
  adsense_code: string | null;
  is_active: boolean;
  description: string | null;
};

type Props = {
  initialSlots: AdSlotRow[];
  adsEnabledInitial: boolean;
};

export default function AdsAdminClient({
  initialSlots,
  adsEnabledInitial
}: Props) {
  const [slots, setSlots] = useState<AdSlotRow[]>(initialSlots);
  const [adsEnabled, setAdsEnabled] = useState(adsEnabledInitial);
  const [toggling, setToggling] = useState(false);
  const [savingId, setSavingId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [positionSelect, setPositionSelect] = useState<string>("");
  const [customKeyInput, setCustomKeyInput] = useState("");
  const [newDesc, setNewDesc] = useState("");
  const [creating, setCreating] = useState(false);

  const usedKeys = useMemo(() => new Set(slots.map((s) => s.slot_key)), [slots]);

  const [draftById, setDraftById] = useState<
    Record<string, { code: string; active: boolean; desc: string }>
  >(() => {
    const d: Record<string, { code: string; active: boolean; desc: string }> = {};
    for (const s of initialSlots) {
      d[s.id] = {
        code: s.adsense_code ?? "",
        active: s.is_active,
        desc: s.description ?? ""
      };
    }
    return d;
  });

  const handleToggleGlobal = async () => {
    setError(null);
    setToggling(true);
    const next = !adsEnabled;
    const res = await setAdsEnabledAction(next);
    setToggling(false);
    if (!res.ok) {
      setError(res.error ?? "Failed to update ads setting");
      return;
    }
    setAdsEnabled(next);
  };

  const handleSaveSlot = async (row: AdSlotRow) => {
    const d = draftById[row.id];
    if (!d) return;
    setError(null);
    setSavingId(row.id);
    const res = await updateAdSlotAction({
      id: row.id,
      adsense_code: d.code,
      is_active: d.active,
      description: d.desc || null
    });
    setSavingId(null);
    if (!res.ok) {
      setError(res.error ?? "Save failed");
      return;
    }
    setSlots((prev) =>
      prev.map((s) =>
        s.id === row.id
          ? {
              ...s,
              adsense_code: d.code.trim() || null,
              is_active: d.active,
              description: d.desc.trim() || null
            }
          : s
      )
    );
  };

  const handleCreate = async () => {
    setError(null);
    let resolvedKey = "";
    if (positionSelect === AD_SLOT_CUSTOM_SENTINEL) {
      resolvedKey = customKeyInput.trim();
    } else if (positionSelect) {
      resolvedKey = positionSelect;
    }
    if (!resolvedKey) {
      setError("Select a position or enter a custom slot key.");
      return;
    }
    setCreating(true);
    const res = await createAdSlotAction({
      slot_key: resolvedKey,
      description: newDesc || undefined
    });
    setCreating(false);
    if (!res.ok) {
      setError(res.error ?? "Create failed");
      return;
    }
    window.location.reload();
  };

  const canSubmitCreate =
    positionSelect === AD_SLOT_CUSTOM_SENTINEL
      ? customKeyInput.trim().length > 0
      : positionSelect.length > 0;

  return (
    <div className="space-y-8">
      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
          {error}
        </p>
      )}

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Global ads</h2>
        <p className="mt-1 text-sm text-slate-600">
          When off, no memorial pages show ads (even if slots have code). Uses{" "}
          <code className="rounded bg-slate-100 px-1 text-xs">platform_settings.ads_enabled</code>
          .
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleToggleGlobal}
            disabled={toggling}
            className={`rounded-lg px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors disabled:opacity-60 ${
              adsEnabled ? "bg-red-600 hover:bg-red-700" : "bg-emerald-600 hover:bg-emerald-700"
            }`}
          >
            {toggling ? "Saving…" : adsEnabled ? "Turn ads off" : "Turn ads on"}
          </button>
          <span className="text-sm text-slate-600">
            Status:{" "}
            <strong className={adsEnabled ? "text-emerald-700" : "text-slate-500"}>
              {adsEnabled ? "On" : "Off"}
            </strong>
          </span>
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Fixed slots</h2>
        <p className="mt-1 text-sm text-slate-600">
          Paste the full AdSense (or similar) snippet for each slot. Memorial pages use{" "}
          <code className="rounded bg-slate-100 px-1 text-xs">memorial_top</code> and{" "}
          <code className="rounded bg-slate-100 px-1 text-xs">memorial_bottom</code>.
        </p>

        <div className="mt-6 space-y-8">
          {slots.map((row) => {
            const d = draftById[row.id] ?? {
              code: row.adsense_code ?? "",
              active: row.is_active,
              desc: row.description ?? ""
            };
            return (
              <div
                key={row.id}
                className="border-b border-slate-100 pb-6 last:border-0 last:pb-0"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h3 className="text-sm font-semibold text-slate-800">
                      {adSlotLabelForKey(row.slot_key)}
                    </h3>
                    <p className="mt-0.5 font-mono text-xs text-slate-500">{row.slot_key}</p>
                  </div>
                  <label className="flex items-center gap-2 text-sm text-slate-700">
                    <input
                      type="checkbox"
                      checked={d.active}
                      onChange={(e) =>
                        setDraftById((prev) => ({
                          ...prev,
                          [row.id]: { ...d, active: e.target.checked }
                        }))
                      }
                    />
                    Active
                  </label>
                </div>
                <div className="mt-2">
                  <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">
                    Description
                  </label>
                  <input
                    value={d.desc}
                    onChange={(e) =>
                      setDraftById((prev) => ({
                        ...prev,
                        [row.id]: { ...d, desc: e.target.value }
                      }))
                    }
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                    placeholder="Internal note"
                  />
                </div>
                <div className="mt-3">
                  <label className="mb-1 block text-xs font-medium uppercase tracking-wide text-slate-500">
                    Embed code (HTML + scripts)
                  </label>
                  <textarea
                    value={d.code}
                    onChange={(e) =>
                      setDraftById((prev) => ({
                        ...prev,
                        [row.id]: { ...d, code: e.target.value }
                      }))
                    }
                    rows={8}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-xs"
                    placeholder="Paste AdSense unit code…"
                    spellCheck={false}
                  />
                </div>
                <button
                  type="button"
                  onClick={() => handleSaveSlot(row)}
                  disabled={savingId === row.id}
                  className="mt-3 rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white hover:bg-amber-700 disabled:opacity-60"
                >
                  {savingId === row.id ? "Saving…" : "Save slot"}
                </button>
              </div>
            );
          })}
        </div>
      </section>

      <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-lg font-semibold text-slate-900">Add slot</h2>
        <p
          className="mt-1 text-sm text-slate-600"
          title="Predefined slots are integrated into the site layout."
        >
          Pick a built-in position below whenever possible — those slots are already wired into the
          layout. Use &quot;Other / Custom&quot; only when a developer has added a matching slot key
          in the codebase.
        </p>
        <div className="mt-4 grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium text-slate-700">
              Ad position
            </label>
            <select
              value={positionSelect}
              onChange={(e) => setPositionSelect(e.target.value)}
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900"
            >
              <option value="">— Choose a predefined position —</option>
              {AD_SLOT_PREDEFINED.map((p) => (
                <option
                  key={p.key}
                  value={p.key}
                  disabled={usedKeys.has(p.key)}
                >
                  {p.label}
                  {usedKeys.has(p.key) ? " (already added)" : ""}
                </option>
              ))}
              <option value={AD_SLOT_CUSTOM_SENTINEL}>
                Other / custom key (developers only — requires frontend code)
              </option>
            </select>
            <p className="mt-1.5 text-xs text-slate-500">
              Predefined keys: memorial sidebar (memorial page), above/below memorial content,
              directory sidebar (memorial listings).
            </p>
          </div>
          {positionSelect === AD_SLOT_CUSTOM_SENTINEL ? (
            <div className="sm:col-span-2">
              <label className="mb-1 block text-sm font-medium text-slate-700">
                Custom slot key
              </label>
              <input
                value={customKeyInput}
                onChange={(e) => setCustomKeyInput(e.target.value)}
                className="w-full rounded-lg border border-slate-200 px-3 py-2 font-mono text-sm"
                placeholder="e.g. memorial_sidebar (must match the key used in frontend code)"
                autoComplete="off"
              />
            </div>
          ) : null}
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-medium text-slate-700">Description</label>
            <input
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
              placeholder="Optional internal note (e.g. which AdSense unit)"
            />
          </div>
        </div>
        <button
          type="button"
          onClick={handleCreate}
          disabled={creating || !canSubmitCreate}
          className="mt-4 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-800 hover:bg-slate-50 disabled:opacity-50"
        >
          {creating ? "Creating…" : "Create slot"}
        </button>
        <p className="mt-3 flex gap-2 text-xs leading-relaxed text-slate-600">
          <Info
            className="mt-0.5 h-4 w-4 shrink-0 text-slate-500"
            aria-hidden
          />
          <span>
            <strong className="font-medium text-slate-700">Note:</strong> Creating a slot with a
            custom key only stores the slot in the database. The ad will not appear until the same{" "}
            <code className="rounded bg-slate-100 px-1 font-mono text-[11px]">slot_key</code> is
            rendered in the app (developer change). Prefer the predefined positions above when
            possible.
          </span>
        </p>
      </section>
    </div>
  );
}
