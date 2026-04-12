import { SITE_NAME } from "@/lib/site";

/** `platform_settings.key` — homepage `<title>` and meta description. */
export const HOMEPAGE_SEO_TITLE_KEY = "homepage_seo_title";
export const HOMEPAGE_SEO_DESCRIPTION_KEY = "homepage_seo_description";

export const HOMEPAGE_SEO_MAX_TITLE = 60;
export const HOMEPAGE_SEO_MAX_DESCRIPTION = 160;

/** Shipped defaults when admin has not set overrides (aligned with root layout). */
export const DEFAULT_HOME_METADATA = {
  title: SITE_NAME,
  description: "Digital memorial & obituary platform"
} as const;

export async function getHomepageSeoForMetadata(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any
): Promise<{ title: string; description: string }> {
  const { data, error } = await supabase
    .from("platform_settings")
    .select("key, value")
    .in("key", [HOMEPAGE_SEO_TITLE_KEY, HOMEPAGE_SEO_DESCRIPTION_KEY]);

  if (error) {
    console.error("[getHomepageSeoForMetadata]", error);
    return { ...DEFAULT_HOME_METADATA };
  }

  const rows = (data ?? []) as Array<{ key: string; value: string | null }>;
  const map = new Map(rows.map((r) => [r.key, (r.value ?? "").trim()]));

  const titleRaw = map.get(HOMEPAGE_SEO_TITLE_KEY) ?? "";
  const descRaw = map.get(HOMEPAGE_SEO_DESCRIPTION_KEY) ?? "";

  return {
    title:
      titleRaw.slice(0, HOMEPAGE_SEO_MAX_TITLE) || DEFAULT_HOME_METADATA.title,
    description:
      descRaw.slice(0, HOMEPAGE_SEO_MAX_DESCRIPTION) ||
      DEFAULT_HOME_METADATA.description
  };
}

/** Raw stored values for the admin form (empty string = use site defaults). */
export async function getHomepageSeoAdminDraft(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any
): Promise<{ title: string; description: string }> {
  const { data, error } = await supabase
    .from("platform_settings")
    .select("key, value")
    .in("key", [HOMEPAGE_SEO_TITLE_KEY, HOMEPAGE_SEO_DESCRIPTION_KEY]);

  if (error) {
    console.error("[getHomepageSeoAdminDraft]", error);
    return { title: "", description: "" };
  }

  const rows = (data ?? []) as Array<{ key: string; value: string | null }>;
  const map = new Map(rows.map((r) => [r.key, (r.value ?? "").trim()]));

  return {
    title: (map.get(HOMEPAGE_SEO_TITLE_KEY) ?? "").slice(
      0,
      HOMEPAGE_SEO_MAX_TITLE
    ),
    description: (map.get(HOMEPAGE_SEO_DESCRIPTION_KEY) ?? "").slice(
      0,
      HOMEPAGE_SEO_MAX_DESCRIPTION
    )
  };
}
