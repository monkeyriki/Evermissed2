import { cache } from "react";
import { getSupabaseServerClient } from "@/lib/supabaseServer";
import {
  DEFAULT_MEMORIAL_CATEGORY_LABELS,
  type MemorialCategoryLabels
} from "@/lib/memorialTypeLabels";

/** `platform_settings.key` values — keep stable for migrations and admin UI. */
export const MEMORIAL_CATEGORY_SETTING_KEYS = {
  humanPlural: "memorial_category_human_plural",
  petPlural: "memorial_category_pet_plural",
  humanSingular: "memorial_category_human_singular",
  petSingular: "memorial_category_pet_singular"
} as const;

/**
 * Loads admin-configured memorial type labels from `platform_settings`, merged with defaults.
 * Cached per request (React `cache`).
 */
export const getMemorialCategoryLabels = cache(
  async (): Promise<MemorialCategoryLabels> => {
    const supabase = await getSupabaseServerClient();
    const keys = Object.values(MEMORIAL_CATEGORY_SETTING_KEYS);
    const { data, error } = await supabase
      .from("platform_settings")
      .select("key, value")
      .in("key", keys);

    if (error || !data?.length) {
      return DEFAULT_MEMORIAL_CATEGORY_LABELS;
    }

    const map = new Map(data.map((r) => [r.key, (r.value ?? "").trim()]));

    const pick = (field: keyof typeof MEMORIAL_CATEGORY_SETTING_KEYS): string => {
      const key = MEMORIAL_CATEGORY_SETTING_KEYS[field];
      const v = map.get(key);
      if (v && v.length > 0) return v;
      return DEFAULT_MEMORIAL_CATEGORY_LABELS[field];
    };

    return {
      humanPlural: pick("humanPlural"),
      petPlural: pick("petPlural"),
      humanSingular: pick("humanSingular"),
      petSingular: pick("petSingular")
    };
  }
);
