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
  ChatBubbleLeftRightIcon,
  PaperAirplaneIcon,
  CheckIcon,
  DevicePhoneMobileIcon,
} from '@heroicons/react/24/outline';
import {loadEvents, type EventRow} from './data';
import {addDays, askUrl, clock, dailyStarted, desc, dmy, eventsOn, goaMinutes, goaToday, isOver, joinLanguages, name, repeatText, parseDmy, scheduleText, time, weekdayName, weekdays} from './events';
import Place from './Place';
import Schedule from './Schedule';
import Sessions from './Sessions';
import {glassPanes} from './glass';
import {T, type Lang, WHATSAPP_URL, WHATSAPP_PERSON_URL, TELEGRAM_URL} from './i18n';
import hero from './assets/img/kirtan.jpg';
import mark from './assets/img/mark.svg';

type SvgIcon = ComponentType<SVGProps<SVGSVGElement>>;
const WA_PATH = 'M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 01-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 01-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 012.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0012.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 005.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 00-3.48-8.413Z';
const WhatsAppIcon: SvgIcon = props => (
  <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden {...props}><path d={WA_PATH} /></svg>
);

type View = 'home' | 'schedule' | 'contacts' | 'about';
const VIEWS: View[] = ['schedule', 'contacts', 'about'];
// If a newer build was deployed, the page's HTML names a different script: gives the fresh URL that loads it
// (it skips stale caches), or null when this is the latest version. Throws when offline.
async function newVersionUrl(): Promise<string | null> {
  const mine = document.querySelector<HTMLScriptElement>('script[type="module"][src]')?.src;
  if (!mine || import.meta.env.DEV) return null;
  const res = await fetch(`${location.pathname}?v=${Date.now()}`, {cache: 'no-store'});
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const src = (await res.text()).match(/<script[^>]+type="module"[^>]+src="([^"]+)"/)?.[1];
  return src && new URL(src, location.href).href !== mine ? `${location.pathname}?v=${Date.now()}${location.hash}` : null;
}
// What pulling to refresh found, and how long the message stays (ms)
type Pull = 'same' | 'changed' | 'failed' | 'newVersion' | 'installed';
const PULL_STAYS: Record<Pull, number> = {same: 1500, changed: 1500, failed: 2600, newVersion: 1500, installed: 2200};
const wait = (ms: number) => new Promise(r => setTimeout(r, ms));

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
  // links to the two screens that Schedule replaced
  if (/^#(week|programmes)$/.test(location.hash)) return 'schedule';
  return VIEWS.includes(h) ? h : 'home';
};

