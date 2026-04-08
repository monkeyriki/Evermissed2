"use server";

import bcrypt from "bcryptjs";
import { getSupabaseServerClient } from "@/lib/supabaseServer";
import { replaceMemorialGalleryRows } from "@/app/memorials/actions/syncMemorialGallery";
import { normalizeTagArray } from "@/lib/memorialTags";
import { getEffectiveHostingPlan } from "@/lib/memorialHostingPlan";
import { resolveMemorialCardCoverUrl } from "@/lib/memorialCardCover";

type UpdateMemorialInput = {
  id: string;
  type: "human" | "pet";
  fullName: string;
  slug: string;
  dateOfBirth?: string;
  dateOfDeath?: string;
  city?: string;
  visibility: "public" | "unlisted" | "password_protected";
  password?: string;
  status: "draft" | "publish";
  story: string | null;
  coverImageUrl: string | null;
  galleryImageUrls?: string[];
  tags?: string[];
  adsFree?: boolean;
  seoTitle?: string;
  seoDescription?: string;
};

const BCRYPT_ROUNDS = 12;

type UpdateMemorialResult = {
  ok: boolean;
  error?: string;
};

export async function updateMemorialAction(
  input: UpdateMemorialInput
): Promise<UpdateMemorialResult> {
  const todayIso = new Date().toISOString().slice(0, 10);
  if (input.dateOfDeath && input.dateOfDeath > todayIso) {
    return { ok: false, error: "Date of death cannot be in the future." };
  }

  const supabase = await getSupabaseServerClient();

  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "You must be signed in to edit a memorial." };
  }

  const { data: existing, error: fetchError } = await supabase
    .from("memorials")
    .select("id, owner_id, visibility, password_hash, hosting_plan, plan_expires_at")
    .eq("id", input.id)
    .maybeSingle();

  if (fetchError || !existing) {
    return { ok: false, error: "Memorial not found." };
  }

  const { data: profile } = await supabase
    .from("profiles")
    .select("role")
    .eq("id", user.id)
    .maybeSingle();
  const isAdmin = profile?.role === "admin";

  if (existing.owner_id !== user.id && !isAdmin) {
    return { ok: false, error: "You do not have permission to edit this memorial." };
  }

  const updates: Record<string, unknown> = {
    type: input.type,
    full_name: input.fullName,
    slug: input.slug,
    visibility: input.visibility,
    is_draft: input.status === "draft",
    story: input.story,
    cover_image_url: resolveMemorialCardCoverUrl(
      input.coverImageUrl,
      input.galleryImageUrls?.[0] ?? null
    )
  };

  updates.date_of_birth = input.dateOfBirth ?? null;
  updates.date_of_death = input.dateOfDeath ?? null;
  updates.city = input.city ?? null;
  updates.tags = normalizeTagArray(input.tags);
  updates.seo_title = input.seoTitle?.trim() || null;
  updates.seo_description = input.seoDescription?.trim() || null;

  const nextVisibility = input.visibility;
  const prevVisibility = existing.visibility;
  const nextPassword = input.password?.trim();

  if (nextVisibility === "password_protected") {
    if (nextPassword) {
      updates.password_hash = await bcrypt.hash(nextPassword, BCRYPT_ROUNDS);
    } else if (!existing.password_hash) {
      return {
        ok: false,
        error: "Password is required when enabling password protection."
      };
    }
    // If no new password and an existing hash is present, keep existing password_hash.
  } else if (prevVisibility === "password_protected") {
    // Leaving protected mode: clear password hash.
    updates.password_hash = null;
  }

  const effectivePlan = getEffectiveHostingPlan({
    hosting_plan: existing.hosting_plan,
    plan_expires_at: existing.plan_expires_at
  });

  if (effectivePlan === "basic") {
    updates.ads_free = false;
  }

  const { error: updateError } = await supabase
    .from("memorials")
    .update(updates)
    .eq("id", input.id);

  if (updateError) {
    return { ok: false, error: "Failed to update memorial. Please try again." };
  }

  const gallery = input.galleryImageUrls;
  if (gallery !== undefined) {
    const gal = await replaceMemorialGalleryRows(supabase, input.id, gallery);
    if (!gal.ok) {
      return { ok: false, error: gal.error };
    }
  }

  return { ok: true };
}

