"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  MapPin,
  Facebook,
  Instagram,
  Twitter,
  Mail,
  MessageCircle,
  Link2,
  Flag,
  X,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import {
  approveTributeAction,
  createTributeAction,
  deleteTributeAction
} from "@/app/memorials/[slug]/tributes/actions";
import { generateQRAction } from "@/app/memorials/[slug]/qr/actions";
import { MemorialStoryContent } from "@/components/memorial/MemorialStoryContent";
import { AdSenseSlot } from "@/components/ads/AdSenseSlot";
import { ReportContentModal } from "@/components/memorial/ReportContentModal";
import { useMemorialCategoryLabels } from "@/components/MemorialCategoryLabelsProvider";
import { SafeCoverImage } from "@/components/memorial/SafeCoverImage";
import type { MemorialAdsForClient } from "@/lib/memorialAds";
import { resolveMemorialCardCoverUrl } from "@/lib/memorialCardCover";
import {
  memorialCategorySingular,
  type MemorialDbType
} from "@/lib/memorialTypeLabels";
import { isLifetimeBonusTributeOrderId } from "@/lib/lifetimeBonusTribute";
import { formatMemorialDisplayName } from "@/lib/memorialPlanSelection";

type MemorialType = MemorialDbType;

type TributeItem = {
  id: string;
  message: string | null;
  created_at: string;
  purchaser_id: string | null;
  guest_name: string | null;
  is_approved: boolean;
  store_item_id: string | null;
  highlight_until: string | null;
  /** Set for paid tributes; admin grants use `admin_grant:…`. */
  order_id?: string | null;
  /** From `profiles.display_name` when `purchaser_id` is set (server-resolved). */
  purchaser_display_name?: string | null;
};

type StoreItem = {
  id: string;
  name: string | null;
  category: string | null;
  price_cents: number | null;
  currency: string | null;
  image_url: string | null;
  is_premium: boolean | null;
  /** Days of top spotlight when premium (from store_items). */
  highlight_duration_days?: number | null;
};

export type SingleMemorialProps = {
  memorial: {
    id: string;
    slug: string;
    type: MemorialType;
    full_name: string;
    date_of_birth: string | null;
    date_of_death: string | null;
    city: string | null;
    /** Normalized tag slugs (directory search); optional on older rows */
    tags?: string[] | null;
    visibility: string;
    is_draft: boolean;
    // Optional fields – may or may not exist in DB
    story?: string | null;
    cover_image_url?: string | null;
    /** When true, memorial page does not show platform ads */
    ads_free?: boolean | null;
  };
  isOwner: boolean;
  isAdmin: boolean;
  isAuthenticated: boolean;
  tributes: TributeItem[];
  storeItems: StoreItem[];
  galleryMedia?: { id: string; image_url: string }[];
  memorialAds?: MemorialAdsForClient;
};

function formatYear(date?: string | null): string | null {
  if (!date || typeof date !== "string") return null;
  const s = date.trim();
  const match = s.match(/^(\d{4})-/);
  if (match) {
    const y = parseInt(match[1], 10);
    if (y >= 1000 && y <= 3000) return String(y);
    return null;
  }
  const d = new Date(s);
  if (Number.isNaN(d.getTime())) return null;
  const y = d.getFullYear();
  if (y < 1000 || y > 3000) return null;
  return String(y);
}

function formatYearRange(
  dateOfBirth: string | null,
  dateOfDeath: string | null
): string {
  const yBirth = formatYear(dateOfBirth);
  const yDeath = formatYear(dateOfDeath);

  if (yBirth && yDeath) return `${yBirth} – ${yDeath}`;
  if (yBirth && !yDeath) return `${yBirth} – present`;
  if (!yBirth && yDeath) return `— – ${yDeath}`;
  return "—";
}

/**
 * True only when memorial story/bio should render: non-empty raw string and visible text
 * after stripping tags (so empty TipTap HTML like `<p><br></p>` does not show a blank box).
 */
function hasMemorialBioContent(description: string | null | undefined): boolean {
  if (description == null || typeof description !== "string") return false;
  if (description.trim() === "") return false;
  const plain = description
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/\s+/g, " ")
    .trim();
  return plain.length > 0;
}

/** Slightly smaller title for long store item names so the card stays balanced. */
function storeItemTitleClass(name: string): string {
  const n = name.trim().length;
  if (n > 52) return "text-sm leading-snug";
  if (n > 34) return "text-sm leading-snug";
  return "text-base leading-snug";
}

function formatVisibility(value: string | null | undefined): string {
  const v = (value ?? "").trim();
  switch (v) {
    case "public":
      return "Public";
    case "unlisted":
      return "Unlisted";
    case "password_protected":
      return "Password Protected";
    default:
      return v || "—";
  }
}

