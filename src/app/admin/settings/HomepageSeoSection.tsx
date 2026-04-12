"use client";

import { useState } from "react";
import { saveHomepageSeoAction } from "./actions";
import {
  HOMEPAGE_SEO_MAX_DESCRIPTION,
  HOMEPAGE_SEO_MAX_TITLE,
  DEFAULT_HOME_METADATA
} from "@/lib/homepageSeo";

type Props = {
  initialTitle: string;
  initialDescription: string;
};

export default function HomepageSeoSection({
  initialTitle,
  initialDescription
}: Props) {
  const [title, setTitle] = useState(initialTitle);
  const [description, setDescription] = useState(initialDescription);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const onSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    setError(null);
    const res = await saveHomepageSeoAction({
      title: title.slice(0, HOMEPAGE_SEO_MAX_TITLE),
      description: description.slice(0, HOMEPAGE_SEO_MAX_DESCRIPTION)
    });
    setSaving(false);
    if (!res.ok) {
      setError(res.error ?? "Save failed.");
      return;
    }
    setMessage("Homepage SEO saved.");
  };

  return (
    <section className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-lg font-semibold text-slate-900">Homepage SEO</h2>
      <p className="mt-1 text-sm text-slate-600">
        Overrides the default site title and meta description on the landing page (
        <code className="rounded bg-slate-100 px-1 text-xs">/</code>
        ). Leave blank to use defaults: &ldquo;{DEFAULT_HOME_METADATA.title}&rdquo; /{" "}
        {DEFAULT_HOME_METADATA.description}
      </p>

      <form onSubmit={onSubmit} className="mt-4 space-y-4">
        {error && (
          <p className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
            {error}
          </p>
        )}
        {message && (
          <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-900">
            {message}
          </p>
        )}

        <div>
          <label
            htmlFor="homepage-seo-title"
            className="mb-1 block text-sm font-medium text-slate-700"
          >
            Meta title
          </label>
          <input
            id="homepage-seo-title"
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value.slice(0, HOMEPAGE_SEO_MAX_TITLE))}
            maxLength={HOMEPAGE_SEO_MAX_TITLE}
            className="w-full max-w-xl rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
            placeholder={DEFAULT_HOME_METADATA.title}
            autoComplete="off"
          />
          <p className="mt-1 text-xs text-slate-500">
            Max {HOMEPAGE_SEO_MAX_TITLE} characters · {title.length} / {HOMEPAGE_SEO_MAX_TITLE}
          </p>
        </div>

        <div>
          <label
            htmlFor="homepage-seo-description"
            className="mb-1 block text-sm font-medium text-slate-700"
          >
            Meta description
          </label>
          <textarea
            id="homepage-seo-description"
            value={description}
            onChange={(e) =>
              setDescription(e.target.value.slice(0, HOMEPAGE_SEO_MAX_DESCRIPTION))
            }
            maxLength={HOMEPAGE_SEO_MAX_DESCRIPTION}
            rows={4}
            className="w-full max-w-2xl rounded-lg border border-slate-200 px-3 py-2 text-sm text-slate-900"
            placeholder={DEFAULT_HOME_METADATA.description}
          />
          <p className="mt-1 text-xs text-slate-500">
            Max {HOMEPAGE_SEO_MAX_DESCRIPTION} characters · {description.length} /{" "}
            {HOMEPAGE_SEO_MAX_DESCRIPTION}
          </p>
        </div>

        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-amber-700 disabled:opacity-60"
        >
          {saving ? "Saving…" : "Save homepage SEO"}
        </button>
      </form>
    </section>
  );
}
