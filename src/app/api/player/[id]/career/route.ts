import { getCareer, getPlayerProfile } from "@/lib/espnPlayers";
import { PLAYER_BY_ID } from "@/lib/players";

export const dynamic = "force-dynamic";

/** The player's league goals per season at every club, for the career chart. */
export async function GET(_req: Request, ctx: RouteContext<"/api/player/[id]/career">) {
  const { id } = await ctx.params;
  const player = PLAYER_BY_ID[id];
  if (!player) return Response.json({ error: "not_found" }, { status: 404 });
  try {
    const profile = await getPlayerProfile(player.league, player.name, player.en);
    if (!profile) return Response.json({ seasons: [] });
    return Response.json({ seasons: await getCareer(profile.espnId) });
  } catch (e) {
    return Response.json({ error: "upstream", message: (e as Error).message }, { status: 502 });
  }
}
