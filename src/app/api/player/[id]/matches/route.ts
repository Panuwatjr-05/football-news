import { getMatchLog, getPlayerProfile } from "@/lib/espnPlayers";
import { resolvePlayer } from "@/lib/playerLookup";

export const dynamic = "force-dynamic";

/** The player's matches this season (league and Champions League), newest first. */
export async function GET(_req: Request, ctx: RouteContext<"/api/player/[id]/matches">) {
  const { id } = await ctx.params;
  const player = await resolvePlayer(id);
  if (!player) return Response.json({ error: "not_found" }, { status: 404 });
  try {
    const profile = await getPlayerProfile(player.league, player.name, player.en);
    if (!profile) return Response.json({ matches: [] });
    return Response.json({ matches: await getMatchLog(profile.espnId, player.league) });
  } catch (e) {
    return Response.json({ error: "upstream", message: (e as Error).message }, { status: 502 });
  }
}
