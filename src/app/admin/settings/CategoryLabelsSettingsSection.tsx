"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { saveMemorialCategoryLabelsAction } from "./actions";
import type { MemorialCategoryLabels } from "@/lib/memorialTypeLabels";

type Props = {
  initial: MemorialCategoryLabels;
};

export default function CategoryLabelsSettingsSection({ initial }: Props) {
  const router = useRouter();
  const [humanPlural, setHumanPlural] = useState(initial.humanPlural);
  const [petPlural, setPetPlural] = useState(initial.petPlural);
  const [humanSingular, setHumanSingular] = useState(initial.humanSingular);
  const [petSingular, setPetSingular] = useState(initial.petSingular);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const handleSave = async () => {
    setError(null);
    setMessage(null);
    setSaving(true);
    const res = await saveMemorialCategoryLabelsAction({
      humanPlural,
      petPlural,
      humanSingular,
      petSingular
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error ?? "Save failed");
      return;
    }
    setMessage("Category labels saved.");
    router.refresh();
  };

  return (
    <div className="rounded-xl border border-amber-200/90 bg-amber-50/40 p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">Memorial category labels</h2>
      <p className="mt-1 text-sm text-slate-600">
        These names appear across the site (directory tabs, memorial type toggles, cards, dashboard).
        Database values remain <code className="rounded bg-white/80 px-1 text-xs">human</code> /{" "}
        <code className="rounded bg-white/80 px-1 text-xs">pet</code>; only display text changes.
      </p>

      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            Human category — plural
          </label>
          <input
            value={humanPlural}
            onChange={(e) => setHumanPlural(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            placeholder="e.g. Life Tributes"
            autoComplete="off"
          />
          <p className="mt-1 text-xs text-slate-500">Directory &amp; navigation (tab titles)</p>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            Pet category — plural
          </label>
          <input
            value={petPlural}
            onChange={(e) => setPetPlural(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            placeholder="e.g. Pet Tributes"
            autoComplete="off"
          />
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            Human category — singular
          </label>
          <input
            value={humanSingular}
            onChange={(e) => setHumanSingular(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            placeholder="e.g. Life Tribute"
            autoComplete="off"
          />
          <p className="mt-1 text-xs text-slate-500">Create/edit form &amp; badges</p>
        </div>
        <div>
          <label className="mb-1 block text-sm font-medium text-slate-700">
            Pet category — singular
          </label>
          <input
            value={petSingular}
            onChange={(e) => setPetSingular(e.target.value)}
            className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
            placeholder="e.g. Pet Tribute"
            autoComplete="off"
          />
        </div>
      </div>

      {error && (
        <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
          {error}
        </p>
      )}
      {message && (
        <p className="mt-3 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
          {message}
        </p>
      )}

      <button
        type="button"
        onClick={handleSave}
        disabled={saving}
        className="mt-4 rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-amber-700 disabled:opacity-60"
      >
        {saving ? "Saving…" : "Save category labels"}
      </button>
    </div>
  );
}
