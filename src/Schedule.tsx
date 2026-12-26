import {useEffect, useRef, useState} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {HStack} from '@astryxdesign/core/HStack';
import {Heading} from '@astryxdesign/core/Heading';
import {Text} from '@astryxdesign/core/Text';
import {Icon} from '@astryxdesign/core/Icon';
import {List, ListItem} from '@astryxdesign/core/List';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';
import {ChevronLeftIcon, ChevronRightIcon} from '@heroicons/react/24/outline';
import type {EventRow} from './data';
import {addDays, clock, dailyStarted, dmy, eventsOn as allOn, isEveryDay, name, repeatText, weekdayName, weekdays} from './events';
import {T, type Lang} from './i18n';

type Mode = 'day' | 'week' | 'month';
const MODES: Mode[] = ['day', 'week', 'month'];
// eventsOn = the meetings of a day, without today's finished ones; startDay = the day of the next meeting
type Props = {rows: EventRow[]; eventsOn: (d: Date) => EventRow[]; startDay: Date; empty: React.ReactNode; lang: Lang; today: Date; isActive: boolean; onOpen: (e: EventRow, date?: Date) => void};

const STRIP_DAYS = 28; // how far the row of days scrolls
const MONTHS_AHEAD = 11;
const same = (a: Date, b: Date) => a.getTime() === b.getTime();
const keyOf = (e: EventRow) => e.nameEn + e.type + e.start + e.lang;
// a finger moving on the row of days or on the Day/Week/Month control is not the "swipe back" gesture of the screen
const ownTouch = {onTouchStart: (e: React.TouchEvent) => e.stopPropagation()};

