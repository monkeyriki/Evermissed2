import { getSupabaseServerClient } from "@/lib/supabaseServer";
import {
  HOMEPAGE_SEO_DESCRIPTION_KEY,
  HOMEPAGE_SEO_TITLE_KEY,
  getHomepageSeoAdminDraft
} from "@/lib/homepageSeo";
import { getMemorialCategoryLabels } from "@/lib/memorialCategoryLabels";
import CategoryLabelsSettingsSection from "./CategoryLabelsSettingsSection";
import HomepageSeoSection from "./HomepageSeoSection";
import SettingsClient from "./SettingsClient";

const HIDDEN_PLATFORM_KEYS = new Set([
  HOMEPAGE_SEO_TITLE_KEY,
  HOMEPAGE_SEO_DESCRIPTION_KEY
]);

export default async function AdminSettingsPage() {
  const supabase = await getSupabaseServerClient();
  const [{ data: settings }, categoryLabels, homepageSeoDraft] = await Promise.all([
    supabase.from("platform_settings").select("id, key, value").order("key", { ascending: true }),
    getMemorialCategoryLabels(),
    getHomepageSeoAdminDraft(supabase)
  ]);

  const settingsForTable = (settings ?? []).filter(
    (row) => !HIDDEN_PLATFORM_KEYS.has(row.key)
  );

  return (
    <div className="space-y-6">
      <h1 className="font-serif text-3xl font-semibold tracking-tight text-slate-900">
        Platform settings
      </h1>
      <p className="text-sm text-slate-600">
        Manage global configuration values.
      </p>

      <CategoryLabelsSettingsSection initial={categoryLabels} />

      <HomepageSeoSection
        initialTitle={homepageSeoDraft.title}
        initialDescription={homepageSeoDraft.description}
      />

      <div>
        <SettingsClient initial={settingsForTable as any} />
      </div>
    </div>
  );
}
