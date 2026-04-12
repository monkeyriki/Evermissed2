import type { Metadata } from "next";
import { MemorialPageShell } from "@/components/memorial/MemorialPageShell";
import { ComingSoonContent } from "@/components/marketing/ComingSoonContent";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `Accessibility — ${SITE_NAME}`,
  description: `Accessibility commitment and information for ${SITE_NAME}.`
};

export default function AccessibilityPage() {
  return (
    <MemorialPageShell
      title="Accessibility"
      subtitle="Our commitment to an inclusive experience"
      eyebrow="Legal"
      maxWidth="3xl"
      contentClassName="mt-8"
    >
      <ComingSoonContent topicLabel="Our accessibility statement" />
    </MemorialPageShell>
  );
}
