import Link from "next/link";
import { getSupabaseServerClient } from "@/lib/supabaseServer";
import type { ManualAwardedTributeRow } from "./actions";
import MemorialsAdminClient from "./MemorialsAdminClient";

const PAGE_SIZE = 25;

export default async function AdminMemorialsPage({
  searchParams
}: {
  searchParams?: { q?: string; page?: string };
}) {
  const supabase = await getSupabaseServerClient();
  const q = (searchParams?.q ?? "").trim();
  const page = Math.max(1, Number.parseInt(searchParams?.page ?? "1", 10) || 1);
  const from = (page - 1) * PAGE_SIZE;
  const to = from + PAGE_SIZE - 1;

  let query = supabase
    .from("memorials")
    .select(
      "id, slug, full_name, owner_id, visibility, is_draft, created_at, hosting_plan, plan_expires_at",
      {
      count: "exact"
      }
    )
    .order("created_at", { ascending: false })
    .range(from, to);

  if (q) {
    const esc = q.replace(/[%_]/g, "\\$&");
    query = query.or(`full_name.ilike.%${esc}%,slug.ilike.%${esc}%`);
  }

  const { data: rows, count, error } = await query;

  if (error) {
    console.error("[AdminMemorialsPage]", error);
  }

  const memorials = rows ?? [];
  const total = count ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));

  let initialManualTributes: ManualAwardedTributeRow[] = [];
  if (memorials.length > 0) {
    const memorialIds = memorials.map((m) => m.id);
    const { data: vtRows } = await supabase
      .from("virtual_tributes")
      .select(
        "id, memorial_id, created_at, highlight_until, message, store_item_id, order_id"
      )
      .in("memorial_id", memorialIds)
      .like("order_id", "admin_grant%");

    const filtered =
      vtRows?.filter((r) =>
        String((r as { order_id?: string }).order_id ?? "").startsWith(
          "admin_grant:"
        )
      ) ?? [];

    const storeIds = [
      ...new Set(
        filtered.map((r) => (r as { store_item_id: string }).store_item_id)
      )
    ];
    const nameById = new Map<string, string | null>();
    if (storeIds.length > 0) {
      const { data: sis } = await supabase
        .from("store_items")
        .select("id, name")
        .in("id", storeIds);
      for (const s of sis ?? []) {
        nameById.set(s.id, s.name);
      }
    }

    initialManualTributes = filtered.map((r) => {
      const row = r as {
        id: string;
        memorial_id: string;
        created_at: string;
        highlight_until: string | null;
        message: string | null;
        store_item_id: string;
      };
      return {
        id: row.id,
        memorial_id: row.memorial_id,
        created_at: row.created_at,
        highlight_until: row.highlight_until,
        message: row.message,
        store_item_id: row.store_item_id,
        store_item_name: nameById.get(row.store_item_id) ?? null
      };
    });
  }

  const { data: storeItems, error: storeItemsError } = await supabase
    .from("store_items")
    .select("id, name, is_premium")
    .eq("is_active", true)
    .order("name", { ascending: true });

  if (storeItemsError) {
    console.error("[AdminMemorialsPage.storeItems]", storeItemsError);
  }

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl font-semibold tracking-tight text-slate-900">
        Memorials (takedown)
      </h1>
      <p className="text-sm text-slate-600">
        Search all memorials and permanently delete abusive pages. This cannot be undone.
      </p>

      <div>
        <MemorialsAdminClient
          initialMemorials={memorials}
          initialManualTributes={initialManualTributes}
          storeItems={storeItems ?? []}
          total={total}
          page={page}
          totalPages={totalPages}
          initialQuery={q}
        />
      </div>

      <p className="text-xs text-slate-500">
        Tip: you can also remove a memorial from{" "}
        <Link
          href="/admin/reports"
          className="rounded-md text-amber-700 underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/70 focus-visible:ring-offset-2"
        >
          Reports
        </Link>{" "}
        when it was flagged.
      </p>
    </div>
  );
}
