"use client";

import type { ReactNode } from "react";
import { AdSenseSlot } from "@/components/ads/AdSenseSlot";

type Props = {
  children: ReactNode;
  /** From `buildDirectoryAdsPayload` — `directory_sidebar` slot */
  sidebarHtml: string | null;
};

/**
 * Wraps directory listing content with an optional right sidebar for ads (lg+).
 */
export function DirectoryLayoutWithAds({ children, sidebarHtml }: Props) {
  const html = sidebarHtml?.trim() ?? "";
  if (!html) {
    return <>{children}</>;
  }

  return (
    <div className="flex flex-col gap-8 lg:flex-row lg:items-start lg:gap-8">
      <div className="min-w-0 flex-1">{children}</div>
      <aside className="w-full min-w-[280px] shrink-0 lg:max-w-[300px] lg:sticky lg:top-24">
        <div className="w-full min-w-[min(100%,300px)] rounded-xl border border-dashed border-slate-200 bg-slate-50/80 p-3">
          <AdSenseSlot html={html} className="text-center" />
        </div>
      </aside>
    </div>
  );
}
