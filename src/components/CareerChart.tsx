"use client";

import { useEffect, useRef, useState } from "react";
import type { CareerSeason } from "@/lib/types";

const muted = "text-zinc-500 dark:text-zinc-400";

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
/** Club colour, nudged so a near-black or near-white kit still shows on both light and dark cards. */
const clubColor = (c: string | null) => {
  if (!c) return "#71717a";
  const l = lum(c);
  return l < 0.03 ? mix(c, "#ffffff", 0.35) : l > 0.75 ? mix(c, "#000000", 0.3) : c;
};

/** Gridline step that gives about four lines. */
function niceStep(max: number) {
  const raw = Math.max(max, 1) / 4;
  const p = 10 ** Math.floor(Math.log10(raw));
  return [1, 2, 5, 10].map((m) => m * p).find((s) => s >= raw)!;
}

/**
 * League goals per season through a career, one colour per club (like a club-coloured
 * value chart). Club crests mark each move; hovering a season shows its numbers.
 */
export default function CareerChart({ seasons }: { seasons: CareerSeason[] }) {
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

  const total = seasons.reduce((n, s) => n + s.goals, 0);
  const best = seasons.reduce((a, b) => (b.goals > a.goals ? b : a), seasons[0]);
  const H = 240;
  const pad = { l: 34, r: 12, t: 40, b: 30 };
  const step = niceStep(Math.max(...seasons.map((s) => s.goals)));
  const top = Math.max(step * Math.ceil(Math.max(...seasons.map((s) => s.goals)) / step), step);
  const x = (i: number) => pad.l + (seasons.length === 1 ? (width - pad.l - pad.r) / 2 : (i / (seasons.length - 1)) * (width - pad.l - pad.r));
  const y = (g: number) => pad.t + (1 - g / top) * (H - pad.t - pad.b);
  const ticks = Array.from({ length: Math.round(top / step) + 1 }, (_, i) => i * step);

  // Consecutive seasons at the same club form one spell.
  const spells: { start: number; end: number; s: CareerSeason }[] = [];
  seasons.forEach((s, i) => {
    const last = spells.at(-1);
    if (last && last.s.teamId === s.teamId) last.end = i;
    else spells.push({ start: i, end: i, s });
  });
  // Show every n-th season label so they don't collide.
  const every = Math.ceil((seasons.length * 66) / (width - pad.l - pad.r));
  const a = active !== null ? seasons[active] : null;

  return (
    <section className="rounded-2xl border border-zinc-200 bg-white p-5 dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
        <h3 className="font-bold">ประตูในลีกตลอดอาชีพ: {total}</h3>
        <span className={`text-sm ${muted}`}>
          สูงสุด {best.goals} ประตู ({best.label}, {best.team})
        </span>
      </div>

      <div ref={box} className="relative mt-3" onMouseLeave={() => setActive(null)}>
        <svg width={width} height={H} className="block" role="img" aria-label={`ประตูในลีกแต่ละฤดูกาล: ${seasons.map((s) => `${s.label} ${s.team} ${s.goals}`).join(", ")}`}>
          <rect x={pad.l} y={pad.t - 8} width={width - pad.l - pad.r} height={H - pad.t - pad.b + 8} rx={8} className="fill-zinc-50 dark:fill-zinc-800/40" />
          {ticks.map((t) => (
            <g key={t}>
              <line x1={pad.l} x2={width - pad.r} y1={y(t)} y2={y(t)} className="stroke-zinc-200 dark:stroke-zinc-700" strokeDasharray={t ? "4 4" : undefined} />
              <text x={pad.l - 8} y={y(t)} textAnchor="end" dominantBaseline="middle" className="fill-zinc-500 text-[11px] tabular-nums dark:fill-zinc-400">
                {t}
              </text>
            </g>
          ))}

          {spells.map(({ start, end, s }, k) => {
            const c = clubColor(s.color);
            // Join each spell to the previous season so the line runs unbroken across a move.
            const from = k > 0 ? start - 1 : start;
            const pts = Array.from({ length: end - from + 1 }, (_, j) => [x(from + j), y(seasons[from + j].goals)] as const);
            const line = pts.map(([px, py]) => `${px},${py}`).join(" ");
            const area = `M${pts[0][0]},${y(0)} L${line.replaceAll(" ", " L")} L${pts.at(-1)![0]},${y(0)} Z`;
            return (
              <g key={`${s.teamId}-${start}`}>
                <path d={area} fill={c} opacity={0.14} />
                <polyline points={line} fill="none" stroke={c} strokeWidth={2.5} strokeLinejoin="round" strokeLinecap="round" />
              </g>
            );
          })}

          {/* crest at the start of each spell */}
          {spells.map(({ start, s }) => {
            const cx = x(start);
            const cy = Math.max(y(seasons[start].goals) - 22, 18);
            return (
              <g key={`crest-${s.teamId}-${start}`}>
                <circle cx={cx} cy={cy} r={14} className="fill-white stroke-zinc-200 dark:stroke-zinc-600" />
                {s.logo && <image href={s.logo} x={cx - 10} y={cy - 10} width={20} height={20} preserveAspectRatio="xMidYMid meet" />}
              </g>
            );
          })}

          {seasons.map((s, i) =>
            (i % every === 0 && seasons.length - 1 - i >= every) || i === seasons.length - 1 ? (
              <text key={i} x={x(i)} y={H - 10} textAnchor={i === seasons.length - 1 ? "end" : i === 0 ? "start" : "middle"} className="fill-zinc-500 text-[11px] tabular-nums dark:fill-zinc-400">
                {s.label}
              </text>
            ) : null,
          )}

          {a && active !== null && (
            <g pointerEvents="none">
              <line x1={x(active)} x2={x(active)} y1={pad.t - 8} y2={H - pad.b} className="stroke-zinc-400 dark:stroke-zinc-500" strokeWidth={1.5} />
              <circle cx={x(active)} cy={y(a.goals)} r={5} fill={clubColor(a.color)} className="stroke-white dark:stroke-zinc-900" strokeWidth={2} />
            </g>
          )}

          {/* hover targets, wider than the marks */}
          {seasons.map((s, i) => {
            const half = seasons.length > 1 ? (x(1) - x(0)) / 2 : 40;
            return (
              <rect
                key={`hit-${i}`}
                x={x(i) - half}
                y={pad.t - 8}
                width={half * 2}
                height={H - pad.t - pad.b + 8}
                fill="transparent"
                onMouseEnter={() => setActive(i)}
                onClick={() => setActive(i)}
              />
            );
          })}
        </svg>

        {a && active !== null && (
          <div
            className="pointer-events-none absolute z-10 flex items-center gap-3 rounded-xl border border-zinc-200 bg-white px-3 py-2 shadow-lg dark:border-zinc-700 dark:bg-zinc-900"
            style={{
              left: Math.min(Math.max(x(active) - 130, 0), width - 260),
              top: 0,
              width: 260,
            }}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            {a.logo && <img src={a.logo} alt="" className="h-8 w-8 shrink-0 object-contain" />}
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-semibold" lang="en">
                {a.team}
              </p>
              <p className={`text-xs ${muted}`}>
                {a.label} · {a.starts} นัดตัวจริง · {a.assists} แอสซิสต์
              </p>
            </div>
            <span className="shrink-0 rounded-full px-2.5 py-0.5 text-sm font-bold text-white" style={{ background: clubColor(a.color) }}>
              {a.goals}
            </span>
          </div>
        )}
      </div>

      <ul className={`mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs ${muted}`}>
        {spells
          .filter((sp, i, all) => all.findIndex((o) => o.s.teamId === sp.s.teamId) === i)
          .map(({ s }) => (
            <li key={s.teamId} className="flex items-center gap-1.5">
              <span className="h-0.5 w-4 rounded-full" style={{ background: clubColor(s.color) }} />
              <span lang="en">{s.team}</span>
            </li>
          ))}
      </ul>
      <p className={`mt-2 text-xs ${muted}`}>นับเฉพาะลีกในประเทศของแต่ละสโมสร (ไม่รวมบอลถ้วยและทีมชาติ) · ข้อมูลจาก ESPN · ฤดูกาลล่าสุดยังแข่งไม่จบ</p>
    </section>
  );
}
