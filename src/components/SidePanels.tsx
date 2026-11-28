"use client";

import { useEffect, useState } from "react";
import { bkkDay, bkkTime, dayLabel } from "@/lib/format";
import Link from "next/link";
import { useMatches, useNow } from "@/lib/stores";
import { TEAM_BY_FD_ID } from "@/lib/teams";
import type { ApiError, League, Match, MatchTeam, StandingRow } from "@/lib/types";
import { LeagueChip } from "./ArticleCard";

/** Team name that links to its team page when it's one of our 40 teams. */
export function TeamName({ t, className = "" }: { t: MatchTeam; className?: string }) {
  const ours = t.id ? TEAM_BY_FD_ID[t.id] : undefined;
  return ours ? (
    <Link href={`/team/${ours.id}`} className={`truncate hover:text-pitch-ink hover:underline ${className}`}>
      {t.name}
    </Link>
  ) : (
    <span className={`truncate ${className}`}>{t.name}</span>
  );
}

/** Scores need a football-data.org key; news works without one. */
export function NoKey() {
  return (
    <div className="rounded-lg border border-dashed border-zinc-300 p-4 text-sm text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
      <p className="font-semibold text-zinc-800 dark:text-zinc-200">ผลบอลยังไม่เปิดใช้งาน</p>
      <p className="mt-1">ข่าวยังอ่านได้ตามปกติ ส่วนผลบอล ตารางคะแนน และนัดของทีมโปรดจะขึ้นเมื่อเชื่อมต่อแหล่งข้อมูลแล้ว</p>
      <details className="mt-3">
        <summary className="cursor-pointer font-medium text-pitch-ink">วิธีเปิดใช้งาน (ทำครั้งเดียว)</summary>
        <ol className="mt-2 list-decimal space-y-1 pl-5">
          <li>
            สมัครฟรีที่{" "}
            <a className="text-pitch-ink underline" href="https://www.football-data.org/client/register" target="_blank" rel="noopener noreferrer">
              football-data.org
            </a>{" "}
            แล้วคัดลอกคีย์จากอีเมล
          </li>
          <li>
            ใส่คีย์ในไฟล์ <code className="rounded bg-zinc-100 px-1 dark:bg-zinc-800">.env.local</code> ของโปรเจกต์
            <pre className="mt-1 overflow-x-auto rounded bg-zinc-100 p-2 text-xs dark:bg-zinc-800">FOOTBALL_DATA_API_KEY=คีย์ของคุณ</pre>
          </li>
          <li>ปิดแล้วเปิดเซิร์ฟเวอร์ของเว็บใหม่</li>
        </ol>
      </details>
    </div>
  );
}

/**
 * Scores failed to load. Says what happened in reader terms and how it recovers;
 * the raw upstream message is kept only as a tooltip.
 */
export function Err({ msg, onRetry, auto = false }: { msg?: string; onRetry?: () => void; auto?: boolean }) {
  const limited = /\b429\b/.test(msg ?? "");
  return (
    <div className="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-200" role="status" title={msg}>
      <p className="font-semibold">ดึงผลบอลไม่ได้ตอนนี้</p>
      <p className="mt-0.5">
        {limited ? "แหล่งข้อมูลจำกัดจำนวนครั้งต่อนาที รอสักครู่" : "แหล่งข้อมูลไม่ตอบหรือเน็ตขัดข้อง"}
        {auto ? " · จะลองใหม่เองทุก 1 นาที" : ""}
      </p>
      {onRetry && (
        <button
          onClick={onRetry}
          className="mt-2 rounded-full border border-red-300 px-3 py-1 text-xs font-semibold hover:bg-red-100 dark:border-red-800 dark:hover:bg-red-900/40"
        >
          ลองอีกครั้ง
        </button>
      )}
    </div>
  );
}

export const Loading = () => (
  <div className="space-y-2">
    {Array.from({ length: 5 }).map((_, i) => (
      <div key={i} className="h-12 animate-pulse rounded-lg bg-zinc-100 dark:bg-zinc-800" />
    ))}
  </div>
);

export function Crest({ src }: { src?: string }) {
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt="" className="h-5 w-5 shrink-0 object-contain" loading="lazy" /> : <span className="h-5 w-5 shrink-0" />;
}

export function Status({ m }: { m: Match }) {
  switch (m.status) {
    case "IN_PLAY":
      return <span className="flex items-center gap-1 text-xs font-bold text-red-600"><span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-600" />LIVE</span>;
    case "PAUSED":
      return <span className="text-xs font-semibold text-amber-600">พักครึ่ง</span>;
    case "FINISHED":
      return <span className="text-xs text-zinc-500 dark:text-zinc-400">จบ</span>;
    case "POSTPONED":
      return <span className="text-xs text-zinc-500 dark:text-zinc-400">เลื่อน</span>;
    case "CANCELLED":
      return <span className="text-xs text-zinc-500 dark:text-zinc-400">ยกเลิก</span>;
    default:
      return <span className="text-xs text-zinc-500 dark:text-zinc-400">{bkkTime(m.utcDate)}</span>;
  }
}

