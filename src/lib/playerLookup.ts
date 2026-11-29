import "server-only";
import { getPlayerProfile } from "./espnPlayers";
import { getPersonClub, getScorers } from "./football";
import { PLAYER_BY_ID, POSITION_TH, scorerPlayer, type Player, type Position } from "./players";
import { TEAM_BY_FD_ID } from "./teams";

/**
 * Our player for a page slug: one from PLAYERS, or "fd-<id>" for anyone in the
 * Premier League or La Liga scorers list (position from ESPN when we can find them)
 * or in the squad of one of our clubs.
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

  // Not a scorer: a squad player of one of our clubs, found through their profile.
  const person = await getPersonClub(fdId).catch(() => null);
  const team = person?.teamFdId ? TEAM_BY_FD_ID[person.teamFdId] : undefined;
  if (!person || !team) return null;
  const surname = person.name.split(" ").at(-1) ?? person.name;
  return {
    id,
    fdId,
    name: person.name,
    nameTh: person.name,
    team: team.id,
    league: team.league,
    pos: person.pos ?? "MF",
    en: [person.name, ...(surname.length > 3 ? [surname] : [])],
    th: [],
    club: { fdId: team.fdId, name: person.teamName || team.name },
  };
}
