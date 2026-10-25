// Starts ECHO in its stage (components/ArcadeStage.astro) and looks after it while it runs:
// the game page is framed only after the click, gets the keyboard, pauses itself when the stage
// leaves the screen (it is told to; see public/play/echo/index.html) and is removed entirely on
// Stop, which frees its memory. Full screen uses the browser's own when it can put an element
// there, and otherwise lets the screen cover the page.
type Msg = { echo?: string; value?: number; back?: boolean };
const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select, textarea, iframe, [tabindex]:not([tabindex="-1"])';

export function initArcades() {
  for (const root of document.querySelectorAll<HTMLElement>('[data-arcade]')) {
    if (root.dataset.ready) continue;
    root.dataset.ready = '1';
    mount(root);
  }
}

function mount(root: HTMLElement) {
  const screen = root.querySelector<HTMLElement>('[data-arcade-screen]')!;
  const call = root.querySelector<HTMLElement>('[data-arcade-call]')!;
  const start = root.querySelector<HTMLButtonElement>('[data-arcade-start]')!;
  const bar = root.querySelector<HTMLElement>('[data-arcade-bar]')!;
  const failed = root.querySelector<HTMLElement>('[data-arcade-failed]')!;
  const full = root.querySelector<HTMLButtonElement>('[data-arcade-full]')!;
  const stop = root.querySelector<HTMLButtonElement>('[data-arcade-stop]')!;
  const exit = root.querySelector<HTMLButtonElement>('[data-arcade-exit]')!;
  const tpl = root.querySelector<HTMLTemplateElement>('[data-arcade-frame]')!;
  let frame: HTMLIFrameElement | null = null;
  let paused = false;

  const tell = (echo: 'pause' | 'resume') => frame?.contentWindow?.postMessage({ echo }, location.origin);
  const canNativeFull = () => !!screen.requestFullscreen && document.fullscreenEnabled;
  const phone = () => matchMedia('(max-width: 760px), (pointer: coarse)').matches;

  const enterFull = () => {
    if (canNativeFull()) {
      screen.requestFullscreen().then(() => {
        // (a phone held upright turns the game sideways where the browser allows it)
        (window.screen.orientation as ScreenOrientation & { lock?: (o: string) => Promise<void> }).lock?.('landscape').catch(() => {});
      }).catch(() => root.classList.add('is-full'));
    } else root.classList.add('is-full');
    frame?.focus();
  };
  const leaveFull = () => {
    if (document.fullscreenElement === screen) document.exitFullscreen().catch(() => {});
    root.classList.remove('is-full');
  };

  const onMessage = (e: MessageEvent<Msg>) => {
    if (!frame || e.source !== frame.contentWindow || e.origin !== location.origin) return;
    if (e.data?.echo === 'ready') frame.focus();
    if (e.data?.echo === 'error') failed.hidden = false;
    if (e.data?.echo === 'tab') {
      // on to the next (or previous) control of the page — or, full screen, of the screen itself
      const scope: ParentNode = document.fullscreenElement === screen || root.classList.contains('is-full') ? screen : document;
      const list = [...scope.querySelectorAll<HTMLElement>(FOCUSABLE)].filter((el) => !el.closest('[inert]') && el.checkVisibility());
      list[list.indexOf(frame) + (e.data.back ? -1 : 1)]?.focus();
    }
  };

  // the game pauses whenever most of the stage is out of view, and carries on when it is back
  const io = new IntersectionObserver(([e]) => {
    if (!frame) return;
    const away = e.intersectionRatio < 0.35 && !document.fullscreenElement && !root.classList.contains('is-full');
    if (away !== paused) { paused = away; tell(away ? 'pause' : 'resume'); }
  }, { threshold: [0, 0.35, 0.6] });

  start.addEventListener('click', () => {
    if (frame) return;
    frame = (tpl.content.firstElementChild as HTMLIFrameElement).cloneNode(true) as HTMLIFrameElement;
    frame.src = root.dataset.src!;
    screen.append(frame);
    root.classList.add('is-on');
    call.inert = true;
    bar.hidden = false;
    failed.hidden = true;
    paused = false;
    addEventListener('message', onMessage);
    io.observe(root);
    // on a phone the game is only playable full screen; this click is the gesture that allows it
    if (phone()) enterFull();
    frame.focus();
  });

  stop.addEventListener('click', () => {
    leaveFull();
    frame?.remove();
    frame = null;
    io.unobserve(root);
    removeEventListener('message', onMessage);
    root.classList.remove('is-on');
    call.inert = false;
    bar.hidden = true;
    start.focus();
  });

  full.addEventListener('click', enterFull);
  exit.addEventListener('click', leaveFull);
  // back from full screen, the keys go to the game again
  let native = false;
  document.addEventListener('fullscreenchange', () => {
    const now = document.fullscreenElement === screen;
    if (native && !now) frame?.focus({ preventScroll: true });
    native = now;
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape' && root.classList.contains('is-full')) leaveFull(); });
}
