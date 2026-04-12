import type { Metadata } from "next";
import { MemorialPageShell } from "@/components/memorial/MemorialPageShell";
import { ComingSoonContent } from "@/components/marketing/ComingSoonContent";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `Blog — ${SITE_NAME}`,
  description: `Stories, updates, and resources from ${SITE_NAME}.`
};

export default function BlogPage() {
  return (
    <MemorialPageShell
      title="Blog"
      subtitle="Updates and stories from our community"
      eyebrow={SITE_NAME}
      maxWidth="3xl"
      contentClassName="mt-8"
    >
      <ComingSoonContent topicLabel="Our blog" />
    </MemorialPageShell>
  );
}
