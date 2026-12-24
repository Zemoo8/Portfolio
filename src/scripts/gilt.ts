// Gold under the ink — the page opens on a black silk, and under its ink lies a landscape in gold
// (scripts/art/gilt.mjs). The visitor's pointer pushes the ink aside and the gold shows, brightest
// where the hand is, until the ink closes over it again; pressing and holding draws the ink back
// from the whole picture. Once, the first time the moon gate is on the screen, it does so by itself,
// outward from the gate, as when a moon rises over a country, and closes again.
// The fluid is the one of the living ink (ink.ts), in a worker of its own and with its second look
// (ink-core.ts, 'gilt'); its canvas lies in the silk, under the words, so they are never covered.
// Without it (no WebGL in a worker, reduced motion, the motion switch off) the silk keeps what it
// always has: a faint trace of the same picture along its foot (.trace, global.css).
import { motionAllowed } from './scroll';
import type { InkEvent } from './ink-core';

const INSET = 9; // the picture lies inside the gold hairline of the mounting
const TALL = 1540 / 2000; // the picture's height over its width
const ACROSS = 0.474; // on a silk too narrow for all of it: which part is seen (as in global.css, .trace)
const HOLD_AFTER = 170; // ms a press must last to count as holding
const STAY = 3600; // ms the picture stays open when the button is only clicked
const MOONRISE = 2600; // ms for the opening to reach the edges of the silk
const MOONLIGHT = 4300; // ms until the ink begins to come back

