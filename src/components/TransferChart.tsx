"use client";

import { useEffect, useRef, useState } from "react";
import { TRANSFERS, type TransferMove } from "@/lib/transfers";
import type { CareerSeason } from "@/lib/types";

const muted = "text-zinc-500 dark:text-zinc-400";
const TH_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."];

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
/** Club colour, nudged so a near-black or near-white kit still shows on light and dark cards. */
const clubColor = (c: string | null | undefined) => {
  if (!c) return "#71717a";
  const l = lum(c);
  return l < 0.03 ? mix(c, "#ffffff", 0.35) : l > 0.75 ? mix(c, "#000000", 0.3) : c;
};

const toTime = (when: string) => {
  const [y, m] = when.split("-").map(Number);
  return Date.UTC(y, (m || 1) - 1, 1);
};
const monthLabel = (when: string) => {
  const [y, m] = when.split("-").map(Number);
  return `${TH_MONTHS[(m || 1) - 1]} ${y}`;
};
const money = (n: number) => `€${Number.isInteger(n) ? n : n.toFixed(1)}M`;

/** Gridline step that gives about four lines. */
function niceStep(max: number) {
  const raw = Math.max(max, 1) / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 2.5, 5, 10].map((m) => m * p).find((s) => s >= raw)!;
}

interface Spell {
  club: string;
  from: number;
  to: number;
  when: string;
  prev: string | null;
  move: TransferMove | null;
  color: string;
  logo: string | null;
}

/** What the badge and tooltip say about a move. */
function feeText(m: TransferMove | null) {
  if (!m) return "เริ่มอาชีพ";
  switch (m.kind) {
    case "loan":
      return "ยืมตัว";
    case "free":
      return "ฟรี";
    case "return":
      return "กลับจากยืมตัว";
    case "youth":
      return "อะคาเดมี";
  }
  return m.fee == null ? "ไม่เปิดเผย" : money(m.fee);
}

/**
 * The fee each club paid for the player, as a stepped line over time in that
 * club's colour (in the style of a club-coloured value chart). Fees come from a
 * hand-kept file, since there is no free feed for them.
 */
