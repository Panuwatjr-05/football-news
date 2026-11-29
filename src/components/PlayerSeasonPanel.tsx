"use client";

import { useState } from "react";
import type { Position } from "@/lib/players";
import type { PlayerMatch } from "@/lib/types";
import { RatingChip } from "./Rating";

const muted = "text-zinc-500 dark:text-zinc-400";
const cardCls = "rounded-2xl border border-zinc-200 bg-white dark:border-zinc-800 dark:bg-zinc-900";

type Comp = "all" | PlayerMatch["comp"];

interface Totals {
  apps: number;
  starts: number;
  minutes: number;
  rating: number | null;
  goals: number;
  assists: number;
  shots: number;
  shotsOnTarget: number;
  fouls: number;
  fouled: number;
  offsides: number;
  yellow: number;
  red: number;
  saves: number;
  shotsFaced: number;
  conceded: number;
  cleanSheets: number;
}

function totals(ms: PlayerMatch[]): Totals {
  const sum = (k: keyof PlayerMatch) => ms.reduce((n, m) => n + (Number(m[k]) || 0), 0);
  const rated = ms.filter((m) => m.rating !== null);
  return {
    apps: ms.length,
    starts: ms.filter((m) => m.starter).length,
    minutes: sum("minutes"),
    rating: rated.length ? rated.reduce((n, m) => n + m.rating!, 0) / rated.length : null,
    goals: sum("goals"),
    assists: sum("assists"),
    shots: sum("shots"),
    shotsOnTarget: sum("shotsOnTarget"),
    fouls: sum("fouls"),
    fouled: sum("fouled"),
    offsides: sum("offsides"),
    yellow: sum("yellow"),
    red: sum("red"),
    saves: sum("saves"),
    shotsFaced: sum("shotsFaced"),
    conceded: sum("conceded"),
    // Same rule as most stats sites: no goals let in during at least an hour on the pitch.
    cleanSheets: ms.filter((m) => m.minutes !== null && m.minutes >= 60 && m.conceded === 0).length,
  };
}

function Card({ red }: { red?: boolean }) {
  return <span className={`inline-block h-3.5 w-2.5 rounded-[2px] ${red ? "bg-red-600" : "bg-yellow-400"}`} aria-hidden />;
}

// ---------- summary row ----------

function Summary({ t, pos }: { t: Totals; pos: Position }) {
  const first: [string, React.ReactNode][] =
    pos === "GK"
      ? [
          ["คลีนชีต", t.cleanSheets],
          ["เซฟ", t.saves],
        ]
      : [
          ["ประตู", t.goals],
          ["แอสซิสต์", t.assists],
        ];
  const cells: [string, React.ReactNode][] = [
    ...first,
    ["ตัวจริง", t.starts],
    ["ลงเล่น", t.apps],
    ["นาที", t.minutes.toLocaleString("en-US")],
    ["เรตติ้งเฉลี่ย", t.rating === null ? "–" : <RatingChip key="r" r={Math.round(t.rating * 10) / 10} big />],
    [
      "ใบเหลือง",
      <span key="y" className="inline-flex items-center gap-1.5">
        <Card />
        {t.yellow}
      </span>,
    ],
    [
      "ใบแดง",
      <span key="r" className="inline-flex items-center gap-1.5">
        <Card red />
        {t.red}
      </span>,
    ],
  ];
  return (
    <dl className="grid grid-cols-4 gap-y-5 px-3 py-5 text-center sm:px-5">
      {cells.map(([label, value]) => (
        <div key={label} className="flex min-w-0 flex-col items-center">
          <dd className="flex h-8 items-center text-xl font-bold tabular-nums leading-none sm:text-2xl">{value}</dd>
          <dt className={`mt-1 text-xs ${muted}`}>{label}</dt>
        </div>
      ))}
    </dl>
  );
}

// ---------- match by match ----------

const dateTh = (iso: string) => new Date(iso).toLocaleDateString("th-TH-u-ca-gregory", { day: "numeric", month: "short", timeZone: "Asia/Bangkok" });
const RESULT_CLS = { W: "bg-emerald-600 text-white", D: "bg-zinc-400 text-white dark:bg-zinc-600", L: "bg-red-600 text-white" };

