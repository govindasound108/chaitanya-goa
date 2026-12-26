import {useCallback, useEffect, useRef, useState, type ComponentType, type SVGProps} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Button} from '@astryxdesign/core/Button';
import {Icon} from '@astryxdesign/core/Icon';
import {List, ListItem} from '@astryxdesign/core/List';
import {BottomSheet} from '@astryxdesign/core/BottomSheet';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {
  ChevronLeftIcon,
  GlobeAltIcon,
  PlayCircleIcon,
  InformationCircleIcon,
  ChevronRightIcon,
  ClockIcon,
  MapPinIcon,
  CalendarDaysIcon,
  UserGroupIcon,
  ChatBubbleLeftRightIcon,
  PaperAirplaneIcon,
  CheckIcon,
} from '@heroicons/react/24/outline';
import {loadEvents, type EventRow} from './data';
import {T, type Lang, WHATSAPP_URL, WHATSAPP_PERSON_URL, TELEGRAM_URL} from './i18n';
import hero from './assets/img/kirtan.jpg';
import mark from './assets/img/mark.svg';

type SvgIcon = ComponentType<SVGProps<SVGSVGElement>>;
const WA_PATH = 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z';
const WhatsAppIcon: SvgIcon = props => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}><path d={WA_PATH} /></svg>
);

type View = 'home' | 'week' | 'programmes' | 'contacts' | 'about';
const VIEWS: View[] = ['week', 'programmes', 'contacts', 'about'];
const DAY_KEYS = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];

// "Today" is always the date in Goa (India time), wherever the phone's clock is set
const goaToday = () => {
  const [y, m, d] = new Date().toLocaleDateString('en-CA', {timeZone: 'Asia/Kolkata'}).split('-').map(Number);
  return y && m && d ? new Date(y, m - 1, d) : new Date(new Date().setHours(0, 0, 0, 0));
};
function parseDmy(s: string): Date | null {
  const m = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/);
  return m ? new Date(+m[3], +m[2] - 1, +m[1]) : null;
}
// A Date on a daily event is its first day; without one it is always on
const dailyStarted = (e: EventRow, d: Date) => (parseDmy(e.date)?.getTime() ?? -Infinity) <= d.getTime();
const weekdays = (days: string) =>
  days.split(/[,;/ ]+/).map(d => DAY_KEYS.indexOf(d.trim().slice(0, 3).toLowerCase())).filter(i => i >= 0);
const pad = (n: number) => String(n).padStart(2, '0');
const dmy = (d: Date) => `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`;
// The sheet keeps 24h "19:00"; English shows it the Indian way, "7:00 PM", Russian keeps 19:00
const clock = (hm: string, l: Lang) => {
  const m = hm.match(/^(\d{2}):(\d{2})$/);
  if (!m || l === 'ru') return hm;
  const h = +m[1];
  return `${h % 12 || 12}:${m[2]} ${h < 12 ? 'AM' : 'PM'}`;
};
const time = (e: EventRow, l: Lang) => (e.end ? `${clock(e.start, l)} – ${clock(e.end, l)}` : clock(e.start, l));
const name = (e: EventRow, l: Lang) => (l === 'ru' && e.nameRu) || e.nameEn;
const desc = (e: EventRow, l: Lang) => (l === 'ru' && e.descRu) || e.descEn;

function weekdayName(d: Date, l: Lang, style: 'long' | 'short' = 'long') {
  const s = d.toLocaleDateString(l === 'ru' ? 'ru-RU' : 'en-GB', {weekday: style});
  return s.charAt(0).toUpperCase() + s.slice(1);
}

// "Every day", or "Every day from 27/12/2026" until a daily programme has begun
const dailyText = (e: EventRow, l: Lang) =>
  dailyStarted(e, goaToday()) ? T[l].daily : `${T[l].dailyFrom} ${dmy(parseDmy(e.date)!)}`;

function scheduleText(e: EventRow, l: Lang) {
  if (e.type === 'Daily') return `${dailyText(e, l)} · ${time(e, l)}`;
  if (e.type === 'One-time') {
    const d = parseDmy(e.date);
    return d ? `${weekdayName(d, l)}, ${dmy(d)} · ${time(e, l)}` : time(e, l);
  }
  return `${weeklyDays(e.days, l)} · ${time(e, l)}`;
}

