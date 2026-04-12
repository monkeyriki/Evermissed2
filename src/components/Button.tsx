import type { ButtonHTMLAttributes, ReactNode } from "react";
import { buttonVisualClassName, type ButtonVariant } from "@/components/buttonStyles";

type ButtonProps = {
  children: ReactNode;
  /** `accent` = warm CTA (memorial brand), avoids fighting Tailwind overrides */
  variant?: ButtonVariant;
} & ButtonHTMLAttributes<HTMLButtonElement>;

export function Button({ children, variant = "primary", className = "", ...props }: ButtonProps) {
  return (
    <button className={buttonVisualClassName(variant, className)} {...props}>
      {children}
    </button>
  );
}
