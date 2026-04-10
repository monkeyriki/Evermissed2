/**
 * User-facing labels for memorial `type` (DB: human | pet).
 * URLs and DB values stay unchanged; only display strings.
 * Admin can override via `platform_settings` (see `getMemorialCategoryLabels`).
 */
export type MemorialDbType = "human" | "pet";

export type MemorialCategoryLabels = {
  humanPlural: string;
  petPlural: string;
  humanSingular: string;
  petSingular: string;
};

/** Shipped defaults when no platform_settings rows exist. */
export const DEFAULT_MEMORIAL_CATEGORY_LABELS: MemorialCategoryLabels = {
  humanPlural: "Life Tributes",
  petPlural: "Pet Tributes",
  humanSingular: "Life Tribute",
  petSingular: "Pet Tribute"
};

/** @deprecated Prefer `DEFAULT_MEMORIAL_CATEGORY_LABELS` or dynamic labels from `getMemorialCategoryLabels`. */
export const MEMORIAL_CATEGORY_PLURAL: Record<MemorialDbType, string> = {
  human: DEFAULT_MEMORIAL_CATEGORY_LABELS.humanPlural,
  pet: DEFAULT_MEMORIAL_CATEGORY_LABELS.petPlural
};

/** @deprecated Prefer dynamic labels. */
export const MEMORIAL_CATEGORY_SINGULAR: Record<MemorialDbType, string> = {
  human: DEFAULT_MEMORIAL_CATEGORY_LABELS.humanSingular,
  pet: DEFAULT_MEMORIAL_CATEGORY_LABELS.petSingular
};

export function memorialCategoryPlural(
  type: MemorialDbType | null | undefined,
  labels: MemorialCategoryLabels = DEFAULT_MEMORIAL_CATEGORY_LABELS
): string {
  return type === "human" ? labels.humanPlural : labels.petPlural;
}

export function memorialCategorySingular(
  type: MemorialDbType | null | undefined,
  labels: MemorialCategoryLabels = DEFAULT_MEMORIAL_CATEGORY_LABELS
): string {
  return type === "human" ? labels.humanSingular : labels.petSingular;
}
