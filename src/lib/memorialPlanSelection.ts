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

const MAX_DISPLAY_NAME_LEN = 120;

/** e.g. "thirdJames" → "third James" so word-based dedupe can run. */
function insertMissingWordBoundaries(s: string): string {
  return s
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim();
}

/** "abcabcabc" → "abc" when the whole string is an exact tile repeat. */
function collapseShortestRepeatTile(t: string): string {
  const n = t.length;
  if (n < 12) return t;
  const maxL = Math.min(200, Math.floor(n / 2));
  for (let L = 6; L <= maxL; L++) {
    if (n % L !== 0) continue;
    const unit = t.slice(0, L);
    let ok = true;
    for (let i = L; i < n; i += L) {
      if (t.slice(i, i + L) !== unit) {
        ok = false;
        break;
      }
    }
    if (ok) return unit.trim();
  }
  return t;
}

/** When the full word list is [a,b,c,a,b,c,...] or [x,x,x,...], return one block. */
function collapseFullWordRepetition(words: string[]): string {
  const n = words.length;
  if (n < 2) return words.join(" ");
  for (let p = 1; p <= Math.floor(n / 2); p++) {
    if (n % p !== 0) continue;
    const block = words.slice(0, p);
    let ok = true;
    for (let k = 1; k < n / p; k++) {
      for (let j = 0; j < p; j++) {
        if (words[k * p + j] !== block[j]) {
          ok = false;
          break;
        }
      }
      if (!ok) break;
    }
    if (ok) return block.join(" ");
  }
  return words.join(" ");
}

function capDisplayLength(s: string): string {
  if (s.length <= MAX_DISPLAY_NAME_LEN) return s;
  const cut = s.slice(0, MAX_DISPLAY_NAME_LEN);
  const lastSpace = cut.lastIndexOf(" ");
  const head = lastSpace > 32 ? cut.slice(0, lastSpace) : cut;
  return `${head.trimEnd()}…`;
}

/** Avoid pathological CPU on corrupted multi-megabyte strings. */
const MAX_RAW_NAME_SCAN = 12_000;

function sanitizeMemorialPickString(raw: string): string {
  let t =
    raw.length > MAX_RAW_NAME_SCAN
      ? raw.slice(0, MAX_RAW_NAME_SCAN).trim()
      : raw.trim();
  t = t.replace(/\s+/g, " ");
  if (t.length === 0) return "";

  t = collapseShortestRepeatTile(t);
  t = insertMissingWordBoundaries(t);
  const words = t.split(" ").filter(Boolean);
  if (words.length >= 2) {
    t = collapseFullWordRepetition(words);
  } else {
    t = words.join(" ");
  }
  t = collapseShortestRepeatTile(t.replace(/\s+/g, " ").trim());

  return capDisplayLength(t);
}

/** Safe label for UI — never pass unknown arrays straight into JSX (no spaces between items). */
export function formatMemorialPickName(fullName: unknown): string {
  let raw = "";
  if (typeof fullName === "string") {
    raw = fullName;
  } else if (Array.isArray(fullName)) {
    const parts = fullName.map((x) => (typeof x === "string" ? x : String(x))).filter(Boolean);
    raw = parts.join(" ").replace(/\s+/g, " ").trim();
  } else if (fullName != null && typeof fullName === "object") {
    const o = fullName as Record<string, unknown>;
    if (typeof o.name === "string" && o.name.trim()) raw = o.name.trim();
    else raw = String(fullName);
  } else if (fullName == null) {
    return "Untitled memorial";
  } else {
    raw = String(fullName).trim();
  }

  const cleaned = sanitizeMemorialPickString(raw);
  return cleaned.length > 0 ? cleaned : "Untitled memorial";
}

/** Same logic as formatMemorialPickName — use anywhere memorial `full_name` is shown in UI. */
export const formatMemorialDisplayName = formatMemorialPickName;

/** Shorten pathological slugs in subtitles (DB should be fixed; this avoids UI overflow). */
export function formatMemorialSlugForUi(slug: string): string {
  const s = (slug ?? "").trim();
  if (s.length <= 72) return s;
  return `${s.slice(0, 36)}…${s.slice(-28)}`;
}
