"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import MemorialForm, {
  type MemorialFormData
} from "@/components/memorial/MemorialForm";
import { updateMemorialAction } from "./actions";
import { approveGuestbookCommentAction } from "./guestbookActions";
import { deleteTributeAction } from "@/app/memorials/[slug]/tributes/actions";
import {
  formatMemorialDisplayName,
  formatMemorialSlugForUi
} from "@/lib/memorialPlanSelection";

export type PendingGuestbookItem = {
  id: string;
  message: string | null;
  created_at: string;
  guest_name: string | null;
  purchaser_id: string | null;
  purchaser_display_name: string | null;
};

function pendingCommentAuthorLabel(p: PendingGuestbookItem): string {
  if (!p.purchaser_id) {
    return p.guest_name?.trim() || "Anonymous";
  }
  return p.purchaser_display_name?.trim() || "Anonymous";
}

function formatPendingDate(iso: string): string {
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  return d.toLocaleDateString(undefined, {
    year: "numeric",
    month: "short",
    day: "numeric"
  });
}

type EditMemorialClientProps = {
  memorial: {
    id: string;
    slug: string;
    type: "human" | "pet";
    full_name: string;
    date_of_birth: string | null;
    date_of_death: string | null;
    city: string | null;
    state: string | null;
    visibility: "public" | "unlisted" | "password_protected";
    is_draft: boolean;
    story: string | null;
    cover_image_url: string | null;
    gallery_image_urls?: string[] | null;
    tags?: string[] | null;
    ads_free?: boolean | null;
    hosting_plan?: string | null;
    plan_expires_at?: string | null;
  };
  /** Only the memorial owner sees pending guestbook moderation (not admins editing as non-owner). */
  isMemorialOwner: boolean;
  pendingGuestbookComments: PendingGuestbookItem[];
};

export default function EditMemorialClient({
  memorial,
  isMemorialOwner,
  pendingGuestbookComments
}: EditMemorialClientProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);
  const [guestbookActionId, setGuestbookActionId] = useState<string | null>(null);
  const [guestbookError, setGuestbookError] = useState<string | null>(null);

  async function handleSubmit(data: MemorialFormData) {
    setIsLoading(true);
    setServerError(null);

    const result = await updateMemorialAction({
      id: memorial.id,
      type: data.type,
      fullName: data.fullName,
      slug: data.slug,
      dateOfBirth: data.dateOfBirth,
      dateOfDeath: data.dateOfDeath,
      city: data.city,
      state: data.state,
      visibility: data.visibility,
      password: data.password,
      status: data.status,
      story: data.story ?? null,
      coverImageUrl: data.coverImageUrl ?? null,
      galleryImageUrls: data.galleryImageUrls ?? [],
      tags: data.tags ?? [],
      adsFree: data.adsFree === true
    });

    setIsLoading(false);

    if (!result.ok) {
      setServerError(result.error ?? null);
      throw new Error(result.error || "Failed to update memorial");
    }

    const pathSlug = (data.slug ?? "").trim().toLowerCase() || "memorial";
    router.push(`/memorials/${pathSlug}`);
  }

  async function handleApproveGuestbook(id: string) {
    setGuestbookError(null);
    setGuestbookActionId(id);
    const result = await approveGuestbookCommentAction(id);
    setGuestbookActionId(null);
    if (!result.ok) {
      setGuestbookError(result.error ?? "Could not approve comment.");
      return;
    }
    router.refresh();
  }

  async function handleDeleteGuestbook(id: string) {
    if (
      typeof window !== "undefined" &&
      !window.confirm("Are you sure you want to delete this comment?")
    ) {
      return;
    }

    setGuestbookError(null);
    setGuestbookActionId(id);
    const result = await deleteTributeAction({ id });
    setGuestbookActionId(null);
    if (!result.ok) {
      setGuestbookError(result.error ?? "Could not delete comment.");
      return;
    }
    router.refresh();
  }

  return (
    <div className="space-y-8">
      {isMemorialOwner && pendingGuestbookComments.length > 0 && (
        <section
          className="rounded-2xl border border-amber-200/90 bg-amber-50/60 p-5 shadow-sm"
          aria-label="Pending guestbook comments"
        >
          <h2 className="font-serif text-lg font-semibold text-slate-900">
            Pending comments
          </h2>
          <p className="mt-1 text-sm text-slate-600">
            Approve guestbook messages before they appear on the public memorial page.
          </p>
          {guestbookError && (
            <p className="mt-3 text-sm text-red-600" role="alert">
              {guestbookError}
            </p>
          )}
          <ul className="mt-4 space-y-4">
            {pendingGuestbookComments.map((p) => (
              <li
                key={p.id}
                className="rounded-xl border border-amber-200/80 bg-white/90 p-4 shadow-sm"
              >
                <p className="text-xs font-medium uppercase tracking-wide text-slate-500">
                  {pendingCommentAuthorLabel(p)}
                  {formatPendingDate(p.created_at) ? (
                    <span className="font-normal normal-case text-slate-400">
                      {" "}
                      · {formatPendingDate(p.created_at)}
                    </span>
                  ) : null}
                </p>
                {p.message?.trim() ? (
                  <p className="mt-2 text-sm text-slate-800">{p.message.trim()}</p>
                ) : (
                  <p className="mt-2 text-sm italic text-slate-500">(No message)</p>
                )}
                <div className="mt-3 flex flex-wrap gap-2">
                  <button
                    type="button"
                    disabled={guestbookActionId !== null}
                    onClick={() => void handleApproveGuestbook(p.id)}
                    className="rounded-lg bg-amber-700 px-3 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-amber-600 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {guestbookActionId === p.id ? "Working…" : "Approve"}
                  </button>
                  <button
                    type="button"
                    disabled={guestbookActionId !== null}
                    onClick={() => void handleDeleteGuestbook(p.id)}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-red-700 shadow-sm transition hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {guestbookActionId === p.id ? "Working…" : "Delete"}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}

      <MemorialForm
        mode="edit"
        initialData={memorial}
        onSubmit={handleSubmit}
        isLoading={isLoading}
        serverBanner={serverError}
        shellSubtitle={`${formatMemorialDisplayName(memorial.full_name)} · /memorials/${formatMemorialSlugForUi(memorial.slug ?? "") || "memorial"}`}
      />
    </div>
  );
}

