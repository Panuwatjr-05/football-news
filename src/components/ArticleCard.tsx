"use client";

import Link from "next/link";
import { useState } from "react";
import { timeAgo } from "@/lib/format";
import { TEAM_BY_ID, TEAMS } from "@/lib/teams";
import type { Article } from "@/lib/types";

// Browsers break Thai lines with a dictionary that doesn't know transliterated
// names, so "เบรนท์ฟอร์ด" can split into "เบ / รนท์ฟอร์ด". Keep known Thai team
// names on one line. Longest first so "แมนฯ ยูไนเต็ด" wins over "แมนยู".
const THAI_NAMES = new RegExp(
  `(${[...new Set(TEAMS.flatMap((t) => t.th))]
    .sort((a, b) => b.length - a.length)
    .map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"))
    .join("|")})`,
);

function keepNamesTogether(text: string, lang: Article["lang"]) {
  if (lang !== "th") return text;
  return text.split(THAI_NAMES).map((part, i) =>
    i % 2 === 1 ? (
      <span key={i} className="whitespace-nowrap">
        {part}
      </span>
    ) : (
      part
    ),
  );
}

export function LeagueChip({ league }: { league: Article["league"] }) {
  return league === "epl" ? (
    <span className="rounded bg-epl-soft px-1.5 text-xs font-semibold text-epl dark:bg-epl dark:text-white">EPL</span>
  ) : (
    <span className="rounded bg-liga-soft px-1.5 text-xs font-semibold text-liga dark:bg-liga dark:text-white">LaLiga</span>
  );
}

function Cover({ a }: { a: Article }) {
  const [broken, setBroken] = useState(false);
  if (a.image && !broken) {
    return (
      // eslint-disable-next-line @next/next/no-img-element
      <img
        src={a.image}
        alt=""
        loading="lazy"
        referrerPolicy="no-referrer"
        onError={() => setBroken(true)}
        className="h-full w-full object-cover transition group-hover:scale-105"
      />
    );
  }
  return (
    <div
      className={`relative flex h-full w-full flex-col items-center justify-center gap-1 overflow-hidden px-2 text-center text-white ${
        a.league === "epl" ? "bg-gradient-to-br from-epl to-[#7a2d9e]" : "bg-gradient-to-br from-liga to-[#f39200]"
      }`}
    >
      <span className="pointer-events-none absolute -bottom-4 -right-3 text-6xl opacity-15">⚽</span>
      <span className="text-[11px] font-semibold uppercase tracking-widest opacity-75">
        {a.league === "epl" ? "Premier League" : "LaLiga"}
      </span>
      <span className="line-clamp-2 text-sm font-bold leading-tight sm:text-base">{a.source}</span>
    </div>
  );
}

export interface CardState {
  isNew?: boolean;
  favorite?: boolean;
  read?: boolean;
  saved?: boolean;
  onOpen?: (a: Article) => void;
  onToggleSave?: (a: Article) => void;
}

