// Living ink, off the page's thread: the canvas is handed over once; after that the page only
// reports where the pointer went, and the worker does the fluid's arithmetic and the drawing.
import { createInk, type Ink, type InkEvent, type Look } from './ink-core';

/** The canvas, handed over once; for the gilded look also the picture under the ink, which the worker
 *  fetches and unpacks itself, off the page's thread. */
type Start = { canvas: OffscreenCanvas; w: number; h: number; k?: number; look?: Look; picture?: { src: string; flip: boolean } };
type Message = Start | InkEvent;

// (the project is typed for the page, not for workers: just the few things used here)
const scope = self as unknown as {
  requestAnimationFrame?: (f: (now: number) => void) => number;
  cancelAnimationFrame?: (id: number) => void;
  postMessage(message: 'ready' | 'failed' | 'rest'): void;
  onmessage: ((e: MessageEvent<Message>) => void) | null;
};
const tick = (f: (now: number) => void) => (scope.requestAnimationFrame ? scope.requestAnimationFrame(f) : (setTimeout(() => f(performance.now()), 16) as unknown as number));
const cancel = (id: number) => (scope.cancelAnimationFrame ? scope.cancelAnimationFrame(id) : clearTimeout(id));

let ink: Ink | null = null;

scope.onmessage = async ({ data }) => {
  if ('canvas' in data) {
    data.canvas.width = data.w;
    data.canvas.height = data.h;
    // the graphics card may let go of it at any time: the page then does without
    data.canvas.addEventListener('webglcontextlost', () => { ink = null; scope.postMessage('failed'); });
    const { picture } = data;
    const [made, image] = await Promise.all([
      createInk(data.canvas, tick, cancel, () => scope.postMessage('rest'), data.look).catch(() => null),
      picture ? fetch(picture.src).then((r) => (r.ok ? r.blob() : Promise.reject())).then((b) => createImageBitmap(b)).catch(() => null) : null,
    ]);
    if (!made || (picture && !image)) { scope.postMessage('failed'); return; }
    if (image) made.tell({ gilt: { picture: image, flip: picture!.flip } });
    if (data.k) made.tell({ size: { w: data.w, h: data.h, k: data.k } });
    ink = made;
    scope.postMessage('ready');
  } else {
    ink?.tell(data);
  }
};
