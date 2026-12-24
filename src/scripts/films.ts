// Viewport-aware playback for every [data-film]: load when near, play while on screen, pause when
// not — or when the tab is hidden, and go on when it is back. With reduced motion, or the site's own
// motion switch off, a film shows its poster and waits for its play button; whatever the visitor
// presses (play or pause) holds from then on.
import { motionAllowed } from './scroll';

export function initFilms(root: ParentNode = document) {
  const films = [...root.querySelectorAll<HTMLElement>('[data-film]')];
  if (!films.length) return;
  const onScreen = new Set<HTMLElement>();
  const asked = new Map<HTMLElement, 'play' | 'pause'>(); // the visitor's own choice, film by film

  const setState = (el: HTMLElement, playing: boolean) => {
    el.classList.toggle('is-playing', playing);
    const btn = el.querySelector<HTMLButtonElement>('[data-film-toggle]');
    if (btn) btn.setAttribute('aria-label', playing ? btn.dataset.pause! : btn.dataset.play!);
  };

  const wanted = (el: HTMLElement) => onScreen.has(el) && !document.hidden && (asked.has(el) ? asked.get(el) === 'play' : motionAllowed());
  const sync = (el: HTMLElement) => {
    const v = el.querySelector('video')!;
    if (wanted(el)) {
      if (v.preload === 'none') v.preload = 'auto';
      v.play().then(() => setState(el, true)).catch(() => setState(el, !v.paused));
    } else {
      v.pause();
      setState(el, false);
    }
  };
  const syncAll = () => films.forEach(sync);

  // Posters are fetched only when a film approaches the viewport.
  const near = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        if (!e.isIntersecting) continue;
        const v = e.target.querySelector('video')!;
        if (v.dataset.poster) v.poster = v.dataset.poster;
        near.unobserve(e.target);
      }
    },
    { rootMargin: '120% 0px' },
  );
  films.forEach((el) => near.observe(el));

  const io = new IntersectionObserver(
    (entries) => {
      for (const e of entries) {
        const el = e.target as HTMLElement;
        if (e.isIntersecting) onScreen.add(el);
        else onScreen.delete(el);
        sync(el);
      }
    },
    { rootMargin: '10% 0px', threshold: 0.25 },
  );

  for (const el of films) {
    io.observe(el);
    el.querySelector('[data-film-toggle]')?.addEventListener('click', () => {
      asked.set(el, el.querySelector('video')!.paused ? 'play' : 'pause');
      onScreen.add(el); // (its button was pressed: it is on screen, however little of it)
      sync(el);
    });
  }

  document.addEventListener('visibilitychange', syncAll);
  document.addEventListener('motionchange', syncAll);
}
