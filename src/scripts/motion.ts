// Motion layer. Content is fully visible without JS; this only choreographs its arrival.
//  - [data-reveal]        rises once when entering the viewport (stagger via --i)
//  - [data-lines]         heading lines rise out of the mist (word-level, so Arabic never breaks)
//  - [data-reveal-brush]  ink brush strokes paint themselves
//  - .scroll[data-unroll] parchment panels unroll from the top
//  - [data-parallax=n]    drifts by n% of its height while crossing the viewport (pure CSS,
//                         scroll-driven — see global.css)
// Scrolling itself is the browser's own: no smooth-scroll hijacking, no inertia.
import { initScroll } from './scroll';
import { swept } from './settled';

const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

/**
 * Wrap each rendered line of the given headings in a mask so it can rise into place.
 * Batched: one write pass, one layout read, one write pass — no per-heading reflows.
 * Called again when the page changes width: the lines are measured afresh (a heading that has
 * already risen simply stands there, re-broken).
 */
function splitLines(todo: HTMLElement[]) {
  // 1) write: every word becomes an inline span
  const words = todo.map((el) => {
    const text = el.getAttribute('aria-label') ?? (el.textContent ?? '').trim();
    el.setAttribute('aria-label', text);
    el.textContent = '';
    return text.split(/\s+/).map((w, i, all) => {
      const s = document.createElement('span');
      s.textContent = w + (i < all.length - 1 ? ' ' : '');
      el.appendChild(s);
      return s;
    });
  });
  // 2) read: a single layout for all headings
  const tops = words.map((spans) => spans.map((s) => s.offsetTop));
  // 3) write: group words into line masks
  todo.forEach((el, k) => {
    const lines: string[][] = [];
    let top = -1;
    words[k].forEach((s, i) => {
      if (Math.abs(tops[k][i] - top) > 4) { lines.push([]); top = tops[k][i]; }
      lines.at(-1)!.push(s.textContent!);
    });
    el.textContent = '';
    lines.forEach((l, i) => {
      const mask = document.createElement('span');
      mask.className = 'line-mask';
      mask.setAttribute('aria-hidden', 'true');
      mask.style.setProperty('--i', String(i));
      const inner = document.createElement('span');
      inner.textContent = l.join('');
      mask.appendChild(inner);
      el.appendChild(mask);
    });
  });
}

/** Motion switch in the nav: persists, pauses CSS animations and JS loops. */
function initMotionSwitch() {
  const root = document.documentElement;
  const sync = () =>
    document.querySelectorAll('[data-motion-toggle]').forEach((x) => x.setAttribute('aria-pressed', String(!root.classList.contains('motion-off'))));
  sync();
  document.querySelectorAll<HTMLButtonElement>('[data-motion-toggle]').forEach((b) =>
    b.addEventListener('click', () => {
      root.classList.toggle('motion-off');
      try { localStorage.setItem('motion', root.classList.contains('motion-off') ? 'off' : 'on'); } catch {}
      document.dispatchEvent(new CustomEvent('motionchange'));
      sync();
    }),
  );
}

/** On paper, or saved as a PDF: every chapter as it stands at rest (global.css, "On paper"). */
function initPaper() {
  const root = document.documentElement;
  let still = false;
  addEventListener('beforeprint', () => {
    still = root.classList.contains('motion-off');
    root.classList.add('on-paper', 'motion-off');
    document.querySelectorAll('[data-reveal], [data-lines], [data-reveal-brush], [data-unroll], [data-onload]').forEach((el) => el.classList.add('is-in'));
  });
  // (the screen goes on as it was)
  addEventListener('afterprint', () => { root.classList.remove('on-paper'); if (!still) root.classList.remove('motion-off'); });
}

export function initMotion() {
  initMotionSwitch();
  initPaper();

  document.fonts.ready.then(() =>
    requestAnimationFrame(() => {
      const rise = () => document.querySelectorAll('[data-onload]').forEach((el) => el.classList.add('is-in'));
      // arriving under the brush, the page is uncovered a little after half-way through the sweep:
      // the title rises as the ink leaves it, not unseen beneath it
      if (swept()) setTimeout(rise, 430);
      else rise();
    }),
  );

  // Latin headings rise line by line; Arabic headings fade in whole (no re-measuring of
  // connected script, and no forced reflows on long RTL lines).
  if (!reduced && document.documentElement.lang !== 'ar') {
    const headings = [...document.querySelectorAll<HTMLElement>('[data-lines]')];
    document.fonts.ready.then(() => requestAnimationFrame(() => {
      splitLines(headings);
      let width = innerWidth, wait = 0;
      addEventListener('resize', () => {
        if (innerWidth === width) return; // (a phone's address bar coming and going)
        clearTimeout(wait);
        wait = window.setTimeout(() => { width = innerWidth; splitLines(headings); }, 160);
      });
    }));
  }

  // Clipped elements (unrolling scrolls) have no visible area, so Chrome never reports them as
  // intersecting — observe their unclipped parent and reveal the child instead.
  const proxy = new Map<Element, Element>();
  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        (proxy.get(e.target) ?? e.target).classList.add('is-in');
        io.unobserve(e.target);
      }
    },
    { rootMargin: '0px 0px -10% 0px', threshold: 0.01 },
  );
  const watch = () => {
    document.querySelectorAll('[data-reveal], [data-lines], [data-reveal-brush]').forEach((el) => io.observe(el));
    document.querySelectorAll('[data-unroll]').forEach((el) => {
      const parent = el.parentElement ?? el;
      proxy.set(parent, el);
      io.observe(parent);
    });
  };
  // (arriving under the brush: with the title, as the ink leaves the page)
  if (swept()) setTimeout(watch, 430);
  else watch();

  initScroll();
}
