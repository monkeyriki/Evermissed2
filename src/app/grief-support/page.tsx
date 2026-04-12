import type { Metadata } from "next";
import { MemorialPageShell } from "@/components/memorial/MemorialPageShell";
import { ComingSoonContent } from "@/components/marketing/ComingSoonContent";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `Grief Support — ${SITE_NAME}`,
  description: `Compassionate resources and support for families using ${SITE_NAME}.`
};

export default function GriefSupportPage() {
  return (
    <MemorialPageShell
      title="Grief support"
      subtitle="Resources for navigating loss together"
      eyebrow="Resources"
      maxWidth="3xl"
      contentClassName="mt-8"
    >
      <ComingSoonContent topicLabel="Grief support content" />
    </MemorialPageShell>
  );
}
