import type { Metadata } from "next";
import Link from "next/link";
import PageHeader from "@/components/PageHeader";
import { Err, NoKey } from "@/components/SidePanels";
import StandingsTable, { ZoneLegend } from "@/components/StandingsTable";
import { getStandings, NoKeyError } from "@/lib/football";
import type { League, StandingRow } from "@/lib/types";

// Standings come from an in-memory cache that refreshes every 10 minutes.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "ตารางคะแนน · บอลเดลี่" };

const LEAGUES: { id: League; label: string }[] = [
  { id: "epl", label: "พรีเมียร์ลีก" },
  { id: "laliga", label: "ลาลีกา" },
];

export default async function TableRoute({ searchParams }: PageProps<"/table">) {
  const league: League = (await searchParams).league === "laliga" ? "laliga" : "epl";

  let rows: StandingRow[] | null = null;
  let error: "no_key" | string | null = null;
  try {
    rows = await getStandings(league);
  } catch (e) {
    error = e instanceof NoKeyError ? "no_key" : (e as Error).message;
  }

  return (
    <div className="min-h-screen">
      <PageHeader />
      <main className="mx-auto max-w-3xl px-4 py-6">
        <h1 className="text-2xl font-bold">ตารางคะแนน</h1>
        <p className="mt-1 text-sm text-zinc-600 dark:text-zinc-300">กดชื่อทีมเพื่อดูผลทุกนัดในฤดูกาลนี้ อันดับ และ<span className="whitespace-nowrap">โปรแกรมที่เหลือ</span></p>

        <nav className="mt-4 inline-flex rounded-lg bg-zinc-100 p-1 text-sm dark:bg-zinc-800" aria-label="เลือกลีก">
          {LEAGUES.map((l) => (
            <Link
              key={l.id}
              href={`/table?league=${l.id}`}
              aria-current={league === l.id ? "page" : undefined}
              className={`rounded-md px-4 py-1.5 font-medium ${
                league === l.id ? "bg-white shadow-sm dark:bg-zinc-700" : "text-zinc-600 hover:text-zinc-900 dark:text-zinc-300 dark:hover:text-white"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </nav>

        <div className="mt-4">
          {error === "no_key" ? (
            <NoKey />
          ) : error ? (
            <Err msg={error} />
          ) : rows && rows.length > 0 ? (
            <>
              <div className="rounded-xl border border-zinc-200 bg-white px-3 sm:px-4 dark:border-zinc-800 dark:bg-zinc-900">
                <StandingsTable rows={rows} />
              </div>
              <div className="mt-3">
                <ZoneLegend />
              </div>
            </>
          ) : (
            <p className="rounded-xl border border-dashed border-zinc-300 p-6 text-center text-sm text-zinc-500 dark:border-zinc-700 dark:text-zinc-400">
              ยังไม่มีตารางคะแนนของฤดูกาลนี้
            </p>
          )}
        </div>
      </main>
    </div>
  );
}
