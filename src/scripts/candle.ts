// The light on WICKFALL's stage (components/CandleStage.astro). Position-driven and calm: the
// light eases toward the pointer (or the last touch), and when nothing is steering it, it rests
// on the Wickbearer and drifts a little. Holding the pointer down for a moment trims the wick.
// Nothing runs while the stage is off screen; with reduced motion nothing runs at all.
import { motionAllowed } from './scroll';

const HOME = { x: 0.5, y: 0.29 }; // where the Wickbearer stands in the film (camera follows him)
const TRIM_AFTER = 180; // ms of holding before the wick is trimmed

export function initCandles() {
  for (const stage of document.querySelectorAll<HTMLElement>('[data-candle]')) {
    if (stage.dataset.ready) continue;
    stage.dataset.ready = '1';
    mount(stage);
  }
}

function mount(stage: HTMLElement) {
  let w = 0, h = 0;
  let x = HOME.x, y = HOME.y; // light centre, as fractions of the stage
  let tx = x, ty = y;
  let r = 1, tr = 1; // reach, relative to the full light
  let steering = false; // a pointer is over the stage (or a finger last touched it)
  let held = 0; // when the pointer went down (0 = not down)
  let raf = 0;
  let last = 0;
  let visible = false;

  const size = () => { w = stage.clientWidth; h = stage.clientHeight; };
  new ResizeObserver(size).observe(stage);
  size();

  const paint = (t: number, flicker: boolean) => {
    // a candle breathes: three slow, unrelated waves, never a strobe
    const n = flicker ? Math.sin(t * 0.0021) * 0.5 + Math.sin(t * 0.0057 + 1.3) * 0.3 + Math.sin(t * 0.0131 + 4.1) * 0.2 : 0;
    const reach = Math.max(90, Math.min(w * 0.27, 340)) * r * (1 + n * 0.035);
    stage.style.setProperty('--x', `${(x * w).toFixed(1)}px`);
    stage.style.setProperty('--y', `${(y * h).toFixed(1)}px`);
    stage.style.setProperty('--r', `${reach.toFixed(1)}px`);
    stage.style.setProperty('--g', (0.2 + n * 0.035 + (1 - r) * 0.06).toFixed(3));
    stage.style.setProperty('--px', `${(x * w).toFixed(1)}px`);
    stage.style.setProperty('--py', `${(y * h).toFixed(1)}px`);
  };

  if (!motionAllowed()) {
    // still and wide: the scene is readable without anything moving
    r = 1.45;
    paint(0, false);
    return;
  }

  const frame = (t: number) => {
    raf = 0;
    const dt = Math.min(0.05, last ? (t - last) / 1000 : 0.016);
    last = t;
    if (!steering) {
      // resting on the Wickbearer, drifting a little
      tx = HOME.x + Math.sin(t * 0.00031) * 0.05;
      ty = HOME.y + Math.sin(t * 0.00047 + 0.8) * 0.035;
    }
    const k = 1 - Math.exp(-dt * (steering ? 14 : 3));
    x += (tx - x) * k;
    y += (ty - y) * k;
    tr = held && t - held > TRIM_AFTER ? 0.45 : 1;
    r += (tr - r) * (1 - Math.exp(-dt * 7));
    paint(t, true);
    if (visible && motionAllowed()) raf = requestAnimationFrame(frame);
  };
  const wake = () => { if (!raf && visible) { last = 0; raf = requestAnimationFrame(frame); } };

  let touched = false; // the light was last placed by a finger
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (visible) wake();
    else if (raf) { cancelAnimationFrame(raf); raf = 0; }
    // a finger left the light somewhere, then the stage scrolled away: back to the Wickbearer
    if (!visible && touched) { steering = false; touched = false; }
  }).observe(stage);

  /** Aims the light at the pointer; false if the pointer is not actually over the stage. */
  const aim = (e: PointerEvent) => {
    const b = stage.getBoundingClientRect();
    const fx = (e.clientX - b.left) / b.width;
    const fy = (e.clientY - b.top) / b.height;
    if (fx < 0 || fx > 1 || fy < 0 || fy > 1) return false;
    tx = fx;
    ty = fy;
    return true;
  };
  // a mouse steers once it really moves over the stage (not when the page scrolls under it)
  stage.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'touch' || !aim(e)) return;
    if (!steering) { steering = true; stage.classList.add('is-carried'); wake(); }
  });
  stage.addEventListener('pointerleave', (e) => {
    if (e.pointerType === 'touch') return;
    steering = false;
    held = 0;
    stage.classList.remove('is-carried');
  });
  stage.addEventListener('pointerdown', (e) => {
    // a finger carries the light to where it touches and leaves it there
    if (!aim(e)) return;
    steering = true;
    if (e.pointerType === 'touch') touched = true;
    held = performance.now();
    wake();
  });
  const up = () => { held = 0; };
  stage.addEventListener('pointerup', up);
  stage.addEventListener('pointercancel', up); // (a finger that starts scrolling the page)
}
