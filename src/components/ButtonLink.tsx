import Link from "next/link";
import type { ReactNode } from "react";
import { buttonVisualClassName, type ButtonVariant } from "@/components/buttonStyles";

type Props = {
  href: string;
  children: ReactNode;
  variant?: ButtonVariant;
  className?: string;
};

/**
 * Next.js `<Link>` with the same look as `<Button />`. Use instead of
 * `<Link><button /></Link>` (invalid HTML; breaks navigation in some browsers).
 */
export function ButtonLink({
  href,
  children,
  variant = "primary",
  className = ""
}: Props) {
  return (
    <Link href={href} className={buttonVisualClassName(variant, className)}>
      {children}
    </Link>
  );
}