export default function Schedule({rows, eventsOn, startDay, empty, lang, today, isActive, onOpen}: Props) {
  const t = T[lang];
  const [{mode, enter}, setShown] = useState<{mode: Mode; enter?: 'from-left' | 'from-right'}>({mode: 'day'});
  const setMode = (m: Mode) => {
    if (m !== mode) setShown({mode: m, enter: MODES.indexOf(m) > MODES.indexOf(mode) ? 'from-right' : 'from-left'});
  };
  const [picked, setPicked] = useState<Date | null>(null);
  const [weekNo, setWeekNo] = useState(0);
  // the phone may stay open past midnight
  const day = !picked ? startDay : picked < today ? today : picked;

  const locale = lang === 'ru' ? 'ru-RU' : 'en-GB';
  const extras = (d: Date) => eventsOn(d).filter(e => !isEveryDay(e));
  // today may have had meetings that are over by now
  const noneOn = (d: Date) => (same(d, today) && allOn(rows, d, true).length ? t.noMoreToday : t.noMeetings);
  const dayLabel = (d: Date) => `${weekdayName(d, lang)}, ${dmy(d)}`;

  const stripRef = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = stripRef.current, on = el?.querySelector<HTMLElement>('[aria-pressed="true"]');
    if (el && on) el.scrollLeft = on.offsetLeft - (el.clientWidth - on.offsetWidth) / 2;
  }, [mode, isActive, startDay.getTime()]);

  // Swipe left for the next view, right for the previous one; the view follows the finger.
  // On Day a swipe to the right is left to the screen, which goes back to the menu.
  const swipe = useRef<{x: number; y: number; on: boolean; dx: number} | null>(null);
  const settle = (el: HTMLElement) => { swipe.current = null; el.style.transition = ''; el.style.transform = ''; };
  const swipeProps = {
    onTouchStart: (e: React.TouchEvent<HTMLElement>) => {
      if (mode !== 'day') e.stopPropagation();
      const p = e.touches[0];
      swipe.current = e.touches.length > 1 ? null : {x: p.clientX, y: p.clientY, on: false, dx: 0};
    },
    onTouchMove: (e: React.TouchEvent<HTMLElement>) => {
      const s = swipe.current; if (!s) return;
      const p = e.touches[0], dx = p.clientX - s.x, dy = p.clientY - s.y;
      if (!s.on) {
        if ((Math.abs(dy) > 12 && Math.abs(dy) > Math.abs(dx)) || (mode === 'day' && dx > 12)) { swipe.current = null; return; }
        if (Math.abs(dx) > 12 && Math.abs(dx) > 1.5 * Math.abs(dy)) s.on = true; else return;
      }
      // nothing beyond Month, nor to the right of Day: the view only gives a little
      s.dx = mode === 'day' ? Math.min(0, dx) : mode === 'month' && dx < 0 ? dx * 0.2 : dx;
      e.currentTarget.style.transition = 'none';
      e.currentTarget.style.transform = `translateX(${s.dx}px)`;
    },
    onTouchEnd: (e: React.TouchEvent<HTMLElement>) => {
      const dx = swipe.current?.on ? swipe.current.dx : 0;
      settle(e.currentTarget);
      const to = Math.abs(dx) > 60 ? MODES[MODES.indexOf(mode) + (dx < 0 ? 1 : -1)] : undefined;
      if (to) setMode(to);
    },
    onTouchCancel: (e: React.TouchEvent<HTMLElement>) => settle(e.currentTarget),
  };

  const pager = (label: string, prev: (() => void) | null, next: (() => void) | null) => (
    <HStack justify="between" align="center" className="pager">
      <button type="button" aria-label={t.previous} disabled={!prev} onClick={prev ?? undefined}><Icon icon={ChevronLeftIcon} size="md" /></button>
      <Heading level={2} aria-live="polite">{label}</Heading>
      <button type="button" aria-label={t.next} disabled={!next} onClick={next ?? undefined}><Icon icon={ChevronRightIcon} size="md" /></button>
    </HStack>
  );

  // the programme held every day stands out in its own colour, above the others
  const dayList = () => {
    const items = eventsOn(day);
    const isToday = same(day, today);
    return (
      <VStack gap={2}>
        <HStack gap={2} align="center" className="group-label">
          <Heading level={2}>{isToday ? t.today : weekdayName(day, lang)}</Heading>
          <Text type="supporting" color="secondary" hasTabularNumbers>{isToday ? dayLabel(day) : dmy(day)}</Text>
        </HStack>
        {items.length === 0 ? <Text color="secondary" className="group-label">{noneOn(day)}</Text> : (
          [items.filter(isEveryDay), items.filter(e => !isEveryDay(e))].map((group, i) => group.length > 0 && (
          <VStack key={i} className={i === 0 ? 'glass every-day' : 'glass'}>
            <List hasDividers edge="flush">
              {group.map(e => (
                <ListItem
                  key={keyOf(e)}
                  label={<Text weight="medium">{name(e, lang)}</Text>}
                  description={
                    <VStack gap={0.5}>
                      {e.place && <Text type="supporting" color="secondary">{e.place}</Text>}
                      {e.type !== 'One-time' && <Text type="supporting" color="secondary">{repeatText(e, lang)}</Text>}
                    </VStack>
                  }
                  startContent={<Text weight="medium" hasTabularNumbers className={lang === 'en' ? 'time ampm' : 'time'}>{clock(e.start, lang)}</Text>}
                  endContent={<Icon icon={ChevronRightIcon} size="sm" color="secondary" />}
                  onClick={() => onOpen(e, day)}
                />
              ))}
            </List>
          </VStack>
          ))
        )}
      </VStack>
    );
  };

  const dayView = () => {
    // a date picked further ahead in the month stays reachable here
    const count = Math.max(STRIP_DAYS, Math.round((day.getTime() - today.getTime()) / 864e5) + 7);
    return (
      <>
        <section className="strip" ref={stripRef} {...ownTouch}>
          {Array.from({length: count}, (_, i) => addDays(today, i)).map((d, i) => (
            <button key={d.getTime()} type="button" className="strip-day" aria-pressed={same(d, day)} aria-label={dayLabel(d)} onClick={() => setPicked(d)}>
              <span>{i === 0 ? t.today : weekdayName(d, lang, 'short')}</span>
              <b>{d.getDate()}</b>
              <i className={extras(d).length ? 'dot' : undefined} />
            </button>
          ))}
        </section>
        {dayList()}
      </>
    );
  };

  const weekLine = (e: EventRow, d?: Date) => (
    <button key={keyOf(e)} type="button" className="week-event" onClick={() => onOpen(e, d)}>
      <b className={lang === 'en' ? 'ampm' : undefined}>{clock(e.start, lang)}</b>
      <span>{name(e, lang)}{e.place && <small>{e.place}</small>}</span>
    </button>
  );

  const weekView = () => {
    const first = addDays(today, weekNo * 7), last = addDays(first, 6);
    const short = (d: Date) => d.toLocaleDateString(locale, {day: 'numeric', month: 'short'});
    const byStart = (a: EventRow, b: EventRow) => a.start.localeCompare(b.start);
    const everyDay = rows.filter(e => isEveryDay(e) && (e.type === 'Weekly' || dailyStarted(e, last))).sort(byStart);
    // days left blank or unreadable in the sheet: no date to show them on, so they are listed below the week
    const noDay = rows.filter(e => e.type === 'Weekly' && weekdays(e.days).length === 0).sort(byStart);
    return (
      <VStack gap={3}>
        {pager(`${short(first)} – ${short(last)}`, weekNo > 0 ? () => setWeekNo(weekNo - 1) : null, weekNo < 51 ? () => setWeekNo(weekNo + 1) : null)}
        {everyDay.length > 0 && (
          <VStack className="glass every-day">
            {everyDay.map(e => (
              <button key={keyOf(e)} type="button" className="week-event" onClick={() => onOpen(e)}>
                <b className={lang === 'en' ? 'ampm' : undefined}>{clock(e.start, lang)}</b>
                <span>{name(e, lang)}{e.place && <small>{e.place}</small>}<small>{repeatText(e, lang)}</small></span>
              </button>
            ))}
          </VStack>
        )}
        <VStack className="glass">
          {Array.from({length: 7}, (_, i) => addDays(first, i)).map(d => {
            const items = extras(d);
            return (
              <HStack key={d.getTime()} className={same(d, today) ? 'week-day now' : 'week-day'} align="center" gap={3}>
                <p className="week-date"><span>{same(d, today) ? t.today : weekdayName(d, lang, 'short')}</span><b>{d.getDate()}</b></p>
                <VStack className="week-events">
                  {items.map(e => weekLine(e, d))}
                  {items.length === 0 && <Text type="supporting" color="secondary">{eventsOn(d).length ? t.onlyDaily : noneOn(d)}</Text>}
                </VStack>
              </HStack>
            );
          })}
        </VStack>
        {noDay.length > 0 && (
          <VStack gap={2}>
            <Heading level={2} className="group-label">{t.otherDays}</Heading>
            <VStack className="glass">{noDay.map(e => weekLine(e))}</VStack>
          </VStack>
        )}
      </VStack>
    );
  };

  const monthView = () => {
    const y = day.getFullYear(), m = day.getMonth();
    const ahead = (y - today.getFullYear()) * 12 + m - today.getMonth();
    const length = new Date(y, m + 1, 0).getDate();
    const blanks = (new Date(y, m, 1).getDay() + 6) % 7; // the week starts on Monday
    const title = new Date(y, m, 1).toLocaleDateString(locale, {month: 'long', year: 'numeric'}).replace(/ г\.$/, '');
    const goTo = (n: number) => { const d = new Date(y, m + n, 1); setPicked(d < today ? today : d); };
    return (
      <>
        <VStack gap={3}>
          {pager(title.charAt(0).toUpperCase() + title.slice(1), ahead > 0 ? () => goTo(-1) : null, ahead < MONTHS_AHEAD ? () => goTo(1) : null)}
          <section className="glass month">
            {[1, 2, 3, 4, 5, 6, 7].map(n => <span key={n} aria-hidden>{weekdayName(new Date(2024, 0, n), lang, 'short')}</span>)}
            {Array.from({length}, (_, i) => new Date(y, m, i + 1)).map((d, i) => (
              <button
                key={d.getTime()} type="button" className={same(d, today) ? 'now' : undefined}
                style={i === 0 ? {gridColumnStart: blanks + 1} : undefined}
                disabled={d < today} aria-pressed={same(d, day)} aria-label={dayLabel(d)} onClick={() => setPicked(d)}
              >
                <b>{i + 1}</b>
                <i className={d >= today && extras(d).length ? 'dot' : undefined} />
              </button>
            ))}
          </section>
        </VStack>
        {dayList()}
      </>
    );
  };

  return (
    <>
      <section className="modes" {...ownTouch}>
        <SegmentedControl value={mode} onChange={v => setMode(v as Mode)} label={t.schedule} layout="fill" size="lg">
          <SegmentedControlItem value="day" label={t.day} />
          <SegmentedControlItem value="week" label={t.week} />
          <SegmentedControlItem value="month" label={t.month} />
        </SegmentedControl>
      </section>
      <section className="schedule-view" {...swipeProps}>
        <VStack key={mode} gap={5} className={enter}>
          {rows.length === 0 ? empty
            : mode === 'day' ? dayView() : mode === 'week' ? weekView() : monthView()}
        </VStack>
      </section>
    </>
  );
}
