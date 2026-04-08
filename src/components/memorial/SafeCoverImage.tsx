"use client";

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
  return (
    // eslint-disable-next-line @next/next/no-img-element -- remote Supabase URLs vary by project
    <img
      src={src}
      alt={alt}
      loading={loading}
      decoding={decoding}
      onError={(e) => {
        e.currentTarget.style.display = "none";
      }}
      className={className}
    />
  );
}
