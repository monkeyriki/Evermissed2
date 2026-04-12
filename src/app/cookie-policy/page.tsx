import type { Metadata } from "next";
import { MemorialPageShell } from "@/components/memorial/MemorialPageShell";
import { ComingSoonContent } from "@/components/marketing/ComingSoonContent";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: `Cookie Policy — ${SITE_NAME}`,
  description: `How ${SITE_NAME} uses cookies and similar technologies.`
};

export default function CookiePolicyPage() {
  return (
    <MemorialPageShell
      title="Cookie policy"
      subtitle="Transparency about cookies on our site"
      eyebrow="Legal"
      maxWidth="3xl"
      contentClassName="mt-8"
    >
      <ComingSoonContent topicLabel="Our full cookie policy" />
    </MemorialPageShell>
  );
}
