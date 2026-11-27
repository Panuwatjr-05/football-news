const rtf = new Intl.RelativeTimeFormat("th", { numeric: "auto" });

export function timeAgo(iso: string, now = Date.now()): string {
  const diff = Math.round((new Date(iso).getTime() - now) / 1000);
  const abs = Math.abs(diff);
  if (abs < 60) return "เมื่อสักครู่";
  if (abs < 3600) return rtf.format(Math.round(diff / 60), "minute");
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), "hour");
  return rtf.format(Math.round(diff / 86400), "day");
}

export const bkkTime = (iso: string) =>
  new Intl.DateTimeFormat("th-TH", { timeZone: "Asia/Bangkok", hour: "2-digit", minute: "2-digit" }).format(new Date(iso));

export const bkkDay = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Bangkok" }).format(new Date(iso));

export function dayLabel(day: string): string {
  const today = bkkDay(new Date().toISOString());
  const yest = bkkDay(new Date(Date.now() - 86_400_000).toISOString());
  const tmr = bkkDay(new Date(Date.now() + 86_400_000).toISOString());
  if (day === today) return "วันนี้";
  if (day === yest) return "เมื่อวาน";
  if (day === tmr) return "พรุ่งนี้";
  return new Intl.DateTimeFormat("th-TH", { day: "numeric", month: "short" }).format(new Date(day));
}
