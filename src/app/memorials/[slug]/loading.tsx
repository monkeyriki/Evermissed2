export default function MemorialDetailLoading() {
  return (
    <div className="relative min-h-screen overflow-hidden px-4 py-10">
      <p className="sr-only">Loading memorial…</p>
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-48 bg-gradient-to-b from-amber-100/35 via-sky-50/15 to-transparent"
        aria-hidden
      />
      <div className="relative mx-auto flex w-full max-w-7xl flex-col gap-6 lg:flex-row lg:items-start lg:gap-8">
        <div className="relative mx-auto w-full max-w-4xl flex-1 space-y-8 rounded-[2rem] border border-slate-200/90 bg-white/95 p-8 shadow-xl shadow-slate-400/10 backdrop-blur">
          {/* Hero: profile circle + title bars (native skeleton, no extra libs) */}
          <header className="space-y-3 border-b border-slate-100 pb-6">
            <div className="h-3 w-28 animate-pulse rounded bg-slate-200" />
            <div className="flex flex-wrap items-start gap-4 gap-y-3">
              <div
                className="h-24 w-24 shrink-0 animate-pulse rounded-full bg-slate-200 ring-2 ring-slate-100"
                aria-hidden
              />
              <div className="min-w-0 flex-1 space-y-3 pt-1">
                <div className="h-9 max-w-md animate-pulse rounded-lg bg-slate-200 sm:h-10" />
                <div className="flex flex-wrap gap-2">
                  <div className="h-6 w-20 animate-pulse rounded-full bg-slate-200" />
                  <div className="h-5 w-40 animate-pulse rounded bg-slate-200" />
                </div>
              </div>
              <div className="h-4 w-16 shrink-0 animate-pulse rounded bg-slate-200" />
            </div>
            <div className="h-4 w-32 animate-pulse rounded bg-slate-200 pt-2" />
          </header>

          <section className="space-y-3">
            <div className="h-56 animate-pulse rounded-xl bg-slate-200 sm:h-72" />
          </section>

          <section className="space-y-3">
            <div className="h-7 w-20 animate-pulse rounded bg-slate-200" />
            <div className="space-y-2 rounded-xl border border-slate-100 bg-slate-50 p-4">
              <div className="h-3 w-full animate-pulse rounded bg-slate-200" />
              <div className="h-3 w-full animate-pulse rounded bg-slate-200" />
              <div className="h-3 w-[85%] animate-pulse rounded bg-slate-200" />
            </div>
          </section>

          <section className="space-y-3" aria-hidden>
            <div className="h-6 w-32 animate-pulse rounded bg-slate-200" />
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 sm:gap-3">
              {[1, 2, 3].map((i) => (
                <div key={i} className="aspect-square animate-pulse rounded-xl bg-slate-200" />
              ))}
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
