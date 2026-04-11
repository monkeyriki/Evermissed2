"use server";

import { computeStackedPremiumHighlightUntilIso } from "@/lib/premiumCandleHighlightUntil";
import { requireAdmin } from "@/lib/requireAdmin";

export type MemorialAdminActionResult =
  | { ok: true }
  | { ok: false; error: string };

/** Hosting fields returned after grant/revoke for client state sync. */
export type MemorialHostingSnapshot = {
  id: string;
  hosting_plan: "basic" | "premium" | "lifetime" | null;
  plan_expires_at: string | null;
};

/** Admin-awarded paid tributes (`order_id` starts with `admin_grant:`). */
export type ManualAwardedTributeRow = {
  id: string;
  memorial_id: string;
  created_at: string;
  highlight_until: string | null;
  message: string | null;
  store_item_id: string;
  store_item_name: string | null;
};

export type GrantPlanResult =
  | { ok: true; memorial: MemorialHostingSnapshot }
  | { ok: false; error: string };

export type AwardTributeResult =
  | { ok: true; tribute: ManualAwardedTributeRow }
  | { ok: false; error: string };

export type RevokePlanResult =
  | { ok: true; memorial: MemorialHostingSnapshot }
  | { ok: false; error: string };

export type DeleteTributeResult =
  | { ok: true; tributeId: string; memorialId: string }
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
): Promise<GrantPlanResult> {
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

  const { data: updated, error } = await guard.supabase
    .from("memorials")
    .update({
      hosting_plan: input.plan,
      plan_expires_at: planExpiresAt
    })
    .eq("id", memorialId)
    .select("id, hosting_plan, plan_expires_at")
    .maybeSingle();

  if (error || !updated) {
    console.error("[manualGrantPlanAction]", error);
    return { ok: false, error: "Could not grant hosting plan." };
  }

  return {
    ok: true,
    memorial: {
      id: updated.id,
      hosting_plan: updated.hosting_plan,
      plan_expires_at: updated.plan_expires_at
    }
  };
}

export async function manualAwardTributeAction(
  input: AwardTributeInput
): Promise<AwardTributeResult> {
  const guard = await requireAdmin();
  if (!guard.ok || !guard.user) return { ok: false, error: guard.error };

  const memorialId = input.memorialId?.trim();
  const storeItemId = input.storeItemId?.trim();
  if (!memorialId || !storeItemId) {
    return { ok: false, error: "Invalid memorial or store item." };
  }

  const { data: storeItem, error: storeItemError } = await guard.supabase
    .from("store_items")
    .select("id, name, is_premium, highlight_duration_days")
    .eq("id", storeItemId)
    .eq("is_active", true)
    .maybeSingle();

  if (storeItemError || !storeItem) {
    return { ok: false, error: "Store item not found or inactive." };
  }

  let highlightDays = 30;
  if (storeItem.highlight_duration_days != null) {
    const n = Number(storeItem.highlight_duration_days);
    if (Number.isFinite(n)) {
      highlightDays = Math.min(365, Math.max(1, Math.floor(n)));
    }
  }

  const highlightUntil = storeItem.is_premium
    ? await computeStackedPremiumHighlightUntilIso(
        guard.supabase,
        memorialId,
        highlightDays
      )
    : null;

  const adminGrantOrderId = `admin_grant:${guard.user.id}:${Date.now()}`;
  const tributeInsertRow = {
    memorial_id: memorialId,
    purchaser_id: guard.user.id,
    /** No internal/admin copy shown to visitors — item name + spotlight carry the meaning. */
    message: "",
    store_item_id: storeItemId,
    order_id: adminGrantOrderId,
    is_approved: true,
    highlight_until: highlightUntil
  } as any;

  const { data: inserted, error } = await guard.supabase
    .from("virtual_tributes")
    .insert(tributeInsertRow)
    .select("id, memorial_id, created_at, highlight_until, message, store_item_id")
    .maybeSingle();

  if (error || !inserted) {
    console.error("[manualAwardTributeAction]", error);
    return { ok: false, error: "Could not award tribute." };
  }

  return {
    ok: true,
    tribute: {
      id: inserted.id,
      memorial_id: inserted.memorial_id,
      created_at: inserted.created_at,
      highlight_until: inserted.highlight_until,
      message: inserted.message,
      store_item_id: inserted.store_item_id,
      store_item_name: storeItem.name ?? null
    }
  };
}

/** Resets memorial hosting to Basic (admin bypass revoke). */
export async function revokeHostingPlanAsAdminAction(
  memorialId: string
): Promise<RevokePlanResult> {
  const guard = await requireAdmin();
  if (!guard.ok || !guard.user) return { ok: false, error: guard.error };

  const id = memorialId?.trim();
  if (!id) return { ok: false, error: "Invalid memorial." };

  const { data: updated, error } = await guard.supabase
    .from("memorials")
    .update({
      hosting_plan: "basic",
      plan_expires_at: null,
      stripe_subscription_id: null,
      last_hosting_checkout_session_id: null
    })
    .eq("id", id)
    .select("id, hosting_plan, plan_expires_at")
    .maybeSingle();

  if (error || !updated) {
    console.error("[revokeHostingPlanAsAdminAction]", error);
    return { ok: false, error: "Could not revoke hosting plan." };
  }

  return {
    ok: true,
    memorial: {
      id: updated.id,
      hosting_plan: updated.hosting_plan,
      plan_expires_at: updated.plan_expires_at
    }
  };
}

/** Deletes an admin-awarded tribute (order_id prefix `admin_grant:`). */
export async function deleteManualAwardedTributeAction(
  tributeId: string
): Promise<DeleteTributeResult> {
  const guard = await requireAdmin();
  if (!guard.ok || !guard.user) return { ok: false, error: guard.error };

  const tid = tributeId?.trim();
  if (!tid) return { ok: false, error: "Invalid tribute." };

  const { data: row, error: fetchErr } = await guard.supabase
    .from("virtual_tributes")
    .select("id, memorial_id, order_id")
    .eq("id", tid)
    .maybeSingle();

  if (fetchErr || !row) {
    return { ok: false, error: "Tribute not found." };
  }

  const orderId = String(row.order_id ?? "");
  if (!orderId.startsWith("admin_grant:")) {
    return { ok: false, error: "Only admin-awarded tributes can be removed here." };
  }

  const { error: delErr } = await guard.supabase
    .from("virtual_tributes")
    .delete()
    .eq("id", tid);

  if (delErr) {
    console.error("[deleteManualAwardedTributeAction]", delErr);
    return { ok: false, error: "Could not delete tribute." };
  }

  return { ok: true, tributeId: tid, memorialId: row.memorial_id };
}
