export interface Now {
  date: string;
  min: number;
}

const pad = (n: number) => String(n).padStart(2, '0');

const parseDate = (date: string) => {
  const [y, m, d] = date.split('-').map(Number);
  return new Date(y, m - 1, d);
};

export const dateStr = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const toMin = (hhmm: string) => Number(hhmm.slice(0, 2)) * 60 + Number(hhmm.slice(3, 5));
export const toHHMM = (min: number) => `${pad(Math.floor(min / 60))}:${pad(min % 60)}`;
export const localNow = (d = new Date()): Now => ({ date: dateStr(d), min: d.getHours() * 60 + d.getMinutes() });

export function addDays(date: string, days: number) {
  const d = parseDate(date);
  d.setDate(d.getDate() + days);
  return dateStr(d);
}

export const daysBetween = (from: string, to: string) =>
  Math.round((parseDate(to).getTime() - parseDate(from).getTime()) / 86_400_000);
export const weekday = (date: string) => parseDate(date).getDay();
export const isRealDate = (date: string) => dateStr(parseDate(date)) === date;

export const stamp = (date: string, min: number) => `${date} ${toHHMM(min)}`;
export const stampMin = (value: string) => toMin(value.slice(11, 16));
export const minutesSince = (value: string, now: Now) =>
  daysBetween(value.slice(0, 10), now.date) * 1440 + now.min - stampMin(value);
