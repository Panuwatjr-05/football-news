"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { ageOn, detectPlayers, footystatsUrl, PLAYER_BY_ID, PLAYERS, playerHref, POSITION_TH, type Player, type Position } from "@/lib/players";
import { useNow, useStored } from "@/lib/stores";
import { TEAM_BY_ID } from "@/lib/teams";
import type { ApiError, Article, CareerSeason, NewsResponse, PlayerMatch, PlayerPhoto, PlayerProfile, PlayerSeason, PlayerStats, PlayerTrait, ScorerRow } from "@/lib/types";
import ArticleCard from "./ArticleCard";
import PlayerSeasonPanel from "./PlayerSeasonPanel";
import TransferChart from "./TransferChart";
import { Icon } from "./Icon";
import PageHeader, { HeaderLink } from "./PageHeader";
import { Err, Loading, NoKey } from "./SidePanels";

const LEAGUE_TH = { epl: "พรีเมียร์ลีก", laliga: "ลาลีกา" };
const crestOf = (fdId: number) => `https://crests.football-data.org/${fdId}.png`;

// Chart colours, checked for colour-blind separation on both light and dark cards.
const GOAL_CLS = "bg-[#0b7a45] dark:bg-[#1f9e5a]";
const ASSIST_CLS = "bg-[#2f6fd0] dark:bg-[#4a86e0]";
const muted = "text-zinc-500 dark:text-zinc-400";
const card = "rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900";

function Tile({ label, value, sub }: { label: string; value: React.ReactNode; sub?: string }) {
  return (
    <div className="min-w-0 rounded-xl bg-zinc-50 px-4 py-3 dark:bg-zinc-800/60">
      <dt className={`text-xs ${muted}`}>{label}</dt>
      <dd className="mt-1.5 text-3xl font-black tabular-nums leading-none tracking-tight">
        {value}
        {sub && <span className={`ml-1 text-sm font-medium ${muted}`}>{sub}</span>}
      </dd>
    </div>
  );
}

function Legend() {
  return (
    <ul className={`flex gap-4 text-xs ${muted}`}>
      <li className="flex items-center gap-1.5">
        <span className={`h-2.5 w-2.5 rounded-sm ${GOAL_CLS}`} />
        ประตู
      </li>
      <li className="flex items-center gap-1.5">
        <span className={`h-2.5 w-2.5 rounded-sm ${ASSIST_CLS}`} />
        แอสซิสต์
      </li>
    </ul>
  );
}

