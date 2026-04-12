/**
 * Harden memorial list handling for /plans flows: Supabase may return a single
 * row object in edge cases; full_name may be string or (malformed) array/json.
 */

export type MemorialPlanPickRow = {
  id: string;
  slug: string | null;
  full_name: unknown;
};

export function normalizeMemorialPlanRows(data: unknown): MemorialPlanPickRow[] {
  if (data == null) return [];
  if (Array.isArray(data)) {
    return data.filter((r) => r && typeof r === "object") as MemorialPlanPickRow[];
  }
  if (typeof data === "object") {
    return [data as MemorialPlanPickRow];
  }
  return [];
}

/** Dedupe by id (RLS / views must not produce duplicates, but this is cheap insurance). */
export function dedupeMemorialRowsById(rows: MemorialPlanPickRow[]): MemorialPlanPickRow[] {
  return Array.from(new Map(rows.map((r) => [r.id, r])).values());
}

/** Safe label for UI — never pass unknown arrays straight into JSX (no spaces between items). */
export function formatMemorialPickName(fullName: unknown): string {
  if (typeof fullName === "string") {
    const t = fullName.trim();
    return t.length > 0 ? t : "Untitled memorial";
  }
  if (Array.isArray(fullName)) {
    const parts = fullName.map((x) => (typeof x === "string" ? x : String(x))).filter(Boolean);
    const t = parts.join(" ").replace(/\s+/g, " ").trim();
    return t.length > 0 ? t : "Untitled memorial";
  }
  if (fullName != null && typeof fullName === "object") {
    const o = fullName as Record<string, unknown>;
    if (typeof o.name === "string" && o.name.trim()) return o.name.trim();
  }
  if (fullName == null) return "Untitled memorial";
  const t = String(fullName).trim();
  return t.length > 0 ? t : "Untitled memorial";
}