// "Every Sunday", "Every Monday and Thursday" / "По воскресеньям", "По понедельникам и четвергам"
const EN_DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const RU_DAYS = ['воскресеньям', 'понедельникам', 'вторникам', 'средам', 'четвергам', 'пятницам', 'субботам'];
function weeklyDays(days: string, l: Lang) {
  // Monday first, as calendars in Goa and Russia start the week
  const idx = [...new Set(weekdays(days))].sort((a, b) => ((a + 6) % 7) - ((b + 6) % 7));
  if (idx.length === 7) return T[l].daily;
  const and = l === 'ru' ? ' и ' : ' and ';
  const list = (n: string[]) => (n.length < 2 ? n.join('') : `${n.slice(0, -1).join(', ')}${and}${n[n.length - 1]}`);
  return l === 'ru' ? `По ${list(idx.map(i => RU_DAYS[i]))}` : `Every ${list(idx.map(i => EN_DAYS[i]))}`;
}

type Day = {date: Date; items: EventRow[]};

function eventsOn(rows: EventRow[], d: Date, withDaily: boolean) {
  return rows.filter(e => {
    if (e.type === 'One-time') return parseDmy(e.date)?.getTime() === d.getTime();
    if (e.type === 'Weekly') return weekdays(e.days).includes(d.getDay());
    return withDaily && dailyStarted(e, d);
  }).sort((a, b) => a.start.localeCompare(b.start));
}

function buildWeek(rows: EventRow[], today: Date): Day[] {
  const out: Day[] = [];
  for (let i = 0; i < 7; i++) {
    const d = new Date(today); d.setDate(today.getDate() + i);
    const items = eventsOn(rows, d, false);
    if (items.length) out.push({date: d, items});
  }
  return out;
}

// If a newer build was deployed, the page's HTML names a different script: load it (a fresh URL skips stale caches)
async function checkNewVersion() {
  try {
    const mine = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src;
    if (!mine || import.meta.env.DEV) return;
    const html = await (await fetch(`${location.pathname}?v=${Date.now()}`, {cache: 'no-store'})).text();
    const src = html.match(/<script[^>]+type="module"[^>]+src="([^"]+)"/)?.[1];
    if (src && new URL(src, location.href).href !== mine) {
      location.replace(`${location.pathname}?v=${Date.now()}${location.hash}`);
    }
  } catch { /* offline: keep the current version */ }
}

// Same event entered twice in the sheet shows once (the sheet is not changed):
// 1) same name, type, days/date, start and place → one row;
// 2) a one-time event on a day when a weekly/daily programme runs, with the same place and start (blank counts as same)
//    or the same name,
//    is dropped: the regular programme always stands.
// Rows for different languages (one English, one Russian) are never duplicates of each other.
const norm = (v: string) => v.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '');
const samePlace = (a: string, b: string) => {
  const x = norm(a), y = norm(b);
  return !!x && !!y && (x === y || x.includes(y) || y.includes(x));
};
// a blank time in the sheet doesn't contradict the programme's time
const sameOrBlank = (a: string, b: string) => !b || a === b;
function dedupe(rows: EventRow[]): EventRow[] {
  const seen = new Set<string>();
  const unique = rows.filter(e => {
    const days = weekdays(e.days).sort().join();
    const k = [norm(e.nameEn), e.type, days, parseDmy(e.date)?.getTime() ?? e.date, e.start, norm(e.place), e.lang].join('|');
    if (seen.has(k)) return false;
    seen.add(k); return true;
  });
  return unique.filter(e => {
    if (e.type !== 'One-time') return true;
    const d = parseDmy(e.date);
    if (!d) return true;
    return !unique.some(o => o !== e && o.type !== 'One-time'
      && (!o.lang || !e.lang || o.lang === e.lang)
      && ((sameOrBlank(o.start, e.start) && (!e.place || samePlace(o.place, e.place))) || norm(o.nameEn) === norm(e.nameEn))
      && (o.type === 'Daily' ? dailyStarted(o, d) : weekdays(o.days).includes(d.getDay())));
  });
}