export default function ArticleCard({
  a,
  now,
  isNew,
  favorite,
  read,
  saved,
  onOpen,
  onToggleSave,
}: { a: Article; now: number } & CardState) {
  // The title link is stretched over the whole card (after:absolute inset-0);
  // the bookmark, team chips and related-source links sit above it with z-10.
  return (
    <article
      lang={a.lang}
      className={`group relative flex gap-3 rounded-xl border bg-white p-3 transition hover:shadow-md sm:gap-4 dark:bg-zinc-900 ${
        favorite
          ? "border-amber-300 dark:border-amber-500/60"
          : "border-zinc-200 hover:border-zinc-300 dark:border-zinc-800 dark:hover:border-zinc-700"
      }`}
    >
      <div
        className={`relative h-20 w-28 shrink-0 overflow-hidden rounded-lg bg-zinc-100 sm:h-24 sm:w-40 dark:bg-zinc-800 ${
          read ? "opacity-50" : ""
        }`}
      >
        <Cover a={a} />
      </div>

      <div className="min-w-0 flex-1 pr-7">
        <div className="mb-1 flex flex-wrap items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
          {a.breaking && <span className="rounded bg-red-600 px-1.5 text-xs font-bold text-white">🔴 ด่วน</span>}
          {isNew && <span className="rounded bg-pitch px-1.5 text-xs font-bold text-white">ใหม่</span>}
          {a.transfer && (
            <span className="rounded bg-sky-100 px-1.5 text-xs font-semibold text-sky-700 dark:bg-sky-900/50 dark:text-sky-300">
              🔄 ซื้อขาย
            </span>
          )}
          <LeagueChip league={a.league} />
          <span className="font-medium text-zinc-700 dark:text-zinc-300">{a.source}</span>
          <span>·</span>
          <time dateTime={a.publishedAt}>{timeAgo(a.publishedAt, now)}</time>
          <span className="rounded border border-zinc-200 px-1 text-[11px] uppercase leading-normal dark:border-zinc-700">{a.lang}</span>
          {read && <span>· อ่านแล้ว</span>}
        </div>

        <h3
          className={`line-clamp-3 font-semibold leading-[1.35] text-pretty group-hover:text-pitch th:leading-[1.55] sm:line-clamp-2 sm:text-[17px] ${
            read ? "text-zinc-500 dark:text-zinc-500" : ""
          }`}
        >
          <a
            href={a.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={() => onOpen?.(a)}
            onAuxClick={() => onOpen?.(a)}
            className="after:absolute after:inset-0 after:content-['']"
          >
            {favorite && <span className="mr-1">⭐</span>}
            {keepNamesTogether(a.title, a.lang)}
          </a>
        </h3>

        {a.summary && !read && (
          <p className="mt-1 hidden text-[15px] leading-[1.55] text-pretty text-zinc-600 th:leading-[1.7] sm:line-clamp-2 dark:text-zinc-400">
            {keepNamesTogether(a.summary, a.lang)}
          </p>
        )}

        {(a.teams.length > 0 || a.related.length > 0) && (
          <div className="relative z-10 mt-1.5 flex flex-wrap items-center gap-1">
            {a.teams.slice(0, 4).map((t) =>
              TEAM_BY_ID[t] ? (
                <Link
                  key={t}
                  href={`/team/${t}`}
                  className="rounded-full bg-zinc-100 px-2 text-xs text-zinc-600 hover:bg-pitch hover:text-white dark:bg-zinc-800 dark:text-zinc-400"
                >
                  {TEAM_BY_ID[t].name}
                </Link>
              ) : null,
            )}
            {a.related.length > 0 && (
              <details className="text-xs text-zinc-500">
                <summary className="cursor-pointer list-none rounded-full border border-zinc-200 px-2 hover:bg-zinc-100 dark:border-zinc-700 dark:hover:bg-zinc-800">
                  📰 +{a.related.length} แหล่งข่าว
                </summary>
                <div className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5">
                  {a.related.map((r) => (
                    <a key={r.url} href={r.url} target="_blank" rel="noopener noreferrer" className="text-pitch hover:underline">
                      {r.source}
                    </a>
                  ))}
                </div>
              </details>
            )}
          </div>
        )}
      </div>

      {onToggleSave && (
        <button
          onClick={() => onToggleSave(a)}
          className={`absolute right-2 top-2 z-10 rounded-full p-1.5 text-base leading-none transition hover:bg-zinc-100 dark:hover:bg-zinc-800 ${
            saved ? "" : "opacity-40 grayscale hover:opacity-100 hover:grayscale-0"
          }`}
          aria-label={saved ? "เอาออกจากที่บันทึก" : "บันทึกไว้อ่านภายหลัง"}
          title={saved ? "เอาออกจากที่บันทึก" : "บันทึกไว้อ่านภายหลัง"}
        >
          🔖
        </button>
      )}
    </article>
  );
}
