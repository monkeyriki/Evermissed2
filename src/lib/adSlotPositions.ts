/** Predefined ad slot keys integrated in the app layout (admin CMS + rendering). */
export const AD_SLOT_PREDEFINED = [
  { key: "memorial_sidebar", label: "Memorial Sidebar" },
  { key: "memorial_top", label: "Above Memorial Content" },
  { key: "memorial_bottom", label: "Below Memorial Content" },
  { key: "directory_sidebar", label: "Directory Sidebar" }
] as const;

export const AD_SLOT_CUSTOM_SENTINEL = "__custom__" as const;

export function adSlotLabelForKey(slotKey: string): string {
  const row = AD_SLOT_PREDEFINED.find((p) => p.key === slotKey);
  return row?.label ?? slotKey;
}