export function SingleMemorialClient({
  memorial,
  isOwner,
  isAdmin,
  isAuthenticated,
  tributes: initialTributes,
  storeItems,
  galleryMedia = [],
  memorialAds = { show: false }
}: SingleMemorialProps) {
  const [shareUrl, setShareUrl] = useState("");
  const [shareToast, setShareToast] = useState<string | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [qrLoading, setQrLoading] = useState(false);
  const [qrError, setQrError] = useState<string | null>(null);
  const [showQr, setShowQr] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [showTributeShop, setShowTributeShop] = useState(false);
  const [tributeMessage, setTributeMessage] = useState("");
  const [tributeGuestName, setTributeGuestName] = useState("");
  const [tributeError, setTributeError] = useState<string | null>(null);
  /** Shown after posting on someone else's memorial (pending moderation). */
  const [guestPendingApprovalMessage, setGuestPendingApprovalMessage] = useState<
    string | null
  >(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [tributes, setTributes] = useState<TributeItem[]>(initialTributes ?? []);
  const [approveLoadingId, setApproveLoadingId] = useState<string | null>(null);
  const [checkoutLoadingItemId, setCheckoutLoadingItemId] = useState<string | null>(null);
  const [checkoutError, setCheckoutError] = useState<string | null>(null);
  const [payModalItemId, setPayModalItemId] = useState<string | null>(null);
  const [payModalNote, setPayModalNote] = useState("");
  const [reportModal, setReportModal] = useState<
    null | { scope: "memorial" } | { scope: "tribute"; tributeId: string }
  >(null);
  const [galleryLightboxIndex, setGalleryLightboxIndex] = useState<number | null>(
    null
  );
  const router = useRouter();
  const searchParams = useSearchParams();
  const categoryLabels = useMemorialCategoryLabels();

  const displayFullName = useMemo(
    () => formatMemorialDisplayName(memorial.full_name),
    [memorial.full_name]
  );
  const memorialTitle =
    displayFullName === "Untitled memorial" ? "Memorial" : displayFullName;

  useEffect(() => {
    if (typeof window !== "undefined") {
      // Always share/copy the canonical memorial URL (works for public + unlisted).
      const s = (memorial.slug ?? "").trim();
      setShareUrl(`${window.location.origin}/memorials/${s || "memorial"}`);
    }
  }, [memorial.slug]);

  useEffect(() => {
    if (!shareToast) return;
    const t = setTimeout(() => setShareToast(null), 3500);
    return () => clearTimeout(t);
  }, [shareToast]);

  useEffect(() => {
    if (!payModalItemId) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      if (checkoutLoadingItemId) return;
      setPayModalItemId(null);
      setPayModalNote("");
      setCheckoutError(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [payModalItemId, checkoutLoadingItemId]);

  useEffect(() => {
    if (galleryLightboxIndex === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setGalleryLightboxIndex(null);
        return;
      }
      if (galleryMedia.length <= 1) return;
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        setGalleryLightboxIndex(
          (i) =>
            i === null
              ? null
              : (i - 1 + galleryMedia.length) % galleryMedia.length
        );
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        setGalleryLightboxIndex(
          (i) => (i === null ? null : (i + 1) % galleryMedia.length)
        );
      }
    };
    window.addEventListener("keydown", onKey);
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [galleryLightboxIndex, galleryMedia.length]);

  const storeItemById = useMemo(() => {
    return new Map(storeItems.map((s) => [s.id, s]));
  }, [storeItems]);

  const canModerate = isOwner || isAdmin;

  const approvedTributes = useMemo(
    () => tributes.filter((t) => t.is_approved),
    [tributes]
  );

  /** Free-text tributes awaiting approval (not paid store items). */
  const pendingFreeTributes = useMemo(
    () => tributes.filter((t) => !t.is_approved && !t.store_item_id),
    [tributes]
  );

  const sortTributesByDateDesc = (a: TributeItem, b: TributeItem) => {
    const aMs = new Date(a.created_at).getTime();
    const bMs = new Date(b.created_at).getTime();
    return bMs - aMs;
  };

  const freeTributes = useMemo(
    () => approvedTributes.filter((t) => !t.store_item_id).sort(sortTributesByDateDesc),
    [approvedTributes]
  );
  const paidTributes = useMemo(
    () => approvedTributes.filter((t) => !!t.store_item_id).sort(sortTributesByDateDesc),
    [approvedTributes]
  );
  const orderedApprovedTributes = useMemo(
    () => [...paidTributes, ...freeTributes],
    [paidTributes, freeTributes]
  );

  const activePremiumHighlight = useMemo(() => {
    const now = Date.now();
    const active = paidTributes
      .map((t) => {
        const item = t.store_item_id ? storeItemById.get(t.store_item_id) : undefined;
        if (!item?.is_premium) return null;
        if (isLifetimeBonusTributeOrderId(t.order_id)) {
          return { tribute: t, item, until: Number.POSITIVE_INFINITY };
        }
        if (!t.highlight_until) return null;
        const until = new Date(t.highlight_until).getTime();
        if (!Number.isFinite(until) || until <= now) return null;
        return { tribute: t, item, until };
      })
      .filter(Boolean) as Array<{
      tribute: TributeItem;
      item: StoreItem;
      until: number;
    }>;

    active.sort((a, b) => b.until - a.until);
    return active[0] ?? null;
  }, [paidTributes, storeItemById]);

  const handleApproveTribute = async (id: string) => {
    setApproveLoadingId(id);
    const result = await approveTributeAction(id);
    setApproveLoadingId(null);
    if (result.ok) {
      setTributes((prev) =>
        prev.map((t) => (t.id === id ? { ...t, is_approved: true } : t))
      );
    }
  };

  const tribute = searchParams.get("tribute");

  const formatMoney = (priceCents: number | null, currency: string | null) => {
    const cents = priceCents ?? 0;
    const curr = (currency ?? "usd").toUpperCase();
    const value = (cents / 100).toFixed(2);
    return `${curr} ${value}`;
  };

  const shareTitle = useMemo(
    () => `In memory of ${displayFullName === "Untitled memorial" ? "a loved one" : displayFullName}`,
    [displayFullName]
  );
  const shareLinkLabel =
    (memorial.visibility ?? "") === "unlisted"
      ? "Unlisted memorial link"
      : "Memorial link";

  const copyPageLink = async (message: string) => {
    if (!shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setShareToast(message);
    } catch {
      setShareToast("Could not copy link.");
    }
  };

  const shareIconClass =
    "inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-sm transition-colors hover:bg-slate-50 hover:text-slate-900 focus:outline-none focus:ring-2 focus:ring-amber-400 focus:ring-offset-1 disabled:pointer-events-none disabled:opacity-40";

  const formatTributeDate = (value: string) => {
    const d = new Date(value);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleDateString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric"
    });
  };

  const handleCreateTribute = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tributeMessage.trim()) {
      setTributeError("Tribute message cannot be empty.");
      return;
    }
    if (tributeMessage.length > 500) {
      setTributeError("Tribute message must be at most 500 characters.");
      return;
    }

    setIsSubmitting(true);
    setTributeError(null);

    const result = await createTributeAction({
      memorial_id: memorial.id,
      message: tributeMessage,
      guest_name: isAuthenticated ? undefined : (tributeGuestName.trim() || undefined)
    });

    setIsSubmitting(false);

    if (!result.ok) {
      setTributeError(result.error ?? "Failed to post tribute. Please try again.");
      return;
    }

    setTributeMessage("");
    setTributeGuestName("");
    setTributeError(null);

    if (result.tribute) {
      setTributes((prev) => {
        if (prev.some((t) => t.id === result.tribute!.id)) return prev;
        return [{ ...result.tribute } as TributeItem, ...prev];
      });
    }

    if (result.pending_moderation === false) {
      setGuestPendingApprovalMessage(null);
      setShowForm(false);
    } else {
      setGuestPendingApprovalMessage(
        "Your message has been submitted and is pending approval."
      );
      setShowForm(true);
    }

    router.refresh();
  };

  const tributeDisplayName = (t: TributeItem) => {
    const orderId = (t.order_id ?? "").trim().toLowerCase();
    if (orderId.startsWith("admin_grant:")) {
      return "EverMissed Team";
    }
    if (!t.purchaser_id) {
      if (t.guest_name?.trim()) return t.guest_name.trim();
      return "Anonymous";
    }
    const fromProfile = t.purchaser_display_name?.trim();
    if (fromProfile) return fromProfile;
    return "Anonymous";
  };

  const openPayTributeModal = (storeItemId: string) => {
    setCheckoutError(null);
    setPayModalItemId(storeItemId);
    setPayModalNote("");
  };

  const closePayTributeModal = () => {
    if (checkoutLoadingItemId) return;
    setPayModalItemId(null);
    setPayModalNote("");
    setCheckoutError(null);
  };

  const submitPaidTributeCheckout = async () => {
    const storeItemId = payModalItemId;
    if (!storeItemId) return;
    setCheckoutError(null);
    setCheckoutLoadingItemId(storeItemId);
    try {
      const res = await fetch("/api/stripe/checkout", {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          memorial_id: memorial.id,
          memorial_slug: (memorial.slug ?? "").trim() || "memorial",
          store_item_id: storeItemId,
          optional_message: payModalNote.trim() || undefined
        })
      });

      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.url) {
        throw new Error(data?.error ?? "Failed to start checkout.");
      }

      window.location.href = data.url as string;
    } catch (e: unknown) {
      setCheckoutLoadingItemId(null);
      setCheckoutError(
        e instanceof Error ? e.message : "Failed to start checkout."
      );
    }
  };

  const handleGetQR = async () => {
    if (qrDataUrl) {
      setShowQr(true);
      return;
    }
    setQrLoading(true);
    setQrError(null);
    const result = await generateQRAction({
      memorial_id: memorial.id,
      slug: (memorial.slug ?? "").trim() || "memorial"
    });
    setQrLoading(false);
    if (!result.ok) {
      setQrError(result.error ?? "Failed to generate QR code.");
      return;
    }
    if (result.dataUrl) {
      setQrDataUrl(result.dataUrl);
      setShowQr(true);
    }
  };

  const handleDeleteTribute = async (id: string) => {
    if (
      typeof window !== "undefined" &&
      !window.confirm("Are you sure you want to delete this comment?")
    ) {
      return;
    }

    const existing = tributes.find((t) => t.id === id);
    if (!existing) return;

    const prev = tributes;
    setTributes((current) => current.filter((t) => t.id !== id));

    const result = await deleteTributeAction({ id });
    if (!result.ok) {
      setTributes(prev);
    }
  };

  const canEdit = canModerate;
  const visibilityLabel = formatVisibility(memorial.visibility);
  const typeLabel = memorialCategorySingular(memorial.type, categoryLabels);
  const yearRange = formatYearRange(
    memorial.date_of_birth,
    memorial.date_of_death
  );
  const story = memorial.story ?? null;
  const coverSrc = resolveMemorialCardCoverUrl(
    memorial.cover_image_url,
    galleryMedia[0]?.image_url ?? null
  );

  return (
    <div className="relative min-h-screen overflow-hidden px-4 py-10">
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-amber-100/35 via-sky-50/15 to-transparent"
        aria-hidden
      />
      <div className="relative mx-auto flex w-full max-w-7xl flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
        <div className="relative mx-auto w-full max-w-4xl flex-1 space-y-8 rounded-[2rem] border border-slate-200/90 bg-white/95 p-8 shadow-xl shadow-slate-400/10 backdrop-blur">
        {/* Hero */}
        <header className="space-y-3 border-b border-slate-100 pb-6">
          <p className="text-xs font-medium uppercase tracking-[0.2em] text-slate-500">In loving memory</p>
          <div className="flex items-start justify-between gap-4">
            <div className="min-w-0">
              <h1 className="truncate font-serif text-3xl font-semibold tracking-tight text-slate-900 sm:text-4xl">
                {memorialTitle}
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm text-slate-500">
                <span className="inline-flex items-center rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-medium text-amber-700">
                  {typeLabel}
                </span>
                <span className="text-sm text-slate-700">{yearRange}</span>
                {memorial.city && (
                  <span className="inline-flex items-center gap-1 text-sm text-slate-500">
                    <MapPin className="h-4 w-4 text-slate-400" />
                    <span className="truncate">{memorial.city}</span>
                  </span>
                )}
              </div>
            </div>
            <div className="flex flex-col items-end gap-1">
              <span className="text-xs font-medium uppercase tracking-wide text-slate-400">
                {visibilityLabel}
              </span>
              {memorial.is_draft && (
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                  Draft
                </span>
              )}
            </div>
          </div>
          <div className="pt-2">
            <button
              type="button"
              onClick={() => setReportModal({ scope: "memorial" })}
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 underline-offset-2 hover:text-amber-800 hover:underline"
            >
              <Flag className="h-3.5 w-3.5" aria-hidden />
              Report this page
            </button>
          </div>
        </header>

        {/* Hero cover — full column width, cinematic aspect */}
        <section className="w-full" aria-label="Memorial photo">
          <div className="relative aspect-[4/3] w-full overflow-hidden rounded-2xl border border-slate-200/80 bg-slate-100 shadow-sm">
            <SafeCoverImage
              src={coverSrc}
              alt={`${memorialTitle} — memorial cover`}
              loading="eager"
              className="absolute inset-0 h-full w-full object-cover"
            />
          </div>
        </section>

        {/* Gallery (additional photos) */}
        {galleryMedia.length > 0 && (
          <section className="space-y-3">
            <h2 className="font-serif text-xl font-semibold text-slate-900">Gallery</h2>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
              {galleryMedia.map((item, index) => (
                <button
                  key={item.id}
                  type="button"
                  className="group relative aspect-square overflow-hidden rounded-xl border border-slate-100 bg-slate-50 text-left shadow-none ring-amber-400 transition hover:opacity-95 focus:outline-none focus-visible:ring-2"
                  onClick={() => setGalleryLightboxIndex(index)}
                  aria-label={`View gallery image ${index + 1} of ${galleryMedia.length} larger`}
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={item.image_url}
                    alt=""
                    loading="lazy"
                    decoding="async"
                    className="h-full w-full object-cover transition group-hover:scale-[1.02]"
                  />
                  <span className="pointer-events-none absolute inset-0 bg-black/0 transition group-hover:bg-black/10 group-focus-visible:bg-black/10" />
                </button>
              ))}
            </div>
          </section>
        )}

        {/* Story / About — omit section entirely when description is empty or whitespace-only */}
        {hasMemorialBioContent(story) && (
          <section>
            <h2 className="mb-3 font-serif text-xl font-semibold text-slate-900">About</h2>
            <div className="rounded-xl border border-slate-100 bg-slate-50 p-4">
              <MemorialStoryContent html={story ?? ""} />
            </div>
          </section>
        )}

        {tribute === "success" && (
          <div className="rounded-xl border border-green-200 bg-green-50 p-4 text-sm text-green-800">
            Thank you for your tribute! 🕯️
          </div>
        )}
        {tribute === "cancelled" && (
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm text-slate-600">
            Payment cancelled.
          </div>
        )}

        {activePremiumHighlight && (
          <section
            className="memorial-premium-glow rounded-2xl border border-purple-200 bg-gradient-to-br from-purple-50 to-amber-50/40 p-4"
            aria-label="Premium tribute spotlight"
          >
            <div className="flex items-start gap-4">
              <div
                className="memorial-premium-flicker flex h-12 w-12 items-center justify-center rounded-xl border border-purple-200 bg-white shadow-sm"
              >
                {activePremiumHighlight.item.image_url ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img
                    src={activePremiumHighlight.item.image_url}
                    alt={activePremiumHighlight.item.name ?? "Premium tribute"}
                    className="h-10 w-10 rounded-lg object-cover"
                  />
                ) : (
                  <span className="text-lg" aria-hidden>
                    ✨
                  </span>
                )}
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-purple-900">
                  Premium tribute — lit for the memorial
                </p>
                <p className="mt-1 text-xs text-purple-800">
                  {isLifetimeBonusTributeOrderId(
                    activePremiumHighlight.tribute.order_id
                  ) ? (
                    <>
                      Permanent spotlight · from{" "}
                      {tributeDisplayName(activePremiumHighlight.tribute)}
                    </>
                  ) : (
                    <>
                      Spotlight until{" "}
                      {formatTributeDate(
                        activePremiumHighlight.tribute.highlight_until ?? ""
                      )}{" "}
                      · from {tributeDisplayName(activePremiumHighlight.tribute)}
                    </>
                  )}
                </p>
                {activePremiumHighlight.tribute.message?.trim() && (
                  <p className="mt-2 rounded-lg border border-purple-100/80 bg-white/70 px-3 py-2 text-sm text-slate-800">
                    &ldquo;{activePremiumHighlight.tribute.message.trim()}&rdquo;
                  </p>
                )}
              </div>
            </div>
          </section>
        )}

        {/* Guestbook entries: free messages + paid virtual items */}
        <section aria-label="Guestbook">
          <div className="mb-3 flex items-center justify-between gap-3">
            <h2 className="text-lg font-semibold text-slate-800">Guestbook</h2>
            <div className="flex flex-wrap items-center gap-2">
              <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">
                {approvedTributes.length} published
              </span>
              {canModerate && pendingFreeTributes.length > 0 && (
                <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800">
                  {pendingFreeTributes.length} pending
                </span>
              )}
            </div>
          </div>

          {canModerate && pendingFreeTributes.length > 0 && (
            <div className="mb-5 space-y-3 rounded-xl border border-amber-200 bg-amber-50/80 p-4">
              <h3 className="text-sm font-semibold text-amber-900">
                Pending approval (free messages)
              </h3>
              <p className="text-xs text-amber-800/90">
                Only you and admins can see these until you approve them.
              </p>
              <div className="space-y-3">
                {pendingFreeTributes.map((t) => (
                  <div
                    key={t.id}
                    className="rounded-xl border border-amber-200 bg-white p-4 text-sm text-slate-700"
                  >
                    <p className="mb-1 text-xs font-medium text-slate-600">
                      {tributeDisplayName(t)}
                    </p>
                    {t.message?.trim() ? (
                      <p>{t.message}</p>
                    ) : null}
                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                      <span>{formatTributeDate(t.created_at)}</span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          disabled={approveLoadingId === t.id}
                          onClick={() => handleApproveTribute(t.id)}
                          className="font-medium text-amber-700 hover:underline disabled:opacity-50"
                        >
                          {approveLoadingId === t.id ? "Approving…" : "Approve"}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteTribute(t.id)}
                          className="text-red-500 hover:underline"
                        >
                          Delete
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {approvedTributes.length === 0 && pendingFreeTributes.length === 0 ? (
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600 shadow-sm">
              No guestbook entries yet. Leave a free message or purchase a virtual tribute above.
            </div>
          ) : approvedTributes.length === 0 &&
            !(canModerate && pendingFreeTributes.length > 0) ? (
            <div className="rounded-xl border border-slate-200 bg-white p-4 text-sm text-slate-600 shadow-sm">
              No published guestbook entries yet.
              {!canModerate &&
                pendingFreeTributes.length > 0 &&
                " Messages may appear after the memorial owner approves them."}
            </div>
          ) : (
            <div className="space-y-3">
              {orderedApprovedTributes.map((t) => {
                const isPaid = !!t.store_item_id;
                const item = isPaid ? storeItemById.get(t.store_item_id!) : undefined;
                const lifetimeBonus = isPaid
                  ? isLifetimeBonusTributeOrderId(t.order_id)
                  : false;
                const highlightLabel =
                  isPaid && lifetimeBonus
                    ? "Permanent spotlight (Lifetime plan)"
                    : isPaid && t.highlight_until
                      ? `Spotlight until ${formatTributeDate(t.highlight_until)}`
                      : "";
                const spotlightActive =
                  isPaid &&
                  (lifetimeBonus ||
                    (!!t.highlight_until &&
                      new Date(t.highlight_until).getTime() > Date.now()));
                const iconAnimClass =
                  item?.is_premium && spotlightActive ? "memorial-premium-flicker" : "";

                if (!isPaid) {
                  return (
                    <div
                      key={t.id}
                      className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-sm text-slate-700"
                    >
                      <p className="mb-1 text-xs font-medium text-slate-600">
                        {tributeDisplayName(t)}
                      </p>
                      {t.message?.trim() ? <p>{t.message}</p> : null}
                      <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                        <span>{formatTributeDate(t.created_at)}</span>
                        <div className="flex items-center gap-3">
                          <button
                            type="button"
                            onClick={() =>
                              setReportModal({
                                scope: "tribute",
                                tributeId: t.id
                              })
                            }
                            className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-amber-800 hover:underline"
                          >
                            <Flag className="h-3 w-3" aria-hidden />
                            Report
                          </button>
                          {canModerate && (
                            <button
                              type="button"
                              onClick={() => handleDeleteTribute(t.id)}
                              className="text-red-500 hover:underline"
                            >
                              Delete
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  );
                }

                return (
                  <div
                    key={t.id}
                    className="rounded-xl border border-purple-100 bg-purple-50 p-4 text-sm text-slate-800"
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3">
                        <div
                          className={`h-10 w-10 overflow-hidden rounded-lg border border-purple-200 bg-white flex-shrink-0 flex items-center justify-center ${iconAnimClass}`}
                        >
                          {item?.image_url ? (
                            // eslint-disable-next-line @next/next/no-img-element
                            <img
                              src={item.image_url}
                              alt={item?.name ?? "Paid tribute"}
                              className="h-full w-full object-cover"
                            />
                          ) : (
                            <span className="text-lg" aria-hidden>
                              🕯️
                            </span>
                          )}
                        </div>
                        <div className="min-w-0">
                          <p
                            className={`break-words font-semibold text-slate-900 ${storeItemTitleClass(
                              item?.name?.trim() || "Virtual tribute"
                            )}`}
                          >
                            {item?.name ?? "Virtual tribute"}
                          </p>
                          <p className="mt-1 text-xs text-slate-600">
                            {tributeDisplayName(t)}
                          </p>
                          {t.message?.trim() && (
                            <p className="mt-2 text-sm text-slate-800">
                              &ldquo;{t.message.trim()}&rdquo;
                            </p>
                          )}
                          {highlightLabel && (
                            <p className="mt-2 text-xs font-medium text-purple-700">
                              {highlightLabel}
                            </p>
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                      <span>{formatTributeDate(t.created_at)}</span>
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            setReportModal({
                              scope: "tribute",
                              tributeId: t.id
                            })
                          }
                          className="inline-flex items-center gap-1 font-medium text-slate-500 hover:text-amber-800 hover:underline"
                        >
                          <Flag className="h-3 w-3" aria-hidden />
                          Report
                        </button>
                        {canModerate && (
                          <button
                            type="button"
                            onClick={() => handleDeleteTribute(t.id)}
                            className="text-red-500 hover:underline"
                          >
                            Delete
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          <div className="mt-4">
            <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => {
                setShowForm((v) => {
                  if (!v) setGuestPendingApprovalMessage(null);
                  return !v;
                });
              }}
              className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
            >
              {showForm ? "Cancel" : "Write a free message"}
            </button>
              {storeItems.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowTributeShop((v) => !v)}
                  className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50"
                  aria-expanded={showTributeShop}
                  aria-controls="virtual-tribute-shop"
                >
                  {showTributeShop ? "Hide Virtual Tributes" : "Offer Virtual Tributes"}
                </button>
              )}
            </div>
            {showForm && (
              <div className="mt-4 space-y-2">
                {guestPendingApprovalMessage ? (
                  <div
                    className="rounded-xl border border-emerald-200/90 bg-emerald-50/95 p-4 text-sm text-emerald-950 shadow-sm"
                    role="status"
                  >
                    <p>{guestPendingApprovalMessage}</p>
                    <button
                      type="button"
                      onClick={() => setGuestPendingApprovalMessage(null)}
                      className="mt-3 inline-flex items-center justify-center rounded-lg border border-emerald-300 bg-white px-4 py-2 text-xs font-semibold text-emerald-900 shadow-sm transition-colors hover:bg-emerald-100/80"
                    >
                      Write another message
                    </button>
                  </div>
                ) : (
                  <form onSubmit={handleCreateTribute} className="space-y-2">
                    {!isAuthenticated && (
                      <div>
                        <label htmlFor="tribute-guest-name" className="mb-1 block text-sm font-medium text-slate-700">
                          Your name (optional)
                        </label>
                        <input
                          id="tribute-guest-name"
                          type="text"
                          value={tributeGuestName}
                          onChange={(e) => setTributeGuestName(e.target.value)}
                          maxLength={50}
                          placeholder="e.g. Maria Rossi"
                          className="w-full rounded-lg border border-slate-200 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
                        />
                      </div>
                    )}
                    <textarea
                      rows={4}
                      value={tributeMessage}
                      onChange={(e) => setTributeMessage(e.target.value)}
                      maxLength={500}
                      className="w-full rounded-lg border border-slate-200 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
                      placeholder="Share a memory or condolence..."
                    />
                    <div className="flex items-center justify-between text-xs">
                      <span className="text-slate-400">
                        {tributeMessage.length} / 500
                      </span>
                      {tributeError && (
                        <span className="text-red-500">{tributeError}</span>
                      )}
                    </div>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="mt-1 inline-flex items-center justify-center rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white shadow-sm transition-colors hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
                    >
                      {isSubmitting ? "Posting..." : "Post tribute"}
                    </button>
                    {!isAuthenticated && (
                      <p className="text-xs text-slate-400">
                        Posted as guest — your message will be visible after approval.
                      </p>
                    )}
                  </form>
                )}
              </div>
            )}
          </div>
        </section>

        {storeItems.length > 0 && showTributeShop && (
          <section id="virtual-tribute-shop" aria-label="Virtual tribute shop">
            <div className="mb-2 flex items-center justify-between gap-3">
              <h2 className="text-lg font-semibold text-slate-800">
                Offer virtual tributes
              </h2>
              <span className="rounded-full bg-purple-50 px-2 py-0.5 text-xs font-medium text-purple-700">
                {storeItems.length} items
              </span>
            </div>
            <p className="mb-3 text-sm text-slate-500">
              Purchase a digital candle, flower, or symbol to attach to this guestbook. Premium
              items include an animated spotlight at the top of the page for a set time.
            </p>

            <div className="grid grid-cols-3 gap-3">
              {storeItems.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-100 bg-slate-50 p-3"
                >
                  <div className="flex items-start gap-3">
                    <div className="h-12 w-12 overflow-hidden rounded-lg border border-slate-200 bg-white flex-shrink-0 flex items-center justify-center">
                      {item.image_url ? (
                        // eslint-disable-next-line @next/next/no-img-element
                        <img
                          src={item.image_url}
                          alt={item.name ?? "Virtual tribute"}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <span className="text-lg" aria-hidden>
                          🕯️
                        </span>
                      )}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-col items-start gap-1">
                        <p className="text-sm font-semibold leading-tight text-slate-900 break-words">
                          {item.name ?? "Virtual tribute"}
                        </p>
                        {item.is_premium && (
                          <span className="rounded-full bg-purple-100 px-2 py-0.5 text-[10px] font-semibold text-purple-700">
                            Premium · {item.highlight_duration_days ?? 30}d spotlight
                          </span>
                        )}
                      </div>
                      <p className="mt-2 text-xs font-semibold text-amber-700">
                        {formatMoney(item.price_cents, item.currency)}
                      </p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => openPayTributeModal(item.id)}
                    disabled={checkoutLoadingItemId === item.id}
                    className="mt-3 inline-flex w-full items-center justify-center rounded-lg bg-amber-600 px-3 py-2 text-xs font-semibold text-white shadow-sm transition-colors hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {checkoutLoadingItemId === item.id ? "Redirecting..." : "Buy"}
                  </button>
                </div>
              ))}
            </div>

            {checkoutError && (
              <p className="mt-3 text-sm text-red-600">{checkoutError}</p>
            )}
          </section>
        )}

        {memorialAds.show && memorialAds.bottomHtml?.trim() && (
          <AdSenseSlot html={memorialAds.bottomHtml} className="text-center" />
        )}

        {/* Actions bar */}
        <footer className="border-t border-slate-100 pt-5 flex flex-col gap-4">
          <div>
            <p className="mb-2 text-xs font-medium uppercase tracking-wide text-slate-500">
              Share
            </p>
            <p className="mb-2 break-all text-xs text-slate-500">
              {shareLinkLabel}:{" "}
              <span className="font-mono text-slate-700">{shareUrl || "Loading..."}</span>
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <a
                href={
                  shareUrl
                    ? `https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(shareUrl)}`
                    : undefined
                }
                target="_blank"
                rel="noopener noreferrer"
                className={shareIconClass}
                aria-label="Share on Facebook"
                onClick={(e) => {
                  if (!shareUrl) e.preventDefault();
                }}
              >
                <Facebook className="h-4 w-4" aria-hidden />
              </a>
              <button
                type="button"
                className={shareIconClass}
                aria-label="Copy link for Instagram"
                title="Instagram has no web share URL — copy the link, then paste in Stories or a post"
                onClick={() =>
                  copyPageLink(
                    "Link copied — open Instagram and paste in your Story or caption."
                  )
                }
                disabled={!shareUrl}
              >
                <Instagram className="h-4 w-4" aria-hidden />
              </button>
              <a
                href={
                  shareUrl
                    ? `https://twitter.com/intent/tweet?text=${encodeURIComponent(shareTitle)}&url=${encodeURIComponent(shareUrl)}`
                    : undefined
                }
                target="_blank"
                rel="noopener noreferrer"
                className={shareIconClass}
                aria-label="Share on X (Twitter)"
                onClick={(e) => {
                  if (!shareUrl) e.preventDefault();
                }}
              >
                <Twitter className="h-4 w-4" aria-hidden />
              </a>
              <a
                href={
                  shareUrl
                    ? `mailto:?subject=${encodeURIComponent(shareTitle)}&body=${encodeURIComponent(`${shareTitle}\n\n${shareUrl}`)}`
                    : undefined
                }
                className={shareIconClass}
                aria-label="Share by email"
                onClick={(e) => {
                  if (!shareUrl) e.preventDefault();
                }}
              >
                <Mail className="h-4 w-4" aria-hidden />
              </a>
              <a
                href={
                  shareUrl
                    ? `https://wa.me/?text=${encodeURIComponent(`${shareTitle}\n${shareUrl}`)}`
                    : undefined
                }
                target="_blank"
                rel="noopener noreferrer"
                className={`${shareIconClass} text-emerald-700 hover:text-emerald-800`}
                aria-label="Share on WhatsApp"
                onClick={(e) => {
                  if (!shareUrl) e.preventDefault();
                }}
              >
                <MessageCircle className="h-4 w-4" aria-hidden />
              </a>
              <button
                type="button"
                className={shareIconClass}
                aria-label="Copy memorial link"
                onClick={() => copyPageLink("Link copied to clipboard.")}
                disabled={!shareUrl}
              >
                <Link2 className="h-4 w-4" aria-hidden />
              </button>
            </div>
            {shareToast && (
              <p className="mt-2 text-xs text-emerald-600">{shareToast}</p>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2">
            <>
              <button
                type="button"
                onClick={handleGetQR}
                disabled={qrLoading}
                className="inline-flex items-center justify-center rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-sm font-medium text-slate-700 shadow-sm transition-colors hover:bg-slate-50 disabled:opacity-60"
              >
                {qrLoading ? "Generating..." : "Get QR Code"}
              </button>
              {qrError && (
                <p className="w-full text-xs text-red-500">{qrError}</p>
              )}
            </>
            {canEdit && (
              <Link
                href={`/memorials/${(memorial.slug ?? "").trim() || "memorial"}/edit`}
                className="text-sm font-medium text-slate-600 underline-offset-2 hover:underline"
              >
                Edit memorial
              </Link>
            )}
            </div>
          </div>
        </footer>

        {showQr && qrDataUrl && (
          <div className="relative mt-4 rounded-xl border border-slate-100 bg-white p-6 text-center shadow-sm">
            <button
              type="button"
              onClick={() => setShowQr(false)}
              className="absolute right-3 top-3 text-slate-400 hover:text-slate-600"
              aria-label="Close"
            >
              ✕
            </button>
            <img
              src={qrDataUrl}
              alt="QR Code"
              className="mx-auto h-48 w-48"
            />
            <p className="mt-2 text-xs text-slate-500">
              Scan to visit this memorial
            </p>
            <a
              href={qrDataUrl}
              download={`${(memorial.slug ?? "memorial").trim() || "memorial"}-qr.png`}
              className="mt-3 inline-flex items-center justify-center rounded-lg bg-amber-600 px-3 py-1.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-amber-700"
            >
              Download QR
            </a>
          </div>
        )}
      </div>

        {memorialAds.show && memorialAds.sidebarHtml?.trim() && (
          <aside className="w-full min-w-[280px] shrink-0 lg:sticky lg:top-4 lg:w-72">
            <AdSenseSlot
              html={memorialAds.sidebarHtml}
              className="text-center"
            />
          </aside>
        )}
      </div>

      {payModalItemId && (
        <div
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-4 sm:items-center"
          role="dialog"
          aria-modal="true"
          aria-labelledby="pay-tribute-title"
          onClick={closePayTributeModal}
        >
          <div
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <h3
              id="pay-tribute-title"
              className="text-lg font-semibold text-slate-900"
            >
              Complete your tribute
            </h3>
            <p className="mt-1 text-sm text-slate-600">
              {storeItemById.get(payModalItemId)?.name ?? "Virtual tribute"} — you can add a short
              message to show in the guestbook with your purchase (optional).
            </p>
            <label className="mt-4 block text-sm font-medium text-slate-700">
              Message with your tribute{" "}
              <span className="font-normal text-slate-500">(optional, max 200 characters)</span>
            </label>
            <textarea
              value={payModalNote}
              onChange={(e) => setPayModalNote(e.target.value.slice(0, 200))}
              rows={3}
              className="mt-1 w-full rounded-lg border border-slate-200 p-3 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-amber-400"
              placeholder="With love…"
            />
            <p className="mt-1 text-xs text-slate-400">{payModalNote.length} / 200</p>
            {checkoutError && payModalItemId && (
              <p className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800">
                {checkoutError}
              </p>
            )}
            <div className="mt-5 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={closePayTributeModal}
                disabled={checkoutLoadingItemId !== null}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void submitPaidTributeCheckout()}
                disabled={checkoutLoadingItemId !== null}
                className="rounded-lg bg-amber-600 px-4 py-2 text-sm font-medium text-white shadow-sm hover:bg-amber-700 disabled:opacity-60"
              >
                {checkoutLoadingItemId ? "Redirecting…" : "Continue to payment"}
              </button>
            </div>
          </div>
        </div>
      )}

      {galleryLightboxIndex !== null &&
        galleryMedia[galleryLightboxIndex] != null && (
          <div
            className="fixed inset-0 z-[55] flex items-center justify-center bg-black/90 p-4 pt-16"
            role="dialog"
            aria-modal="true"
            aria-label="Enlarged gallery photo"
            onClick={() => setGalleryLightboxIndex(null)}
          >
            <button
              type="button"
              className="absolute right-3 top-3 z-10 flex h-10 w-10 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white"
              onClick={(e) => {
                e.stopPropagation();
                setGalleryLightboxIndex(null);
              }}
              aria-label="Close enlarged image"
            >
              <X className="h-6 w-6" aria-hidden />
            </button>
            {galleryMedia.length > 1 && (
              <>
                <button
                  type="button"
                  className="absolute left-2 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white sm:left-4"
                  onClick={(e) => {
                    e.stopPropagation();
                    setGalleryLightboxIndex(
                      (galleryLightboxIndex - 1 + galleryMedia.length) %
                        galleryMedia.length
                    );
                  }}
                  aria-label="Previous image"
                >
                  <ChevronLeft className="h-7 w-7" aria-hidden />
                </button>
                <button
                  type="button"
                  className="absolute right-2 top-1/2 z-10 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 focus:outline-none focus-visible:ring-2 focus-visible:ring-white sm:right-4"
                  onClick={(e) => {
                    e.stopPropagation();
                    setGalleryLightboxIndex(
                      (galleryLightboxIndex + 1) % galleryMedia.length
                    );
                  }}
                  aria-label="Next image"
                >
                  <ChevronRight className="h-7 w-7" aria-hidden />
                </button>
              </>
            )}
            <div
              className="relative h-[min(85vh,900px)] w-full max-w-6xl"
              onClick={(e) => e.stopPropagation()}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={galleryMedia[galleryLightboxIndex].image_url}
                alt=""
                loading="eager"
                decoding="async"
                className="h-full w-full object-contain"
              />
            </div>
          </div>
        )}

      <ReportContentModal
        memorialId={memorial.id}
        tributeId={
          reportModal?.scope === "tribute" ? reportModal.tributeId : null
        }
        title={
          reportModal?.scope === "tribute"
            ? "Report this guestbook entry"
            : "Report this memorial"
        }
        open={reportModal !== null}
        onClose={() => setReportModal(null)}
      />
    </div>
  );
}

