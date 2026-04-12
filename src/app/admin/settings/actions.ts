"use server";

import { revalidatePath } from "next/cache";
import { getSupabaseServerClient } from "@/lib/supabaseServer";
import {
  HOMEPAGE_SEO_DESCRIPTION_KEY,
  HOMEPAGE_SEO_MAX_DESCRIPTION,
  HOMEPAGE_SEO_MAX_TITLE,
  HOMEPAGE_SEO_TITLE_KEY
} from "@/lib/homepageSeo";
import { MEMORIAL_CATEGORY_SETTING_KEYS } from "@/lib/memorialCategoryLabels";
import type { MemorialCategoryLabels } from "@/lib/memorialTypeLabels";

async function requireAdmin() {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) return { ok: false as const, error: "Not authenticated", supabase };

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();

  if (profile?.role !== "admin") {
    return { ok: false as const, error: "Not authorized", supabase };
  }

  return { ok: true as const, supabase };
}

export async function upsertSettingAction(key: string, value: string) {
  const guard = await requireAdmin();
  if (!guard.ok) return { ok: false as const, error: guard.error };

  const { error } = await guard.supabase
    .from("platform_settings")
    .upsert({ key, value }, { onConflict: "key" });

  if (error) return { ok: false as const, error: "Failed to save setting" };
  return { ok: true as const };
}

export async function saveHomepageSeoAction(input: {
  title: string;
  description: string;
}) {
  const guard = await requireAdmin();
  if (!guard.ok) return { ok: false as const, error: guard.error };

  const title = input.title.trim().slice(0, HOMEPAGE_SEO_MAX_TITLE);
  const description = input.description.trim().slice(0, HOMEPAGE_SEO_MAX_DESCRIPTION);

  const rows = [
    { key: HOMEPAGE_SEO_TITLE_KEY, value: title },
    { key: HOMEPAGE_SEO_DESCRIPTION_KEY, value: description }
  ];

  for (const row of rows) {
    const { error } = await guard.supabase
      .from("platform_settings")
      .upsert({ key: row.key, value: row.value }, { onConflict: "key" });
    if (error) {
      console.error("[saveHomepageSeoAction]", error);
      return { ok: false as const, error: "Failed to save homepage SEO." };
    }
  }

  revalidatePath("/", "layout");
  revalidatePath("/");
  return { ok: true as const };
}

export async function deleteSettingAction(id: string) {
  const guard = await requireAdmin();
  if (!guard.ok) return { ok: false as const, error: guard.error };

  const { error } = await guard.supabase
    .from("platform_settings")
    .delete()
    .eq("id", id);

  if (error) return { ok: false as const, error: "Failed to delete setting" };
  return { ok: true as const };
}

export async function saveMemorialCategoryLabelsAction(input: MemorialCategoryLabels) {
  const guard = await requireAdmin();
  if (!guard.ok) return { ok: false as const, error: guard.error };

  const entries: { key: string; value: string }[] = [
    { key: MEMORIAL_CATEGORY_SETTING_KEYS.humanPlural, value: input.humanPlural.trim() },
    { key: MEMORIAL_CATEGORY_SETTING_KEYS.petPlural, value: input.petPlural.trim() },
    { key: MEMORIAL_CATEGORY_SETTING_KEYS.humanSingular, value: input.humanSingular.trim() },
    { key: MEMORIAL_CATEGORY_SETTING_KEYS.petSingular, value: input.petSingular.trim() }
  ];

  for (const { key, value } of entries) {
    if (!value) {
      return { ok: false as const, error: "All category labels must be non-empty." };
    }
    const { error } = await guard.supabase
      .from("platform_settings")
      .upsert({ key, value }, { onConflict: "key" });
    if (error) {
      return { ok: false as const, error: "Failed to save category labels." };
    }
  }

  revalidatePath("/", "layout");
  return { ok: true as const };
}

