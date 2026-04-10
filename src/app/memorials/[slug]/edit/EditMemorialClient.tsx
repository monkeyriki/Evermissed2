"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import MemorialForm, {
  type MemorialFormData
} from "@/components/memorial/MemorialForm";
import { updateMemorialAction } from "./actions";

type EditMemorialClientProps = {
  memorial: {
    id: string;
    slug: string;
    type: "human" | "pet";
    full_name: string;
    date_of_birth: string | null;
    date_of_death: string | null;
    city: string | null;
    visibility: "public" | "unlisted" | "password_protected";
    is_draft: boolean;
    story: string | null;
    cover_image_url: string | null;
    gallery_image_urls?: string[] | null;
    tags?: string[] | null;
    ads_free?: boolean | null;
    seo_title?: string | null;
    seo_description?: string | null;
    hosting_plan?: string | null;
    plan_expires_at?: string | null;
  };
};

export default function EditMemorialClient({ memorial }: EditMemorialClientProps) {
  const router = useRouter();
  const [isLoading, setIsLoading] = useState(false);
  const [serverError, setServerError] = useState<string | null>(null);

  async function handleSubmit(data: MemorialFormData) {
    setIsLoading(true);
    setServerError(null);

    const result = await updateMemorialAction({
      id: memorial.id,
      type: data.type,
      fullName: data.fullName,
      slug: data.slug,
      dateOfBirth: data.dateOfBirth,
      dateOfDeath: data.dateOfDeath,
      city: data.city,
      visibility: data.visibility,
      password: data.password,
      status: data.status,
      story: data.story ?? null,
      coverImageUrl: data.coverImageUrl ?? null,
      galleryImageUrls: data.galleryImageUrls ?? [],
      tags: data.tags ?? [],
      adsFree: data.adsFree === true,
      seoTitle: data.seoTitle,
      seoDescription: data.seoDescription
    });

    setIsLoading(false);

    if (!result.ok) {
      setServerError(result.error ?? null);
      throw new Error(result.error || "Failed to update memorial");
    }

    const pathSlug = (data.slug ?? "").trim().toLowerCase() || "memorial";
    router.push(`/memorials/${pathSlug}`);
  }

  return (
    <MemorialForm
      mode="edit"
      initialData={memorial}
      onSubmit={handleSubmit}
      isLoading={isLoading}
      serverBanner={serverError}
      shellSubtitle={`${memorial.full_name?.trim() || "Memorial"} · /memorials/${(memorial.slug ?? "").trim() || "memorial"}`}
    />
  );
}

