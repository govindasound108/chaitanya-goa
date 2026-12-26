import type {EventRow} from './data';
import {T, type Lang} from './i18n';

export const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

// "Today" is always the date in Goa (India time), wherever the phone's clock is set
export const goaToday = () => {
  const [y, m, d] = new Date().toLocaleDateString('en-CA', {timeZone: 'Asia/Kolkata'}).split('-').map(Number);
  return y && m && d ? new Date(y, m - 1, d) : new Date(new Date().setHours(0, 0, 0, 0));
};
// Minutes since midnight in Goa
export const goaMinutes = () => {
  const [h, m] = new Date().toLocaleTimeString('en-GB', {timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit'}).split(':').map(Number);
  return h * 60 + m;
};
export function parseDmy(s: string): Date | null {
  const m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null;
}
// A Date on a daily event is its first day; without one it is always on
export const dailyStarted = (e: EventRow, d: Date) => (parseDmy(e.date)?.getTime() ?? -Infinity) <= d.getTime();
export const weekdays = (days: string) =>
  days.split(/[,;/ ]+/).map(d => DAY_KEYS.indexOf(d.trim().slice(0, 3).toLowerCase())).filter(i => i >= 0);
const pad = (n: number) => String(n).padStart(2, '0');
export const dmy = (d: Date) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
// The sheet keeps 24h "19:00"; English shows it the Indian way, "7:00 PM", Russian keeps 19:00
export const clock = (hm: string, l: Lang) => {
  const m = hm.match(/^(\d{2}):(\d{2})$/);
  if (!m || l === 'ru') return hm;
  const h = +m[1];
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? 'AM' : 'PM'}`;
};
export const time = (e: EventRow, l: Lang) => (e.end ? `${clock(e.start, l)} – ${clock(e.end, l)}` : clock(e.start, l));
export const name = (e: EventRow, l: Lang) => (l === 'ru' && e.nameRu) || e.nameEn;
export const desc = (e: EventRow, l: Lang) => (l === 'ru' && e.descRu) || e.descEn;

export function weekdayName(d: Date, l: Lang, style: 'long' | 'short' = 'long') {
  const s = d.toLocaleDateString(l === 'ru' ? 'ru-RU' : 'en-GB', {weekday: style});
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// "Every day", or "Every day from 27/12/2026" until a daily programme has begun
export const dailyText = (e: EventRow, l: Lang) =>
  dailyStarted(e, goaToday()) ? T[l].daily : `${T[l].dailyFrom} ${dmy(parseDmy(e.date)!)}`;

// When a regular meeting repeats: "Every day", "Every Monday and Friday"
export function repeatText(e: EventRow, l: Lang) {
  if (e.type === 'Daily') return dailyText(e, l);
  return weekdays(e.days).length ? weeklyDays(e.days, l) : T[l].otherDays;
}

export function scheduleText(e: EventRow, l: Lang) {
  if (e.type === 'One-time') {
    const d = parseDmy(e.date);
    return d ? `${weekdayName(d, l)}, ${dmy(d)} · ${time(e, l)}` : time(e, l);
  }
  return `${repeatText(e, l)} · ${time(e, l)}`;
}

// "Every Sunday", "Every Monday and Thursday" / "По воскресеньям", "По понедельникам и четвергам"
const EN_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const RU_DAYS = ['воскресеньям', 'понедельникам', 'вторникам', 'средам', 'четвергам', 'пятницам', 'субботам'];
export function weeklyDays(days: string, l: Lang) {
  // Monday first, as calendars in Goa and Russia start the week
  const idx = [...new Set(weekdays(days))].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  if (idx.length === 7) return T[l].daily;
  const and = l === 'ru' ? ' и ' : ' and ';
  const list = (n: string[]) => (n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')}${and}${n[n.length - 1]}`);
  return l === 'ru' ? `По ${list(idx.map(i => RU_DAYS[i]))}` : `Every ${list(idx.map(i => EN_DAYS[i]))}`;
}

export function eventsOn(rows: EventRow[], d: Date, withDaily: boolean) {
  return rows.filter(e => {
    if (e.type === 'One-time') return parseDmy(e.date)?.getTime() === d.getTime();
    if (e.type === 'Weekly') return weekdays(e.days).includes(d.getDay());
    return withDaily && dailyStarted(e, d);
  }).sort((a, b) => a.start.localeCompare(b.start));
}

// A meeting leaves today's lists two and a half hours after it starts, or at its end time if that is later
const STAYS = 150;
const minutes = (hm: string) => { const m = hm.match(/^(\d{2}):(\d{2})$/); return m ? +m[1] * 60 + +m[2] : null; };
export function isOver(e: EventRow, now: number) {
  const start = minutes(e.start);
  return start !== null && now >= Math.max(start + STAYS, minutes(e.end) ?? 0);
}

// A programme held every day, typed either as Daily or as Weekly on all seven days
export const isEveryDay = (e: EventRow) =>
  e.type === 'Daily' || (e.type === 'Weekly' && new Set(weekdays(e.days)).size === 7);
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);
