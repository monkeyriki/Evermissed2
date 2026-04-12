import Link from "next/link";

type Props = {
  /** Short label for the first paragraph, e.g. "Our blog" */
  topicLabel: string;
};

/**
 * Shared placeholder body for marketing routes not yet filled with full copy.
 */
export function ComingSoonContent({ topicLabel }: Props) {
  return (
    <article className="rounded-2xl border border-slate-200/90 bg-white/95 p-8 shadow-sm backdrop-blur sm:p-10">
      <p className="text-center font-serif text-2xl font-semibold text-slate-900">
        Coming soon
      </p>
      <p className="mx-auto mt-4 max-w-xl text-center text-sm leading-relaxed text-slate-600">
        {topicLabel} is on the way. We&apos;re building thoughtful content for our community.
      </p>
      <p className="mt-8 text-center text-sm text-slate-600">
        Questions?{" "}
        <Link
          href="/contact"
          className="font-medium text-amber-800 underline underline-offset-4 transition hover:text-amber-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-500/60 focus-visible:ring-offset-2"
        >
          Contact us
        </Link>
        {" · "}
        <Link
          href="/"
          className="font-medium text-slate-700 underline underline-offset-4 transition hover:text-slate-900 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-slate-400/60 focus-visible:ring-offset-2"
        >
          Home
        </Link>
      </p>
    </article>
  );
}
