import { getPlayerProfile } from "@/lib/espnPlayers";
import { getPlayerPhoto } from "@/lib/photos";
import { resolvePlayer } from "@/lib/playerLookup";
import { TEAM_BY_ID } from "@/lib/teams";

export const dynamic = "force-dynamic";

/** The player's photo, or { photo: null } when we can't find one. */
export async function GET(_req: Request, ctx: RouteContext<"/api/player/[id]/photo">) {
  const { id } = await ctx.params;
  const player = await resolvePlayer(id);
  if (!player) return Response.json({ error: "not_found" }, { status: 404 });
  try {
    // ESPN's birth date tells namesakes apart; the photo is still looked for without it.
    const profile = await getPlayerProfile(player.league, player.name, player.en).catch(() => null);
    const club = TEAM_BY_ID[player.team]?.name ?? player.club?.name ?? null;
    return Response.json({ photo: await getPlayerPhoto(String(player.fdId), player.name, profile?.dob ?? null, club) });
  } catch (e) {
    return Response.json({ error: "upstream", message: (e as Error).message }, { status: 502 });
  }
}
