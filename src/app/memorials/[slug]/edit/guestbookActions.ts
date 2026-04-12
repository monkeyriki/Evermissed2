"use server";

import { getSupabaseServerClient } from "@/lib/supabaseServer";

type ApproveGuestbookResult = {
  ok: boolean;
  error?: string;
};

/**
 * Approve a pending free-text guestbook comment. Memorial owner only (owner_id check).
 */
export async function approveGuestbookCommentAction(
  tributeId: string
): Promise<ApproveGuestbookResult> {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) {
    return { ok: false, error: "You must be signed in." };
  }

  const id = tributeId?.trim();
  if (!id) {
    return { ok: false, error: "Invalid comment." };
  }

  const { data: tribute, error: tributeError } = await supabase
    .from("virtual_tributes")
    .select("id, memorial_id, is_approved, store_item_id")
    .eq("id", id)
    .maybeSingle();

  if (tributeError || !tribute) {
    return { ok: false, error: "Comment not found." };
  }

  if (tribute.is_approved) {
    return { ok: true };
  }

  if (tribute.store_item_id) {
    return {
      ok: false,
      error: "This entry is not a pending guestbook comment."
    };
  }

  const { data: memorial } = await supabase
    .from("memorials")
    .select("owner_id")
    .eq("id", tribute.memorial_id)
    .maybeSingle();

  if (!memorial || memorial.owner_id !== user.id) {
    return {
      ok: false,
      error: "You do not have permission to approve this comment."
    };
  }

  const { error: updateError } = await supabase
    .from("virtual_tributes")
    .update({ is_approved: true })
    .eq("id", id);

  if (updateError) {
    return { ok: false, error: "Failed to approve comment." };
  }

  return { ok: true };
}
