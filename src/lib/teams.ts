import type { League } from "./types";

export interface Team {
  id: string;
  /** Team id on football-data.org */
  fdId: number;
  name: string;
  league: League;
  en: string[];
  th: string[];
}

// Teams of the 2026–27 season (update after promotion/relegation).
// Keywords used to tag articles with teams. English keywords match on word
// boundaries; Thai keywords match as substrings (Thai has no spaces between words).
export const TEAMS: Team[] = [
  // ---------- Premier League ----------
  { id: "arsenal", fdId: 57, name: "Arsenal", league: "epl", en: ["Arsenal", "Gunners"], th: ["อาร์เซนอล", "ปืนใหญ่", "ปืนโต"] },
  { id: "villa", fdId: 58, name: "Aston Villa", league: "epl", en: ["Aston Villa", "Villa"], th: ["แอสตัน วิลล่า", "วิลล่า"] },
  { id: "bournemouth", fdId: 1044, name: "Bournemouth", league: "epl", en: ["Bournemouth"], th: ["บอร์นมัธ"] },
  { id: "brentford", fdId: 402, name: "Brentford", league: "epl", en: ["Brentford"], th: ["เบรนท์ฟอร์ด", "เบรนต์ฟอร์ด"] },
  { id: "brighton", fdId: 397, name: "Brighton", league: "epl", en: ["Brighton"], th: ["ไบรท์ตัน"] },
  { id: "chelsea", fdId: 61, name: "Chelsea", league: "epl", en: ["Chelsea"], th: ["เชลซี", "สิงห์บลู"] },
  { id: "palace", fdId: 354, name: "Crystal Palace", league: "epl", en: ["Crystal Palace", "Palace"], th: ["คริสตัล พาเลซ", "พาเลซ"] },
  { id: "everton", fdId: 62, name: "Everton", league: "epl", en: ["Everton"], th: ["เอฟเวอร์ตัน"] },
  { id: "fulham", fdId: 63, name: "Fulham", league: "epl", en: ["Fulham"], th: ["ฟูแล่ม", "ฟูลแฮม"] },
  { id: "leeds", fdId: 341, name: "Leeds United", league: "epl", en: ["Leeds"], th: ["ลีดส์"] },
  { id: "liverpool", fdId: 64, name: "Liverpool", league: "epl", en: ["Liverpool"], th: ["ลิเวอร์พูล", "หงส์แดง"] },
  { id: "mancity", fdId: 65, name: "Man City", league: "epl", en: ["Man City", "Manchester City"], th: ["แมนซิตี้", "แมนฯ ซิตี้", "แมนเชสเตอร์ ซิตี้", "เรือใบ"] },
  { id: "manutd", fdId: 66, name: "Man Utd", league: "epl", en: ["Man Utd", "Man United", "Manchester United"], th: ["แมนยู", "แมนฯ ยูไนเต็ด", "แมนเชสเตอร์ ยูไนเต็ด", "ผีแดง"] },
  { id: "newcastle", fdId: 67, name: "Newcastle", league: "epl", en: ["Newcastle"], th: ["นิวคาสเซิล", "สาลิกา"] },
  { id: "forest", fdId: 351, name: "Nottingham Forest", league: "epl", en: ["Nottingham Forest", "Forest"], th: ["ฟอเรสต์", "น็อตติ้งแฮม"] },
  { id: "sunderland", fdId: 71, name: "Sunderland", league: "epl", en: ["Sunderland"], th: ["ซันเดอร์แลนด์"] },
  { id: "spurs", fdId: 73, name: "Tottenham", league: "epl", en: ["Tottenham", "Spurs"], th: ["ท็อตแนม", "สเปอร์ส", "ไก่เดือยทอง"] },

  { id: "hull", fdId: 322, name: "Hull City", league: "epl", en: ["Hull City", "Hull"], th: ["ฮัลล์"] },
  { id: "coventry", fdId: 1076, name: "Coventry City", league: "epl", en: ["Coventry"], th: ["โคเวนทรี"] },
  { id: "ipswich", fdId: 349, name: "Ipswich Town", league: "epl", en: ["Ipswich"], th: ["อิปสวิช"] },

  // ---------- La Liga ----------
  { id: "realmadrid", fdId: 86, name: "Real Madrid", league: "laliga", en: ["Real Madrid"], th: ["เรอัล มาดริด", "เรอัลมาดริด", "ราชันชุดขาว", "ราชันผิวขาว"] },
  { id: "barcelona", fdId: 81, name: "Barcelona", league: "laliga", en: ["Barcelona", "Barca", "Barça"], th: ["บาร์เซโลนา", "บาร์ซ่า", "บาร์ซา"] },
  { id: "atletico", fdId: 78, name: "Atlético Madrid", league: "laliga", en: ["Atletico", "Atlético"], th: ["แอตเลติโก", "แอต มาดริด", "แอตฯ"] },
  { id: "athletic", fdId: 77, name: "Athletic Club", league: "laliga", en: ["Athletic Club", "Athletic Bilbao", "Bilbao"], th: ["บิลเบา"] },
  { id: "sociedad", fdId: 92, name: "Real Sociedad", league: "laliga", en: ["Real Sociedad", "Sociedad"], th: ["โซเซียดาด"] },
  { id: "betis", fdId: 90, name: "Real Betis", league: "laliga", en: ["Betis"], th: ["เบติส"] },
  { id: "sevilla", fdId: 559, name: "Sevilla", league: "laliga", en: ["Sevilla"], th: ["เซบีย่า", "เซบิยา"] },
  { id: "valencia", fdId: 95, name: "Valencia", league: "laliga", en: ["Valencia"], th: ["บาเลนเซีย"] },
  { id: "villarreal", fdId: 94, name: "Villarreal", league: "laliga", en: ["Villarreal"], th: ["บียาร์เรอัล", "วียาร์เรอัล"] },
  { id: "celta", fdId: 558, name: "Celta Vigo", league: "laliga", en: ["Celta"], th: ["เซลต้า"] },
  { id: "osasuna", fdId: 79, name: "Osasuna", league: "laliga", en: ["Osasuna"], th: ["โอซาซูน่า"] },
  { id: "getafe", fdId: 82, name: "Getafe", league: "laliga", en: ["Getafe"], th: ["เกตาเฟ่"] },
  { id: "rayo", fdId: 87, name: "Rayo Vallecano", league: "laliga", en: ["Rayo Vallecano", "Rayo"], th: ["ราโย"] },
  { id: "alaves", fdId: 263, name: "Alavés", league: "laliga", en: ["Alaves", "Alavés"], th: ["อลาเบส", "อาลาเบส"] },
  { id: "espanyol", fdId: 80, name: "Espanyol", league: "laliga", en: ["Espanyol"], th: ["เอสปันญ่อล"] },
  { id: "elche", fdId: 285, name: "Elche", league: "laliga", en: ["Elche"], th: ["เอลเช่"] },
  { id: "levante", fdId: 88, name: "Levante", league: "laliga", en: ["Levante"], th: ["เลบันเต้", "เลวานเต้"] },
  { id: "santander", fdId: 5335, name: "Racing Santander", league: "laliga", en: ["Racing Santander", "Santander"], th: ["ซานตานเดร์", "ราซิ่ง"] },
  { id: "deportivo", fdId: 560, name: "Deportivo La Coruña", league: "laliga", en: ["Deportivo", "Depor"], th: ["เดปอร์ติโบ", "ลา โกรุญญา"] },
  { id: "malaga", fdId: 84, name: "Málaga", league: "laliga", en: ["Malaga", "Málaga"], th: ["มาลาก้า"] },
];

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