function readLang(): Lang {
  try {
    const s = localStorage.getItem('ca-lang');
    if (s === 'en' || s === 'ru') return s;
  } catch { /* storage off */ }
  return navigator.language?.toLowerCase().startsWith('ru') ? 'ru' : 'en';
}
const readView = (): View => {
  const h = location.hash.slice(1) as View;
  return VIEWS.includes(h) ? h : 'home';
};

export default function App() {
  const [lang, setLang] = useState<Lang>(readLang);
  const [allRows, setRows] = useState<EventRow[]>([]);
  const [isSample, setIsSample] = useState(false);
  const [view, setView] = useState<View>(readView);
  const [open, setOpen] = useState<{e: EventRow; date?: Date} | null>(null);
  const t = T[lang];
  const [today, setToday] = useState(goaToday);

  const reload = useCallback(async () => {
    const r = await loadEvents();
    setRows(r.rows); setIsSample(r.isSample); setToday(goaToday());
  }, []);
  useEffect(() => { reload(); }, [reload]);
  // coming back to the app on a new day moves "today" along
  useEffect(() => {
    const on = () => { if (document.visibilityState === 'visible') setToday(d => (goaToday().getTime() === d.getTime() ? d : goaToday())); };
    document.addEventListener('visibilitychange', on);
    return () => document.removeEventListener('visibilitychange', on);
  }, []);
  // One-time events disappear the day after their date (they stay in the sheet); today's stay all day
  // Events with a Language in the sheet show only in that version. This runs after dedupe, so a one-time copy of
  // a programme split into two language groups stays hidden in both versions.
  const rows = dedupe(allRows).filter(e => {
    if (e.lang && e.lang !== lang) return false;
    if (e.type === 'One-time') return (parseDmy(e.date)?.getTime() ?? Infinity) >= today.getTime();
    return true;
  });

  // Pull to refresh on the home screen: pull down from the top, the screen follows the finger,
  // an iOS-style spinner appears above it; past the threshold it reloads the sheet without reloading the page.
  // Native listeners, because React's touchmove is passive and iOS needs preventDefault to stop its own bounce.
  const homeRef = useRef<HTMLElement>(null);
  const spinRef = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = homeRef.current, sp = spinRef.current;
    if (!el || !sp) return;
    const TRIGGER = 64, HOLD = 56;
    const spokes = Array.from(sp.querySelectorAll('i'));
    let g: {x: number; y: number; on: boolean; native: boolean; d: number} | null = null;
    let busy = false;
    const place = (d: number, animate: boolean, moveScreen = true) => {
      el.style.transition = animate ? '' : 'none';
      el.style.transform = d && moveScreen ? `translateY(${d}px)` : '';
      const p = Math.min(1, d / TRIGGER);
      sp.style.transition = animate ? '' : 'none';
      sp.style.opacity = String(p);
      sp.style.transform = `translateY(${Math.min(d, HOLD) - HOLD}px) scale(${0.7 + 0.3 * p})`;
      spokes.forEach((s, i) => { s.style.opacity = i < Math.round(p * spokes.length) ? '1' : '0'; });
    };
    const start = (e: TouchEvent) => {
      if (busy || e.touches.length > 1 || el.scrollTop > 0 || el.classList.contains('behind')) { g = null; return; }
      g = {x: e.touches[0].clientX, y: e.touches[0].clientY, on: false, native: false, d: 0};
    };
    const move = (e: TouchEvent) => {
      if (!g) return;
      const dx = e.touches[0].clientX - g.x, dy = e.touches[0].clientY - g.y;
      if (!g.on) {
        if (el.scrollTop > 0 || dy <= 0 || Math.abs(dx) > Math.abs(dy)) { g = null; return; }
        // claim the gesture on the very first downward move: once iOS starts its own scroll it ignores preventDefault
        g.on = true;
        g.native = !e.cancelable;
      }
      if (g.native) {
        // iOS already owns the gesture (it is rubber-banding): follow its overscroll instead of moving the screen
        g.d = Math.max(g.d, -el.scrollTop);
        place(Math.max(0, -el.scrollTop), false, false);
        return;
      }
      e.preventDefault();
      const lin = Math.max(0, dy) * 0.55;
      g.d = lin < 80 ? lin : 80 + (lin - 80) * 0.35; // gets stiffer the further it goes
      place(g.d, false);
    };
    const end = () => {
      const s = g; g = null;
      if (!s?.on) return;
      if (s.d < TRIGGER) { place(0, true); return; }
      busy = true;
      place(HOLD, true);
      sp.classList.add('spinning');
      // at least ~1.2s of spinner, then a short "Updated", so even an instant reload is visibly a reload
      const wait = (ms: number) => new Promise(r => setTimeout(r, ms));
      Promise.all([reload().catch(() => {}), checkNewVersion(), wait(1200)])
        .then(() => { sp.classList.remove('spinning'); sp.classList.add('done'); return wait(900); })
        .finally(() => {
          sp.classList.remove('spinning', 'done');
          place(0, true);
          busy = false;
        });
    };
    el.addEventListener('touchstart', start, {passive: true});
    el.addEventListener('touchmove', move, {passive: false});
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    return () => {
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', end);
      el.removeEventListener('touchcancel', end);
    };
  }, [reload]);
  useEffect(() => {
    document.documentElement.lang = lang;
    try { localStorage.setItem('ca-lang', lang); } catch { /* storage off */ }
  }, [lang]);
  useEffect(() => {
    const on = () => setView(readView());
    addEventListener('hashchange', on);
    return () => removeEventListener('hashchange', on);
  }, []);
  useEffect(() => {
    if (view !== 'home') document.querySelector(`[data-view="${view}"]`)?.scrollTo(0, 0);
  }, [view]);

  // pushed = this visit added a history entry, so "back to menu" can pop it and browser back stays consistent
  const pushed = useRef(false);
  const go = (v: View) => {
    if (v === 'home') {
      if (pushed.current && location.hash) { pushed.current = false; history.back(); }
      else history.replaceState(null, '', location.pathname + location.search);
    } else {
      location.hash = v;
      pushed.current = true;
    }
    setView(v);
  };

  // Swipe right on an inner screen to go back to the menu; the page follows the finger
  const swipe = useRef<{x: number; y: number; on: boolean; dx: number} | null>(null);
  const swipeProps = {
    onTouchStart: (e: React.TouchEvent<HTMLElement>) => {
      const t = e.touches[0];
      swipe.current = {x: t.clientX, y: t.clientY, on: false, dx: 0};
    },
    onTouchMove: (e: React.TouchEvent<HTMLElement>) => {
      const s = swipe.current; if (!s) return;
      const t = e.touches[0], dx = t.clientX - s.x, dy = t.clientY - s.y;
      if (!s.on) {
        if (Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) { swipe.current = null; return; }
        if (dx > 12 && dx > 1.5 * Math.abs(dy)) s.on = true; else return;
      }
      s.dx = Math.max(0, dx);
      e.currentTarget.style.transition = 'none';
      e.currentTarget.style.transform = `translateX(${s.dx}px)`;
    },
    onTouchEnd: (e: React.TouchEvent<HTMLElement>) => {
      const s = swipe.current; swipe.current = null;
      if (!s?.on) return;
      const el = e.currentTarget;
      el.style.transition = ''; el.style.transform = '';
      if (s.dx > 90) go('home');
    },
    onTouchCancel: (e: React.TouchEvent<HTMLElement>) => {
      swipe.current = null; e.currentTarget.style.transition = ''; e.currentTarget.style.transform = '';
    },
  };

  const daily = rows.filter(e => e.type === 'Daily').sort((a, b) => a.start.localeCompare(b.start));
  // Grouped by "Every day" / "Every day from <date>", running programmes first
  const dailyGroups = [...new Set(daily.map(e => dailyText(e, lang)))]
    .map(label => ({label, items: daily.filter(e => dailyText(e, lang) === label)}))
    .sort((a, b) => Number(dailyStarted(b.items[0], today)) - Number(dailyStarted(a.items[0], today)));
  const week = buildWeek(rows, today);
  // Regular meetings read as a week: every day first, then Monday to Sunday. A meeting on several days is listed under each.
  const isEveryDay = (e: EventRow) => e.type === 'Daily' || (e.type === 'Weekly' && new Set(weekdays(e.days)).size === 7);
  const byStart = (a: EventRow, b: EventRow) => a.start.localeCompare(b.start);
  const weekly = rows.filter(e => e.type === 'Weekly' && !isEveryDay(e)).sort(byStart);
  const everyDay = rows.filter(isEveryDay).sort(byStart);
  const startsLater = (e: EventRow) => e.type === 'Daily' && !dailyStarted(e, today);
  const regularGroups = [
    {label: t.daily, items: everyDay},
    ...[1, 2, 3, 4, 5, 6, 0].map(i => ({
      label: weeklyDays(DAY_KEYS[i], lang),
      items: weekly.filter(e => weekdays(e.days).includes(i)),
    })),
    // Days left blank or unreadable in the sheet: still listed, at the end
    {label: t.otherDays, items: weekly.filter(e => weekdays(e.days).length === 0)},
  ].filter(g => g.items.length > 0);
  const todayItems = eventsOn(rows, today, true);

  const dayTitle = (d: Date) => {
    const diff = Math.round((d.getTime() - today.getTime()) / 864e5);
    const rel = diff === 0 ? t.today : diff === 1 ? t.tomorrow : weekdayName(d, lang);
    return {rel, date: diff < 2 ? `${weekdayName(d, lang)}, ${dmy(d)}` : dmy(d), isToday: diff === 0};
  };

  const eventRow = (e: EventRow, date?: Date, key?: string) => (
    <ListItem
      key={key ?? e.nameEn + e.type + e.start}
      label={<Text weight="medium">{name(e, lang)}</Text>}
      description={<Text type="supporting" color="secondary">{e.place}</Text>}
      startContent={<Text weight="medium" hasTabularNumbers className={lang === 'en' ? 'time ampm' : 'time'}>{clock(e.start, lang)}</Text>}
      endContent={<Icon icon={ChevronRightIcon} size="sm" color="secondary" />}
      onClick={() => setOpen({e, date})}
    />
  );

  const tile = (v: View | 'wa', icon: SvgIcon, label: string, sub: string) => {
    const inner = (
      <>
        <span className={v === 'wa' ? 'tile-icon wa' : 'tile-icon'}><Icon icon={icon} size="md" /></span>
        <VStack gap={0.5}>
          <Text weight="medium" className="tile-label">{label}</Text>
          <Text type="supporting" className="tile-sub">{sub}</Text>
        </VStack>
      </>
    );
    return v === 'wa'
      ? <a className="tile glass" href={WHATSAPP_URL} target="_blank" rel="noopener">{inner}</a>
      : <button className={v === 'about' ? 'tile glass wide' : 'tile glass'} type="button" onClick={() => go(v)}>{inner}</button>;
  };

  const titles: Record<View, string> = {home: '', week: t.thisWeek, programmes: t.regular, contacts: t.contacts, about: t.about};

  return (
    <>
      <img className="bg" src={hero} alt="" aria-hidden />
      <span className="shade" aria-hidden />
      <span className="ptr" ref={spinRef} aria-hidden>
        {Array.from({length: 8}, (_, i) => <i key={i} style={{'--i': i} as React.CSSProperties} />)}
        <b className="ptr-done"><Icon icon={CheckIcon} size="sm" />{t.updated}</b>
      </span>

      {/* Home */}
      <VStack as="main" ref={homeRef} className={view === 'home' ? 'screen home' : 'screen home behind'} aria-hidden={view !== 'home'}>
        <HStack justify="between" align="center" className="bar">
          <HStack gap={2} align="center" className="brand">
            <img src={mark} alt="" width={36} height={36} />
            <Text className="wordmark">Chaitánya<br />Academy</Text>
          </HStack>
          <SegmentedControl value={lang} onChange={v => setLang(v as Lang)} label={t.langLabel} size="sm">
            <SegmentedControlItem value="en" label="EN" />
            <SegmentedControlItem value="ru" label="RU" />
          </SegmentedControl>
        </HStack>

        <VStack gap={4} className="home-body">
          <VStack gap={2} className="intro">
            <Heading level={1} className="title" textWrap="balance">{t.title}</Heading>
            <Text className="lead" textWrap="pretty">{t.lead}</Text>
          </VStack>

          <section className="tiles">
            {tile('week', CalendarDaysIcon, t.thisWeek, t.weekSub)}
            {tile('programmes', UserGroupIcon, t.regular, t.programmesSub)}
            {tile('contacts', ChatBubbleLeftRightIcon, t.contacts, t.contactsSub)}
            {tile('wa', WhatsAppIcon, 'WhatsApp', t.waSub)}
            {tile('about', InformationCircleIcon, t.about, t.aboutSub)}
          </section>
          <VStack className="glass today-card">
            <HStack justify="between" align="center" className="card-head">
              <Text weight="medium" className="time">{t.today}</Text>
              <Text type="supporting" color="secondary" hasTabularNumbers>{weekdayName(today, lang)}, {dmy(today)}</Text>
            </HStack>
            {todayItems.length > 0
              ? <List hasDividers edge="flush">{todayItems.map(e => eventRow(e, today, 'today' + e.nameEn + e.type))}</List>
              : <Text type="supporting" color="secondary" className="empty">{t.nothingToday}</Text>}
          </VStack>

          {isSample && <Text type="supporting" className="sample" justify="center">{t.sample}</Text>}
        </VStack>
      </VStack>

      {/* Pushed screens */}
      {VIEWS.map(v => (
        <VStack as="section" key={v} data-view={v} className={view === v ? 'screen page in' : 'screen page'} aria-hidden={view !== v} {...swipeProps}>
          <HStack align="center" className="nav">
            <button type="button" className="back" onClick={() => go('home')}>
              <Icon icon={ChevronLeftIcon} size="md" />
              <Text>{t.home}</Text>
            </button>
          </HStack>
          <VStack gap={5} className="page-body">
            <Heading level={1} className="page-title">{titles[v]}</Heading>

            {v === 'week' && (
              <>
                {dailyGroups.map(g => (
                  <VStack key={g.label} gap={2}>
                    <Text weight="medium" className="group-label" hasTabularNumbers>{g.label}</Text>
                    <VStack className="glass"><List hasDividers edge="flush">{g.items.map(e => eventRow(e))}</List></VStack>
                  </VStack>
                ))}
                {week.length === 0 && daily.length === 0 && <Text color="secondary">{t.nothing}</Text>}
                {week.map(d => {
                  const h = dayTitle(d.date);
                  return (
                    <VStack key={d.date.getTime()} gap={2}>
                      <HStack gap={2} align="center" className="group-label">
                        <Text weight="medium" className={h.isToday ? 'time' : undefined}>{h.rel}</Text>
                        <Text type="supporting" color="secondary" hasTabularNumbers>{h.date}</Text>
                      </HStack>
                      <VStack className="glass"><List hasDividers edge="flush">{d.items.map(e => eventRow(e, d.date, e.nameEn + e.type + d.date.getTime()))}</List></VStack>
                    </VStack>
                  );
                })}
              </>
            )}

            {v === 'programmes' && (
              <>
                <Text color="secondary">{regularGroups.length > 0 ? t.regularLead : t.nothing}</Text>
                {regularGroups.map(g => (
                  <VStack key={g.label} gap={2}>
                    <Heading level={2} className="group-label">{g.label}</Heading>
                    <VStack className="glass">
                      <List hasDividers edge="flush">
                        {g.items.map(e => (
                          <ListItem
                            key={e.nameEn + e.type + e.start}
                            label={<Text weight="medium">{name(e, lang)}</Text>}
                            description={
                              <VStack gap={0.5}>
                                {e.start && <Text weight="medium" hasTabularNumbers className="time">{time(e, lang)}</Text>}
                                {startsLater(e) && <Text type="supporting" color="secondary" hasTabularNumbers>{t.startsOn} {dmy(parseDmy(e.date)!)}</Text>}
                                {e.place && <Text type="supporting" color="secondary">{e.place}</Text>}
                              </VStack>
                            }
                            endContent={<Icon icon={ChevronRightIcon} size="sm" color="secondary" />}
                            onClick={() => setOpen({e})}
                          />
                        ))}
                      </List>
                    </VStack>
                  </VStack>
                ))}
              </>
            )}

            {v === 'about' && (
              <VStack gap={4}>
                <Text textWrap="pretty">{t.aboutP1}</Text>
                <Text textWrap="pretty">{t.aboutP2}</Text>
                <Text color="secondary" textWrap="pretty">{t.aboutP3}</Text>
                <Button variant="primary" size="lg" width="100%" label={t.aboutSite} href="https://chaitanya.academy" target="_blank" rel="noopener" icon={<Icon icon={GlobeAltIcon} />} />
                <Button variant="secondary" size="lg" width="100%" label={t.aboutYoutube} href="https://www.youtube.com/c/ChaitanyaAcademy" target="_blank" rel="noopener" icon={<Icon icon={PlayCircleIcon} />} />
              </VStack>
            )}

            {v === 'contacts' && (
              <VStack gap={5}>
                <VStack gap={2}>
                  <Text textWrap="pretty">{t.contactsAsk}</Text>
                  <Text color="secondary" textWrap="pretty">{t.contactsLead}</Text>
                </VStack>
                <VStack gap={3}>
                  <Button variant="primary" size="lg" width="100%" label={t.group} href={WHATSAPP_URL} target="_blank" rel="noopener" icon={<Icon icon={WhatsAppIcon} />} />
                </VStack>
                <VStack gap={2}>
                  <Text weight="medium" size="lg" className="group-label">{t.person}</Text>
                  <Button variant="secondary" size="lg" width="100%" label="WhatsApp" href={WHATSAPP_PERSON_URL} target="_blank" rel="noopener" icon={<Icon icon={WhatsAppIcon} />} />
                  <Button variant="secondary" size="lg" width="100%" label="Telegram" href={TELEGRAM_URL} target="_blank" rel="noopener" icon={<Icon icon={PaperAirplaneIcon} />} />
                </VStack>
              </VStack>
            )}
          </VStack>
        </VStack>
      ))}

      <BottomSheet isOpen={!!open} onOpenChange={o => !o && setOpen(null)} label={open ? name(open.e, lang) : t.regular} height="hug" padding={5}>
        {open && (
          <VStack gap={4} paddingBlockEnd={4}>
            <Heading level={2}>{name(open.e, lang)}</Heading>
            <VStack gap={2}>
              <HStack gap={2} align="center">
                <Icon icon={ClockIcon} size="sm" color="accent" />
                <Text hasTabularNumbers>
                  {open.date && open.e.type === 'One-time'
                    ? `${weekdayName(open.date, lang)}, ${dmy(open.date)} · ${time(open.e, lang)}`
                    : scheduleText(open.e, lang)}
                </Text>
              </HStack>
              {open.date && open.e.type === 'Weekly' && (
                <HStack gap={2} align="center">
                  <Icon icon={CalendarDaysIcon} size="sm" color="accent" />
                  <Text hasTabularNumbers>{weekdayName(open.date, lang)}, {dmy(open.date)}</Text>
                </HStack>
              )}
              {open.e.place && (
                <HStack gap={2} align="center">
                  <Icon icon={MapPinIcon} size="sm" color="accent" />
                  <Text>{open.e.place}</Text>
                </HStack>
              )}
            </VStack>
            <Text textWrap="pretty" color="secondary" className="event-desc">{desc(open.e, lang)}</Text>
            {open.e.maps
              ? <Button variant="primary" size="lg" width="100%" label={t.openMap} href={open.e.maps} target="_blank" rel="noopener" icon={<Icon icon={MapPinIcon} />} />
              : <Button variant="primary" size="lg" width="100%" label={t.whatsapp} href={WHATSAPP_URL} target="_blank" rel="noopener" icon={<Icon icon={WhatsAppIcon} />} />}
          </VStack>
        )}
      </BottomSheet>
    </>
  );
}
