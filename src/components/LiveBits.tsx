"use client";

import Link from "next/link";
import { bkkDay, bkkTime, dayLabel } from "@/lib/format";
import { isLive, isUpcoming, useMatches, useNow } from "@/lib/stores";
import { TEAM_BY_ID } from "@/lib/teams";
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
          <span key={m.id} className="flex shrink-0 items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5">
            <Crest src={m.home.crest} />
            {m.home.name}
            <b className="px-1 tabular-nums">{score(m)}</b>
            {m.away.name}
            <Crest src={m.away.crest} />
            {m.status === "PAUSED" && <span className="text-xs opacity-80">พักครึ่ง</span>}
          </span>
        ))}
      </div>
    </div>
  );
}

/** Countdown cards for the next match of each favorite team. */
export function FavNextMatches({ favorites }: { favorites: string[] }) {
  const data = useMatches();
  const now = useNow();
  if (favorites.length === 0 || !data || "error" in data) return null;

  const seen = new Set<number>();
  const rows = favorites
    .map((id) => TEAM_BY_ID[id])
    .filter(Boolean)
    .map((t) => ({
      t,
      m: data.matches.find((m) => (isLive(m) || isUpcoming(m)) && (m.home.id === t.fdId || m.away.id === t.fdId)),
    }))
    .filter((r): r is { t: (typeof r)["t"]; m: Match } => !!r.m && !seen.has(r.m.id) && !!seen.add(r.m.id));
  if (rows.length === 0) return null;

  return (
    <div className="mb-4">
      <h2 className="mb-2 text-sm font-semibold text-zinc-600 dark:text-zinc-400">⏱️ แมตช์ถัดไปของทีมโปรด</h2>
      <div className="no-scrollbar flex gap-3 overflow-x-auto pb-1">
        {rows.map(({ t, m }) => {
          const live = isLive(m);
          return (
            <Link
              key={m.id}
              href={`/team/${t.id}`}
              className={`w-60 shrink-0 rounded-xl border p-3 transition hover:shadow-md ${
                live
                  ? "border-red-300 bg-red-50 dark:border-red-900 dark:bg-red-950/30"
                  : "border-amber-300 bg-white dark:border-amber-500/50 dark:bg-zinc-900"
              }`}
            >
              <div className="mb-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-amber-700 dark:text-amber-300">⭐ {t.name}</span>
                {live ? (
                  <span className="flex items-center gap-1 font-bold text-red-600">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-600" />
                    LIVE
                  </span>
                ) : (
                  <span className="text-zinc-500">
                    {dayLabel(bkkDay(m.utcDate))} {bkkTime(m.utcDate)}
                  </span>
                )}
              </div>
              <div className="flex items-center justify-between gap-2 text-sm">
                <div className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center">
                  <Crest src={m.home.crest} />
                  <span className="w-full truncate">{m.home.name}</span>
                </div>
                <div className={`shrink-0 text-center font-bold tabular-nums ${live ? "text-lg text-red-600" : "text-zinc-400"}`}>
                  {live ? score(m) : "vs"}
                </div>
                <div className="flex min-w-0 flex-1 flex-col items-center gap-1 text-center">
                  <Crest src={m.away.crest} />
                  <span className="w-full truncate">{m.away.name}</span>
                </div>
              </div>
              {!live && (
                <p className="mt-2 text-center text-xs font-semibold text-pitch">
                  {countdown(new Date(m.utcDate).getTime() - now)}
                </p>
              )}
            </Link>
          );
        })}
      </div>
    </div>
  );
}