const MATCHERS = TEAMS.map((t) => ({
  team: t,
  en: t.en.map((k) => new RegExp(`(^|[^\\p{L}])${escape(k)}(?=[^\\p{L}]|$)`, "iu")),
  th: t.th,
}));

export function detectTeams(text: string): Team[] {
  return MATCHERS.filter(
    (m) => m.en.some((re) => re.test(text)) || m.th.some((k) => text.includes(k)),
  ).map((m) => m.team);
}

const LEAGUE_KEYWORDS: Record<League, RegExp> = {
  epl: /premier league|พรีเมียร์ลีก|พรีเมียร์ ลีก/i,
  laliga: /la liga|laliga|ลาลีกา|ลา ลีกา/i,
};

/** Guess the league of an article from its text. Returns undefined if unclear. */
export function detectLeague(text: string, teams: Team[]): League | undefined {
  if (LEAGUE_KEYWORDS.epl.test(text)) return "epl";
  if (LEAGUE_KEYWORDS.laliga.test(text)) return "laliga";
  const epl = teams.filter((t) => t.league === "epl").length;
  const liga = teams.filter((t) => t.league === "laliga").length;
  if (epl > liga) return "epl";
  if (liga > epl) return "laliga";
  return undefined;
}

export const TEAM_BY_ID = Object.fromEntries(TEAMS.map((t) => [t.id, t])) as Record<string, Team>;
export const TEAM_BY_FD_ID = Object.fromEntries(TEAMS.map((t) => [t.fdId, t])) as Record<number, Team>;