export function MatchesPanel() {
  const data = useMatches();
  const now = useNow();

  if (!data) return <Loading />;
  if ("error" in data) return data.error === "no_key" ? <NoKey /> : <Err msg={data.message} auto />;

  // The API returns ~10 days ahead (for countdowns); this panel shows yesterday–tomorrow.
  const tomorrow = bkkDay(new Date(now + 86_400_000).toISOString());
  const groups = new Map<string, Match[]>();
  for (const m of data.matches) {
    const d = bkkDay(m.utcDate);
    if (d > tomorrow) continue;
    groups.set(d, [...(groups.get(d) ?? []), m]);
  }
  if (groups.size === 0) return <p className="p-3 text-sm text-zinc-500 dark:text-zinc-400">ไม่มีแมตช์ช่วงเมื่อวาน–พรุ่งนี้</p>;

  return (
    <div className="space-y-4">
      {[...groups].map(([day, matches]) => (
        <div key={day}>
          <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wide text-zinc-500 dark:text-zinc-400">{dayLabel(day)}</h3>
          <ul className="divide-y divide-zinc-100 border-y border-zinc-100 dark:divide-zinc-800 dark:border-zinc-800">
            {matches.map((m) => {
              const live = m.status === "IN_PLAY" || m.status === "PAUSED";
              const showScore = m.homeScore !== null && m.awayScore !== null;
              return (
                <li key={m.id} className={`-mx-2 flex items-center gap-2 rounded-md px-2 py-2 text-sm ${live ? "bg-red-50/60 dark:bg-red-950/20" : ""}`}>
                  <div className="w-14 shrink-0"><Status m={m} /></div>
                  <div className="min-w-0 flex-1 space-y-1">
                    {[{ t: m.home, s: m.homeScore }, { t: m.away, s: m.awayScore }].map(({ t, s }, i) => (
                      <div key={i} className="flex items-center gap-2">
                        <Crest src={t.crest} />
                        <TeamName t={t} />
                        <span className={`ml-auto font-semibold tabular-nums ${live ? "text-red-600" : ""}`}>{showScore ? s : ""}</span>
                      </div>
                    ))}
                  </div>
                  {m.league && <LeagueChip league={m.league} />}
                </li>
              );
            })}
          </ul>
        </div>
      ))}
    </div>
  );
}

export function StandingsPanel() {
  const [league, setLeague] = useState<League>("epl");
  const [data, setData] = useState<Partial<Record<League, { table: StandingRow[] } | ApiError>>>({});

  useEffect(() => {
    if (data[league]) return;
    fetch(`/api/standings?league=${league}`)
      .then((r) => r.json())
      .then((d) => setData((prev) => ({ ...prev, [league]: d })))
      .catch(() => setData((prev) => ({ ...prev, [league]: { error: "upstream" } })));
  }, [league, data]);

  const d = data[league];
  return (
    <div>
      <div className="mb-3 inline-flex rounded-lg bg-zinc-100 p-1 text-sm dark:bg-zinc-800">
        {(["epl", "laliga"] as League[]).map((l) => (
          <button
            key={l}
            onClick={() => setLeague(l)}
            className={`rounded-md px-3 py-1 font-medium ${league === l ? "bg-white shadow-sm dark:bg-zinc-700" : "text-zinc-500 dark:text-zinc-400"}`}
          >
            {l === "epl" ? "พรีเมียร์ลีก" : "ลาลีกา"}
          </button>
        ))}
      </div>
      {!d ? (
        <Loading />
      ) : "error" in d ? (
        d.error === "no_key" ? (
          <NoKey />
        ) : (
          <Err
            msg={d.message}
            onRetry={() =>
              setData((prev) => {
                const next = { ...prev };
                delete next[league];
                return next;
              })
            }
          />
        )
      ) : (
        <table className="w-full text-sm">
          <thead className="text-xs text-zinc-500 dark:text-zinc-400">
            <tr>
              <th className="w-6 py-1 text-left">#</th>
              <th className="py-1 text-left">ทีม</th>
              <th className="w-8 py-1 text-right">แข่ง</th>
              <th className="w-9 py-1 text-right">+/-</th>
              <th className="w-9 py-1 text-right">แต้ม</th>
            </tr>
          </thead>
          <tbody>
            {d.table.map((r) => {
              const zone =
                r.position <= 4 ? "border-l-blue-500" : r.position >= d.table.length - 2 ? "border-l-red-500" : "border-l-transparent";
              return (
                <tr key={r.position} className="border-t border-zinc-100 dark:border-zinc-800">
                  <td className={`border-l-2 py-1.5 pl-1.5 tabular-nums text-zinc-500 dark:text-zinc-400 ${zone}`}>{r.position}</td>
                  <td className="py-1.5">
                    <div className="flex items-center gap-2">
                      <Crest src={r.team.crest} />
                      <TeamName t={r.team} />
                    </div>
                  </td>
                  <td className="py-1.5 text-right tabular-nums text-zinc-500 dark:text-zinc-400">{r.played}</td>
                  <td className="py-1.5 text-right tabular-nums text-zinc-500 dark:text-zinc-400">{r.goalDifference > 0 ? `+${r.goalDifference}` : r.goalDifference}</td>
                  <td className="py-1.5 text-right font-semibold tabular-nums">{r.points}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