function Matches({ ms }: { ms: PlayerMatch[] }) {
  const [all, setAll] = useState(false);
  const shown = all ? ms : ms.slice(0, 8);
  return (
    <section className={cardCls}>
      <h3 className="border-b border-zinc-100 px-5 py-3.5 font-bold dark:border-zinc-800">ผลงานรายนัด</h3>
      <div className={`grid grid-cols-[minmax(0,1fr)_3rem_2.25rem_2.75rem] items-center gap-x-2 border-b border-zinc-100 px-4 py-2 text-[11px] sm:grid-cols-[3.75rem_minmax(0,1fr)_3.5rem_2.5rem_1.75rem_1.75rem_2.5rem_3rem] sm:px-5 dark:border-zinc-800 ${muted}`}>
        <span className="hidden sm:block">วันที่</span>
        <span>คู่แข่ง</span>
        <span className="text-center">ผล</span>
        <span className="text-right">นาที</span>
        <span className="hidden text-right sm:block" title="ประตู">G</span>
        <span className="hidden text-right sm:block" title="แอสซิสต์">A</span>
        <span className="hidden text-center sm:block">ใบ</span>
        <span className="text-right">เรตติ้ง</span>
      </div>
      <ol>
        {shown.map((m) => (
          <li
            key={m.id}
            className="grid grid-cols-[minmax(0,1fr)_3rem_2.25rem_2.75rem] items-center gap-x-2 border-b border-zinc-100 px-4 py-2.5 text-sm last:border-0 sm:grid-cols-[3.75rem_minmax(0,1fr)_3.5rem_2.5rem_1.75rem_1.75rem_2.5rem_3rem] sm:px-5 dark:border-zinc-800"
          >
            <span className="hidden leading-tight sm:block">
              <span className="block tabular-nums">{dateTh(m.date)}</span>
              <span className={`text-[10px] font-semibold ${muted}`}>{m.comp === "ucl" ? "UCL" : "ลีก"}</span>
            </span>
            <span className="flex min-w-0 items-center gap-2">
              {m.opponentLogo ? (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={m.opponentLogo} alt="" className="h-7 w-7 shrink-0 rounded-full bg-white object-contain p-1" loading="lazy" />
              ) : (
                <span className="h-7 w-7 shrink-0 rounded-full bg-zinc-100 dark:bg-zinc-800" />
              )}
              <span className="min-w-0">
                <span className="block truncate font-medium" lang="en">
                  {m.opponent}
                </span>
                <span className={`flex items-center gap-1 overflow-hidden whitespace-nowrap text-[11px] ${muted}`}>
                  <span className="sm:hidden">
                    {dateTh(m.date)} · {m.comp === "ucl" ? "UCL" : "ลีก"} ·
                  </span>
                  {m.home ? "เหย้า" : "เยือน"}
                  {!m.starter && <span>· สำรอง</span>}
                  {/* goals, assists and cards fold in here on phones */}
                  <span className="flex items-center gap-1 sm:hidden">
                    {m.goals > 0 && <span className="rounded bg-[#0b7a45] px-1 font-bold text-white dark:bg-[#1f9e5a]">G{m.goals}</span>}
                    {m.assists > 0 && <span className="rounded bg-[#2f6fd0] px-1 font-bold text-white dark:bg-[#4a86e0]">A{m.assists}</span>}
                    {m.yellow > 0 && <Card />}
                    {m.red > 0 && <Card red />}
                  </span>
                </span>
              </span>
            </span>
            <span className={`justify-self-center rounded-md px-1.5 py-0.5 text-xs font-bold tabular-nums ${RESULT_CLS[m.result]}`}>
              {m.goalsFor}-{m.goalsAgainst}
            </span>
            <span className="text-right tabular-nums">{m.minutes === null ? "–" : `${m.minutes}'`}</span>
            <span className={`hidden text-right tabular-nums sm:block ${m.goals ? "font-bold" : muted}`}>{m.goals}</span>
            <span className={`hidden text-right tabular-nums sm:block ${m.assists ? "font-bold" : muted}`}>{m.assists}</span>
            <span className="hidden justify-center gap-0.5 sm:flex">
              {m.yellow > 0 && <Card />}
              {m.red > 0 && <Card red />}
            </span>
            <span className="text-right">{m.rating === null ? <span className={muted}>–</span> : <RatingChip r={m.rating} />}</span>
          </li>
        ))}
      </ol>
      {ms.length > 8 && (
        <button
          type="button"
          onClick={() => setAll((v) => !v)}
          className="w-full border-t border-zinc-100 py-2.5 text-sm font-semibold text-pitch-ink hover:bg-zinc-50 dark:border-zinc-800 dark:hover:bg-zinc-800/60"
        >
          {all ? "ย่อ" : `ดูทั้งหมด ${ms.length} นัด`}
        </button>
      )}
    </section>
  );
}

