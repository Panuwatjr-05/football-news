"use client";

import Link from "next/link";
import { isLive, useMatches } from "@/lib/stores";
import type { Match } from "@/lib/types";
import { Crest } from "./SidePanels";

export function countdown(ms: number): string {
  const min = Math.max(0, Math.round(ms / 60_000));
  const d = Math.floor(min / 1440);
  const h = Math.floor((min % 1440) / 60);
  const m = min % 60;
  if (d > 0) return `อีก ${d} วัน ${h} ชม.`;
  if (h > 0) return `อีก ${h} ชม. ${m} นาที`;
  return `อีก ${m} นาที`;
}

const score = (m: Match) => `${m.homeScore ?? 0}–${m.awayScore ?? 0}`;

/** Red bar under the header while any EPL / La Liga match is being played. */
export function LiveTicker() {
  const data = useMatches();
  if (!data || "error" in data) return null;
  const live = data.matches.filter(isLive);
  if (live.length === 0) return null;
  return (
    <div className="bg-red-600 text-white">
      <div className="no-scrollbar mx-auto flex max-w-6xl items-center gap-2 overflow-x-auto px-4 py-1.5 text-sm">
        <span className="flex shrink-0 items-center gap-1.5 pr-1 font-bold">
          <span className="h-2 w-2 animate-pulse rounded-full bg-white" />
          LIVE
        </span>
        {live.map((m) => (
          <Link key={m.id} href={`/match/${m.id}`} className="flex shrink-0 items-center gap-1.5 rounded-full bg-black/20 px-3 py-0.5 hover:bg-black/30">
            <Crest src={m.home.crest} />
            {m.home.name}
            <b className="px-1 tabular-nums">{score(m)}</b>
            {m.away.name}
            <Crest src={m.away.crest} />
            {m.status === "PAUSED" && <span className="text-xs opacity-80">พักครึ่ง</span>}
          </Link>
        ))}
      </div>
    </div>
  );
}
