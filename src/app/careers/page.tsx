import type { Metadata } from "next";
import { MemorialPageShell } from "@/components/memorial/MemorialPageShell";
import { ComingSoonContent } from "@/components/marketing/ComingSoonContent";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `Careers — ${SITE_NAME}`,
  description: `Career opportunities at ${SITE_NAME}.`
};

export default function CareersPage() {
  return (
    <MemorialPageShell
      title="Careers"
      subtitle="Join a team that cares about honoring every life"
      eyebrow="Company"
      maxWidth="3xl"
      contentClassName="mt-8"
    >
      <ComingSoonContent topicLabel="Careers at Evermissed" />
    </MemorialPageShell>
  );
}