/** Goals and assists per competition as stacked bars on one scale, so the competitions compare directly. */
function Involvement({ rows }: { rows: { title: string; row: { goals: number; assists: number } }[] }) {
  const max = Math.max(...rows.map((r) => r.row.goals + r.row.assists), 1);
  return (
    <div>
      <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-sm font-semibold">มีส่วนร่วมกับประตู</h3>
        <Legend />
      </div>
      <ul className="space-y-3">
        {rows.map(({ title, row }) => {
          const ga = row.goals + row.assists;
          return (
            <li key={title}>
              <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
                <span className="truncate text-zinc-700 dark:text-zinc-300">{title}</span>
                <span className="shrink-0 tabular-nums">
                  <b>{ga}</b>{" "}
                  <span className={muted}>
                    ({row.goals} ประตู + {row.assists} แอสซิสต์)
                  </span>
                </span>
              </div>
              <div
                className="flex h-3 gap-0.5"
                style={{ width: `${Math.max((ga / max) * 100, 2)}%` }}
                title={`${title}: ${row.goals} ประตู, ${row.assists} แอสซิสต์`}
              >
                {row.goals > 0 && <span className={`rounded-l-sm ${GOAL_CLS} ${row.assists ? "" : "rounded-r-sm"}`} style={{ flexGrow: row.goals }} />}
                {row.assists > 0 && <span className={`rounded-r-sm ${ASSIST_CLS} ${row.goals ? "" : "rounded-l-sm"}`} style={{ flexGrow: row.assists }} />}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

/** The league's top scorers as a bar chart, this player's bar picked out. */
function ScorerChart({ top, me, fdId, league }: { top: ScorerRow[]; me: ScorerRow | null; fdId: number; league: string }) {
  const outside = me !== null && !top.some((r) => r.player.id === fdId);
  const rows = outside ? [...top, me] : top;
  if (rows.length === 0) return null;
  const max = Math.max(...rows.map((r) => r.goals), 1);
  return (
    <section className={card}>
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="font-bold">ตารางดาวซัลโว{league}</h3>
        {me ? (
          <span className="text-sm text-zinc-600 dark:text-zinc-300">
            อันดับ <b className="text-lg tabular-nums text-zinc-900 dark:text-white">{me.rank}</b>
            {top[0] && top[0].goals > me.goals && <span className={muted}> · ตามอันดับ 1 อยู่ {top[0].goals - me.goals} ประตู</span>}
          </span>
        ) : (
          <span className={`text-sm ${muted}`}>ยังไม่ติดรายชื่อ</span>
        )}
      </div>
      <ol className="space-y-0.5">
        {rows.map((r, i) => {
          const mine = r.player.id === fdId;
          return (
            <li
              key={r.player.id}
              className={`grid grid-cols-[1.5rem_minmax(0,1fr)_5.5rem_1.5rem] items-center gap-2 rounded-lg px-2 py-1.5 text-sm ${
                mine ? "bg-emerald-50 font-semibold dark:bg-emerald-950/40" : "hover:bg-zinc-50 dark:hover:bg-zinc-800/50"
              } ${outside && i === rows.length - 1 ? "mt-2 border-t border-dashed border-zinc-200 dark:border-zinc-700" : ""}`}
              title={`${r.player.name} (${r.team.name}): ${r.goals} ประตู จาก ${r.played} นัด`}
            >
              <span className={`text-right tabular-nums ${muted}`}>{r.rank}</span>
              <Link href={playerHref(r.player.id)} className="flex min-w-0 items-center gap-1.5 hover:underline">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {r.team.crest && <img src={r.team.crest} alt="" className="h-4 w-4 shrink-0 object-contain" />}
                <span className="truncate" lang="en">
                  {r.player.name}
                </span>
              </Link>
              <span className="h-2.5" aria-hidden>
                <span
                  className={`block h-full rounded-r-sm ${mine ? GOAL_CLS : "bg-zinc-300 dark:bg-zinc-600"}`}
                  style={{ width: `${Math.max((r.goals / max) * 100, 2)}%` }}
                />
              </span>
              <span className="text-right font-bold tabular-nums">{r.goals}</span>
            </li>
          );
        })}
      </ol>
    </section>
  );
}

/** Every number side by side, one row per competition. */
function CompetitionTable({ rows }: { rows: { title: string; row: ScorerRow | null }[] }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <thead>
          <tr className={`border-b border-zinc-100 text-xs dark:border-zinc-800 ${muted}`}>
            <th scope="col" className="py-2 text-left font-medium">
              รายการ
            </th>
            {["ลงเล่น", "ประตู", "แอสซิสต์", "จุดโทษ", "ประตู/นัด"].map((h) => (
              <th key={h} scope="col" className="whitespace-nowrap px-2 py-2 text-right font-medium">
                {h}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map(({ title, row }) => (
            <tr key={title} className="border-b border-zinc-100 last:border-0 dark:border-zinc-800">
              <th scope="row" className="whitespace-nowrap py-2.5 text-left font-medium">
                {title}
              </th>
              {row ? (
                <>
                  <td className="px-2 text-right tabular-nums">{row.played}</td>
                  <td className="px-2 text-right font-bold tabular-nums">{row.goals}</td>
                  <td className="px-2 text-right tabular-nums">{row.assists}</td>
                  <td className="px-2 text-right tabular-nums">{row.penalties}</td>
                  <td className="px-2 text-right tabular-nums">{row.played ? (row.goals / row.played).toFixed(2) : "–"}</td>
                </>
              ) : (
                <td colSpan={5} className={`px-2 text-right text-xs ${muted}`}>
                  ยังไม่มีประตูหรือแอสซิสต์
                </td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function SeasonStats({ stats, league }: { stats: PlayerStats; league: "epl" | "laliga" }) {
  const comps = [
    { title: LEAGUE_TH[league], row: stats.league },
    { title: "แชมเปียนส์ลีก", row: stats.ucl },
  ];
  const withRows = comps.filter((c): c is { title: string; row: ScorerRow } => c.row !== null);
  const sum = (k: "goals" | "assists" | "played") => withRows.reduce((n, c) => n + c.row[k], 0);
  const played = sum("played");
  return (
    <div className="space-y-3">
      <section className={card}>
        {withRows.length === 0 ? (
          <p className={`text-sm ${muted}`}>ยังไม่ได้ยิงประตูหรือทำแอสซิสต์ในลีกและแชมเปียนส์ลีกฤดูกาลนี้</p>
        ) : (
          <>
            <p className={`mb-3 text-xs font-semibold ${muted}`}>รวมทุกรายการ</p>
            <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <Tile label="ประตู" value={sum("goals")} />
              <Tile label="แอสซิสต์" value={sum("assists")} />
              <Tile label="ลงเล่น" value={played} sub="นัด" />
              <Tile label="ยิง+จ่าย ต่อนัด" value={played ? ((sum("goals") + sum("assists")) / played).toFixed(2) : "–"} />
            </dl>
            <div className="mt-6">
              <Involvement rows={withRows} />
            </div>
          </>
        )}
        <div className="mt-5 border-t border-zinc-100 pt-1 dark:border-zinc-800">
          <CompetitionTable rows={comps} />
        </div>
      </section>
      <p className={`text-xs ${muted}`}>
        จากรายชื่อผู้ทำประตูของ football-data.org อัปเดตทุก 10 นาที นักเตะที่ยังไม่มีประตูหรือแอสซิสต์จะยังไม่มีจำนวนนัดที่ลงเล่น
      </p>
    </div>
  );
}

// ---------- profile (ESPN) ----------

const lum = (h: string) => {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(h.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

/** "2026/27": seasons run August to May. */
function seasonLabel(now: number) {
  const d = new Date(now);
  const y = d.getUTCMonth() >= 6 ? d.getUTCFullYear() : d.getUTCFullYear() - 1;
  return `${y}/${String(y + 1).slice(2)}`;
}

const thDate = (iso: string) => new Date(iso).toLocaleDateString("th-TH-u-ca-gregory", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });

function Fact({ label, value, sub }: { label: string; value: React.ReactNode; sub?: React.ReactNode }) {
  return (
    <div className="min-w-0 border-b border-zinc-100 py-3 dark:border-zinc-800">
      <dd className="truncate text-base font-semibold">{value}</dd>
      <dt className={`text-xs ${muted}`}>
        {label}
        {sub && <span> · {sub}</span>}
      </dt>
    </div>
  );
}

type Club = { id: string | null; fdId: number; name: string };

/** The player's club: one of ours when we have it, else as football-data.org names it. */
function clubOf(player: Player): Club {
  const t = TEAM_BY_ID[player.team];
  return t ? { id: t.id, fdId: t.fdId, name: t.name } : { id: null, fdId: player.club?.fdId ?? 0, name: player.club?.name ?? "" };
}

/**
 * The player's photo in a rounded tile, the club crest as a badge in its corner.
 * Without a photo (or until it loads) the crest fills the tile instead.
 */
function Portrait({ photo, crest, name, shirt }: { photo: PlayerPhoto | null; crest: string; name: string; shirt: number | string | null }) {
  const [broken, setBroken] = useState(false);
  const show = photo && !broken;
  return (
    <div className={`relative shrink-0 ${show ? "h-24 w-24 sm:h-28 sm:w-28" : "h-20 w-20"}`}>
      <div className="flex h-full w-full items-center justify-center overflow-hidden rounded-2xl bg-white/90 shadow-sm">
        {show ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img
            src={photo.url}
            alt={name}
            onError={() => setBroken(true)}
            className={photo.cutout ? "mt-auto h-[112%] w-full object-cover object-top" : "h-full w-full object-cover object-top"}
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={crest} alt="" className="h-12 w-12 object-contain" />
        )}
      </div>
      {show && (
        <span className="absolute -left-2 -top-2 flex h-8 w-8 items-center justify-center rounded-full bg-white shadow ring-2 ring-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={crest} alt="" className="h-6 w-6 object-contain" />
        </span>
      )}
      {shirt ? (
        <span className="absolute -bottom-2 -right-2 rounded-lg bg-black px-2 py-0.5 text-sm font-black tabular-nums text-white ring-2 ring-white">{shirt}</span>
      ) : null}
    </div>
  );
}

function Hero({
  player,
  profile,
  photo,
  shirt,
  now,
}: {
  player: Player;
  profile: PlayerProfile | null;
  photo: PlayerPhoto | null;
  shirt: number | string | null;
  now: number;
}) {
  const team = clubOf(player);
  const color = profile?.teamColor ?? null;
  const ink = color ? (lum(color) > 0.45 ? "#18181b" : "#ffffff") : undefined;
  const deep = footystatsUrl(player, profile?.country);
  return (
    <section className="overflow-hidden rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900" aria-labelledby="player-name">
      <div className={`flex items-center gap-4 px-5 py-5 sm:gap-5 ${color ? "" : "bg-zinc-900 text-white"}`} style={color ? { background: color, color: ink } : undefined}>
        <Portrait photo={photo} crest={crestOf(team.fdId)} name={player.name} shirt={shirt} />
        <div className="min-w-0 flex-1">
          <h1 id="player-name" className="text-2xl font-bold leading-tight text-balance sm:text-3xl" lang="en">
            {player.name}
          </h1>
          {player.nameTh !== player.name && <p className="mt-0.5 opacity-85">{player.nameTh}</p>}
          {team.id ? (
            <Link href={`/team/${team.id}`} className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold underline-offset-2 hover:underline">
              <ClubLine name={team.name} league={player.league} />
            </Link>
          ) : (
            <p className="mt-1 inline-flex items-center gap-1.5 text-sm font-semibold">
              <ClubLine name={team.name} league={player.league} />
            </p>
          )}
        </div>
        {deep && (
          <a
            href={deep}
            target="_blank"
            rel="noopener noreferrer"
            className="hidden shrink-0 items-center gap-1.5 rounded-full bg-white px-4 py-2 text-sm font-semibold text-zinc-900 shadow-sm hover:bg-zinc-100 sm:inline-flex"
          >
            สถิติเชิงลึก
            <ExternalMark />
          </a>
        )}
      </div>
      <div className="px-5 pb-2 pt-1">
        <dl className="grid grid-cols-2 gap-x-6 sm:grid-cols-3">
          <Fact label="ส่วนสูง" value={profile?.heightCm ? `${profile.heightCm} ซม.` : "–"} />
          <Fact label="น้ำหนัก" value={profile?.weightKg ? `${profile.weightKg} กก.` : "–"} />
          <Fact
            label="อายุ"
            value={profile?.dob ? `${ageOn(profile.dob, now)} ปี` : "–"}
            sub={profile?.dob ? thDate(profile.dob) : undefined}
          />
          <Fact label="เบอร์เสื้อ" value={shirt ?? "–"} />
          <Fact
            label="สัญชาติ"
            value={
              profile?.country ? (
                <span className="flex items-center gap-2" lang="en">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  {profile.flag && <img src={profile.flag} alt="" className="h-4 w-6 rounded-sm object-cover ring-1 ring-black/10" />}
                  {profile.country}
                </span>
              ) : (
                "–"
              )
            }
          />
          <Fact label="ตำแหน่ง" value={POSITION_TH[player.pos]} />
        </dl>
        {deep && (
          <a
            href={deep}
            target="_blank"
            rel="noopener noreferrer"
            className="my-3 flex items-center justify-center gap-1.5 rounded-full border border-zinc-200 py-2 text-sm font-semibold hover:bg-zinc-50 sm:hidden dark:border-zinc-700 dark:hover:bg-zinc-800"
          >
            ดูสถิติเชิงลึกที่ FootyStats
            <ExternalMark />
          </a>
        )}
      </div>
    </section>
  );
}

function ClubLine({ name, league }: { name: string; league: Player["league"] }) {
  return (
    <>
      {name}
      <span className="opacity-70">·</span>
      <span className="opacity-85">{league === "epl" ? "พรีเมียร์ลีก" : "ลาลีกา"}</span>
    </>
  );
}

function Card({ red }: { red?: boolean }) {
  return <span className={`inline-block h-3.5 w-2.5 rounded-[2px] ${red ? "bg-red-600" : "bg-yellow-400"}`} aria-hidden />;
}

function ExternalMark() {
  return (
    <svg viewBox="0 0 16 16" className="h-3.5 w-3.5" fill="none" stroke="currentColor" strokeWidth={1.8} aria-hidden>
      <path d="M6 3H3v10h10v-3M9 3h4v4M13 3 7 9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function CardsCell({ s }: { s: PlayerSeason }) {
  return (
    <span className="inline-flex items-center gap-3">
      <span className="inline-flex items-center gap-1.5">
        <Card />
        {s.yellow}
      </span>
      <span className="inline-flex items-center gap-1.5">
        <Card red />
        {s.red}
      </span>
    </span>
  );
}

/** The numbers worth showing for each position, six per competition. */
function seasonCells(pos: Position, s: PlayerSeason): [string, React.ReactNode][] {
  const per = (n: number) => (s.apps ? (n / s.apps).toFixed(2) : "–");
  const apps: [string, React.ReactNode] = [
    "ลงเล่น (ตัวจริง)",
    <>
      {s.apps} <span className={`text-sm font-medium ${muted}`}>({s.starts})</span>
    </>,
  ];
  const shots: [string, React.ReactNode] = [
    "ยิง (เข้ากรอบ)",
    <>
      {s.shots} <span className={`text-sm font-medium ${muted}`}>({s.shotsOnTarget})</span>
    </>,
  ];
  const cards: [string, React.ReactNode] = ["ใบเหลือง / แดง", <CardsCell key="c" s={s} />];
  switch (pos) {
    case "FW":
      return [apps, ["ประตู", s.goals], ["แอสซิสต์", s.assists], shots, ["ประตูต่อนัด", per(s.goals)], cards];
    case "MF":
      return [apps, ["ประตู", s.goals], ["แอสซิสต์", s.assists], shots, ["ดึงฟาวล์", s.fouled], cards];
    case "DF":
      return [apps, ["เสียประตูขณะลงสนาม", s.conceded], ["เสียต่อนัด", per(s.conceded)], ["ประตู + แอสซิสต์", s.goals + s.assists], ["ฟาวล์", s.fouls], cards];
    case "GK":
      return [
        apps,
        ["เซฟ", s.saves],
        ["% เซฟ", s.shotsFaced ? `${Math.round((s.saves / s.shotsFaced) * 100)}%` : "–"],
        ["เสียประตู", s.conceded],
        ["เสียต่อนัด", per(s.conceded)],
        cards,
      ];
  }
}

function SeasonCard({ title, pos, s }: { title: string; pos: Position; s: PlayerSeason }) {
  return (
    <section className="rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900">
      <h3 className="border-b border-zinc-100 px-5 py-3.5 font-bold dark:border-zinc-800">{title}</h3>
      <dl className="grid grid-cols-2 gap-y-5 px-5 py-5 text-center sm:grid-cols-3">
        {seasonCells(pos, s).map(([label, value]) => (
          <div key={label} className="min-w-0">
            <dd className="text-2xl font-bold tabular-nums leading-none">{value}</dd>
            <dt className={`mt-1.5 text-xs ${muted}`}>{label}</dt>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** Percentile radar against everyone in the same position in the league. */
function Traits({ traits, vs }: { traits: PlayerTrait[]; vs: string }) {
  const n = traits.length;
  const size = 300;
  const c = size / 2;
  const r = 80;
  const at = (i: number, k: number) => {
    const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
    return [c + Math.cos(a) * r * k, c + Math.sin(a) * r * k] as const;
  };
  const ring = (k: number) => traits.map((_, i) => at(i, k).join(",")).join(" ");
  const shape = traits.map((t, i) => at(i, Math.max((t.pct ?? 0) / 100, 0.03)).join(",")).join(" ");
  return (
    <section className={card}>
      <h3 className="font-bold">จุดเด่น</h3>
      <p className={`text-xs ${muted}`}>เปอร์เซ็นไทล์ เทียบกับ{vs} (ต่อนัด)</p>
      <svg viewBox={`0 0 ${size} ${size}`} className="mx-auto mt-2 w-full max-w-[320px] overflow-visible" role="img" aria-label={traits.map((t) => `${t.label} ${t.pct ?? "ไม่มีข้อมูล"}`).join(", ")}>
        {[0.25, 0.5, 0.75, 1].map((k) => (
          <polygon key={k} points={ring(k)} fill="none" className="stroke-zinc-200 dark:stroke-zinc-700" strokeWidth={1} strokeDasharray={k === 1 ? undefined : "3 3"} />
        ))}
        {traits.map((_, i) => {
          const [x, y] = at(i, 1);
          return <line key={i} x1={c} y1={c} x2={x} y2={y} className="stroke-zinc-200 dark:stroke-zinc-700" strokeWidth={1} />;
        })}
        <polygon points={shape} className="fill-[#0b7a45]/25 stroke-[#0b7a45] dark:fill-[#1f9e5a]/30 dark:stroke-[#1f9e5a]" strokeWidth={2} strokeLinejoin="round" />
        {traits.map((t, i) => {
          const [x, y] = at(i, Math.max((t.pct ?? 0) / 100, 0.03));
          return (
            <circle key={t.label} cx={x} cy={y} r={4} className="fill-[#0b7a45] stroke-white dark:fill-[#1f9e5a] dark:stroke-zinc-900" strokeWidth={2}>
              <title>{`${t.label}: ${t.pct === null ? "ข้อมูลไม่พอ" : `ดีกว่า ${t.pct}% ของ${vs}`}`}</title>
            </circle>
          );
        })}
        {traits.map((t, i) => {
          const [x, y] = at(i, 1.22);
          const anchor = Math.abs(x - c) < 8 ? "middle" : x > c ? "start" : "end";
          return (
            <text key={t.label} x={x} y={y} textAnchor={anchor} dominantBaseline="middle" className="fill-zinc-600 text-[12px] dark:fill-zinc-300">
              {t.label}{" "}
              <tspan className="fill-zinc-900 font-bold dark:fill-white">{t.pct === null ? "–" : `${t.pct}%`}</tspan>
            </text>
          );
        })}
      </svg>
    </section>
  );
}

const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A story mentions the player: our keyword list for listed players, the name (or surname) for everyone else. */
function mentions(player: Player, text: string) {
  if (PLAYER_BY_ID[player.id]) return detectPlayers(text).includes(player.id);
  return player.en.some((k) => new RegExp(`(^|[^\\p{L}])${escapeRe(k)}(?=[^\\p{L}]|$)`, "iu").test(text));
}

export default function PlayerPage({ player }: { player: Player }) {
  const id = player.id;
  const team = clubOf(player);
  const now = useNow();
  const [stats, setStats] = useState<PlayerStats | ApiError | null>(null);
  const [news, setNews] = useState<Article[] | null>(null);
  const [readIds, setReadIds] = useStored<string[]>("read", []);
  const [saved, setSaved] = useStored<Article[]>("saved", []);
  const [attempt, setAttempt] = useState(0);
  const [career, setCareer] = useState<CareerSeason[] | null>(null);
  const [matches, setMatches] = useState<PlayerMatch[] | null>(null);
  // Tagged with its player, so moving to another player never shows the last one's face.
  const [shot, setShot] = useState<{ id: string; photo: PlayerPhoto | null } | null>(null);
  const photo = shot?.id === id ? shot.photo : null;

  useEffect(() => {
    fetch(`/api/player/${id}/photo`)
      .then((r) => r.json())
      .then((d: { photo?: PlayerPhoto | null }) => setShot({ id, photo: d.photo ?? null }))
      .catch(() => setShot({ id, photo: null }));
  }, [id]);
  useEffect(() => {
    fetch(`/api/player/${id}`)
      .then((r) => r.json())
      .then(setStats)
      .catch(() => setStats({ error: "upstream" }));
  }, [id, attempt]);
  useEffect(() => {
    fetch(`/api/player/${id}/career`)
      .then((r) => r.json())
      .then((d: { seasons?: CareerSeason[] }) => setCareer(d.seasons ?? []))
      .catch(() => setCareer([]));
  }, [id]);
  useEffect(() => {
    fetch(`/api/player/${id}/matches`)
      .then((r) => r.json())
      .then((d: { matches?: PlayerMatch[] }) => setMatches(d.matches ?? []))
      .catch(() => setMatches([]));
  }, [id]);
  useEffect(() => {
    fetch("/api/news")
      .then((r) => r.json())
      .then((d: NewsResponse) => setNews(d.items.filter((a) => mentions(player, `${a.title} ${a.summary}`))))
      .catch(() => setNews([]));
  }, [player]);

  const readSet = useMemo(() => new Set(readIds), [readIds]);
  const savedSet = useMemo(() => new Set(saved.map((a) => a.id)), [saved]);
  const data = stats && !("error" in stats) ? stats : null;
  const person = data?.person;
  const profile = data?.profile ?? null;
  const teammates = player.team ? PLAYERS.filter((p) => p.team === player.team && p.id !== id) : [];
  const nick = player.nameTh !== player.name ? player.nameTh.split(" ").at(-1) : player.name;

  return (
    <div className="min-h-screen">
      <PageHeader back={{ href: `/players?league=${player.league}`, label: "นักเตะ" }}>
        <HeaderLink href={`/table?league=${player.league}`}>
          <Icon name="trophy" />
          <span className="hidden sm:inline">ตารางคะแนน</span>
        </HeaderLink>
      </PageHeader>

      <main className="mx-auto max-w-6xl px-4 py-6">
        <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="space-y-4">
            <Hero player={player} profile={profile} photo={photo} shirt={profile?.jersey ?? person?.shirtNumber ?? null} now={now} />

            {/* season stats */}
            <h2 className="pt-2 text-lg font-bold">สถิติฤดูกาล {seasonLabel(now)}</h2>
            {!stats ? (
              <Loading />
            ) : "error" in stats ? (
              stats.error === "no_key" ? <NoKey /> : <Err msg={stats.message} onRetry={() => (setStats(null), setAttempt((n) => n + 1))} />
            ) : profile && !matches ? (
              <Loading />
            ) : profile && matches && matches.length > 0 ? (
              <PlayerSeasonPanel matches={matches} pos={player.pos} leagueName={LEAGUE_TH[player.league]} />
            ) : profile ? (
              <>
                <SeasonCard title={`${player.league === "epl" ? "พรีเมียร์ลีก" : "ลาลีกา"} ${seasonLabel(now)}`} pos={player.pos} s={profile.league} />
                {profile.ucl && <SeasonCard title={`แชมเปียนส์ลีก ${seasonLabel(now)}`} pos={player.pos} s={profile.ucl} />}
              </>
            ) : (
              <SeasonStats stats={stats} league={player.league} />
            )}
            {career && <TransferChart playerId={id} career={career} now={now} />}
          </div>

          <aside className="space-y-4">
            {profile && profile.traits.some((t) => t.pct !== null) && <Traits traits={profile.traits} vs={profile.traitsVs} />}
            {data && (player.pos === "FW" || player.pos === "MF") && <ScorerChart top={data.leagueTop ?? []} me={data.league} fdId={player.fdId} league={player.league === "epl" ? "พรีเมียร์ลีก" : "ลาลีกา"} />}
            {data && (
              <p className={`px-1 text-xs ${muted}`}>
                ข้อมูลตัวนักเตะและสถิติจาก ESPN อัปเดตทุก 6 ชั่วโมง · ตารางดาวซัลโวจาก football-data.org
              </p>
            )}
          </aside>
        </div>

        {/* news */}
        <h2 className="mb-3 mt-8 text-lg font-bold">
          ข่าวของ {nick}
          {news && <span className="ml-2 text-sm font-normal text-zinc-500 dark:text-zinc-400">{news.length}</span>}
        </h2>
        {!news ? (
          <Loading />
        ) : news.length === 0 ? (
          <p className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
            ยังไม่มีข่าวที่พูดถึง{player.nameTh}ในช่วง 7 วัน
            {team.id && (
              <>
                {" "}ลองดู
                <Link href={`/team/${team.id}`} className="font-semibold text-pitch-ink underline">
                  ข่าวของ {team.name}
                </Link>
              </>
            )}
          </p>
        ) : (
          <div className="divide-y divide-zinc-100 overflow-hidden rounded-xl border border-zinc-200 bg-white dark:divide-zinc-800 dark:border-zinc-800 dark:bg-zinc-900">
            {news.map((a) => (
              <ArticleCard
                key={a.id}
                a={a}
                now={now}
                read={readSet.has(a.id)}
                saved={savedSet.has(a.id)}
                onOpen={(x) => setReadIds((p) => (p.includes(x.id) ? p : [x.id, ...p].slice(0, 2000)))}
                onToggleSave={(x) => setSaved((p) => (p.some((s) => s.id === x.id) ? p.filter((s) => s.id !== x.id) : [x, ...p]))}
              />
            ))}
          </div>
        )}

        {teammates.length > 0 && (
          <>
            <h2 className="mb-3 mt-8 text-lg font-bold">นักเตะคนอื่นของ {team.name}</h2>
            <div className="flex flex-wrap gap-2">
              {teammates.map((p) => (
                <Link
                  key={p.id}
                  href={`/player/${p.id}`}
                  className="rounded-full border border-zinc-200 bg-white px-3 py-1.5 text-sm hover:bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-900 dark:hover:bg-zinc-800"
                >
                  {p.name}
                </Link>
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
