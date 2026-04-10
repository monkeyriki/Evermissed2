/**
 * Null-safe slug comparison / lookup key (memorial URLs, API routes).
 */
export function normalizeSlugKey(slug: string | null | undefined): string {
  return (slug ?? "").trim().toLowerCase();
}
