// Transfer history, typed in by hand from widely reported fees (in € millions,
// approximate, base fee without add-ons unless noted). There is no free feed for
// fees or market values, so this file is the source: edit it when a player moves.
//
// `to` uses ESPN's short club name (as on the player's career page) so the chart
// can show that club's crest and colour.
// kind: "fee" (default) · "loan" · "free" · "return" (back from a loan) · "youth" (from the academy)
// fee: null = not known / not disclosed.

export interface TransferMove {
  /** "2019-01" or "2019-07": month of the move. */
  when: string;
  to: string;
  kind?: "fee" | "loan" | "free" | "return" | "youth";
  fee?: number | null;
  note?: string;
}

export interface TransferHistory {
  /** Club the player started at (or joined from the academy). */
  start: { club: string; when: string };
  moves: TransferMove[];
}

export const TRANSFERS: Record<string, TransferHistory> = {
  haaland: {
    start: { club: "Molde", when: "2017-01" },
    moves: [
      { when: "2019-01", to: "RB Salzburg", fee: 8 },
      { when: "2020-01", to: "Dortmund", fee: 20 },
      { when: "2022-07", to: "Man City", fee: 60, note: "ค่าฉีกสัญญา" },
    ],
  },
  foden: { start: { club: "Man City", when: "2017-07" }, moves: [] },
  cherki: {
    start: { club: "Lyon", when: "2019-07" },
    moves: [{ when: "2025-06", to: "Man City", fee: 36.5 }],
  },
  saka: { start: { club: "Arsenal", when: "2018-07" }, moves: [] },
  odegaard: {
    start: { club: "Stromsgodset", when: "2014-01" },
    moves: [
      { when: "2015-01", to: "Real Madrid", fee: null },
      { when: "2017-01", to: "Heerenveen", kind: "loan" },
      { when: "2018-07", to: "Vitesse", kind: "loan" },
      { when: "2019-07", to: "Real Sociedad", kind: "loan" },
      { when: "2020-07", to: "Real Madrid", kind: "return" },
      { when: "2021-08", to: "Arsenal", fee: 35, note: "ยืมตัวก่อนตั้งแต่ ม.ค. 2021" },
    ],
  },
  rice: {
    start: { club: "West Ham", when: "2017-01" },
    moves: [{ when: "2023-07", to: "Arsenal", fee: 116.6 }],
  },
  gyokeres: {
    start: { club: "Brighton", when: "2018-01" },
    moves: [
      { when: "2019-07", to: "St. Pauli", kind: "loan" },
      { when: "2020-07", to: "Swansea", kind: "loan" },
      { when: "2021-01", to: "Coventry", fee: null, note: "ยืมตัวก่อนแล้วซื้อขาด" },
      { when: "2023-07", to: "Sporting", fee: 20 },
      { when: "2025-07", to: "Arsenal", fee: 63.5 },
    ],
  },
  isak: {
    start: { club: "AIK", when: "2016-01" },
    moves: [
      { when: "2017-01", to: "Dortmund", fee: 9 },
      { when: "2019-01", to: "Willem II", kind: "loan" },
      { when: "2019-07", to: "Real Sociedad", fee: 6.5 },
      { when: "2022-08", to: "Newcastle", fee: 70 },
      { when: "2025-09", to: "Liverpool", fee: 145 },
    ],
  },
  wirtz: {
    start: { club: "Leverkusen", when: "2020-01" },
    moves: [{ when: "2025-06", to: "Liverpool", fee: 125, note: "รวมโบนัส" }],
  },
  vandijk: {
    start: { club: "FC Groningen", when: "2011-01" },
    moves: [
      { when: "2013-07", to: "Celtic", fee: 3 },
      { when: "2015-09", to: "Southampton", fee: 18 },
      { when: "2018-01", to: "Liverpool", fee: 84.7 },
    ],
  },
  palmer: {
    start: { club: "Man City", when: "2020-07" },
    moves: [{ when: "2023-09", to: "Chelsea", fee: 47 }],
  },
  caicedo: {
    start: { club: "Brighton", when: "2021-02" },
    moves: [
      { when: "2021-08", to: "Beerschot", kind: "loan" },
      { when: "2022-01", to: "Brighton", kind: "return" },
      { when: "2023-08", to: "Chelsea", fee: 116 },
    ],
  },
  bruno: {
    start: { club: "Novara", when: "2012-07" },
    moves: [
      { when: "2013-07", to: "Udinese", fee: null },
      { when: "2016-07", to: "Sampdoria", fee: null },
      { when: "2017-07", to: "Sporting", fee: 8.5 },
      { when: "2020-01", to: "Man Utd", fee: 63.5, note: "รวมโบนัส" },
    ],
  },
  mbeumo: {
    start: { club: "Troyes", when: "2017-07" },
    moves: [
      { when: "2019-08", to: "Brentford", fee: 6.5 },
      { when: "2025-07", to: "Man Utd", fee: 75 },
    ],
  },
  sesko: {
    start: { club: "RB Salzburg", when: "2020-07" },
    moves: [
      { when: "2023-07", to: "RB Leipzig", fee: 24 },
      { when: "2025-08", to: "Man Utd", fee: 76.5 },
    ],
  },
  xavisimons: {
    start: { club: "PSG", when: "2020-07" },
    moves: [
      { when: "2022-07", to: "PSV", kind: "free" },
      { when: "2023-07", to: "RB Leipzig", fee: 50, note: "ยืมตัว 2 ปีก่อนซื้อขาด ม.ค. 2025" },
      { when: "2025-08", to: "Spurs", fee: 65 },
    ],
  },
  garnacho: {
    start: { club: "Man Utd", when: "2022-01" },
    moves: [
      { when: "2025-08", to: "Chelsea", fee: 46 },
      { when: "2026-07", to: "Aston Villa", fee: null },
    ],
  },
  mbappe: {
    start: { club: "Monaco", when: "2015-12" },
    moves: [
      { when: "2017-08", to: "PSG", fee: 180, note: "ยืมตัวก่อนแล้วซื้อขาดปี 2018" },
      { when: "2024-07", to: "Real Madrid", kind: "free" },
    ],
  },
  vinicius: {
    start: { club: "Flamengo", when: "2017-05" },
    moves: [{ when: "2018-07", to: "Real Madrid", fee: 45 }],
  },
  bellingham: {
    start: { club: "Birmingham", when: "2019-08" },
    moves: [
      { when: "2020-07", to: "Dortmund", fee: 30 },
      { when: "2023-07", to: "Real Madrid", fee: 103, note: "ไม่รวมโบนัส" },
    ],
  },
  valverde: {
    start: { club: "Real Madrid", when: "2016-07" },
    moves: [
      { when: "2017-07", to: "Deportivo", kind: "loan" },
      { when: "2018-07", to: "Real Madrid", kind: "return" },
    ],
  },
  guler: {
    start: { club: "Fenerbahce", when: "2021-03" },
    moves: [{ when: "2023-07", to: "Real Madrid", fee: 20 }],
  },
  trent: {
    start: { club: "Liverpool", when: "2016-10" },
    moves: [{ when: "2025-06", to: "Real Madrid", fee: 10, note: "จ่ายเพื่อได้ตัวก่อนสัญญาหมด" }],
  },
  yamal: { start: { club: "Barcelona", when: "2023-04" }, moves: [] },
  raphinha: {
    start: { club: "Vitória", when: "2016-01" },
    moves: [
      { when: "2018-07", to: "Sporting", fee: 6.5 },
      { when: "2019-08", to: "Rennes", fee: 21 },
      { when: "2020-10", to: "Leeds", fee: 20 },
      { when: "2022-07", to: "Barcelona", fee: 58 },
    ],
  },
  pedri: {
    start: { club: "Las Palmas", when: "2019-08" },
    moves: [{ when: "2020-07", to: "Barcelona", fee: 5 }],
  },
  rodri: {
    start: { club: "Villarreal", when: "2015-12" },
    moves: [
      { when: "2018-07", to: "Atlético", fee: 20 },
      { when: "2019-07", to: "Man City", fee: 70 },
      { when: "2026-07", to: "Barcelona", fee: null },
    ],
  },
  dejong: {
    start: { club: "Willem II", when: "2015-01" },
    moves: [
      { when: "2015-08", to: "Ajax", fee: null },
      { when: "2019-07", to: "Barcelona", fee: 75, note: "ไม่รวมโบนัส" },
    ],
  },
  gavi: { start: { club: "Barcelona", when: "2021-08" }, moves: [] },
  gordon: {
    start: { club: "Everton", when: "2019-07" },
    moves: [
      { when: "2020-09", to: "Preston", kind: "loan" },
      { when: "2021-01", to: "Everton", kind: "return" },
      { when: "2023-01", to: "Newcastle", fee: 45 },
      { when: "2026-07", to: "Barcelona", fee: null },
    ],
  },
  alvarez: {
    start: { club: "River Plate", when: "2018-10" },
    moves: [
      { when: "2022-07", to: "Man City", fee: 17 },
      { when: "2024-08", to: "Atlético", fee: 75, note: "ไม่รวมโบนัส" },
    ],
  },
  sorloth: {
    start: { club: "Rosenborg", when: "2013-01" },
    moves: [
      { when: "2015-01", to: "Bodo/Glimt", kind: "loan" },
      { when: "2015-07", to: "FC Groningen", fee: null },
      { when: "2017-07", to: "Midtjylland", fee: null },
      { when: "2018-01", to: "C Palace", fee: 10 },
      { when: "2019-01", to: "KAA Gent", kind: "loan" },
      { when: "2019-07", to: "Trabzonspor", kind: "loan" },
      { when: "2020-09", to: "RB Leipzig", fee: 20 },
      { when: "2021-08", to: "Real Sociedad", kind: "loan" },
      { when: "2022-08", to: "Real Sociedad", fee: null },
      { when: "2023-07", to: "Villarreal", fee: 10 },
      { when: "2024-07", to: "Atlético", fee: 32 },
    ],
  },
  koke: { start: { club: "Atlético", when: "2009-10" }, moves: [] },
};
