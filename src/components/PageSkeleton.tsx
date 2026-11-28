import { Icon } from "./Icon";

/**
 * Shown while the client-only app loads. It mirrors the real layout (header,
 * a lead block, a list) so the page does not jump when the content arrives.
 */
export default function PageSkeleton() {
  const bar = "animate-pulse rounded bg-zinc-200/70 dark:bg-zinc-800";
  return (
    <div className="min-h-screen" aria-busy="true">
      <p className="sr-only" role="status">
        กำลังโหลด…
      </p>
      <div className="border-b border-zinc-200 bg-white/85 dark:border-zinc-800 dark:bg-zinc-950/85">
        <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-3">
          <Icon name="ball" className="h-7 w-7 text-pitch-ink" />
          <span className="text-[22px] font-bold leading-tight">บอลเดลี่</span>
          <span className={`ml-auto h-9 w-9 rounded-full sm:w-64 ${bar}`} />
        </div>
      </div>
      <div className="mx-auto grid max-w-6xl gap-6 px-4 py-5 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-4">
          <div className={`h-40 rounded-xl ${bar}`} />
          <div className="divide-y divide-zinc-100 rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="flex gap-4 px-3 py-3.5">
                <div className="flex-1 space-y-2">
                  <div className={`h-3 w-1/3 ${bar}`} />
                  <div className={`h-4 w-11/12 ${bar}`} />
                  <div className={`h-4 w-2/3 ${bar}`} />
                </div>
                <div className={`h-20 w-20 shrink-0 rounded-lg sm:h-24 sm:w-40 ${bar}`} />
              </div>
            ))}
          </div>
        </div>
        <div className={`hidden h-96 rounded-xl lg:block ${bar}`} />
      </div>
    </div>
  );
}
