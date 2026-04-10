"use server";

import bcrypt from "bcryptjs";
import { getSupabaseServerClient } from "@/lib/supabaseServer";
import { replaceMemorialGalleryRows } from "@/app/memorials/actions/syncMemorialGallery";
import { normalizeTagArray } from "@/lib/memorialTags";
import { assertIpNotBanned } from "@/lib/ipBanCheck";
import { resolveMemorialCardCoverUrl } from "@/lib/memorialCardCover";

export type CreateMemorialInput = {
  type: "human" | "pet";
  fullName: string;
  slug: string;
  dateOfBirth?: string;
  dateOfDeath?: string;
  city?: string;
  visibility: "public" | "unlisted" | "password_protected";
  password?: string;
  status: "draft" | "publish";
  story?: string;
  coverImageUrl?: string;
  /** Additional photos (not cover); max 24 URLs */
  galleryImageUrls?: string[];
  tags?: string[];
  seoTitle?: string;
  seoDescription?: string;
};

export type CreateMemorialResult =
  | { ok: true; slug: string }
  | { ok: false; error: string };
export type CheckMemorialSlugResult =
  | { ok: true; available: boolean; normalizedSlug: string; suggestion?: string }
  | { ok: false; error: string };

const BCRYPT_ROUNDS = 12;

function slugifyBase(input: string): string {
  const base = String(input ?? "")
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-+/g, "-")
    .slice(0, 64);
  return base || "memorial";
}

async function allocateUniqueMemorialSlug(
  supabase: Awaited<ReturnType<typeof getSupabaseServerClient>>,
  requestedSlug: string,
  maxAttempts = 500
): Promise<string> {
  const base = slugifyBase(requestedSlug);
  for (let n = 0; n < maxAttempts; n++) {
    const candidate = n === 0 ? base : `${base}-${n}`;
    const slug = candidate.slice(0, 80);
    const { data, error } = await supabase
      .from("memorials")
      .select("id")
      .eq("slug", slug)
      .maybeSingle();
    if (error) {
      console.error("[allocateUniqueMemorialSlug]", error);
      throw new Error("Failed checking memorial URL availability.");
    }
    if (!data) return slug;
  }
  throw new Error("Could not allocate a unique memorial URL.");
}

export async function checkMemorialSlugAvailabilityAction(
  rawSlug: string
): Promise<CheckMemorialSlugResult> {
  const supabase = await getSupabaseServerClient();
  const normalizedSlug = slugifyBase(rawSlug);
  if (!normalizedSlug) {
    return { ok: false, error: "Invalid memorial URL (slug)." };
  }

  const { data, error } = await supabase
    .from("memorials")
    .select("id")
    .eq("slug", normalizedSlug)
    .maybeSingle();

  if (error) {
    return { ok: false, error: "Failed checking memorial URL availability." };
  }

  if (!data) {
    return { ok: true, available: true, normalizedSlug };
  }

  try {
    const suggestion = await allocateUniqueMemorialSlug(supabase, normalizedSlug);
    return {
      ok: true,
      available: false,
      normalizedSlug,
      suggestion
    };
  } catch {
    return { ok: true, available: false, normalizedSlug };
  }
}

export async function createMemorialAction(
  input: CreateMemorialInput
): Promise<CreateMemorialResult> {
  const ipOk = await assertIpNotBanned();
  if (!ipOk.ok) {
    return { ok: false, error: ipOk.error };
  }

  const supabase = await getSupabaseServerClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "You must be signed in to create a memorial." };
  }
  const userId = user.id;

  const requestedSlug = input.slug.trim();
  if (!requestedSlug) {
    return { ok: false, error: "Invalid memorial URL (slug)." };
  }

  const todayIso = new Date().toISOString().slice(0, 10);
  if (input.dateOfDeath && input.dateOfDeath > todayIso) {
    return { ok: false, error: "Date of death cannot be in the future." };
  }

  let password_hash: string | null = null;
  if (input.visibility === "password_protected") {
    if (!input.password?.trim()) {
      return { ok: false, error: "Password is required for protected memorials." };
    }
    password_hash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  }

  const is_draft = input.status === "draft";
  console.log(
    "[createMemorial] input.status:",
    input.status,
    "=> is_draft:",
    is_draft
  );

  let slug = "";
  try {
    slug = await allocateUniqueMemorialSlug(supabase, requestedSlug);
  } catch (e) {
    return {
      ok: false,
      error: e instanceof Error ? e.message : "Could not generate memorial URL."
    };
  }

  function buildInsertRow(nextSlug: string) {
    return {
      owner_id: userId,
      type: input.type,
      full_name: input.fullName.trim(),
      slug: nextSlug,
      date_of_birth: input.dateOfBirth || null,
      date_of_death: input.dateOfDeath || null,
      city: input.city?.trim() || null,
      visibility: input.visibility,
      password_hash,
      is_draft,
      story: input.story ?? null,
      cover_image_url: resolveMemorialCardCoverUrl(
        input.coverImageUrl,
        input.galleryImageUrls?.[0] ?? null
      ),
      tags: normalizeTagArray(input.tags),
      seo_title: input.seoTitle?.trim() || null,
      seo_description: input.seoDescription?.trim() || null
    };
  }

  // Logs appear in the terminal where `npm run dev` runs (not the browser console).
  console.log("[createMemorial] auth.uid context: user.id =", user.id);

  let data:
    | {
        id: string;
        slug: string;
        owner_id: string;
        full_name: string;
        is_draft: boolean;
      }
    | null = null;
  let error: {
    code?: string;
    details?: string;
    hint?: string;
    message: string;
  } | null = null;

  for (let attempt = 0; attempt < 3; attempt++) {
    const insertRow = buildInsertRow(slug);
    console.log("[createMemorial] insert payload:", JSON.stringify(insertRow, null, 2));
    const result = await supabase
      .from("memorials")
      .insert(insertRow)
      .select("id, slug, owner_id, full_name, is_draft")
      .maybeSingle();
    data = result.data;
    error = result.error;
    if (!error) break;
    if (error.code !== "23505") break;
    try {
      slug = await allocateUniqueMemorialSlug(supabase, `${slug}-${attempt + 1}`);
    } catch {
      break;
    }
  }

  console.log("[createMemorial] Supabase insert data:", data);
  console.log("[createMemorial] Supabase insert error:", error);

  if (error) {
    const detail = [
      error.message,
      error.code ? `code=${error.code}` : "",
      error.details ? `details=${error.details}` : "",
      error.hint ? `hint=${error.hint}` : ""
    ]
      .filter(Boolean)
      .join(" | ");

    console.log("[createMemorial] full error object:", JSON.stringify(error, null, 2));

    if (error.code === "23505") {
      return {
        ok: false,
        error:
          "This memorial URL is already taken. Please edit the URL field and try again."
      };
    }

    // Surface DB/RLS/FK messages so you can debug in the UI too
    return {
      ok: false,
      error: `Save failed: ${detail}`
    };
  }

  if (!data) {
    console.warn(
      "[createMemorial] Insert reported no error but .select() returned no row (check RLS SELECT after INSERT)."
    );
    return {
      ok: false,
      error:
        "Row may have been created but could not be read back. Check Table Editor and server terminal logs."
    };
  }

  const gallery = input.galleryImageUrls ?? [];
  if (gallery.length > 0) {
    const gal = await replaceMemorialGalleryRows(supabase, data.id, gallery);
    if (!gal.ok) {
      return { ok: false, error: gal.error };
    }
  }

  return { ok: true, slug: data.slug };
}
