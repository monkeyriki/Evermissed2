/** Predefined ad slot keys integrated in the app layout (admin CMS + rendering). */
export const AD_SLOT_PREDEFINED = [
  {
    key: "memorial_sidebar",
    label: "Memorial page — sidebar column (memorial_sidebar)"
  },
  {
    key: "memorial_top",
    label: "Memorial page — above main content (memorial_top)"
  },
  {
    key: "memorial_bottom",
    label: "Memorial page — below main content (memorial_bottom)"
  },
  {
    key: "directory_sidebar",
    label: "Memorial directory / listings — sidebar (directory_sidebar)"
  }
] as const;

export const AD_SLOT_CUSTOM_SENTINEL = "__custom__" as const;

export function adSlotLabelForKey(slotKey: string): string {
  const row = AD_SLOT_PREDEFINED.find((p) => p.key === slotKey);
  return row?.label ?? slotKey;
}
