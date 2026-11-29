"use client";

import { Icon } from "./Icon";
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
    <span className="rounded bg-liga-soft px-1.5 text-xs font-semibold text-liga-ink dark:bg-liga dark:text-white">LaLiga</span>
  );
}

/** Story image, or a league-coloured placeholder naming the source. `compact` is for small thumbnails. */
export function Cover({ a, compact }: { a: Article; compact?: boolean }) {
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
        a.league === "epl" ? "bg-gradient-to-br from-epl to-[#7a2d9e]" : "bg-gradient-to-br from-[#a3190c] to-liga"
      }`}
    >
      <Icon name="ball" className="pointer-events-none absolute -bottom-5 -right-4 h-20 w-20 opacity-15" />
      <span className={`hidden text-[11px] font-semibold uppercase tracking-widest text-white ${compact ? "" : "sm:block"}`}>
        {a.league === "epl" ? "Premier League" : "LaLiga"}
      </span>
      <span className={`line-clamp-3 font-bold leading-tight ${compact ? "text-[11px]" : "text-xs sm:text-base"}`}>{a.source}</span>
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

const LEAGUE = {
  epl: { name: "พรีเมียร์ลีก", dot: "bg-epl dark:bg-[#a67bd0]" },
  laliga: { name: "ลาลีกา", dot: "bg-liga" },
} as const;

/** At most one badge, in order of urgency. */
function badge(a: Article, isNew?: boolean) {
  if (a.breaking) return { label: "ด่วน", cls: "bg-red-600 text-white" };
  if (/here we go/i.test(a.title)) return { label: "Here we go!", cls: "bg-emerald-600 text-white" };
  if (isNew) return { label: "ใหม่", cls: "bg-pitch text-white" };
  if (a.transfer) return { label: "ซื้อขาย", cls: "bg-sky-100 text-sky-800 dark:bg-sky-900/60 dark:text-sky-200" };
  return null;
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
  // One row of a list, not a card of its own. The title link is stretched over the
  // whole row (after:absolute inset-0); team links, related sources and the save
  // button sit above it with z-10.
  const b = badge(a, isNew);
  const teams = a.teams.map((t) => TEAM_BY_ID[t]).filter(Boolean).slice(0, 3);
  return (
    <article
      lang={a.lang}
      className={`group relative flex gap-3 px-3 py-3.5 transition-colors sm:gap-4 sm:px-4 ${
        favorite ? "bg-amber-50/70 hover:bg-amber-50 dark:bg-amber-400/[0.06] dark:hover:bg-amber-400/10" : "hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
      }`}
    >
      <div
        className={`relative order-last h-20 w-20 shrink-0 overflow-hidden rounded-lg bg-zinc-100 sm:order-first sm:h-24 sm:w-40 dark:bg-zinc-800 ${
          read ? "opacity-50" : ""
        }`}
      >
        <Cover a={a} />
      </div>

      <div className="flex min-w-0 flex-1 flex-col">
        <div className="mb-1 flex items-center gap-1.5 text-xs text-zinc-500 dark:text-zinc-400">
          {b && <span className={`shrink-0 rounded px-1.5 font-semibold ${b.cls}`}>{b.label}</span>}
          <span className={`h-2 w-2 shrink-0 rounded-full ${LEAGUE[a.league].dot}`} title={LEAGUE[a.league].name} aria-hidden />
          <span className="sr-only">{LEAGUE[a.league].name}</span>
          <span className="truncate font-medium text-zinc-700 dark:text-zinc-300">{a.source}</span>
          <span aria-hidden>·</span>
          <time dateTime={a.publishedAt} className="shrink-0">
            {timeAgo(a.publishedAt, now)}
          </time>
          {read && <span className="sr-only">อ่านแล้ว</span>}
        </div>

        <h3
          className={`line-clamp-3 font-semibold leading-[1.35] text-pretty group-hover:text-pitch-ink th:leading-[1.55] sm:line-clamp-2 sm:text-[17px] ${
            read ? "text-zinc-500 dark:text-zinc-400" : ""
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
            {keepNamesTogether(a.title, a.lang)}
          </a>
        </h3>

        {a.summary && !read && (
          <p className="mt-1 line-clamp-2 text-sm leading-[1.5] text-pretty text-zinc-600 th:leading-[1.65] sm:text-[15px] dark:text-zinc-400">
            {keepNamesTogether(a.summary, a.lang)}
          </p>
        )}

        <div className="relative z-10 mt-auto flex flex-wrap items-center gap-x-1.5 pt-1.5 text-xs text-zinc-500 dark:text-zinc-400">
          {teams.map((t, i) => (
            <span key={t.id} className="flex items-center gap-1.5">
              {i > 0 && <span aria-hidden>·</span>}
              <Link href={`/team/${t.id}`} className="hover:text-zinc-900 hover:underline dark:hover:text-white">
                {t.name}
              </Link>
            </span>
          ))}
          {a.related.length > 0 && (
            <details className="group/rel">
              <summary className="cursor-pointer list-none hover:text-zinc-900 hover:underline dark:hover:text-white">
                {teams.length > 0 && <span aria-hidden className="mr-1.5">·</span>}+{a.related.length} แหล่งข่าว
              </summary>
              <div className="mt-1 flex flex-wrap gap-x-2 gap-y-0.5">
                {a.related.map((r) => (
                  <a
                    key={r.url}
                    href={r.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="font-medium text-emerald-800 hover:underline dark:text-emerald-300"
                  >
                    {r.source}
                  </a>
                ))}
              </div>
            </details>
          )}
          {onToggleSave && (
            <button
              onClick={() => onToggleSave(a)}
              className={`-my-1 ml-auto rounded-full px-2 py-1 font-medium transition hover:bg-zinc-100 dark:hover:bg-zinc-800 ${
                saved ? "text-pitch-ink" : ""
              }`}
              aria-pressed={saved}
            >
              {saved ? "บันทึกแล้ว" : "บันทึก"}
            </button>
          )}
        </div>
      </div>
    </article>
  );
}
