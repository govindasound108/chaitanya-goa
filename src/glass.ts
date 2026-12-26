import './vendor/liquid-glass.js';

type Options = {scale?: number; chroma?: number; border?: number; mapBlur?: number; blur?: number; saturate?: number};
type Glass = {supported: boolean; destroy: () => void};
declare global {
  interface Window { liquidGlass: (el: HTMLElement, opts?: Options) => Glass }
}

// Bends the photo at the rim of the home panes (.claude/skills/liquid-glass). Only Chromium can do this:
// iPhone browsers and Firefox keep the frosted glass of app.css, and so does who asks for less transparency.
export function glassPanes(root: HTMLElement): () => void {
  if (matchMedia('(prefers-reduced-transparency: reduce)').matches) return () => {};
  const panes: Glass[] = [];
  // a pane cut by the edge of the screen has nothing to bend there and shows a dark band: it stays frosted until it is all in view
  const filters = new Map<Element, string>();
  const inView = new IntersectionObserver(entries => {
    for (const e of entries) (e.target as HTMLElement).style.backdropFilter = e.intersectionRatio > 0.99 ? filters.get(e.target)! : '';
  }, {threshold: [0, 0.99, 1]});
  for (const el of root.querySelectorAll<HTMLElement>('.glass')) {
    const g = window.liquidGlass(el, {scale: -90, chroma: 8, border: 0.06, mapBlur: 8, blur: 3, saturate: 1.7});
    // the module's own fallback would override the frosted glass of app.css
    if (!g.supported) { g.destroy(); break; }
    panes.push(g);
    filters.set(el, el.style.backdropFilter);
    inView.observe(el);
  }
  return () => { inView.disconnect(); panes.forEach(g => g.destroy()); };
}
