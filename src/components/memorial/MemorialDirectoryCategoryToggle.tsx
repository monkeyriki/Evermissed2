"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

type MemorialDirectoryCategoryToggleProps = {
  humanLabel: string;
  petLabel: string;
};

/**
 * Life / Pet directory switcher — same control on /memorials, /memorials/humans, /memorials/pets
 * so the active category stays visible after navigation (usePathname).
 */
export function MemorialDirectoryCategoryToggle({
  humanLabel,
  petLabel
}: MemorialDirectoryCategoryToggleProps) {
  const pathname = usePathname() ?? "";
  const norm = pathname.replace(/\/$/, "") || "/";

  const isHumans = norm === "/memorials/humans";
  const isPets = norm === "/memorials/pets";

  const inactive =
    "border-slate-200 bg-white text-slate-700 hover:border-[#e07a3f]/30 hover:text-[#c45d2c]";
  const active =
    "border-[#e07a3f] bg-[#e07a3f] text-white shadow-sm hover:bg-[#d96c2f] hover:border-[#d96c2f] hover:text-white";

  return (
    <div
      className="mb-4 flex flex-wrap gap-2"
      role="tablist"
      aria-label="Browse memorials by category"
    >
      <Link
        href="/memorials/humans"
        role="tab"
        aria-selected={isHumans}
        aria-current={isHumans ? "page" : undefined}
        className={`inline-flex rounded-full border px-4 py-1.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e07a3f]/40 focus-visible:ring-offset-2 ${isHumans ? active : inactive}`}
      >
        {humanLabel}
      </Link>
      <Link
        href="/memorials/pets"
        role="tab"
        aria-selected={isPets}
        aria-current={isPets ? "page" : undefined}
        className={`inline-flex rounded-full border px-4 py-1.5 text-sm font-medium transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#e07a3f]/40 focus-visible:ring-offset-2 ${isPets ? active : inactive}`}
      >
        {petLabel}
      </Link>
    </div>
  );
}