export default function App() {
  const [lang, setLang] = useState<Lang>(readLang);
  const [allRows, setRows] = useState<EventRow[]>([]);
  const [isSample, setIsSample] = useState(false);
  const [status, setStatus] = useState<'loading' | 'ready' | 'error'>('loading');
  const [pull, setPull] = useState<Pull>('same');
  const lastRows = useRef('');
  const [view, setView] = useState<View>(readView);
  // counts openings of Schedule, so that it always opens on today
  const [visit, setVisit] = useState(0);
  const [open, setOpen] = useState<{e: EventRow; date?: Date} | null>(null);
  const t = T[lang];
  const [today, setToday] = useState(goaToday);
  const [now, setNow] = useState(goaMinutes);

  const reload = useCallback(async () => {
    // while a first load or a retry runs, say so; a refresh keeps showing what is there
    setStatus(s => (s === 'error' ? 'loading' : s));
    const r = await loadEvents();
    if (r.ok) { setRows(r.rows); setIsSample(r.isSample); setStatus('ready'); }
    else setStatus(s => (s === 'ready' ? s : 'error'));
    setToday(goaToday()); setNow(goaMinutes());
    if (!r.ok) return 'failed';
    const before = lastRows.current;
    lastRows.current = JSON.stringify(r.rows);
    return before === lastRows.current ? 'same' : 'changed';
  }, []);
  useEffect(() => { reload(); }, [reload]);
  // back online after a failed load: try again without being asked
  useEffect(() => {
    if (status !== 'error') return;
    const on = () => { reload(); };
    addEventListener('online', on);
    return () => removeEventListener('online', on);
  }, [status, reload]);
  // the clock moves on while the page is open, and when coming back to it: finished meetings leave, a new day begins
  useEffect(() => {
    const on = () => {
      if (document.visibilityState !== 'visible') return;
      setToday(d => (goaToday().getTime() === d.getTime() ? d : goaToday()));
      setNow(goaMinutes());
    };
    const timer = setInterval(on, 30_000);
    document.addEventListener('visibilitychange', on);
    return () => { clearInterval(timer); document.removeEventListener('visibilitychange', on); };
  }, []);
  // One-time events disappear the day after their date (they stay in the sheet); today's stay all day
  // Events with a Language in the sheet show only in that version, unless the other language has its own (joinLanguages). This runs after dedupe, so a one-time copy of
  // a programme split into two language groups stays hidden in both versions.
  const rows = joinLanguages(dedupe(allRows)).filter(e => {
    if (e.lang && e.lang !== lang) return false;
    if (e.type === 'One-time') return (parseDmy(e.date)?.getTime() ?? Infinity) >= today.getTime();
    return true;
  });

  // Pull to refresh on the home screen: pull down from the top, the screen follows the finger,
  // an iOS-style spinner appears above it; past the threshold it reloads the sheet without reloading the page.
  // Native listeners, because React's touchmove is passive and iOS needs preventDefault to stop its own bounce.
  const homeRef = useRef<HTMLElement>(null);
  const spinRef = useRef<HTMLSpanElement>(null);
  useEffect(() => (homeRef.current ? glassPanes(homeRef.current) : undefined), []);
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
      // at least ~1.2s of spinner, then a short message, so even an instant reload is visibly a reload
      const version = newVersionUrl().then(url => ({url, ok: true}), () => ({url: null, ok: false}));
      Promise.all([reload(), version, wait(1200)]).then(async ([events, v]) => {
        const found: Pull = v.url ? 'newVersion' : events === 'failed' || !v.ok ? 'failed' : events;
        await say(found);
        if (v.url) {
          try { sessionStorage.setItem('ca-installed', '1'); } catch { /* storage off */ }
          location.replace(v.url); // the message stays until the new page arrives
          return;
        }
        rest();
      });
    };
    const say = (what: Pull) => {
      setPull(what);
      sp.classList.remove('spinning'); sp.classList.add('done');
      return wait(PULL_STAYS[what]);
    };
    const rest = () => {
      sp.classList.remove('spinning', 'done');
      place(0, true);
      busy = false;
    };
    // the page has just reloaded into a new version
    let installed = false;
    try { installed = !!sessionStorage.getItem('ca-installed'); sessionStorage.removeItem('ca-installed'); } catch { /* storage off */ }
    if (installed) { busy = true; place(HOLD, true); say('installed').then(rest); }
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
      if (v === 'schedule') setVisit(n => n + 1);
      location.hash = v;
      pushed.current = true;
    }
    setView(v);
  };

  // An open meeting is a step in the browser history too, so the phone's "back" closes it and nothing else
  const openEvent = (e: EventRow, date?: Date) => {
    history.pushState({sheet: true}, '');
    setOpen({e, date});
  };
  const closeEvent = () => {
    setOpen(null);
    if (history.state?.sheet) history.back();
  };
  useEffect(() => {
    const on = () => setOpen(null);
    addEventListener('popstate', on);
    return () => removeEventListener('popstate', on);
  }, []);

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

  const onDay = (d: Date) => eventsOn(rows, d, true).filter(e => d.getTime() !== today.getTime() || !isOver(e, now));
  const todayItems = onDay(today);
  // the first meeting still to come (or under way), up to two months ahead
  const nextDay = Array.from({length: 60}, (_, i) => addDays(today, i)).find(d => onDay(d).length > 0);
  const notLoaded = status === 'loading'
    ? <Text color="secondary" className="empty">{t.loading}</Text>
    : status === 'error' && (
      <VStack gap={2} className="empty">
        <Text color="secondary">{t.loadError}</Text>
        <Button variant="secondary" size="lg" className="cta" label={t.tryAgain} onClick={() => { reload(); }} />
      </VStack>
    );

  const eventRow = (e: EventRow, date?: Date, key?: string) => (
    <ListItem
      key={key ?? e.nameEn + e.type + e.start}
      label={<Text weight="medium">{name(e, lang)}</Text>}
      description={
        <VStack gap={0.5}>
          {e.sessions && <Sessions of={e} lang={lang} />}
          {e.place && <Text type="supporting" color="secondary"><Place of={e.place} /></Text>}
        </VStack>
      }
      startContent={!e.sessions && <Text weight="medium" hasTabularNumbers className={lang === 'en' ? 'time ampm' : 'time'}>{clock(e.start, lang)}</Text>}
      endContent={<Icon icon={ChevronRightIcon} size="sm" color="secondary" />}
      onClick={() => openEvent(e, date)}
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
      ? <a className="tile glass tint-wa" href={WHATSAPP_URL} target="_blank" rel="noopener">{inner}</a>
      : <button className={`tile glass tint-${v}${v === 'contacts' ? '' : ' wide'}`} type="button" onClick={() => go(v)}>{inner}</button>;
  };

  const titles: Record<View, string> = {home: '', schedule: t.schedule, contacts: t.contacts, about: t.about};

  return (
    <>
      <div className="bg-wide" aria-hidden>
        <img className="bg" src={hero} alt="" />
        <img className="bg bg-mirror" src={hero} alt="" />
      </div>
      <img className="bg" src={hero} alt="" aria-hidden />
      <img className="bg bg-mirror" src={hero} alt="" aria-hidden />
      <span className="shade" aria-hidden />
      <span className="ptr" ref={spinRef} aria-hidden>
        {Array.from({length: 8}, (_, i) => <i key={i} style={{'--i': i} as React.CSSProperties} />)}
        <b className="ptr-done">{pull !== 'failed' && pull !== 'newVersion' && <Icon icon={CheckIcon} size="sm" />}{t.pull[pull]}</b>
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
            {tile('schedule', CalendarDaysIcon, t.scheduleTile, t.scheduleSub)}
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
              : notLoaded || <Text type="supporting" color="secondary" className="empty">{eventsOn(rows, today, true).length ? t.noMoreToday : t.nothingToday}</Text>}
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

            {v === 'schedule' && (
              <Schedule key={visit} rows={rows} lang={lang} today={today} isActive={view === 'schedule'} eventsOn={onDay} startDay={nextDay ?? today} empty={notLoaded || <Text color="secondary">{t.nothing}</Text>} onOpen={openEvent} />
            )}

            {v === 'about' && (
              <VStack gap={4}>
                <VStack gap={3} className="glass note">
                  <Text textWrap="pretty">{t.aboutP1}</Text>
                  <Text textWrap="pretty">{t.aboutP2}</Text>
                  <Text color="secondary" textWrap="pretty">{t.aboutP3}</Text>
                </VStack>
                <Button variant="primary" size="lg" width="100%" className="cta" label={t.aboutSite} href="https://chaitanya.academy" target="_blank" rel="noopener" icon={<Icon icon={GlobeAltIcon} />} />
                <Button variant="secondary" size="lg" width="100%" className="cta" label={t.aboutYoutube} href="https://www.youtube.com/c/ChaitanyaAcademy" target="_blank" rel="noopener" icon={<Icon icon={PlayCircleIcon} />} />
              </VStack>
            )}

            {v === 'contacts' && (
              <VStack gap={5}>
                <VStack gap={3} className="glass note">
                  <Text textWrap="pretty">{t.contactsAsk}</Text>
                  <Text weight="medium" size="lg">{t.person}</Text>
                  <Button variant="primary" size="lg" className="cta" width="100%" label="WhatsApp" href={WHATSAPP_PERSON_URL} target="_blank" rel="noopener" icon={<Icon icon={WhatsAppIcon} />} />
                  <Button variant="secondary" size="lg" width="100%" label="Telegram" className="cta" href={TELEGRAM_URL} target="_blank" rel="noopener" icon={<Icon icon={PaperAirplaneIcon} />} />
                </VStack>
                <VStack gap={3} className="glass note">
                  <Text color="secondary" textWrap="pretty">{t.contactsLead}</Text>
                  <Button variant="secondary" size="lg" className="cta" width="100%" label={t.group} href={WHATSAPP_URL} target="_blank" rel="noopener" icon={<Icon icon={WhatsAppIcon} />} />
                </VStack>
              </VStack>
            )}
          </VStack>
        </VStack>
      ))}

      <BottomSheet isOpen={!!open} onOpenChange={o => !o && closeEvent()} label={open ? name(open.e, lang) : t.schedule} height="hug" padding={5}>
        {open && (
          <VStack gap={4} paddingBlockEnd={4}>
            <Heading level={2}>{name(open.e, lang)}</Heading>
            <VStack gap={2}>
              <HStack gap={2} align={open.e.sessions ? 'start' : 'center'} className="when">
                <Icon icon={ClockIcon} size="sm" color="accent" />
                <Text hasTabularNumbers>
                  {open.date && open.e.type === 'One-time'
                    ? `${weekdayName(open.date, lang)}, ${dmy(open.date)} · ${time(open.e, lang)}`
                    : open.e.sessions ? <b className="often">{repeatText(open.e, lang)}</b> : scheduleText(open.e, lang)}
                  {open.e.sessions && <Sessions of={open.e} lang={lang} />}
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
            <VStack gap={2}>
              {open.e.maps && <Button variant="primary" size="lg" className="cta" width="100%" label={t.openMap} href={open.e.maps} target="_blank" rel="noopener" icon={<Icon icon={MapPinIcon} />} />}
              <Button variant={open.e.maps ? 'secondary' : 'primary'} size="lg" className="cta" width="100%" label={t.ask} href={askUrl(open.e, lang)} target="_blank" rel="noopener" icon={<Icon icon={WhatsAppIcon} />} />
            </VStack>
          </VStack>
        )}
      </BottomSheet>

      {/* Phone on its side: shown by app.css only, where the rotation can't be locked */}
      <VStack className="upright" align="center" justify="center" gap={3}>
        <Icon icon={DevicePhoneMobileIcon} size="lg" />
        <Text className="upright-text">{t.upright}</Text>
      </VStack>
    </>
  );
}
