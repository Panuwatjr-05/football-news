import { getPlayerProfile } from "@/lib/espnPlayers";
import { getPerson, getScorers, NoKeyError } from "@/lib/football";
import { resolvePlayer } from "@/lib/playerLookup";
import type { PlayerStats } from "@/lib/types";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: RouteContext<"/api/player/[id]">) {
  const { id } = await ctx.params;
  const player = await resolvePlayer(id);
  if (!player) return Response.json({ error: "not_found" }, { status: 404 });
  try {
    const [league, ucl, person, profile] = await Promise.all([
      getScorers(player.league === "epl" ? "PL" : "PD"),
      getScorers("CL"),
      // The profile is a nice-to-have: show the stats even if it fails.
      getPerson(player.fdId).catch(() => null),
      getPlayerProfile(player.league, player.name, player.en).catch(() => null),
    ]);
    const body: PlayerStats = {
      person,
      league: league.find((s) => s.player.id === player.fdId) ?? null,
      ucl: ucl.find((s) => s.player.id === player.fdId) ?? null,
      leagueScorers: league.length,
      leagueTop: league.slice(0, 10),
      profile,
    };
    return Response.json(body);
  } catch (e) {
    if (e instanceof NoKeyError) return Response.json({ error: "no_key" });
    return Response.json({ error: "upstream", message: (e as Error).message }, { status: 502 });
  }
}
