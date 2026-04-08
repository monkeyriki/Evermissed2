"use client";

import { useEffect, useState } from "react";

import { MEMORIAL_CARD_COVER_PLACEHOLDER } from "@/lib/memorialCardCover";

type SafeCoverImageProps = {
  src: string;
  alt?: string;
  className?: string;
  loading?: "lazy" | "eager";
  decoding?: "async" | "auto" | "sync";
};

/** Remote cover `<img>` with load-error fallback (must be a Client Component for `onError`). */
export function SafeCoverImage({
  src,
  alt = "",
  className,
  loading = "lazy",
  decoding = "async"
}: SafeCoverImageProps) {
  const [currentSrc, setCurrentSrc] = useState(src);

  useEffect(() => {
    setCurrentSrc(src);
  }, [src]);

  return (
    // eslint-disable-next-line @next/next/no-img-element -- remote Supabase URLs vary by project
    <img
      src={currentSrc}
      alt={alt}
      loading={loading}
      decoding={decoding}
      onError={() => {
        setCurrentSrc((prev) =>
          prev === MEMORIAL_CARD_COVER_PLACEHOLDER ? prev : MEMORIAL_CARD_COVER_PLACEHOLDER
        );
      }}
      className={className}
    />
  );
}
