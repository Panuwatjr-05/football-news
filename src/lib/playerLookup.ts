import "server-only";
import { getPlayerProfile } from "./espnPlayers";
import { getScorers } from "./football";
import { PLAYER_BY_ID, POSITION_TH, scorerPlayer, type Player, type Position } from "./players";

/**
 * Our player for a page slug: one from PLAYERS, or "fd-<id>" for anyone in the
 * Premier League or La Liga scorers list (position from ESPN when we can find them).
 */
export async function resolvePlayer(id: string): Promise<Player | null> {
  const listed = PLAYER_BY_ID[id];
  if (listed) return listed;
  const m = /^fd-(\d+)$/.exec(id);
  if (!m) return null;
  const fdId = Number(m[1]);
  for (const [code, league] of [
    ["PL", "epl"],
    ["PD", "laliga"],
  ] as const) {
    const rows = await getScorers(code).catch(() => []);
    const row = rows.find((r) => r.player.id === fdId);
    if (!row) continue;
    const profile = await getPlayerProfile(league, row.player.name, []).catch(() => null);
    const pos = (Object.entries(POSITION_TH).find(([, th]) => th === profile?.position)?.[0] ?? "FW") as Position;
    return scorerPlayer(row, league, pos);
  }
  return null;
}
