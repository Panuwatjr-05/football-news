"use client";

import { ratingCls, RatingChip } from "./Rating";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { bkkDay, bkkTime, dayLabel } from "@/lib/format";
import { competitionTh } from "@/lib/season";
import { TEAM_BY_FD_ID } from "@/lib/teams";
import type { Highlight, Lineup, LineupPlayer, MatchDetail, MatchEvent, MatchTeam, PlayerPhoto, TeamSide } from "@/lib/types";
import { Icon } from "./Icon";
import PageHeader, { HeaderLink } from "./PageHeader";

type Tab = "timeline" | "stats" | "lineups";
const muted = "text-zinc-500 dark:text-zinc-400";

interface StatDef {
  key: string;
  label: string;
  /** Fewer is better (fouls, cards): the side with less leads. */
  fewer?: boolean;
  unit?: string;
}
const STAT_GROUPS: { title: string; rows: StatDef[] }[] = [
  {
    title: "การยิง",
    rows: [
      { key: "totalShots", label: "ยิงทั้งหมด" },
      { key: "shotsOnTarget", label: "ยิงเข้ากรอบ" },
      { key: "blockedShots", label: "ยิงถูกบล็อก" },
      { key: "wonCorners", label: "เตะมุม" },
    ],
  },
  {
    title: "การส่งบอล",
    rows: [
      { key: "totalPasses", label: "การส่งบอล" },
      { key: "passAccuracy", label: "ความแม่นยำการส่ง", unit: "%" },
      { key: "totalCrosses", label: "เปิดบอล" },
    ],
  },
  {
    title: "เกมรับ",
    rows: [
      { key: "totalTackles", label: "แท็กเกิล" },
      { key: "interceptions", label: "ตัดบอล" },
      { key: "saves", label: "เซฟ" },
    ],
  },
  {
    title: "วินัย",
    rows: [
      { key: "foulsCommitted", label: "ฟาวล์", fewer: true },
      { key: "offsides", label: "ล้ำหน้า", fewer: true },
      { key: "yellowCards", label: "ใบเหลือง", fewer: true },
      { key: "redCards", label: "ใบแดง", fewer: true },
    ],
  },
];

// ---------- team colours ----------

