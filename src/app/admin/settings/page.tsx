import { getSupabaseServerClient } from "@/lib/supabaseServer";
import { getMemorialCategoryLabels } from "@/lib/memorialCategoryLabels";
import CategoryLabelsSettingsSection from "./CategoryLabelsSettingsSection";
import SettingsClient from "./SettingsClient";

export default async function AdminSettingsPage() {
  const supabase = await getSupabaseServerClient();
  const [{ data: settings }, categoryLabels] = await Promise.all([
    supabase.from("platform_settings").select("id, key, value").order("key", { ascending: true }),
    getMemorialCategoryLabels()
  ]);

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl font-semibold tracking-tight text-slate-900">
        Platform settings
      </h1>
      <p className="text-sm text-slate-600">
        Manage global configuration values.
      </p>

      <CategoryLabelsSettingsSection initial={categoryLabels} />

      <div>
        <SettingsClient initial={(settings ?? []) as any} />
      </div>
    </div>
  );
}
