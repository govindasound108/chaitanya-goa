import {useCallback, useEffect, useLayoutEffect, useRef, useState, type ReactNode} from 'react';
import {VStack} from '@astryxdesign/core/VStack';
import {SegmentedControl, SegmentedControlItem} from '@astryxdesign/core/SegmentedControl';

type Props = {label: string; panes: {key: string; label: string; content: ReactNode}[]};

// Views side by side in a row that the phone itself scrolls sideways, one view at a time (CSS scroll snap): the next
// view comes in under the finger. It holds its own state, so changing view doesn't draw the views again.
export default function SchedulePager({label, panes}: Props) {
  const [shown, setShown] = useState(0);     // the segment that is lit: changes halfway through a swipe
  const [settled, setSettled] = useState(0); // the view at rest: the others can't be tapped or focused
  const row = useRef<HTMLElement>(null);
  const target = useRef<number | null>(null); // where a tap on the control is going
  const moving = useRef(false);
  const timer = useRef(0);

  const indexNow = (el: HTMLElement) => Math.round(el.scrollLeft / Math.max(1, el.clientWidth));

  // At rest the row is as tall as its view, so that a short view has no empty space to scroll through. It is never cut
  // above the bottom of the screen: that would make the page jump up.
  const fit = useCallback(() => {
    const el = row.current, page = el?.closest<HTMLElement>('.screen');
    if (!el || !page || moving.current) return;
    const view = el.children[indexNow(el)] as HTMLElement;
    const seen = page.scrollTop > 0 ? page.getBoundingClientRect().bottom - el.getBoundingClientRect().top : 0;
    el.style.height = `${Math.ceil(Math.max(view.offsetHeight, seen))}px`;
  }, []);
  useLayoutEffect(fit, [fit, settled]);
  useEffect(() => {
    const el = row.current;
    if (!el) return;
    const watch = new ResizeObserver(fit);
    for (const view of el.children) watch.observe(view);
    return () => { watch.disconnect(); clearTimeout(timer.current); };
  }, [fit]);

  const onScroll = (e: React.UIEvent<HTMLElement>) => {
    const el = e.currentTarget;
    if (e.target !== el) return; // the row of days scrolls too
    if (!moving.current) { moving.current = true; el.style.height = ''; }
    if (target.current === null) setShown(indexNow(el));
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => {
      // a finger resting halfway is not the end of the swipe
      if (Math.abs(el.scrollLeft - indexNow(el) * el.clientWidth) > 2) return;
      moving.current = false; target.current = null;
      setShown(indexNow(el)); setSettled(indexNow(el)); fit();
    }, 120);
  };

  const pick = (key: string) => {
    const el = row.current, i = panes.findIndex(p => p.key === key);
    if (!el || i < 0) return;
    target.current = i;
    setShown(i);
    const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
    el.scrollTo({left: i * el.clientWidth, behavior: calm ? 'auto' : 'smooth'});
  };

  return (
    <>
      <section className="modes" onTouchStart={e => e.stopPropagation()}>
        <SegmentedControl value={panes[shown].key} onChange={pick} label={label} layout="fill" size="lg">
          {panes.map(p => <SegmentedControlItem key={p.key} value={p.key} label={p.label} />)}
        </SegmentedControl>
      </section>
      <section
        ref={row} className={settled === 0 ? 'views first' : 'views'} onScroll={onScroll}
        // only on the first view does a swipe to the right belong to the screen, which goes back to the menu
        onTouchStart={e => { target.current = null; if (e.currentTarget.scrollLeft > 1) e.stopPropagation(); }}
      >
        {panes.map((p, i) => <VStack key={p.key} gap={5} className="view" data-mode={p.key} inert={i !== settled}>{p.content}</VStack>)}
      </section>
    </>
  );
}