/** Resolves when the silk is alive, or as soon as it is clear that it will not be. */
export function initGilt(canvas: HTMLCanvasElement): Promise<void> {
  if (!('transferControlToOffscreen' in canvas) || !('Worker' in window)) return Promise.resolve();
  // a small machine, or a visitor who asked to be spared data: the trace is enough
  const { deviceMemory = 8, connection } = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  if (deviceMemory < 3 || (navigator.hardwareConcurrency || 8) < 4 || connection?.saveData) return Promise.resolve();
  // motion switched off: nothing is set up until it is switched on again
  if (!motionAllowed()) {
    document.addEventListener('motionchange', () => { void initGilt(canvas); }, { once: true });
    return Promise.resolve();
  }
  const html = document.documentElement;
  const silk = canvas.parentElement!;
  const hero = canvas.closest<HTMLElement>('.hero')!;
  const button = hero.querySelector<HTMLButtonElement>('[data-gilt-part]');
  const gate = hero.querySelector<HTMLElement>('.gate__window');
  // what is written on the silk, block by block: the gold is quieter behind it
  const words = ['.hero__text > *', '.gate__hint-text', '.gate__caption > *', '.hero__part'].map((s) => [...hero.querySelectorAll<HTMLElement>(s)]);
  const rtl = document.dir === 'rtl';

  let worker: Worker;
  try {
    worker = new Worker(new URL('./ink.worker.ts', import.meta.url), { type: 'module' });
  } catch { return Promise.resolve(); }
  const tell = (e: InkEvent) => worker.postMessage(e);

  // ---- where the silk lies, in page coordinates; and what stands on it ---------------------------
  const box = { x: 0, y: 0, w: 1, h: 1 };
  const measure = () => {
    const r = silk.getBoundingClientRect();
    box.x = r.left + scrollX + INSET; box.y = r.top + scrollY + INSET;
    box.w = Math.max(2, r.width - INSET * 2); box.h = Math.max(2, r.height - INSET * 2);
    const k = Math.min(devicePixelRatio || 1, 1.5);
    return { w: Math.round(box.w * k), h: Math.round(box.h * k), k };
  };
  const x = (px: number) => (px + scrollX - box.x) / box.w;
  const y = (py: number) => 1 - (py + scrollY - box.y) / box.h;
  let moon: [number, number, number] = [0.75, 0.55, 0.3];
  const place = () => {
    const g = gate?.getBoundingClientRect(), wide = Math.max(1, box.h / box.w / TALL);
    if (g) moon = [x(g.left + g.width / 2), y(g.top + g.height / 2), g.height / 2 / box.h];
    tell({ place: {
      moon,
      quiet: words.flatMap((block) => {
        const r = block.map((el) => el.getBoundingClientRect()).filter((t) => t.width);
        return r.length ? [x(Math.min(...r.map((t) => t.left))), y(Math.max(...r.map((t) => t.bottom))), x(Math.max(...r.map((t) => t.right))), y(Math.min(...r.map((t) => t.top)))] : [];
      }),
      wide,
      focus: (0.5 + ACROSS * (wide - 1)) / wide,
    } });
  };

  let ready = false, inView = true, allowed = true;
  const live = () => ready && allowed && inView && !document.hidden;
  const show = () => { if (canvas.hidden) canvas.hidden = false; };

  const off = canvas.transferControlToOffscreen();
  worker.postMessage({ canvas: off, look: 'gilt', picture: { src: new URL(canvas.dataset.picture!, location.href).href, flip: rtl }, ...measure() }, [off]);

  return new Promise((resolve) => {
    const gone = () => {
      ready = false; canvas.hidden = true;
      html.classList.remove('has-gilt');
      if (button) button.hidden = true;
      worker.terminate(); resizer.disconnect(); watcher.disconnect(); moonrise.disconnect();
      resolve();
    };
    worker.onerror = gone;
    worker.onmessage = ({ data }: MessageEvent<'ready' | 'failed' | 'rest'>) => {
      if (data === 'rest') canvas.hidden = true; // the ink has closed: no layer to draw
      if (data === 'failed') gone();
      if (data !== 'ready') return;
      ready = true;
      html.classList.add('has-gilt'); // (the page's own ink leaves this silk alone: ink.ts)
      if (button) button.hidden = false;
      tell({ size: measure() }); place();
      sync();
      moonrise.observe(gate ?? silk);
      resolve();
    };

    // the moon rises when there is someone to see it: at once on a wide screen, where the gate stands
    // beside the name; on a phone, when the visitor has come down to it
    const moonrise = new IntersectionObserver(([e]) => {
      if (!e.isIntersecting || !live()) return;
      moonrise.disconnect();
      place();
      open({ x: moon[0], y: moon[1], ms: MOONRISE });
      clearTimeout(pressing); pressing = window.setTimeout(letGo, MOONLIGHT);
    }, { threshold: 0.6 });

    // the silk changes size with the window and with the words on it
    let settling = 0;
    const resizer = new ResizeObserver(() => { clearTimeout(settling); settling = window.setTimeout(() => { if (ready) { tell({ size: measure() }); place(); } }, 160); });
    resizer.observe(silk);
    const sync = () => {
      const was = allowed;
      allowed = motionAllowed();
      if (!ready) return;
      tell({ run: live() });
      if (!live()) { letGo(); canvas.hidden = true; }
      if (was !== allowed) { html.classList.toggle('has-gilt', allowed); if (button) button.hidden = !allowed; }
    };
    const watcher = new IntersectionObserver(([e]) => { inView = e.isIntersecting; sync(); });
    watcher.observe(silk);
    document.addEventListener('visibilitychange', sync);
    document.addEventListener('motionchange', sync);

    // ---- the hand: one report per frame, however many events arrive -------------------------------
    let px = 0, py = 0, lastX = 0, lastY = 0, lastT = 0, seen = false, queued = false;
    const flush = () => {
      queued = false;
      if (!live() || (px === lastX && py === lastY)) return;
      const now = performance.now(), dt = Math.min(0.1, (now - lastT) / 1000);
      show();
      tell({ move: { x: px, y: py, dx: px - lastX, dy: py - lastY, dt } });
      lastX = px; lastY = py; lastT = now;
    };
    /** Events from the film's dialog pass through the hero too, but they are not on the silk. */
    const onSilk = (e: Event) => !(e.target as Element).closest('dialog');
    hero.addEventListener('pointermove', (e) => {
      if (!onSilk(e)) return;
      px = x(e.clientX); py = y(e.clientY);
      // the hand is laid down where it first appears: no stroke flies in from elsewhere
      if (!seen || performance.now() - lastT > 400) { seen = true; lastX = px; lastY = py; lastT = performance.now(); return; }
      if (!queued) { queued = true; requestAnimationFrame(flush); }
    }, { passive: true });
    hero.addEventListener('pointerleave', () => { seen = false; });

    // ---- press and hold: the ink draws back from everything -----------------------------------------
    let pressing = 0, held = false;
    const open = (at: { x: number; y: number; ms?: number }) => { if (!live()) return; held = true; show(); tell({ hold: at }); };
    const letGo = () => { clearTimeout(pressing); if (held) { held = false; tell({ hold: null }); } };
    hero.addEventListener('pointerdown', (e) => {
      // words can still be selected, and whatever can be pressed keeps its own press
      if (e.button !== 0 || !live() || !onSilk(e) || (e.target as Element).closest('a, button, p, h1')) return;
      const at = { x: x(e.clientX), y: y(e.clientY) };
      show(); tell({ splash: at });
      clearTimeout(pressing);
      pressing = window.setTimeout(() => open(at), HOLD_AFTER);
    });
    hero.addEventListener('selectstart', (e) => { if (held && !button?.contains(e.target as Node)) e.preventDefault(); });
    // (a press that ends anywhere ends the hold; one that never began one changes nothing)
    let down = false;
    hero.addEventListener('pointerdown', () => { down = true; }, true);
    const up = (e: PointerEvent) => { if (down && !button?.contains(e.target as Node)) letGo(); down = false; };
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    addEventListener('blur', letGo);

    // the same from the button: as long as it is held, or for a few seconds after a click or a key
    if (button) {
      let since = 0;
      const from = () => { const r = button.getBoundingClientRect(); return { x: x(r.left + r.width / 2), y: y(r.top) }; };
      const part = () => { clearTimeout(pressing); since = performance.now(); open(from()); };
      const later = () => { clearTimeout(pressing); pressing = window.setTimeout(letGo, Math.max(0, STAY - (performance.now() - since))); };
      button.addEventListener('pointerdown', (e) => { if (e.button === 0) part(); });
      button.addEventListener('pointerup', later);
      button.addEventListener('pointerleave', () => { if (held) later(); });
      button.addEventListener('click', (e) => { if (e.detail === 0) { part(); later(); } }); // (a key, or a screen reader)
      button.addEventListener('contextmenu', (e) => { if (held) e.preventDefault(); }); // a long touch is a hold, not a menu
    }
  });
}
