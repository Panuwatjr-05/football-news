/** Colour band for a 1–10 match rating: blue 8+, green 7+, amber 6+, red below. */
export function ratingCls(r: number) {
  return r >= 8 ? "bg-sky-600 text-white" : r >= 7 ? "bg-emerald-600 text-white" : r >= 6 ? "bg-amber-400 text-zinc-900" : "bg-red-600 text-white";
}

export function RatingChip({ r, big }: { r: number; big?: boolean }) {
  return (
    <span className={`shrink-0 rounded-md font-bold tabular-nums ${big ? "px-2.5 py-1 text-xl" : "px-1.5 py-0.5 text-xs"} ${ratingCls(r)}`}>{r.toFixed(1)}</span>
  );
}
