import Link from "next/link";
import { getSupabaseServerClient } from "@/lib/supabaseServer";
import MemorialCard from "@/components/memorial/MemorialCard";
import DirectoryFilters from "@/components/memorial/DirectoryFilters";
import { MemorialPageShell } from "@/components/memorial/MemorialPageShell";
import { DirectoryPaginationControls } from "@/components/memorial/DirectoryPaginationControls";
import {
  buildMemorialDirectoryQueryString,
  directoryHasAdvancedFilters,
  parseTagsFilterParam,
  parseYearFilter,
  resolveMemorialDirectorySearchParams,
  type MemorialDirectorySearchParamsInput,
  type MemorialDirectorySearchParams
} from "@/app/memorials/directoryParams";
import { getMemorialCategoryLabels } from "@/lib/memorialCategoryLabels";
import { buildDirectoryAdsPayload } from "@/lib/memorialAds";
import { DirectoryLayoutWithAds } from "@/components/memorial/DirectoryLayoutWithAds";
import { fetchFirstGalleryImageUrlByMemorialId } from "@/lib/memorialCardCover";

export default async function MemorialsIndexPage({
  searchParams
}: {
  searchParams?: MemorialDirectorySearchParamsInput;
}) {
  const resolvedSearchParams = await resolveMemorialDirectorySearchParams(searchParams);
  const categoryLabels = await getMemorialCategoryLabels();
  const pageSize = 12;
  const pageRaw = resolvedSearchParams.page ?? "1";
  const page = Math.max(1, Number.parseInt(pageRaw, 10) || 1);
  const from = (page - 1) * pageSize;
  const supabase = await getSupabaseServerClient();
  const directoryAds = await buildDirectoryAdsPayload(supabase);

  let query = supabase
    .from("memorials")
    .select(
      "id, slug, type, full_name, date_of_birth, date_of_death, city, state, tags, story, cover_image_url"
    )
    .eq("visibility", "public")
    .eq("is_draft", false);

  let countQuery = supabase
    .from("memorials")
    .select("id", { count: "exact", head: true })
    .eq("visibility", "public")
    .eq("is_draft", false);

  if (resolvedSearchParams.search?.trim()) {
    query = query.ilike("full_name", `%${resolvedSearchParams.search.trim()}%`);
    countQuery = countQuery.ilike("full_name", `%${resolvedSearchParams.search.trim()}%`);
  }
  if (resolvedSearchParams.city?.trim()) {
    query = query.ilike("city", `%${resolvedSearchParams.city.trim()}%`);
    countQuery = countQuery.ilike("city", `%${resolvedSearchParams.city.trim()}%`);
  }
  if (resolvedSearchParams.state?.trim()) {
    query = query.ilike("state", `%${resolvedSearchParams.state.trim()}%`);
    countQuery = countQuery.ilike("state", `%${resolvedSearchParams.state.trim()}%`);
  }

  const bMin = parseYearFilter(resolvedSearchParams.birth_year_min);
  const bMax = parseYearFilter(resolvedSearchParams.birth_year_max);
  const dMin = parseYearFilter(resolvedSearchParams.death_year_min);
  const dMax = parseYearFilter(resolvedSearchParams.death_year_max);
  if (bMin != null) query = query.gte("birth_year", bMin);
  if (bMax != null) query = query.lte("birth_year", bMax);
  if (dMin != null) query = query.gte("death_year", dMin);
  if (dMax != null) query = query.lte("death_year", dMax);
  if (bMin != null) countQuery = countQuery.gte("birth_year", bMin);
  if (bMax != null) countQuery = countQuery.lte("birth_year", bMax);
  if (dMin != null) countQuery = countQuery.gte("death_year", dMin);
  if (dMax != null) countQuery = countQuery.lte("death_year", dMax);

  const tagFilters = parseTagsFilterParam(resolvedSearchParams.tags);
  if (tagFilters.length > 0) {
    query = query.overlaps("tags", tagFilters);
    countQuery = countQuery.overlaps("tags", tagFilters);
  }

  if (resolvedSearchParams.sort === "alpha") {
    query = query.order("full_name", { ascending: true });
  } else if (resolvedSearchParams.sort === "updated") {
    query = query.order("updated_at", { ascending: false });
  } else {
    query = query.order("created_at", { ascending: false });
  }

  const { data: memorials } = await query.range(from, from + pageSize - 1);
  const { count: totalCount } = await countQuery;
  const list = memorials ?? [];
  const total = totalCount ?? 0;
  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const currentPage = Math.min(page, totalPages);
  const hasPrev = currentPage > 1;
  const hasNext = currentPage < totalPages;
  const memorialIds = list.map((m) => m.id);
  const tributeCountByMemorialId = new Map<string, number>();
  const photoCountByMemorialId = new Map<string, number>();
  const firstGalleryByMemorialId =
    memorialIds.length > 0
      ? await fetchFirstGalleryImageUrlByMemorialId(supabase, memorialIds)
      : new Map<string, string>();

  if (memorialIds.length > 0) {
    const { data: tributeRows } = await supabase
      .from("virtual_tributes")
      .select("memorial_id")
      .in("memorial_id", memorialIds)
      .eq("is_approved", true);
    for (const t of tributeRows ?? []) {
      const memorialId = (t as any).memorial_id as string;
      tributeCountByMemorialId.set(
        memorialId,
        (tributeCountByMemorialId.get(memorialId) ?? 0) + 1
      );
    }

    const { data: mediaRows } = await supabase
      .from("memorial_media")
      .select("memorial_id")
      .in("memorial_id", memorialIds);
    for (const media of mediaRows ?? []) {
      const memorialId = (media as any).memorial_id as string;
      photoCountByMemorialId.set(
        memorialId,
        (photoCountByMemorialId.get(memorialId) ?? 0) + 1
      );
    }
  }

  const basePath = "/memorials";
  const hasFilters =
    resolvedSearchParams.search?.trim() ||
    resolvedSearchParams.city?.trim() ||
    resolvedSearchParams.state?.trim() ||
    (resolvedSearchParams.sort && resolvedSearchParams.sort !== "recent") ||
    directoryHasAdvancedFilters(resolvedSearchParams);

  return (
    <MemorialPageShell
      title="Memorials"
      subtitle="Browse public memorials with richer cards, full dates, story previews, and tribute stats."
      maxWidth="5xl"
      contentClassName="mt-6"
    >
      <DirectoryLayoutWithAds sidebarHtml={directoryAds.sidebarHtml}>
      <div className="mb-4 flex flex-wrap gap-2">
        <Link
          href="/memorials/humans"
          className="rounded-full border border-slate-200 bg-white px-4 py-1.5 text-sm font-medium text-slate-700 hover:border-[#e07a3f]/30 hover:text-[#c45d2c]"
        >
          {categoryLabels.humanPlural}
        </Link>
        <Link
          href="/memorials/pets"
          className="rounded-full border border-slate-200 bg-white px-4 py-1.5 text-sm font-medium text-slate-700 hover:border-[#e07a3f]/30 hover:text-[#c45d2c]"
        >
          {categoryLabels.petPlural}
        </Link>
      </div>

      <DirectoryFilters
        currentSearch={resolvedSearchParams.search}
        currentCity={resolvedSearchParams.city}
        currentState={resolvedSearchParams.state}
        currentSort={resolvedSearchParams.sort}
        currentBirthYearMin={resolvedSearchParams.birth_year_min}
        currentBirthYearMax={resolvedSearchParams.birth_year_max}
        currentDeathYearMin={resolvedSearchParams.death_year_min}
        currentDeathYearMax={resolvedSearchParams.death_year_max}
        currentTags={resolvedSearchParams.tags}
      />

      {list.length === 0 ? (
        <div className="mt-6 rounded-2xl border border-slate-200/90 bg-white/95 p-8 text-center shadow-md shadow-slate-400/10 backdrop-blur">
          {hasFilters ? (
            <>
              <p className="text-slate-600">No memorials match your search.</p>
              <Link
                href={basePath}
                className="mt-2 inline-block rounded-md text-sm font-medium text-amber-800 underline-offset-4 hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/70 focus-visible:ring-offset-2"
              >
                Clear filters
              </Link>
            </>
          ) : (
            <p className="text-slate-600">No memorials found yet.</p>
          )}
        </div>
      ) : (
        <div className="mt-6 grid items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {list.map((m) => (
            <MemorialCard
              key={m.id}
              name={m.full_name}
              type={m.type}
              dateOfBirth={m.date_of_birth}
              dateOfDeath={m.date_of_death}
              description={m.story}
              city={m.city}
              slug={m.slug}
              tags={m.tags ?? []}
              tributeCount={tributeCountByMemorialId.get(m.id) ?? 0}
              photosCount={photoCountByMemorialId.get(m.id) ?? 0}
              coverImageUrl={m.cover_image_url}
              firstGalleryImageUrl={firstGalleryByMemorialId.get(m.id)}
            />
          ))}
        </div>
      )}

      <DirectoryPaginationControls
        prevHref={
          hasPrev
            ? `${basePath}${buildMemorialDirectoryQueryString(
                resolvedSearchParams,
                currentPage - 1
              )}`
            : null
        }
        nextHref={
          hasNext
            ? `${basePath}${buildMemorialDirectoryQueryString(
                resolvedSearchParams,
                currentPage + 1
              )}`
            : null
        }
        currentPage={currentPage}
        totalPages={totalPages}
      />
      </DirectoryLayoutWithAds>
    </MemorialPageShell>
  );
}
