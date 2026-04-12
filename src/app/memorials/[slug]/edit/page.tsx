import { redirect, notFound } from "next/navigation";
import { getSupabaseServerClient } from "@/lib/supabaseServer";
import EditMemorialClient from "./EditMemorialClient";

type RouteSlugParams = { slug?: string };
type RouteSlugParamsInput = RouteSlugParams | Promise<RouteSlugParams>;

async function resolveSlug(paramsInput: RouteSlugParamsInput): Promise<string | null> {
  const params = await paramsInput;
  const rawSlug = params?.slug;
  if (!rawSlug || typeof rawSlug !== "string") return null;
  const slug = rawSlug.trim().toLowerCase();
  return slug.length > 0 ? slug : null;
}

export default async function EditMemorialPage({
  params
}: {
  params: RouteSlugParamsInput;
}) {
  const supabase = await getSupabaseServerClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  const slug = await resolveSlug(params);
  if (!slug) return notFound();

  const { data: memorial } = await supabase
    .from("memorials")
    .select(
      "id, slug, owner_id, type, full_name, date_of_birth, date_of_death, city, state, visibility, is_draft, story, cover_image_url, tags, ads_free, hosting_plan, plan_expires_at"
    )
    .eq("slug", slug)
    .maybeSingle();

  if (!memorial) {
    return notFound();
  }

  // Basic auth: only owner or admin can access edit page.
  let role: string | null = null;
  if (user) {
    const { data: profile } = await supabase
      .from("profiles")
      .select("role")
      .eq("id", user.id)
      .maybeSingle();
    role = profile?.role ?? null;
  }

  const isOwner = !!user && memorial.owner_id === user.id;
  const isAdmin = role === "admin";

  if (!user) {
    redirect(
      `/auth/login?next=${encodeURIComponent(`/memorials/${slug}/edit`)}`
    );
  }

  if (!isOwner && !isAdmin) {
    redirect(`/memorials/${slug}`);
  }

  const { data: galleryRows } = await supabase
    .from("memorial_media")
    .select("url")
    .eq("memorial_id", memorial.id)
    .order("position", { ascending: true });

  type PurchaserProfileEmbed =
    | { display_name: string | null }
    | { display_name: string | null }[]
    | null
    | undefined;

  function profileDisplayNameFromEmbed(embed: PurchaserProfileEmbed): string | null {
    if (embed == null) return null;
    const row = Array.isArray(embed) ? embed[0] : embed;
    return row?.display_name ?? null;
  }

  let pendingGuestbookComments: {
    id: string;
    message: string | null;
    created_at: string;
    guest_name: string | null;
    purchaser_id: string | null;
    purchaser_display_name: string | null;
  }[] = [];

  if (isOwner) {
    const { data: pendingRows } = await supabase
      .from("virtual_tributes")
      .select(
        "id, message, created_at, guest_name, purchaser_id, purchaser_profile:purchaser_id ( display_name )"
      )
      .eq("memorial_id", memorial.id)
      .eq("is_approved", false)
      .is("store_item_id", null)
      .order("created_at", { ascending: false });

    pendingGuestbookComments = (pendingRows ?? []).map((row) => {
      const r = row as {
        id: string;
        message: string | null;
        created_at: string;
        guest_name: string | null;
        purchaser_id: string | null;
        purchaser_profile?: PurchaserProfileEmbed;
      };
      return {
        id: r.id,
        message: r.message,
        created_at: r.created_at,
        guest_name: r.guest_name,
        purchaser_id: r.purchaser_id,
        purchaser_display_name: profileDisplayNameFromEmbed(r.purchaser_profile)
      };
    });
  }

  const memorialWithGallery = {
    ...memorial,
    gallery_image_urls: galleryRows?.map((r) => (r as any).url) ?? []
  };

  return (
    <EditMemorialClient
      memorial={memorialWithGallery as any}
      isMemorialOwner={isOwner}
      pendingGuestbookComments={pendingGuestbookComments}
    />
  );
}