const lum = (h: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
const mix = (h: string, to: string, t: number) =>
  "#" +
  [1, 3, 5]
    .map((i) =>
      Math.round(parseInt(h.slice(i, i + 2), 16) * (1 - t) + parseInt(to.slice(i, i + 2), 16) * t)
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
/** CSS variables for a team colour: one for light pages, one for dark pages, and readable text on each. */
function colorVars(name: string, hex: string | null, fallback: [string, string]): React.CSSProperties {
  const light = hex ? (lum(hex) > 0.6 ? mix(hex, "#000000", 0.35) : hex) : fallback[0];
  const dark = hex ? (lum(hex) < 0.05 ? mix(hex, "#ffffff", 0.45) : hex) : fallback[1];
  const ink = (c: string) => (lum(c) > 0.45 ? "#18181b" : "#ffffff");
  return { [`--${name}`]: light, [`--${name}-d`]: dark, [`--${name}-ink`]: ink(light), [`--${name}-ink-d`]: ink(dark) } as React.CSSProperties;
}
const TEAM_CLS = {
  home: "bg-(--home) text-(--home-ink) dark:bg-(--home-d) dark:text-(--home-ink-d)",
  away: "bg-(--away) text-(--away-ink) dark:bg-(--away-d) dark:text-(--away-ink-d)",
};
const TEAM_TEXT = { home: "text-(--home) dark:text-(--home-d)", away: "text-(--away) dark:text-(--away-d)" };


const minuteNum = (m: string) => parseInt(m, 10) || 0;

// ---------- small marks ----------

function Card({ red }: { red?: boolean }) {
  return <span className={`inline-block h-3.5 w-2.5 shrink-0 rounded-[2px] ${red ? "bg-red-600" : "bg-yellow-400"}`} aria-label={red ? "ใบแดง" : "ใบเหลือง"} />;
}
function Ball({ className = "h-3.5 w-3.5" }: { className?: string }) {
  return <Icon name="ball" className={`shrink-0 ${className}`} />;
}
function Arrow({ up }: { up?: boolean }) {
  return (
    <span className={`text-xs font-bold ${up ? "text-pitch-ink" : "text-red-600 dark:text-red-400"}`} aria-label={up ? "เปลี่ยนตัวเข้า" : "เปลี่ยนตัวออก"}>
      {up ? "▲" : "▼"}
    </span>
  );
}

function TeamBlock({ t }: { t: MatchTeam }) {
  const ours = t.id ? TEAM_BY_FD_ID[t.id] : undefined;
  const body = (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {t.crest ? <img src={t.crest} alt="" className="h-14 w-14 object-contain sm:h-16 sm:w-16" /> : <span className="h-14 w-14" />}
      <span className="mt-2 line-clamp-2 text-center text-sm font-semibold leading-tight sm:text-base">{t.name}</span>
    </>
  );
  const cls = "flex min-w-0 flex-1 flex-col items-center";
  return ours ? (
    <Link href={`/team/${ours.id}`} className={`${cls} hover:text-pitch-ink`}>
      {body}
    </Link>
  ) : (
    <div className={cls}>{body}</div>
  );
}

// ---------- header ----------

function Scoreboard({ data }: { data: MatchDetail }) {
  const { match: m, espn } = data;
  const live = m.status === "IN_PLAY" || m.status === "PAUSED" || espn?.state === "in";
  const started = m.homeScore !== null || live;
  const status =
    m.status === "FINISHED" ? "จบการแข่งขัน" : m.status === "PAUSED" ? "พักครึ่ง" : live ? (espn?.clock || "กำลังแข่ง") : m.status === "POSTPONED" ? "เลื่อนการแข่งขัน" : m.status === "CANCELLED" ? "ยกเลิก" : `เริ่ม ${bkkTime(m.utcDate)}`;
  const goals = (side: TeamSide) => (espn?.events ?? []).filter((e) => e.side === side && (e.kind === "goal" || e.kind === "penalty" || e.kind === "own-goal"));
  // One line per scorer: "Callum Wilson 19', 32'".
  const scorers = (side: TeamSide) => {
    const by = new Map<string, string[]>();
    for (const g of goals(side)) {
      const tag = g.kind === "penalty" ? " (จุดโทษ)" : g.kind === "own-goal" ? " (เข้าประตูตัวเอง)" : "";
      by.set(g.player, [...(by.get(g.player) ?? []), g.minute + tag]);
    }
    return [...by].map(([name, mins]) => `${name} ${mins.join(", ")}`);
  };
  const home = scorers("home");
  const away = scorers("away");

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-4 sm:p-6 dark:border-zinc-800 dark:bg-zinc-900" aria-label="ผลการแข่งขัน">
      <div className="flex items-center gap-2 text-sm">
        <span className="font-semibold">{competitionTh(m.competition)}</span>
        {m.matchday && <span className={muted}>· นัดที่ {m.matchday}</span>}
        <span className={muted}>· {dayLabel(bkkDay(m.utcDate))}</span>
        <span className={`ml-auto font-semibold ${live ? "text-red-600 dark:text-red-400" : ""}`}>
          {live && <span className="mr-1.5 inline-block h-2 w-2 animate-pulse rounded-full bg-red-600 align-middle" />}
          {status}
        </span>
      </div>

      <div className="mt-5 flex items-start gap-2">
        <TeamBlock t={m.home} />
        <div className="flex shrink-0 items-center gap-3 pt-2 sm:gap-5">
          {started ? (
            <>
              <span className="text-5xl font-bold tabular-nums sm:text-6xl">{m.homeScore ?? 0}</span>
              <span className={`text-3xl ${muted}`}>–</span>
              <span className="text-5xl font-bold tabular-nums sm:text-6xl">{m.awayScore ?? 0}</span>
            </>
          ) : (
            <span className="pt-3 text-2xl font-bold tabular-nums">{bkkTime(m.utcDate)}</span>
          )}
        </div>
        <TeamBlock t={m.away} />
      </div>

      {(home.length > 0 || away.length > 0) && (
        <div className="mt-5 grid grid-cols-[1fr_auto_1fr] gap-3 border-t border-zinc-100 pt-4 text-sm dark:border-zinc-800">
          <ul className="space-y-1 text-right">
            {home.map((s) => (
              <li key={s} lang="en">{s}</li>
            ))}
          </ul>
          <Ball className={`mt-0.5 h-4 w-4 ${muted}`} />
          <ul className="space-y-1">
            {away.map((s) => (
              <li key={s} lang="en">{s}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}

// ---------- highlights ----------

function PlayMark({ className = "h-4 w-4" }: { className?: string }) {
  return (
    <svg viewBox="0 0 28 20" className={className} aria-hidden>
      <rect width="28" height="20" rx="5" fill="#FF0000" />
      <path d="M11 6v8l7-4z" fill="#fff" />
    </svg>
  );
}

/**
 * YouTube highlights of a finished match from official channels (broadcasters,
 * the league, the clubs), with a YouTube search as the way out when there are none yet.
 */
function Highlights({ m }: { m: MatchDetail["match"] }) {
  const [videos, setVideos] = useState<Highlight[] | null | "error">(null);
  useEffect(() => {
    const p = new URLSearchParams({ id: String(m.id), home: m.home.name, away: m.away.name, date: m.utcDate });
    if (m.home.id) p.set("homeId", String(m.home.id));
    if (m.away.id) p.set("awayId", String(m.away.id));
    fetch(`/api/highlights?${p}`)
      .then((r) => r.json())
      .then((d) => setVideos(Array.isArray(d.videos) ? d.videos : "error"))
      .catch(() => setVideos("error"));
  }, [m.id, m.home.id, m.home.name, m.away.id, m.away.name, m.utcDate]);

  const searchUrl = `https://www.youtube.com/results?search_query=${encodeURIComponent(`${m.home.name} vs ${m.away.name} highlights`)}`;
  const [main, ...more] = Array.isArray(videos) ? videos : [];
  const watch = (id: string) => `https://www.youtube.com/watch?v=${id}`;

  return (
    <section className="mt-4 rounded-2xl border border-zinc-200 bg-white p-4 sm:p-5 dark:border-zinc-800 dark:bg-zinc-900" aria-labelledby="hl-heading">
      <div className="mb-3 flex items-center gap-2">
        <PlayMark className="h-4 w-5" />
        <h2 id="hl-heading" className="font-bold">
          ไฮไลต์
        </h2>
        <a href={searchUrl} target="_blank" rel="noopener noreferrer" className={`ml-auto text-xs hover:underline ${muted}`}>
          ค้นหาบน YouTube ↗
        </a>
      </div>

      {videos === null ? (
        <div className="flex animate-pulse gap-3" aria-label="กำลังหาคลิปไฮไลต์">
          <div className="aspect-video w-40 shrink-0 rounded-lg bg-zinc-200 sm:w-56 dark:bg-zinc-800" />
          <div className="flex-1 space-y-2 pt-1">
            <div className="h-4 w-4/5 rounded bg-zinc-200 dark:bg-zinc-800" />
            <div className="h-3 w-1/3 rounded bg-zinc-200 dark:bg-zinc-800" />
          </div>
        </div>
      ) : !main ? (
        <p className={`text-sm ${muted}`}>
          {videos === "error" ? "หาคลิปไฮไลต์ไม่สำเร็จ" : "ยังไม่มีคลิปไฮไลต์จากช่องทางการ ปกติจะขึ้นหลังจบเกม 1–2 ชั่วโมง"} ·{" "}
          <a href={searchUrl} target="_blank" rel="noopener noreferrer" className="font-medium text-pitch-ink hover:underline">
            ค้นหาบน YouTube
          </a>
        </p>
      ) : (
        <>
          <a href={watch(main.videoId)} target="_blank" rel="noopener noreferrer" className="group flex gap-3 sm:gap-4">
            <span className="relative aspect-video w-40 shrink-0 overflow-hidden rounded-lg bg-zinc-200 sm:w-56 dark:bg-zinc-800">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={`https://i.ytimg.com/vi/${main.videoId}/mqdefault.jpg`} alt="" className="h-full w-full object-cover transition group-hover:scale-105" loading="lazy" />
              <span className="absolute inset-0 flex items-center justify-center bg-black/10 transition group-hover:bg-black/25">
                <PlayMark className="h-8 w-11 drop-shadow" />
              </span>
              {main.duration && (
                <span className="absolute bottom-1 right-1 rounded bg-black/80 px-1 text-xs font-medium tabular-nums text-white">{main.duration}</span>
              )}
            </span>
            <span className="min-w-0 flex-1 pt-0.5">
              <span className="line-clamp-3 text-sm font-semibold leading-snug group-hover:underline">{main.title}</span>
              <span className={`mt-1 block text-xs ${muted}`}>{main.channel}</span>
            </span>
          </a>
          {more.length > 0 && (
            <ul className="mt-3 border-t border-zinc-100 pt-2 dark:border-zinc-800">
              {more.map((v) => (
                <li key={v.videoId}>
                  <a
                    href={watch(v.videoId)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="-mx-2 flex items-center gap-2 rounded-lg px-2 py-1.5 text-sm hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
                  >
                    <PlayMark className="h-3 w-4 shrink-0" />
                    <span className="shrink-0 font-medium">{v.channel}</span>
                    <span className={`min-w-0 flex-1 truncate ${muted}`}>{v.title}</span>
                    {v.duration && <span className={`shrink-0 text-xs tabular-nums ${muted}`}>{v.duration}</span>}
                  </a>
                </li>
              ))}
            </ul>
          )}
        </>
      )}
    </section>
  );
}

// ---------- timeline ----------

function EventText({ e }: { e: MatchEvent }) {
  if (e.kind === "sub") {
    return (
      <span className="min-w-0">
        <span className="flex items-center gap-1.5 font-medium" lang="en">
          <Arrow up /> {e.player}
        </span>
        {e.other && (
          <span className={`flex items-center gap-1.5 text-xs ${muted}`} lang="en">
            <Arrow /> {e.other}
          </span>
        )}
      </span>
    );
  }
  const mark = e.kind === "yellow" ? <Card /> : e.kind === "red" ? <Card red /> : <Ball className="h-4 w-4" />;
  const note = e.kind === "penalty" ? "จุดโทษ" : e.kind === "own-goal" ? "เข้าประตูตัวเอง" : e.kind === "goal" && e.other ? `แอสซิสต์ ${e.other}` : null;
  return (
    <span className="min-w-0">
      <span className="flex items-center gap-1.5 font-medium">
        {mark}
        <span lang="en">{e.player}</span>
      </span>
      {note && <span className={`block text-xs ${muted}`}>{note}</span>}
    </span>
  );
}

function Timeline({ events }: { events: MatchEvent[] }) {
  if (events.length === 0) return <Empty text="ยังไม่มีเหตุการณ์ในนัดนี้" />;
  const firstSecondHalf = events.findIndex((e) => minuteNum(e.minute) > 45);
  return (
    <ol className="divide-y divide-zinc-100 dark:divide-zinc-800">
      {events.map((e, i) => (
        <li key={i}>
          {i === firstSecondHalf && i > 0 && <p className={`py-2 text-center text-xs font-semibold ${muted}`}>ครึ่งหลัง</p>}
          <div className="grid grid-cols-[1fr_3.5rem_1fr] items-center gap-2 py-2.5 text-sm">
            <div className="flex justify-end text-right">{e.side === "home" && <EventText e={e} />}</div>
            <span className="mx-auto rounded-full bg-zinc-100 px-2 py-0.5 text-xs font-semibold tabular-nums dark:bg-zinc-800">{e.minute}</span>
            <div className="flex">{e.side === "away" && <EventText e={e} />}</div>
          </div>
        </li>
      ))}
    </ol>
  );
}

// ---------- stats ----------

function TeamMark({ t }: { t: MatchTeam }) {
  // eslint-disable-next-line @next/next/no-img-element
  return t.crest ? <img src={t.crest} alt="" className="h-7 w-7 shrink-0 object-contain" /> : null;
}

function Possession({ h, a, home, away }: { h: number; a: number; home: MatchTeam; away: MatchTeam }) {
  return (
    <div className="rounded-xl bg-zinc-50 p-4 dark:bg-zinc-800/50">
      <p className="text-center text-sm font-semibold text-zinc-600 dark:text-zinc-300">การครองบอล</p>
      <div className="mt-2 flex items-center gap-3">
        <TeamMark t={home} />
        <span className={`text-2xl font-bold tabular-nums ${TEAM_TEXT.home}`}>{h}%</span>
        <span className="flex-1" />
        <span className={`text-2xl font-bold tabular-nums ${TEAM_TEXT.away}`}>{a}%</span>
        <TeamMark t={away} />
      </div>
      <div className="mt-3 flex h-2.5 gap-1 overflow-hidden rounded-full" role="img" aria-label={`${home.name} ${h}% ${away.name} ${a}%`}>
        <span className={`rounded-l-full ${TEAM_CLS.home}`} style={{ flexGrow: h || 1 }} />
        <span className={`rounded-r-full ${TEAM_CLS.away}`} style={{ flexGrow: a || 1 }} />
      </div>
    </div>
  );
}

function StatRow({ d, h, a }: { d: StatDef; h: number; a: number }) {
  const total = h + a;
  const homeLeads = d.fewer ? h < a : h > a;
  const awayLeads = d.fewer ? a < h : a > h;
  const value = (v: number, side: TeamSide, leads: boolean) => (
    <dd
      className={`min-w-11 rounded-full px-2.5 py-0.5 text-center text-sm font-bold tabular-nums ${
        leads ? TEAM_CLS[side] : "text-zinc-700 dark:text-zinc-300"
      }`}
    >
      {v}
      {d.unit}
    </dd>
  );
  const bar = (v: number, side: TeamSide, leads: boolean) => (
    <span className={`block h-full rounded-full ${TEAM_CLS[side]} ${leads ? "" : "opacity-30"}`} style={{ width: total ? `${(v / total) * 100}%` : "0%" }} />
  );
  return (
    <div className="py-2.5">
      <div className="flex items-center justify-between gap-3">
        {value(h, "home", homeLeads)}
        <dt className="text-center text-sm text-zinc-600 dark:text-zinc-300">{d.label}</dt>
        {value(a, "away", awayLeads)}
      </div>
      <div className="mt-2 grid grid-cols-2 gap-1.5" aria-hidden>
        <div className="flex h-1.5 justify-end overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">{bar(h, "home", homeLeads)}</div>
        <div className="flex h-1.5 overflow-hidden rounded-full bg-zinc-100 dark:bg-zinc-800">{bar(a, "away", awayLeads)}</div>
      </div>
    </div>
  );
}

function Stats({ espn, home, away }: { espn: NonNullable<MatchDetail["espn"]>; home: MatchTeam; away: MatchTeam }) {
  const stats = espn.stats!;
  const has = (k: string) => stats.home[k] !== undefined && stats.away[k] !== undefined;
  const groups = STAT_GROUPS.map((g) => ({ ...g, rows: g.rows.filter((r) => has(r.key)) })).filter((g) => g.rows.length > 0);
  if (groups.length === 0 && !has("possessionPct")) return <Empty text="ยังไม่มีสถิติของนัดนี้" />;
  const style = {
    ...colorVars("home", espn.colors.home, ["#18181b", "#f4f4f5"]),
    ...colorVars("away", espn.colors.away, ["#71717a", "#a1a1aa"]),
  };
  return (
    <div style={style}>
      {has("possessionPct") && <Possession h={stats.home.possessionPct} a={stats.away.possessionPct} home={home} away={away} />}
      <div className="mt-2 grid gap-x-10 md:grid-cols-2">
        {groups.map((g) => (
          <section key={g.title} className="mt-5">
            <h4 className="mb-1 border-b border-zinc-100 pb-2 text-xs font-semibold text-zinc-500 dark:border-zinc-800 dark:text-zinc-400">{g.title}</h4>
            <dl>
              {g.rows.map((d) => (
                <StatRow key={d.key} d={d} h={stats.home[d.key]} a={stats.away[d.key]} />
              ))}
            </dl>
          </section>
        ))}
      </div>
    </div>
  );
}

// ---------- player ratings ----------

/** FotMob-style colour bands: 8+ blue, 7+ green, 6+ amber, below red. */
/** The few numbers that explain a rating, most telling first. */
function reasons(p: LineupPlayer): string[] {
  const out: string[] = [];
  if (p.goals) out.push(`ยิง ${p.goals} ประตู`);
  if (p.assists) out.push(`${p.assists} แอสซิสต์`);
  if (p.ownGoals) out.push("ทำเข้าประตูตัวเอง");
  if (p.red) out.push("โดนใบแดง");
  if (p.saves) out.push(`เซฟ ${p.saves} ครั้ง`);
  if (p.shotsOnTarget) out.push(`ยิงเข้ากรอบ ${p.shotsOnTarget}`);
  if (p.conceded && (p.pos === "G" || /^(CD|CB|LB|RB|LWB|RWB|D)/.test(p.pos))) out.push(`เสีย ${p.conceded} ประตู`);
  if (p.yellow) out.push("ใบเหลือง");
  if (p.fouls >= 2) out.push(`ฟาวล์ ${p.fouls} ครั้ง`);
  if (p.fouled >= 2) out.push(`โดนฟาวล์ ${p.fouled} ครั้ง`);
  if (p.shots && !p.shotsOnTarget) out.push(`ยิง ${p.shots} ไม่เข้ากรอบ`);
  return out.slice(0, 3);
}

function Standout({ title, p, team, tone }: { title: string; p: LineupPlayer; team: MatchTeam; tone: "best" | "worst" }) {
  const why = reasons(p);
  return (
    <div className="flex min-w-0 flex-1 items-center gap-3 p-4">
      <div className="min-w-0 flex-1">
        <p className={`flex items-center gap-1.5 text-xs font-semibold ${tone === "best" ? "text-sky-700 dark:text-sky-400" : "text-red-700 dark:text-red-400"}`}>
          {tone === "best" ? "★" : "▼"} {title}
        </p>
        <p className="mt-1 truncate text-base font-bold" lang="en">
          {p.name}
        </p>
        <p className={`flex items-center gap-1.5 text-xs ${muted}`}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {team.crest && <img src={team.crest} alt="" className="h-3.5 w-3.5 object-contain" />}
          <span className="truncate">{team.name}</span>
          {p.number && <span className="tabular-nums">· #{p.number}</span>}
        </p>
        {why.length > 0 && (
          <ul className="mt-2 flex flex-wrap gap-1">
            {why.map((w) => (
              <li key={w} className="rounded-full bg-zinc-100 px-2 py-0.5 text-xs text-zinc-700 dark:bg-zinc-800 dark:text-zinc-300">
                {w}
              </li>
            ))}
          </ul>
        )}
      </div>
      <RatingChip r={p.rating!} big />
    </div>
  );
}

/** Best player of the match and the weakest starter, from our stat-based ratings. */
function Standouts({ espn, home, away }: { espn: NonNullable<MatchDetail["espn"]>; home: MatchTeam; away: MatchTeam }) {
  const all = (["home", "away"] as const).flatMap((side) => {
    const l = espn.lineups[side];
    return l ? [...l.lines.flat(), ...l.bench].filter((p) => p.rating !== null).map((p) => ({ p, team: side === "home" ? home : away })) : [];
  });
  if (all.length < 2) return null;
  // Ties: the more involved player (goals, assists, shots) wins the award; for the worst, the starter on longest.
  const involvement = (p: LineupPlayer) => p.goals * 3 + p.assists * 2 + p.shotsOnTarget + p.saves;
  const best = [...all].sort((a, b) => b.p.rating! - a.p.rating! || involvement(b.p) - involvement(a.p))[0];
  const worst = all
    .filter((x) => x.p.starter && x !== best)
    .sort((a, b) => a.p.rating! - b.p.rating! || Number(!!a.p.outAt) - Number(!!b.p.outAt))[0];
  const live = espn.state === "in";
  return (
    <section className="mt-4 overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" aria-label="ผู้เล่นเด่นของนัดนี้">
      <div className="flex flex-col divide-y divide-zinc-100 sm:flex-row sm:divide-x sm:divide-y-0 dark:divide-zinc-800">
        <Standout title={live ? "เล่นดีที่สุดตอนนี้" : "แมนออฟเดอะแมตช์"} p={best.p} team={best.team} tone="best" />
        {worst && <Standout title={live ? "ฟอร์มแย่ที่สุดตอนนี้" : "เล่นแย่ที่สุด"} p={worst.p} team={worst.team} tone="worst" />}
      </div>
      <p className={`border-t border-zinc-100 px-4 py-2 text-[11px] dark:border-zinc-800 ${muted}`}>
        คะแนนคำนวณโดยบอลเดลี่จากสถิติในเกม (ประตู แอสซิสต์ การยิง การเซฟ ใบเหลือง/แดง การเสียประตู) ไม่ใช่คะแนนทางการ
      </p>
    </section>
  );
}

// ---------- line-ups ----------

function PitchPlayer({ p, side, photo }: { p: LineupPlayer; side: TeamSide; photo?: PlayerPhoto | null }) {
  const [broken, setBroken] = useState(false);
  const shot = photo && !broken ? photo : null;
  return (
    <li className="flex w-0 min-w-0 flex-1 flex-col items-center">
      <span className="relative">
        <span
          className={`relative flex h-10 w-10 items-center justify-center overflow-hidden rounded-full text-sm font-bold tabular-nums shadow-sm ring-2 sm:h-12 sm:w-12 ${
            side === "home" ? "bg-zinc-900 text-white ring-white/80" : "bg-white text-zinc-900 ring-zinc-900/20"
          }`}
        >
          {shot ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={shot.url}
              alt=""
              loading="lazy"
              onError={() => setBroken(true)}
              // Cut-outs are square with the head at the top edge: zoom in and drop them a little so the face fills the circle.
              className={shot.cutout ? "absolute left-1/2 top-[6%] w-[165%] max-w-none -translate-x-1/2" : "h-full w-full object-cover object-top"}
            />
          ) : (
            p.number
          )}
        </span>
        {(p.yellow > 0 || p.red > 0) && (
          <span className="absolute -bottom-1 -left-1.5">
            <Card red={p.red > 0} />
          </span>
        )}
        {p.outAt !== undefined && (
          <span className="absolute -left-1.5 -top-1.5 flex h-4 w-4 items-center justify-center rounded-full bg-white text-[9px] shadow">
            <Arrow />
          </span>
        )}
        {p.rating !== null && (
          <span className={`absolute -right-3 -top-2 rounded px-1 text-[10px] font-bold leading-4 tabular-nums shadow ${ratingCls(p.rating)}`}>
            {p.rating.toFixed(1)}
          </span>
        )}
        {p.goals > 0 && (
          <span className="absolute -bottom-1 -right-2 flex items-center gap-px rounded-full bg-white px-1 text-[10px] font-bold text-zinc-900 shadow">
            <Ball className="h-3 w-3" />
            {p.goals > 1 && p.goals}
          </span>
        )}
      </span>
      <span className="mt-1 w-full truncate px-0.5 text-center text-[11px] font-medium leading-tight text-white drop-shadow sm:text-xs" lang="en">
        {shot && <span className="mr-1 font-bold tabular-nums opacity-75">{p.number}</span>}
        {p.short}
      </span>
    </li>
  );
}

function Half({ lineup, side, team, photos }: { lineup: Lineup; side: TeamSide; team: MatchTeam; photos: Photos }) {
  // Lines run right-to-left from the team's view. Home attacks downwards (keeper at the top),
  // so its right side is on the viewer's left; away attacks upwards, so its lines are mirrored.
  const lines = side === "home" ? lineup.lines : [...lineup.lines].reverse().map((l) => [...l].reverse());
  const label = (
    <div className="flex items-center gap-2 px-3 py-2 text-sm font-semibold text-white">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {team.crest && <img src={team.crest} alt="" className="h-5 w-5 object-contain" />}
      <span className="truncate">{team.name}</span>
      {lineup.formation && <span className="ml-auto rounded-full bg-white/20 px-2 py-0.5 text-xs">{lineup.formation}</span>}
    </div>
  );
  return (
    <div className="flex flex-1 flex-col">
      {side === "home" && label}
      <div className="flex flex-1 flex-col justify-around gap-3 px-1 py-3">
        {lines.map((line, i) => (
          <ul key={i} className="flex items-start justify-around">
            {line.map((p) => (
              <PitchPlayer key={p.name} p={p} side={side} photo={p.espnId ? photos[p.espnId] : undefined} />
            ))}
          </ul>
        ))}
      </div>
      {side === "away" && label}
    </div>
  );
}

function Bench({ lineup, team }: { lineup: Lineup; team: MatchTeam }) {
  return (
    <div className="min-w-0">
      <h4 className="mb-2 flex items-center gap-2 text-sm font-semibold">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        {team.crest && <img src={team.crest} alt="" className="h-4 w-4 object-contain" />}
        <span className="truncate">{team.name}</span>
      </h4>
      <ul className="space-y-2 text-sm">
        {lineup.bench.map((p) => (
          <li key={p.name} className="flex items-center gap-2">
            <span className={`w-6 shrink-0 text-right text-xs tabular-nums ${muted}`}>{p.number}</span>
            <span className="min-w-0 flex-1">
              <span className="block truncate" lang="en">
                {p.name}
              </span>
              {p.inAt !== undefined && (
                <span className="flex items-center gap-1 text-xs text-pitch-ink">
                  <Arrow up /> {p.inAt}
                </span>
              )}
            </span>
            {p.goals > 0 && <Ball />}
            {(p.yellow > 0 || p.red > 0) && <Card red={p.red > 0} />}
            {p.rating !== null && <RatingChip r={p.rating} />}
          </li>
        ))}
      </ul>
    </div>
  );
}

type Photos = Record<string, PlayerPhoto | null>;

/** Photos of the starters, fetched in one go (TheSportsDB, cached on the server). */
function useStarterPhotos(lineups: NonNullable<MatchDetail["espn"]>["lineups"], home: MatchTeam, away: MatchTeam): Photos {
  const [h, a] = (["home", "away"] as const).map((side) =>
    (lineups[side]?.lines.flat() ?? [])
      .filter((p) => p.espnId)
      .map((p) => ({ id: p.espnId!, name: p.name, team: (side === "home" ? home : away).name })),
  );
  // Alternate the two sides: lookups are rationed, so both teams fill in together.
  const wanted = Array.from({ length: Math.max(h.length, a.length) }, (_, i) => [h[i], a[i]]).flat().filter((w) => w !== undefined);
  const key = wanted.map((w) => w.id).join(",");
  const [got, setGot] = useState<{ key: string; photos: Photos }>({ key: "", photos: {} });
  useEffect(() => {
    if (!key) return;
    let alive = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    // A fresh line-up is looked up a few players at a time (TheSportsDB allows ~10 lookups a
    // minute), so keep asking for the ones still pending, for up to 10 minutes.
    const load = (todo: typeof wanted, tries: number) =>
      fetch("/api/lineup-photos", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(todo) })
        .then((r) => (r.ok ? r.json() : null))
        .then((d: { photos?: Photos; pending?: string[] } | null) => {
          if (!alive) return;
          if (d?.photos) setGot((g) => ({ key, photos: { ...(g.key === key ? g.photos : {}), ...d.photos } }));
          const left = d ? todo.filter((w) => d.pending?.includes(w.id)) : todo;
          if (left.length && tries < 20) timer = setTimeout(() => load(left, tries + 1), 30_000);
        })
        .catch(() => {
          if (alive && tries < 20) timer = setTimeout(() => load(todo, tries + 1), 30_000);
        });
    load(wanted, 0);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
    // `wanted` is rebuilt every render; `key` says when it really changed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return got.key === key ? got.photos : {};
}

function Lineups({ lineups, home, away }: { lineups: NonNullable<MatchDetail["espn"]>["lineups"]; home: MatchTeam; away: MatchTeam }) {
  const photos = useStarterPhotos(lineups, home, away);
  if (!lineups.home || !lineups.away) return <Empty text="ยังไม่ประกาศรายชื่อผู้เล่น ปกติจะประกาศก่อนเริ่มเกมประมาณ 1 ชั่วโมง" />;
  return (
    <div>
      <div
        className="relative flex min-h-[640px] flex-col overflow-hidden rounded-xl bg-[#2f8a4c] sm:min-h-[720px]"
        style={{ backgroundImage: "repeating-linear-gradient(to bottom, rgba(255,255,255,0.05) 0 48px, transparent 48px 96px)" }}
      >
        {/* pitch markings */}
        <div className="pointer-events-none absolute inset-3 rounded-md border-2 border-white/40" aria-hidden />
        <div className="pointer-events-none absolute inset-x-3 top-1/2 border-t-2 border-white/40" aria-hidden />
        <div className="pointer-events-none absolute left-1/2 top-1/2 h-24 w-24 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-white/40" aria-hidden />
        <div className="pointer-events-none absolute left-1/2 top-3 h-14 w-2/5 -translate-x-1/2 border-2 border-t-0 border-white/40" aria-hidden />
        <div className="pointer-events-none absolute bottom-3 left-1/2 h-14 w-2/5 -translate-x-1/2 border-2 border-b-0 border-white/40" aria-hidden />
        <div className="relative flex flex-1 flex-col">
          <Half lineup={lineups.home} side="home" team={home} photos={photos} />
          <Half lineup={lineups.away} side="away" team={away} photos={photos} />
        </div>
      </div>

      <h3 className="mb-3 mt-6 font-bold">ตัวสำรอง</h3>
      <div className="grid grid-cols-2 gap-4 sm:gap-8">
        <Bench lineup={lineups.home} team={home} />
        <Bench lineup={lineups.away} team={away} />
      </div>

      <ul className={`mt-6 flex flex-wrap gap-x-4 gap-y-2 border-t border-zinc-100 pt-4 text-xs dark:border-zinc-800 ${muted}`}>
        <li className="flex items-center gap-1.5"><Ball /> ประตู</li>
        <li className="flex items-center gap-1.5"><Card /> ใบเหลือง</li>
        <li className="flex items-center gap-1.5"><Card red /> ใบแดง</li>
        <li className="flex items-center gap-1.5"><Arrow up /> เปลี่ยนตัวเข้า</li>
        <li className="flex items-center gap-1.5"><Arrow /> เปลี่ยนตัวออก</li>
        <li className="flex items-center gap-1.5"><span className="rounded bg-emerald-600 px-1 text-[10px] font-bold text-white">7.2</span> คะแนนจากสถิติในเกม</li>
      </ul>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return <p className={`py-10 text-center text-sm ${muted}`}>{text}</p>;
}

// ---------- page ----------

export default function MatchView({ data }: { data: MatchDetail }) {
  const { match: m, espn } = data;
  const router = useRouter();
  const live = m.status === "IN_PLAY" || m.status === "PAUSED" || espn?.state === "in";
  const hasEvents = (espn?.events.length ?? 0) > 0;
  const [tab, setTab] = useState<Tab>(hasEvents ? "timeline" : espn?.lineups.home ? "lineups" : "timeline");

  // Keep a live match current without a manual reload.
  useEffect(() => {
    if (!live) return;
    const t = setInterval(() => router.refresh(), 30_000);
    return () => clearInterval(t);
  }, [live, router]);

  const tabs: [Tab, string][] = [
    ["timeline", "ไทม์ไลน์"],
    ["stats", "สถิติ"],
    ["lineups", "รายชื่อผู้เล่น"],
  ];

  return (
    <div className="min-h-screen">
      <PageHeader>
        {m.league && (
          <HeaderLink href={`/table?league=${m.league}`}>
            <Icon name="trophy" />
            <span className="hidden sm:inline">ตารางคะแนน</span>
          </HeaderLink>
        )}
      </PageHeader>

      <main className="mx-auto max-w-3xl px-4 py-6">
        <Scoreboard data={data} />
        {(m.status === "FINISHED" || espn?.state === "post") && <Highlights m={m} />}
        {espn && espn.state !== "pre" && <Standouts espn={espn} home={m.home} away={m.away} />}

        {espn ? (
          <section className="mt-4 rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
            <div role="tablist" aria-label="รายละเอียดแมตช์" className="grid grid-cols-3 border-b border-zinc-200 dark:border-zinc-800">
              {tabs.map(([id, label]) => (
                <button
                  key={id}
                  role="tab"
                  aria-selected={tab === id}
                  onClick={() => setTab(id)}
                  className={`-mb-px border-b-2 py-3 text-sm font-semibold ${
                    tab === id ? "border-zinc-900 text-zinc-900 dark:border-white dark:text-white" : `border-transparent ${muted} hover:text-zinc-800 dark:hover:text-zinc-200`
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
            <div role="tabpanel" className="p-4 sm:p-6">
              {tab === "timeline" && <Timeline events={espn.events} />}
              {tab === "stats" && (espn.stats ? <Stats espn={espn} home={m.home} away={m.away} /> : <Empty text="ยังไม่มีสถิติของนัดนี้" />)}
              {tab === "lineups" && <Lineups lineups={espn.lineups} home={m.home} away={m.away} />}
            </div>
          </section>
        ) : (
          <p className={`mt-4 rounded-2xl border border-dashed border-zinc-300 p-6 text-center text-sm dark:border-zinc-700 ${muted}`}>
            ยังไม่มีรายละเอียดเพิ่มเติมของนัดนี้ (ไทม์ไลน์ สถิติ รายชื่อผู้เล่น) จะขึ้นเมื่อใกล้เวลาแข่ง
          </p>
        )}

        {espn && (espn.venue || espn.referee || espn.attendance) && (
          <dl className={`mt-4 grid gap-x-6 gap-y-2 px-1 text-sm sm:grid-cols-3 ${muted}`}>
            {espn.venue && (
              <div>
                <dt className="text-xs">สนาม</dt>
                <dd className="font-medium text-zinc-800 dark:text-zinc-200" lang="en">{espn.venue}</dd>
              </div>
            )}
            {espn.attendance ? (
              <div>
                <dt className="text-xs">ผู้ชม</dt>
                <dd className="font-medium tabular-nums text-zinc-800 dark:text-zinc-200">{espn.attendance.toLocaleString("th-TH")} คน</dd>
              </div>
            ) : null}
            {espn.referee && (
              <div>
                <dt className="text-xs">ผู้ตัดสิน</dt>
                <dd className="font-medium text-zinc-800 dark:text-zinc-200" lang="en">{espn.referee}</dd>
              </div>
            )}
          </dl>
        )}
        <p className={`mt-6 px-1 text-xs ${muted}`}>เวลาทั้งหมดเป็นเวลาประเทศไทย · รายละเอียดแมตช์จาก ESPN{live && " · อัปเดตอัตโนมัติทุก 30 วินาที"}</p>
      </main>
    </div>
  );
}
