"use server";

import { requireAdmin } from "@/lib/requireAdmin";

export type MemorialAdminActionResult =
  | { ok: true }
  | { ok: false; error: string };

type GrantPlanInput = {
  memorialId: string;
  plan: "premium" | "lifetime";
};

type AwardTributeInput = {
  memorialId: string;
  storeItemId: string;
};

/** Super-admin: permanently delete a memorial and dependent rows (DB cascades). */
export async function deleteMemorialAsAdminAction(
  memorialId: string
): Promise<MemorialAdminActionResult> {
  const guard = await requireAdmin();
  if (!guard.ok || !guard.user) return { ok: false, error: guard.error };

  const id = memorialId?.trim();
  if (!id) return { ok: false, error: "Invalid memorial." };

  const { error } = await guard.supabase.from("memorials").delete().eq("id", id);

  if (error) {
    console.error("[deleteMemorialAsAdminAction]", error);
    return { ok: false, error: "Could not remove memorial." };
  }
  return { ok: true };
}

export async function manualGrantPlanAction(
  input: GrantPlanInput
): Promise<MemorialAdminActionResult> {
  const guard = await requireAdmin();
  if (!guard.ok || !guard.user) return { ok: false, error: guard.error };

  const memorialId = input.memorialId?.trim();
  if (!memorialId) return { ok: false, error: "Invalid memorial." };
  if (input.plan !== "premium" && input.plan !== "lifetime") {
    return { ok: false, error: "Invalid plan." };
  }

  const now = Date.now();
  const planExpiresAt =
    input.plan === "premium"
      ? new Date(now + 30 * 24 * 60 * 60 * 1000).toISOString()
      : new Date("2099-12-31T23:59:59.000Z").toISOString();

  const { error } = await guard.supabase
    .from("memorials")
    .update({
      hosting_plan: input.plan,
      plan_expires_at: planExpiresAt
    })
    .eq("id", memorialId);

  if (error) {
    console.error("[manualGrantPlanAction]", error);
    return { ok: false, error: "Could not grant hosting plan." };
  }

  return { ok: true };
}

export async function manualAwardTributeAction(
  input: AwardTributeInput
): Promise<MemorialAdminActionResult> {
  const guard = await requireAdmin();
  if (!guard.ok || !guard.user) return { ok: false, error: guard.error };

  const memorialId = input.memorialId?.trim();
  const storeItemId = input.storeItemId?.trim();
  if (!memorialId || !storeItemId) {
    return { ok: false, error: "Invalid memorial or store item." };
  }

  const { data: storeItem, error: storeItemError } = await guard.supabase
    .from("store_items")
    .select("id, is_premium")
    .eq("id", storeItemId)
    .eq("is_active", true)
    .maybeSingle();

  if (storeItemError || !storeItem) {
    return { ok: false, error: "Store item not found or inactive." };
  }

  const highlightUntil = storeItem.is_premium
    ? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString()
    : null;

  const adminGrantOrderId = `admin_grant:${guard.user.id}:${Date.now()}`;
  const tributeInsertRow = {
    memorial_id: memorialId,
    purchaser_id: guard.user.id,
    message: "Awarded by admin (payment bypass).",
    store_item_id: storeItemId,
    order_id: adminGrantOrderId,
    is_approved: true,
    highlight_until: highlightUntil
  } as any;

  const { error } = await guard.supabase.from("virtual_tributes").insert(tributeInsertRow);

  if (error) {
    console.error("[manualAwardTributeAction]", error);
    return { ok: false, error: "Could not award tribute." };
  }

  return { ok: true };
}
