const MS_PER_DAY = 24 * 60 * 60 * 1000;

/**
 * For a new premium (spotlight) virtual tribute, compute `highlight_until`:
 * - If the memorial already has an active time-limited premium spotlight
 *   (`highlight_until` in the future on any premium store-item tribute), the new
 *   end time is that latest end time plus `highlightDays`.
 * - Otherwise anchor from now plus `highlightDays`.
 *
 * Rows with `highlight_until` null (e.g. permanent Lifetime bonus) are ignored
 * for stacking so new purchases still get a concrete end date.
 */
export async function computeStackedPremiumHighlightUntilIso(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  supabase: any,
  memorialId: string,
  highlightDays: number
): Promise<string> {
  const safeDays = Math.max(1, Math.min(365, Math.floor(highlightDays)));
  const durationMs = safeDays * MS_PER_DAY;
  const now = Date.now();

  const { data: tributeRows, error: tributeErr } = await supabase
    .from("virtual_tributes")
    .select("highlight_until, store_item_id")
    .eq("memorial_id", memorialId)
    .not("highlight_until", "is", null);

  if (tributeErr) {
    console.error(
      "[computeStackedPremiumHighlightUntilIso] virtual_tributes:",
      tributeErr
    );
    return new Date(now + durationMs).toISOString();
  }

  const rows = (tributeRows ?? []) as Array<{
    highlight_until: string;
    store_item_id: string;
  }>;

  const itemIds = [...new Set(rows.map((r) => r.store_item_id))];
  if (itemIds.length === 0) {
    return new Date(now + durationMs).toISOString();
  }

  const { data: storeRows, error: storeErr } = await supabase
    .from("store_items")
    .select("id, is_premium")
    .in("id", itemIds);

  if (storeErr) {
    console.error(
      "[computeStackedPremiumHighlightUntilIso] store_items:",
      storeErr
    );
    return new Date(now + durationMs).toISOString();
  }

  const premiumItemIds = new Set(
    (storeRows ?? [])
      .filter((s: { is_premium?: boolean | null }) => s.is_premium === true)
      .map((s: { id: string }) => s.id)
  );

  let anchorMs = now;
  for (const row of rows) {
    if (!premiumItemIds.has(row.store_item_id)) continue;
    const end = new Date(row.highlight_until).getTime();
    if (!Number.isFinite(end) || end <= now) continue;
    anchorMs = Math.max(anchorMs, end);
  }

  return new Date(anchorMs + durationMs).toISOString();
}
