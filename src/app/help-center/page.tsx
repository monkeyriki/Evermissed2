import type { Metadata } from "next";
import { MemorialPageShell } from "@/components/memorial/MemorialPageShell";
import { ComingSoonContent } from "@/components/marketing/ComingSoonContent";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `Help Center — ${SITE_NAME}`,
  description: `Help articles and FAQs for using ${SITE_NAME}.`
};

export default function HelpCenterPage() {
  return (
    <MemorialPageShell
      title="Help Center"
      subtitle="Guides and answers for your memorial"
      eyebrow="Resources"
      maxWidth="3xl"
      contentClassName="mt-8"
    >
      <ComingSoonContent topicLabel="The help center" />
    </MemorialPageShell>
  );
}
