import type { Metadata } from "next";
import { MemorialPageShell } from "@/components/memorial/MemorialPageShell";
import { ComingSoonContent } from "@/components/marketing/ComingSoonContent";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `Press — ${SITE_NAME}`,
  description: `Press kit and media inquiries for ${SITE_NAME}.`
};

export default function PressPage() {
  return (
    <MemorialPageShell
      title="Press"
      subtitle="Media resources and announcements"
      eyebrow="Company"
      maxWidth="3xl"
      contentClassName="mt-8"
    >
      <ComingSoonContent topicLabel="Our press room" />
    </MemorialPageShell>
  );
}
