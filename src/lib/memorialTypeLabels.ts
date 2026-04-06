/**
 * User-facing labels for memorial `type` (DB: human | pet).
 * URLs and DB values stay unchanged; only display strings.
 */
export type MemorialDbType = "human" | "pet";

/** Directory tabs, nav chips, page titles (plural). */
export const MEMORIAL_CATEGORY_PLURAL: Record<MemorialDbType, string> = {
  human: "Life Tributes",
  pet: "Pet Tributes"
};

/** Badges on cards, single memorial, form toggles (singular). */
export const MEMORIAL_CATEGORY_SINGULAR: Record<MemorialDbType, string> = {
  human: "Life Tribute",
  pet: "Pet Tribute"
};

export function memorialCategoryPlural(type: MemorialDbType): string {
  return MEMORIAL_CATEGORY_PLURAL[type];
}

export function memorialCategorySingular(type: MemorialDbType): string {
  return MEMORIAL_CATEGORY_SINGULAR[type];
}
