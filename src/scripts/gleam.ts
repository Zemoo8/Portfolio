// Light on gold leaf (Gleam.astro). When a gilded thing comes on to the screen a light passes over
// it once, from one side to the other; then it hangs still in the room, and the gold catches it as
// the page is read past it. A pointer over the gold carries the light with it.
// The leaves of a folding screen stand turned to either side by turns: one takes the light a little
// before it is reached, its neighbour a little after.
// Each leaf has a small canvas of its own, no larger than the leaf. (Masks in CSS over the whole
// painting looked the same, and cost the graphics card a dozen great layers on every frame.)
import { motionAllowed } from './scroll';

const PASS = 2600; // ms for the light to pass over once
const LEAN = 170; // px a leaf's slant is worth
const APART = 110; // px between what the two sets of squares catch
const RX = 320, RY = 416; // how far the light reaches
const FINE = 0.6; // canvas pixels to a page pixel
const MASKS = ['/art/leaf-a.webp', '/art/leaf-b.webp']; // scripts/art/screen-light.mjs

const sheet = (w: number, h: number) => Object.assign(document.createElement('canvas'), { width: w, height: h });
let glow: HTMLCanvasElement | undefined, spare: HTMLCanvasElement | undefined;
let masks: Promise<HTMLImageElement[]> | undefined;
const fetchMasks = () => (masks ??= Promise.all(MASKS.map(async (src) => { const im = new Image(); im.src = src; await im.decode(); return im; })));

/** The light itself, painted once and laid down at any size. */
function lamp() {
  if (glow) return glow;
  glow = sheet(160, 160);
  const c = glow.getContext('2d')!, g = c.createRadialGradient(80, 80, 0, 80, 80, 80);
  for (const [at, colour] of [[0, '255 253 236 / 1'], [0.34, '255 246 210 / 0.96'], [0.64, '255 230 160 / 0.5'], [1, '255 222 144 / 0']] as const) g.addColorStop(at, `rgb(${colour})`);
  c.fillStyle = g; c.fillRect(0, 0, 160, 160);
  return glow;
}

export function initGleam(region: HTMLElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const leaves = [...region.querySelectorAll<HTMLCanvasElement>('[data-gleam]')].map((el) => ({ el, ctx: el.getContext('2d')!, lean: 0, flipped: false, w: 0, h: 0, dark: true, art: [0, 0, 0, 0] }));
  if (!leaves.length || leaves.some((l) => !l.ctx)) return;
  const light = { x: 0, y: 0 };
  let hand: { x: number; y: number } | null = null, squares: HTMLImageElement[] | undefined;
  let seen = false, begun = Infinity, raf = 0, moved = true;

  /** Lay each canvas over the part of the painting its leaf shows. */
  const measure = () => {
    for (const l of leaves) {
      const paint = l.el.parentElement!, leaf = paint.offsetParent as HTMLElement | null;
      if (!leaf) continue;
      const W = paint.offsetWidth, H = paint.offsetHeight, [ax, ay] = l.el.dataset.at!.split(',').map(Number);
      l.lean = Number(getComputedStyle(l.el).getPropertyValue('--s')) || 0;
      l.flipped = getComputedStyle(paint).scale.startsWith('-1');
      l.w = Math.min(W, leaf.clientWidth); l.h = H;
      const from = l.flipped ? W + paint.offsetLeft - l.w : -paint.offsetLeft;
      const k = Math.max(W / 1200, H / 500); // as background-size: cover
      l.art = [(W - 1200 * k) * ax - from, (H - 500 * k) * ay, 1200 * k, 500 * k];
      l.el.style.cssText = `left:${from}px;width:${l.w}px;height:${l.h}px`;
      const cw = Math.round(l.w * FINE), ch = Math.round(l.h * FINE);
      if (l.el.width !== cw || l.el.height !== ch) { l.el.width = cw; l.el.height = ch; l.dark = true; }
    }
    moved = true; wake();
  };
  const paint = (l: (typeof leaves)[number], x: number, y: number) => {
    const { width: cw, height: ch } = l.el;
    const out = x < -RX - APART || x > l.w + RX + APART || y < -RY || y > l.h + RY;
    if (out && l.dark) return;
    l.ctx.clearRect(0, 0, cw, ch);
    l.dark = out;
    if (out) return;
    spare ??= sheet(1, 1);
    if (spare.width < cw || spare.height < ch) { spare.width = Math.max(spare.width, cw); spare.height = Math.max(spare.height, ch); }
    const s = spare.getContext('2d')!;
    squares!.forEach((mask, n) => {
      const at = x + (n ? APART : -APART) * (l.flipped ? -1 : 1);
      s.globalCompositeOperation = 'copy';
      s.drawImage(lamp(), (at - RX) * FINE, (y - RY) * FINE, RX * 2 * FINE, RY * 2 * FINE);
      s.globalCompositeOperation = 'destination-in';
      s.drawImage(mask, l.art[0] * FINE, l.art[1] * FINE, l.art[2] * FINE, l.art[3] * FINE);
      l.ctx.drawImage(spare!, 0, 0, cw, ch, 0, 0, cw, ch);
    });
  };
  const frame = (now: number) => {
    raf = 0;
    if (!seen || !squares || begun === Infinity || !motionAllowed()) return;
    const all = region.getBoundingClientRect(), k = (now - begun) / PASS;
    let still = false;
    if (k < 1) {
      light.x = all.left - 350 + (all.width + 700) * Math.max(0, k);
      light.y = innerHeight * 0.45;
    } else {
      // (at rest it hangs in the middle of the screen, or as near to that as the gold reaches)
      const tx = hand ? hand.x : Math.min(all.right - all.width * 0.4, Math.max(all.left + all.width * 0.4, innerWidth * 0.5)), ty = hand ? hand.y : innerHeight * 0.45;
      light.x += (tx - light.x) * 0.09; light.y += (ty - light.y) * 0.09;
      still = Math.abs(tx - light.x) + Math.abs(ty - light.y) < 1;
    }
    for (const l of leaves) {
      const b = l.el.getBoundingClientRect();
      if (!b.width || b.bottom < 0 || b.top > innerHeight) continue;
      const x = ((light.x + l.lean * LEAN - b.left) / b.width) * l.w;
      paint(l, l.flipped ? l.w - x : x, light.y - b.top);
    }
    if (still && !moved) return;
    moved = false;
    wake();
  };
  const wake = () => { if (!raf && seen) raf = requestAnimationFrame(frame); };

  const start = new IntersectionObserver(async ([e]) => {
    if (!e.isIntersecting || !motionAllowed()) return;
    start.disconnect();
    squares = await fetchMasks().catch(() => undefined);
    if (!squares) return; // the gold stays as it is painted
    begun = performance.now() + 500; // (once it stands open)
    leaves.forEach((l) => l.el.classList.add('is-lit'));
    wake();
  }, { rootMargin: '-25% 0px' });
  start.observe(region);
  new IntersectionObserver(([e]) => { seen = e.isIntersecting; if (seen) measure(); }).observe(region);
  addEventListener('scroll', () => { moved = true; wake(); }, { passive: true });
  addEventListener('resize', () => { if (seen) measure(); });
  document.addEventListener('motionchange', () => { if (seen) measure(); });
  region.addEventListener('pointermove', (e) => { if (e.pointerType !== 'touch') { hand = { x: e.clientX, y: e.clientY }; wake(); } }, { passive: true });
  region.addEventListener('pointerleave', () => { hand = null; wake(); });
}
