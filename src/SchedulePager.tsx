import {useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';

type Props = {label: string; panes: {key: string; label: string; content: ReactNode}[]};

const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

// Views side by side on a track that follows the finger, so the next view is already there while it comes in.
// The track is moved by hand and not by a CSS scroll-snap row: Safari leaves such a row stuck between two views.
// During a swipe only the track's transform changes; nothing is drawn or measured again until it is over.
export default function SchedulePager({label, panes}: Props) {
  const [index, setIndex] = useState(0);
  const box = useRef<HTMLElement>(null);
  const track = useRef<HTMLElement>(null);
  const at = useRef(0);          // the view shown, or the one the track is going to
  const moving = useRef(false);
  const timer = useRef(0);
  const last = panes.length - 1;

  // At rest the box is as tall as its view, so that a short view has no empty space to scroll through. It is never cut
  // above the bottom of the screen: that would make the page jump up.
  const fit = useCallback(() => {
    const el = box.current, page = el?.closest<HTMLElement>('.screen');
    if (!el || !page || !track.current || moving.current) return;
    const view = track.current.children[at.current] as HTMLElement;
    const seen = page.scrollTop > 0 ? page.getBoundingClientRect().bottom - el.getBoundingClientRect().top : 0;
    el.style.height = `${Math.ceil(Math.max(view.offsetHeight, seen))}px`;
  }, []);

  // Room for the tallest view while two of them are in sight
  const begin = useCallback(() => {
    clearTimeout(timer.current);
    if (moving.current || !box.current || !track.current) return;
    moving.current = true;
    const tallest = Math.max(box.current.offsetHeight, ...Array.from(track.current.children, v => (v as HTMLElement).offsetHeight));
    box.current.style.height = `${tallest}px`;
  }, []);

  const goTo = useCallback((i: number, ms: number) => {
    const tr = track.current; if (!tr) return;
    begin();
    at.current = i;
    const time = calm() ? 0 : ms;
    tr.style.transition = time ? `transform ${time}ms cubic-bezier(0.22, 0.8, 0.3, 1)` : 'none';
    tr.style.transform = `translate3d(${-100 * i}%, 0, 0)`;
    setIndex(i);
    timer.current = window.setTimeout(() => { moving.current = false; tr.style.transition = 'none'; fit(); }, time + 40);
  }, [begin, fit]);

  useLayoutEffect(fit, [fit]);
  useEffect(() => {
    const tr = track.current;
    if (!tr) return;
    const watch = new ResizeObserver(fit);
    for (const view of tr.children) watch.observe(view);
    return () => { watch.disconnect(); clearTimeout(timer.current); };
  }, [fit]);

  // Native listeners: React's touchmove is passive, and once the swipe is sideways the page must not scroll with it
  useEffect(() => {
    const el = box.current, tr = track.current;
    if (!el || !tr) return;
    let g: {x: number; y: number; from: number; width: number; on: boolean; dx: number; trail: {x: number; t: number}[]} | null = null;
    const start = (e: TouchEvent) => {
      g = null;
      // the row of days scrolls by itself
      if (e.touches.length > 1 || (e.target as Element).closest('.strip')) return;
      const p = e.touches[0];
      // a new touch while the track is still travelling takes it from where it is
      const from = tr.getBoundingClientRect().left - el.getBoundingClientRect().left;
      g = {x: p.clientX, y: p.clientY, from, width: el.clientWidth, on: false, dx: 0, trail: [{x: p.clientX, t: e.timeStamp}]};
    };
    const move = (e: TouchEvent) => {
      if (!g) return;
      const p = e.touches[0], dx = p.clientX - g.x, dy = p.clientY - g.y;
      if (!g.on) {
        if (Math.abs(dy) > 10 && Math.abs(dy) >= Math.abs(dx)) { g = null; return; }
        if (Math.abs(dx) < 8 || Math.abs(dx) < 1.2 * Math.abs(dy)) return;
        // on the first view a swipe to the right belongs to the screen, which goes back to the menu
        if (at.current === 0 && dx > 0 && !moving.current) { g = null; return; }
        g.on = true;
        g.x = p.clientX; // starts from here, without a step
        begin();
        tr.style.transition = 'none';
      }
      e.stopPropagation();
      if (e.cancelable) e.preventDefault();
      g.trail.push({x: p.clientX, t: e.timeStamp});
      if (g.trail.length > 6) g.trail.shift();
      let x = g.from + p.clientX - g.x;
      const end = -last * g.width;
      if (x > 0) x *= 0.25; else if (x < end) x = end + (x - end) * 0.25; // only gives a little beyond the ends
      g.dx = x;
      tr.style.transform = `translate3d(${x}px, 0, 0)`;
    };
    const finish = (e: TouchEvent) => {
      const s = g; g = null;
      if (!s?.on) return;
      e.stopPropagation();
      const now = s.trail[s.trail.length - 1], before = s.trail.find(q => now.t - q.t < 100) ?? now;
      // a finger that stopped before lifting has no speed
      const speed = now.t > before.t && e.timeStamp - now.t < 80 ? (now.x - before.x) / (now.t - before.t) : 0; // px per ms
      const place = -s.dx / s.width;
      const near = e.type === 'touchcancel' || Math.abs(speed) < 0.25 ? Math.round(place) : speed < 0 ? Math.ceil(place) : Math.floor(place);
      const to = Math.min(last, Math.max(0, near));
      const left = Math.abs(place - to) * s.width;
      goTo(to, Math.min(420, Math.max(240, left / Math.max(Math.abs(speed), 0.7))));
    };
    el.addEventListener('touchstart', start, {passive: true});
    el.addEventListener('touchmove', move, {passive: false});
    el.addEventListener('touchend', finish);
    el.addEventListener('touchcancel', finish);
    return () => {
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', finish);
      el.removeEventListener('touchcancel', finish);
    };
  }, [begin, goTo, last]);

  return (
    <>
      <section className="modes" onTouchStart={e => e.stopPropagation()}>
        <SegmentedControl value={panes[index].key} onChange={key => goTo(panes.findIndex(p => p.key === key), 380)} label={label} layout="fill" size="lg">
          {panes.map(p => <SegmentedControlItem key={p.key} value={p.key} label={p.label} />)}
        </SegmentedControl>
      </section>
      {/* past the first view, the screen's own "swipe back to the menu" stays out of the way */}
      <section ref={box} className="views" onTouchStart={e => { if (index > 0 || moving.current) e.stopPropagation(); }}>
        <section ref={track} className="views-track">
          {panes.map((p, i) => <VStack key={p.key} gap={5} className="view" data-mode={p.key} inert={i !== index}>{p.content}</VStack>)}
        </section>
      </section>
    </>
  );
}
