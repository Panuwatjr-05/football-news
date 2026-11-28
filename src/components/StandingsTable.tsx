import type { StandingRow } from "@/lib/types";
import { Crest, TeamName } from "./SidePanels";

/** Champions League places at the top, relegation at the bottom (both leagues have 20 teams). */
function zone(position: number, size: number): "ucl" | "down" | null {
  if (position <= 4) return "ucl";
  if (position > size - 3) return "down";
  return null;
}

const ZONE_STYLE = {
  ucl: "bg-blue-600 text-white",
  down: "bg-red-600 text-white",
};

export function ZoneLegend() {
  return (
    <p className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500 dark:text-zinc-400">
      <span className="inline-flex items-center gap-1.5">
        <span className={`h-3 w-3 rounded-sm ${ZONE_STYLE.ucl}`} /> โซนแชมเปียนส์ลีก
      </span>
      <span className="inline-flex items-center gap-1.5">
        <span className={`h-3 w-3 rounded-sm ${ZONE_STYLE.down}`} /> โซนตกชั้น
      </span>
    </p>
  );
}

const num = "py-2 text-right tabular-nums";
const muted = "text-zinc-500 dark:text-zinc-400";

/**
 * League table. `compact` keeps # / team / played / goal difference / points for
 * narrow spaces; the full table adds W-D-L and goals on screens that fit them.
 */
export default function StandingsTable({
  rows,
  compact = false,
  highlight,
  size = rows.length,
}: {
  rows: StandingRow[];
  compact?: boolean;
  /** football-data id of the team to highlight. */
  highlight?: number;
  /** Teams in the whole league, when `rows` is only a slice of it. */
  size?: number;
}) {
  const wide = compact ? "hidden" : "hidden sm:table-cell";
  return (
    <table className="w-full text-sm">
      <thead className={`text-xs ${muted}`}>
        <tr>
          <th scope="col" className="w-8 py-1.5 text-left font-medium">
            #
          </th>
          <th scope="col" className="py-1.5 text-left font-medium">
            ทีม
          </th>
          <th scope="col" className="w-9 py-1.5 text-right font-medium" title="แข่ง">
            แข่ง
          </th>
          <th scope="col" className={`w-9 py-1.5 text-right font-medium ${wide}`}>
            ชนะ
          </th>
          <th scope="col" className={`w-9 py-1.5 text-right font-medium ${wide}`}>
            เสมอ
          </th>
          <th scope="col" className={`w-9 py-1.5 text-right font-medium ${wide}`}>
            แพ้
          </th>
          <th scope="col" className={`w-9 py-1.5 text-right font-medium ${wide}`}>
            ได้
          </th>
          <th scope="col" className={`w-9 py-1.5 text-right font-medium ${wide}`}>
            เสีย
          </th>
          <th scope="col" className="w-10 py-1.5 text-right font-medium">
            +/-
          </th>
          <th scope="col" className="w-10 py-1.5 text-right font-medium">
            แต้ม
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((r) => {
          const z = zone(r.position, size);
          const mine = highlight !== undefined && r.team.id === highlight;
          return (
            <tr
              key={r.position}
              className={`border-t border-zinc-100 dark:border-zinc-800 ${mine ? "bg-amber-50 font-semibold dark:bg-amber-500/10" : ""}`}
              aria-current={mine ? "true" : undefined}
            >
              <td className="py-2">
                <span
                  className={`inline-flex h-6 w-6 items-center justify-center rounded-md text-xs tabular-nums ${z ? ZONE_STYLE[z] : muted}`}
                >
                  {r.position}
                </span>
              </td>
              <td className="py-2">
                <div className="flex min-w-0 items-center gap-2">
                  <Crest src={r.team.crest} />
                  <TeamName t={r.team} />
                </div>
              </td>
              <td className={`${num} ${muted}`}>{r.played}</td>
              <td className={`${num} ${muted} ${wide}`}>{r.won}</td>
              <td className={`${num} ${muted} ${wide}`}>{r.draw}</td>
              <td className={`${num} ${muted} ${wide}`}>{r.lost}</td>
              <td className={`${num} ${muted} ${wide}`}>{r.goalsFor}</td>
              <td className={`${num} ${muted} ${wide}`}>{r.goalsAgainst}</td>
              <td className={`${num} ${muted}`}>{r.goalDifference > 0 ? `+${r.goalDifference}` : r.goalDifference}</td>
              <td className={`${num} font-semibold`}>{r.points}</td>
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}