// ---------- season performance ----------

type Row = { label: string; total: number; per90?: boolean; pct?: boolean };
type Group = { title: string; rows: Row[] };

function groups(t: Totals, pos: Position): Group[] {
  const pct = (a: number, b: number) => (b ? (a / b) * 100 : NaN);
  const shooting: Group = {
    title: "การยิง",
    rows: [
      { label: "ประตู", total: t.goals, per90: true },
      { label: "ยิงทั้งหมด", total: t.shots, per90: true },
      { label: "ยิงเข้ากรอบ", total: t.shotsOnTarget, per90: true },
      { label: "ความแม่นยำการยิง", total: pct(t.shotsOnTarget, t.shots), pct: true },
      { label: "อัตราการยิงเป็นประตู", total: pct(t.goals, t.shots), pct: true },
    ],
  };
  const creating: Group = {
    title: "สร้างสรรค์เกม",
    rows: [
      { label: "แอสซิสต์", total: t.assists, per90: true },
      { label: "ประตู + แอสซิสต์", total: t.goals + t.assists, per90: true },
    ],
  };
  const possession: Group = {
    title: "การครองบอล",
    rows: [
      { label: "ถูกฟาวล์", total: t.fouled, per90: true },
      { label: "ล้ำหน้า", total: t.offsides, per90: true },
    ],
  };
  const defending: Group = {
    title: "เกมรับ",
    rows: [
      { label: "คลีนชีต", total: t.cleanSheets },
      { label: "เสียประตูขณะอยู่ในสนาม", total: t.conceded, per90: true },
      { label: "ทำฟาวล์", total: t.fouls, per90: true },
    ],
  };
  const keeping: Group = {
    title: "ผู้รักษาประตู",
    rows: [
      { label: "เซฟ", total: t.saves, per90: true },
      { label: "เจอยิงเข้ากรอบ", total: t.shotsFaced, per90: true },
      { label: "อัตราการเซฟ", total: pct(t.saves, t.shotsFaced), pct: true },
      { label: "คลีนชีต", total: t.cleanSheets },
      { label: "เสียประตู", total: t.conceded, per90: true },
    ],
  };
  const discipline: Group = {
    title: "วินัย",
    rows: [
      { label: "ใบเหลือง", total: t.yellow },
      { label: "ใบแดง", total: t.red },
    ],
  };
  switch (pos) {
    case "GK":
      return [keeping, discipline];
    case "DF":
      return [defending, possession, { ...shooting, rows: shooting.rows.slice(0, 3) }, creating, discipline];
    default:
      return [shooting, creating, possession, defending, discipline];
  }
}

/** One stat line: the season total, its rate per 90 minutes, and a bar for percentages. */
function StatRow({ r, minutes }: { r: Row; minutes: number }) {
  if (r.pct) {
    const ok = Number.isFinite(r.total);
    return (
      <div className="py-2">
        <div className="flex items-baseline justify-between gap-3 text-sm">
          <dt className="text-zinc-700 dark:text-zinc-300">{r.label}</dt>
          <dd className="font-bold tabular-nums">{ok ? `${Math.round(r.total)}%` : "–"}</dd>
        </div>
        <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-zinc-200 dark:bg-zinc-700" aria-hidden>
          <div className="h-full rounded-full bg-[#0b7a45] dark:bg-[#1f9e5a]" style={{ width: `${ok ? Math.min(100, Math.max(r.total, 2)) : 0}%` }} />
        </div>
      </div>
    );
  }
  const rate = r.per90 && minutes ? ((r.total / minutes) * 90).toFixed(2) : null;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto_4rem] items-baseline gap-3 py-2 text-sm">
      <dt className="truncate text-zinc-700 dark:text-zinc-300">{r.label}</dt>
      <dd className={`text-right text-base font-bold tabular-nums ${r.total ? "" : "text-zinc-400 dark:text-zinc-500"}`}>{r.total.toLocaleString("en-US")}</dd>
      <dd className={`text-right text-xs tabular-nums ${muted}`}>{rate ?? ""}</dd>
    </div>
  );
}

