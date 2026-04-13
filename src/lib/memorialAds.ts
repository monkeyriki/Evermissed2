import type { SupabaseClient } from "@supabase/supabase-js";
import { memorialEligibleForPlatformAds } from "@/lib/memorialHostingPlan";

export type MemorialAdsForClient =
  | { show: false }
  | {
      show: true;
      topHtml: string | null;
      bottomHtml: string | null;
      sidebarHtml: string | null;
    };

/** Directory listing pages: optional sidebar slot only. */
export type DirectoryAdsForClient = {
  sidebarHtml: string | null;
};

type MemorialAdsRow = {
  ads_free?: boolean | null;
  hosting_plan?: string | null;
  plan_expires_at?: string | null;
};

/**
 * Loads global ads toggle + active slots.
 * Basic plan: may show platform ads (ads_free ignored for eligibility). Premium/Lifetime: no platform ads.
 */
export async function buildMemorialAdsPayload(
  supabase: SupabaseClient,
  memorial: MemorialAdsRow
): Promise<MemorialAdsForClient> {
  if (!memorialEligibleForPlatformAds(memorial)) {
    return { show: false };
  }

  const { data: setting } = await supabase
    .from("platform_settings")
    .select("value")
    .eq("key", "ads_enabled")
    .maybeSingle();

  const enabled = String(setting?.value ?? "")
    .trim()
    .toLowerCase();
  if (enabled !== "true" && enabled !== "1" && enabled !== "yes") {
    return { show: false };
  }

  const { data: slots } = await supabase
    .from("ad_slots")
    .select("slot_key, adsense_code")
    .eq("is_active", true);

  const map = new Map<string, string>();
  for (const row of slots ?? []) {
    const key = row.slot_key as string;
    const code = (row.adsense_code as string | null)?.trim() ?? "";
    if (code) map.set(key, code);
  }

  const top = map.get("memorial_top") ?? "";
  const bottom = map.get("memorial_bottom") ?? "";
  const sidebar = map.get("memorial_sidebar") ?? "";
  if (!top && !bottom && !sidebar) {
    return { show: false };
  }

  return {
    show: true,
    topHtml: top || null,
    bottomHtml: bottom || null,
    sidebarHtml: sidebar || null
  };
}

/**
 * Public directory pages (/memorials, /memorials/life, /memorials/pets): sidebar ad when global ads on.
 */
export async function buildDirectoryAdsPayload(
  supabase: SupabaseClient
): Promise<DirectoryAdsForClient> {
  const { data: setting } = await supabase
    .from("platform_settings")
    .select("value")
    .eq("key", "ads_enabled")
    .maybeSingle();

  const enabled = String(setting?.value ?? "")
    .trim()
    .toLowerCase();
  if (enabled !== "true" && enabled !== "1" && enabled !== "yes") {
    return { sidebarHtml: null };
  }

  const { data: slots } = await supabase
    .from("ad_slots")
    .select("slot_key, adsense_code")
    .eq("is_active", true);

  const map = new Map<string, string>();
  for (const row of slots ?? []) {
    const key = row.slot_key as string;
    const code = (row.adsense_code as string | null)?.trim() ?? "";
    if (code) map.set(key, code);
  }

  const sidebar = map.get("directory_sidebar")?.trim() ?? "";
  return { sidebarHtml: sidebar || null };
}