export default function TransferChart({ playerId, career, now }: { playerId: string; career: CareerSeason[]; now: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(320);
  const [active, setActive] = useState<number | null>(null);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const ro = new ResizeObserver(([e]) => setWidth(Math.max(280, Math.round(e.contentRect.width))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const history = TRANSFERS[playerId];
  if (!history) return null;

  // Crest and colour per club, from the ESPN career list.
  const look = (club: string) => {
    const s = [...career].reverse().find((c) => c.team.trim() === club);
    return { color: clubColor(s?.color), logo: s?.logo ?? null };
  };

  const card = "rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900";
  if (history.moves.length === 0) {
    const l = look(history.start.club);
    return (
      <section className={card}>
        <h3 className="font-bold">ค่าตัว</h3>
        <div className="mt-3 flex items-center gap-3 rounded-xl bg-zinc-50 p-4 dark:bg-zinc-800/50">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {l.logo && <img src={l.logo} alt="" className="h-10 w-10 object-contain" />}
          <p className="text-sm">
            ปลุกปั้นจากอะคาเดมีของ <b lang="en">{history.start.club}</b> ตั้งแต่ {monthLabel(history.start.when)} ยังไม่เคยย้ายทีม จึงไม่มีค่าตัว
          </p>
        </div>
      </section>
    );
  }


  const steps = [{ club: history.start.club, when: history.start.when, move: null as TransferMove | null }, ...history.moves.map((m) => ({ club: m.to, when: m.when, move: m }))];
  const spells: Spell[] = steps.map((s, i) => ({
    club: s.club,
    when: s.when,
    from: toTime(s.when),
    to: i + 1 < steps.length ? toTime(steps[i + 1].when) : now,
    prev: i > 0 ? steps[i - 1].club : null,
    move: s.move,
    ...look(s.club),
  }));
  const value = (s: Spell) => (s.move && (s.move.kind ?? "fee") === "fee" ? (s.move.fee ?? 0) : 0);
  const known = history.moves.filter((m) => (m.kind ?? "fee") === "fee" && m.fee != null);
  const total = known.reduce((n, m) => n + (m.fee ?? 0), 0);
  const top = known.reduce<TransferMove | null>((a, b) => (!a || (b.fee ?? 0) > (a.fee ?? 0) ? b : a), null);

  const H = 250;
  const pad = { l: 46, r: 14, t: 44, b: 30 };
  const maxFee = Math.max(...spells.map(value), 1);
  const step = niceStep(maxFee);
  const yTop = step * Math.ceil(maxFee / step);
  const t0 = spells[0].from;
  const x = (t: number) => pad.l + ((t - t0) / Math.max(now - t0, 1)) * (width - pad.l - pad.r);
  const y = (v: number) => pad.t + (1 - v / yTop) * (H - pad.t - pad.b);
  const ticks = Array.from({ length: Math.round(yTop / step) + 1 }, (_, i) => i * step);
  const firstYear = new Date(t0).getUTCFullYear() + 1;
  const lastYear = new Date(now).getUTCFullYear();
  const yearStep = Math.max(1, Math.ceil(((lastYear - firstYear + 1) * 44) / (width - pad.l - pad.r)));
  const years = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => firstYear + i).filter((yr, i) => i % yearStep === 0);
  const a = active !== null ? spells[active] : null;

  return (
    <section className={card}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
        <h3 className="font-bold">ค่าตัวแพงที่สุด: {top ? money(top.fee!) : "–"}</h3>
        <span className="hidden h-5 w-px bg-zinc-200 sm:block dark:bg-zinc-700" aria-hidden />
        <span className={`text-sm ${muted}`}>
          {top && (
            <>
              ย้ายไป <span lang="en">{top.to}</span> {monthLabel(top.when)} ·{" "}
            </>
          )}
          ค่าตัวรวมทุกครั้งที่ย้าย {money(total)}
        </span>
      </div>

      <div ref={box} className="relative mt-3" onMouseLeave={() => setActive(null)}>
        <svg
          width={width}
          height={H}
          className="block"
          role="img"
          aria-label={`ค่าตัว: ${spells.map((s) => `${monthLabel(s.when)} ${s.club} ${feeText(s.move)}`).join(", ")}`}
        >
          <rect x={pad.l} y={pad.t - 10} width={width - pad.l - pad.r} height={H - pad.t - pad.b + 10} rx={8} className="fill-zinc-50 dark:fill-zinc-800/40" />
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} className="stroke-zinc-200 dark:stroke-zinc-700" strokeDasharray={t ? "4 4" : undefined} />
              <text x={pad.l - 8} y={y(t)} textAnchor="end" dominantBaseline="middle" className="fill-zinc-500 text-[11px] tabular-nums dark:fill-zinc-400">
                €{t}M
              </text>
            </g>
          ))}

          {spells.map((s, i) => {
            const v = value(s);
            const x1 = x(s.from);
            const x2 = Math.max(x(s.to), x1 + 2);
            const unknown = s.move && (s.move.kind ?? "fee") === "fee" && s.move.fee == null;
            const notOwned = s.move?.kind === "loan";
            return (
              <g key={`${s.club}-${s.when}`}>
                <rect x={x1} y={y(v)} width={x2 - x1} height={y(0) - y(v)} fill={s.color} opacity={0.16} />
                {/* step up from the previous club's level, then flat for the spell */}
                {i > 0 && <line x1={x1} x2={x1} y1={y(value(spells[i - 1]))} y2={y(v)} stroke={s.color} strokeWidth={2.5} />}
                <line
                  x1={x1}
                  x2={x2}
                  y1={y(v)}
                  y2={y(v)}
                  stroke={s.color}
                  strokeWidth={2.5}
                  strokeLinecap="round"
                  strokeDasharray={unknown || notOwned ? "5 4" : undefined}
                />
                {i > 0 && <line x1={x1} x2={x1} y1={pad.t - 10} y2={y(0)} className="stroke-white dark:stroke-zinc-900" strokeWidth={1} opacity={0.8} />}
              </g>
            );
          })}

          {/* crest and fee at each move */}
          {spells.map((s, i) => {
            const cx = Math.min(Math.max(x(s.from), pad.l + 14), width - pad.r - 14);
            const cy = Math.max(y(value(s)) - 22, 16);
            return (
              <g key={`crest-${i}`}>
                <circle cx={cx} cy={cy} r={14} className="fill-white stroke-zinc-200 dark:stroke-zinc-600" />
                {s.logo ? (
                  <image href={s.logo} x={cx - 10} y={cy - 10} width={20} height={20} preserveAspectRatio="xMidYMid meet" />
                ) : (
                  <circle cx={cx} cy={cy} r={6} fill={s.color} />
                )}
              </g>
            );
          })}

          {years.map((yr) => {
            const t = Date.UTC(yr, 0, 1);
            return (
              <text key={yr} x={x(t)} y={H - 10} textAnchor="middle" className="fill-zinc-500 text-[11px] tabular-nums dark:fill-zinc-400">
                {yr}
              </text>
            );
          })}

          {a && active !== null && (
            <line x1={x(a.from)} x2={x(a.from)} y1={pad.t - 10} y2={H - pad.b} pointerEvents="none" className="stroke-zinc-400 dark:stroke-zinc-500" strokeWidth={1.5} />
          )}

          {/* hover targets: the whole spell */}
          {spells.map((s, i) => (
            <rect
              key={`hit-${i}`}
              x={x(s.from)}
              y={pad.t - 10}
              width={Math.max(x(s.to) - x(s.from), 12)}
              height={H - pad.t - pad.b + 10}
              fill="transparent"
              onMouseEnter={() => setActive(i)}
              onClick={() => setActive(i)}
            />
          ))}
        </svg>

        {a && active !== null && (
          <div
            className="pointer-events-none absolute z-10 flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-2 shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
            style={{ left: Math.min(Math.max(x(a.from) - 130, 0), width - 260), top: 0, width: 260 }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {a.logo && <img src={a.logo} alt="" className="h-8 w-8 shrink-0 object-contain" />}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold" lang="en">
                {a.club}
              </p>
              <p className={`text-xs ${muted}`}>
                {monthLabel(a.when)}
                {a.prev && (
                  <>
                    {" "}
                    · จาก <span lang="en">{a.prev}</span>
                  </>
                )}
                {a.move?.note && <> · {a.move.note}</>}
              </p>
            </div>
            <span className="shrink-0 rounded-full px-2.5 py-0.5 text-sm font-bold text-white" style={{ background: a.color }}>
              {feeText(a.move)}
            </span>
          </div>
        )}
      </div>

      <ol className="mt-4 divide-y divide-zinc-100 text-sm dark:divide-zinc-800">
        {[...spells].reverse().map((s) => (
          <li key={`row-${s.club}-${s.when}`} className="flex items-center gap-3 py-2">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {s.logo ? <img src={s.logo} alt="" className="h-6 w-6 shrink-0 object-contain" /> : <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: s.color }} />}
            <span className="min-w-0 flex-1">
              <span className="block truncate font-medium" lang="en">
                {s.club}
              </span>
              <span className={`block truncate text-xs ${muted}`}>
                {monthLabel(s.when)}
                {s.move?.note && <> · {s.move.note}</>}
              </span>
            </span>
            <span className={`shrink-0 font-semibold tabular-nums ${s.move && (s.move.kind ?? "fee") === "fee" && s.move.fee != null ? "" : muted}`}>{feeText(s.move)}</span>
          </li>
        ))}
      </ol>
      <p className={`mt-2 text-xs ${muted}`}>
        ค่าตัวโดยประมาณจากรายงานข่าว หน่วยล้านยูโร ไม่ใช่ข้อมูลทางการ · เส้นประ = ยืมตัวหรือไม่เปิดเผยค่าตัว
      </p>
    </section>
  );
}
