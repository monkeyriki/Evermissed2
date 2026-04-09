import type { SupabaseClient } from "@supabase/supabase-js";

/** Shown on directory/featured cards when cover + gallery are missing or fail to load. */
export const MEMORIAL_CARD_COVER_PLACEHOLDER = "/memorial-placeholder.svg";

type MediaRow = {
  memorial_id: string;
  url: string | null;
  position: number | null;
};

/**
 * First gallery image per memorial (by `position`), for cards when `cover_image_url` is empty.
 */
export async function fetchFirstGalleryImageUrlByMemorialId(
  supabase: SupabaseClient,
  memorialIds: string[]
): Promise<Map<string, string>> {
  const map = new Map<string, string>();
  if (memorialIds.length === 0) return map;

  const { data: rows } = await supabase
    .from("memorial_media")
    .select("memorial_id, url, position")
    .in("memorial_id", memorialIds);

  if (!rows?.length) return map;

  const byMemorial = new Map<string, MediaRow[]>();
  for (const r of rows as MediaRow[]) {
    const id = r.memorial_id;
    const u = r.url?.trim();
    if (!id || !u) continue;
    const list = byMemorial.get(id) ?? [];
    list.push({ ...r, url: u });
    byMemorial.set(id, list);
  }

  for (const [id, list] of byMemorial) {
    list.sort((a, b) => (a.position ?? 0) - (b.position ?? 0));
    const first = list[0]?.url?.trim();
    if (first) map.set(id, first);
  }

  return map;
}

export function resolveMemorialCardCoverUrl(
  coverImageUrl: string | null | undefined,
  firstGalleryUrl: string | undefined | null
): string {
  const c = coverImageUrl?.trim();
  if (c) return c;
  const g = firstGalleryUrl?.trim();
  if (g) return g;
  return MEMORIAL_CARD_COVER_PLACEHOLDER;
}
