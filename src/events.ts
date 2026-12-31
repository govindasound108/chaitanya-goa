import {tidyTitle, type EventRow} from './data';
import {T, type Lang, WHATSAPP_PERSON_URL} from './i18n';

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
// The same, shorter when both ends are in the same half of the day: "8:30 – 9:30 AM"
export const range = (e: {start: string; end: string}, l: Lang) => {
  const a = clock(e.start, l), b = e.end && clock(e.end, l);
  return !b ? a : `${a.slice(-2) === b.slice(-2) ? a.replace(/ [AP]M$/, '') : a} – ${b}`;
};
export const name = (e: EventRow, l: Lang) => (l === 'ru' && e.nameRu) || e.nameEn;
export const desc = (e: EventRow, l: Lang) => (l === 'ru' && e.descRu) || e.descEn;

// A contact's phone number written in a description ("Contact: Saumya +39 347 436 3586"), as WhatsApp wants it: digits
// only, with the country code. Without "+" only Indian mobiles (98765 43210) and Russian ones (8 916 ...) are
// recognised, so that dates, times and prices are never taken for a phone number.
const GAP = '[ \\u00a0\\u202f().-]{0,2}';
const phone = (start: string, digits: string) => new RegExp(`(?<![\\d+])${start}(?:${GAP}\\d)${digits}(?![\\d:])`);
const INTERNATIONAL = phone('(?:\\+|00)\\(?[1-9]', '{7,14}');
const INDIAN = phone(`(?:0|91)?${GAP}[6-9]`, '{9}');
const RUSSIAN = phone(`[78]${GAP}9`, '{9}');
export function phoneIn(text: string): string {
  const digits = (re: RegExp) => text.match(re)?.[0].replace(/\D/g, '') ?? '';
  const full = text.match(/wa\.me\/\+?(\d{8,15})/)?.[1] || digits(INTERNATIONAL).replace(/^00/, '');
  if (full) return full;
  const ru = digits(RUSSIAN);
  if (ru) return `7${ru.slice(1)}`;
  const india = digits(INDIAN);
  return india && `91${india.slice(-10)}`;
}
// Who answers "Ask a question": the contact in the description of the meeting, otherwise the academy's own (Gopinath Das)
export function askUrl(e: EventRow, l: Lang): string {
  const number = phoneIn(desc(e, l)) || phoneIn(e.descEn) || phoneIn(e.descRu);
  return number ? `https://wa.me/${number}` : WHATSAPP_PERSON_URL;
}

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
export function isOver(e: Pick<EventRow, 'start' | 'end' | 'sessions'>, now: number): boolean {
  if (e.sessions) return e.sessions.every(s => isOver(s, now));
  const start = minutes(e.start);
  return start !== null && now >= Math.max(start + STAYS, minutes(e.end) ?? 0);
}

// A programme held every day, typed either as Daily or as Weekly on all seven days
export const isEveryDay = (e: EventRow) =>
  e.type === 'Daily' || (e.type === 'Weekly' && new Set(weekdays(e.days)).size === 7);
export const addDays = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n);

// The same programme held once in English and once in Russian is two rows in the sheet (Language: "English only" and
// "Russian only"). When both have the same type, days, first day and place, everyone sees one programme with the hours
// of each language: people choose by the language they want to hear, and can tell a friend about the other one.
const WHICH_LANGUAGE = {
  en: /\s*\b(in )?(english|russian)\b/giu,
  ru: /\s*(на (английском|русском)( языке)?|(?<!\p{L})(англий|рус)ск(ая|ое|ий)(?!\p{L}))/giu,
};
const withoutLanguage = (title: string, l: Lang) => tidyTitle(title.replace(WHICH_LANGUAGE[l], ' '), l);
// the first line of the description may say which group it is: "English group 🇬🇧"
const withoutGroup = (text: string) => text.replace(/^[^\n]*(\bgroup\b|группа)[^\n]*\n/iu, '');
export function joinLanguages(rows: EventRow[]): EventRow[] {
  const slot = (e: EventRow) => [e.type, weekdays(e.days).sort().join(), e.date, e.place.trim().toLowerCase()].join('|');
  const out: EventRow[] = [];
  const used = new Set<EventRow>();
  for (const e of rows) {
    if (used.has(e)) continue;
    const other = e.lang && rows.find(o => o.lang && o.lang !== e.lang && !used.has(o) && slot(o) === slot(e));
    if (!other) { out.push(e); continue; }
    used.add(e).add(other);
    const en = e.lang === 'en' ? e : other, ru = e.lang === 'en' ? other : e;
    const sessions = [en, ru].map(s => ({start: s.start, end: s.end, lang: s.lang as Lang})).sort((a, b) => a.start.localeCompare(b.start));
    out.push({
      ...en, lang: '', sessions, start: sessions[0].start, end: sessions[1].end,
      nameEn: withoutLanguage(en.nameEn, 'en'), nameRu: withoutLanguage(ru.nameRu || en.nameRu, 'ru'),
      descEn: withoutGroup(en.descEn), descRu: withoutGroup(ru.descRu || en.descRu),
      maps: en.maps || ru.maps,
    });
  }
  return out;
}