function Performance({ t, pos }: { t: Totals; pos: Position }) {
  return (
    <section className={cardCls}>
      <div className="flex flex-wrap items-end justify-between gap-2 px-5 pb-1 pt-4">
        <div>
          <h3 className="font-bold">สถิติตลอดฤดูกาล</h3>
          <p className={`text-xs ${muted}`}>ลงเล่นรวม {t.minutes.toLocaleString("en-US")} นาที</p>
        </div>
      </div>
      <div className="columns-1 gap-3 p-3 sm:columns-2 sm:p-4">
        {groups(t, pos).map((g) => (
          <div key={g.title} className="mb-3 break-inside-avoid rounded-xl bg-zinc-50 px-4 pb-2 pt-3 dark:bg-zinc-800/50">
            <div className="mb-1 grid grid-cols-[minmax(0,1fr)_auto_4rem] items-center gap-3">
              <h4 className="flex items-center gap-2 text-sm font-bold">
                <span className="h-3.5 w-1 rounded-full bg-[#0b7a45] dark:bg-[#1f9e5a]" aria-hidden />
                {g.title}
              </h4>
              <span className={`text-right text-[11px] ${muted}`}>รวม</span>
              <span className={`text-right text-[11px] ${muted}`}>ต่อ 90 นาที</span>
            </div>
            <dl className="divide-y divide-zinc-200/70 dark:divide-zinc-700/60">
              {g.rows.map((r) => (
                <StatRow key={r.label} r={r} minutes={t.minutes} />
              ))}
            </dl>
          </div>
        ))}
      </div>
    </section>
  );
}

function Toggle<T extends string>({ value, onChange, options }: { value: T; onChange: (v: T) => void; options: [T, string][] }) {
  return (
    <div className="inline-flex rounded-full bg-zinc-100 p-0.5 text-xs font-semibold dark:bg-zinc-800" role="group">
      {options.map(([v, label]) => (
        <button
          key={v}
          type="button"
          aria-pressed={value === v}
          onClick={() => onChange(v)}
          className={`rounded-full px-3 py-1.5 ${value === v ? "bg-white text-zinc-900 shadow-sm dark:bg-zinc-600 dark:text-white" : "text-zinc-500 hover:text-zinc-800 dark:text-zinc-400 dark:hover:text-zinc-200"}`}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

/** This season's numbers worked out from the player's match log, filtered by competition. */
export default function PlayerSeasonPanel({ matches, pos, leagueName }: { matches: PlayerMatch[]; pos: Position; leagueName: string }) {
  const hasUcl = matches.some((m) => m.comp === "ucl");
  const [comp, setComp] = useState<Comp>("all");
  const ms = comp === "all" ? matches : matches.filter((m) => m.comp === comp);
  const t = totals(ms);
  return (
    <>
      <section className={cardCls}>
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-100 px-5 py-3 dark:border-zinc-800">
          <h3 className="font-bold">
            {comp === "all" ? "ทุกรายการ" : comp === "ucl" ? "แชมเปียนส์ลีก" : leagueName}
          </h3>
          {hasUcl && (
            <Toggle
              value={comp}
              onChange={setComp}
              options={[
                ["all", "ทั้งหมด"],
                ["league", leagueName],
                ["ucl", "UCL"],
              ]}
            />
          )}
        </div>
        <Summary t={t} pos={pos} />
      </section>
      <Matches ms={ms} />
      <Performance t={t} pos={pos} />
    </>
  );
}
