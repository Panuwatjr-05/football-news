import { createHash, timingSafeEqual } from "node:crypto";
import { hasDb } from "@/lib/db";
import { getAllCompScorers } from "@/lib/allScorers";
import { warmPlayers } from "@/lib/espnPlayers";
import { warmCache } from "@/lib/football";
import { getNews } from "@/lib/news";

// Called every 30 minutes by an outside scheduler (cron-job.org), so stories are
// saved even when nobody has the site open. Protected by CRON_SECRET, passed as
// "Authorization: Bearer <secret>" or ?key=<secret>.
export const dynamic = "force-dynamic";

const digest = (s: string) => createHash("sha256").update(s).digest();

function authorized(req: Request): boolean {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const bearer = req.headers.get("authorization")?.replace(/^Bearer\s+/i, "");
  const given = bearer || new URL(req.url).searchParams.get("key") || "";
  return timingSafeEqual(digest(given), digest(secret));
}

export async function GET(req: Request) {
  if (!process.env.CRON_SECRET) return Response.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  if (!authorized(req)) return Response.json({ error: "unauthorized" }, { status: 401 });

  const data = await getNews();
  // Also top up the shared football-data cache a few entries per run, so team and
  // player pages always have a saved copy when visitors arrive in a burst.
  const squads = await warmPlayers().catch(() => 0);
  const warm = await warmCache(Math.min(Number(new URL(req.url).searchParams.get("warm")) || 6, 9)).catch(() => null);
  // Cup goals for the all-competition scorer lists come from ESPN a player at a time: fetch them here, not on a visit.
  await Promise.allSettled([getAllCompScorers("epl"), getAllCompScorers("laliga")]);
  const down = data.sources.filter((s) => !s.ok).map((s) => s.name);
  return Response.json({
    ok: true,
    database: hasDb(),
    stories: data.sources.reduce((n, s) => n + s.count, 0),
    sourcesDown: down,
    fetchedAt: data.fetchedAt,
    warmed: warm?.refreshed.length ?? 0,
    squadPlayers: squads,
    warmFailed: warm?.failed.length ?? 0,
  });
}
