// Things that went wrong once, checked: motion switched off, reduced motion, the orbit, the index,
// dialogs, dragging, copying, the remembered language. Each check opens its own page, a few at a
// time. In two halves, side by side, it takes about half a minute:
//   node scripts/qa/behaviour.mjs [name-filter]      (needs `astro preview` on :4321, or QA_BASE)
//   PART=1/2 node scripts/qa/behaviour.mjs & PART=2/2 node scripts/qa/behaviour.mjs; wait
import { chromium } from 'playwright';
import sharp from 'sharp';
const base = process.env.QA_BASE || 'http://localhost:4321';
const only = process.argv[2];
const b = await chromium.launch({ args: ['--use-angle=d3d11', '--enable-gpu', '--ignore-gpu-blocklist'] });
const DESK = { viewport: { width: 1440, height: 860 } };
const PHONE = { viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true };
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const checks = [];
const check = (name, opts, run) => { if (!only || name.includes(only)) checks.push({ name, opts, run }); };
/** Opens a page at `route`; `off`: the site's own motion switch is off before anything loads. */
const open = async ({ route = '/en/', off = false, store = {}, ink, below = false, ...ctxOpts }) => {
  const ctx = await b.newContext({ ...DESK, ...ctxOpts, permissions: ['clipboard-read', 'clipboard-write'] });
  await ctx.addInitScript(([off, store]) => { try { if (off) localStorage.setItem('motion', 'off'); for (const k in store) if (!localStorage.getItem('__set')) localStorage.setItem(k, store[k]); localStorage.setItem('__set', '1'); } catch {} }, [off, store]);
  // (`below`: the visitor is already further down as the page comes to life)
  if (below) await ctx.addInitScript(() => addEventListener('DOMContentLoaded', () => scrollTo({ top: 2400, behavior: 'instant' }), { once: true }));
  const p = await ctx.newPage();
  await p.goto(base + route, { waitUntil: 'load' });
  await p.waitForTimeout(700);
  return { p, ctx };
};
const jump = (p, sel) => p.evaluate((s) => { document.documentElement.style.scrollBehavior = 'auto'; document.querySelector(s).scrollIntoView({ block: 'center' }); }, sel);
const front = (p) => p.evaluate(() => document.querySelector('[data-orbit-card][data-active]')?.dataset.title ?? null);
/** How bright a part of the screen is (0…255): what is seen, whatever drew it. */
const light = async (p, x, y, width, height) => (await sharp(await p.screenshot({ clip: { x, y, width, height } })).greyscale().stats()).channels[0].mean;
const alive = (p) => p.waitForFunction(() => document.documentElement.classList.contains('has-gilt'), null, { timeout: 15000 });
const shut = (p) => p.waitForFunction(() => document.querySelector('[data-gilt]').hidden, null, { timeout: 24000 });
const stirs = (p) => p.waitForFunction(() => !document.querySelector('[data-gilt]').hidden, null, { timeout: 8000 });
const INK = { ink: true }; // drawn by the graphics card and watched until it lies still: two at a time, with more patience
/** The silk of the home page: alive, its opening over, closed again. */
const SILK = { ...INK, below: true };
const calmSilk = async (p) => {
  await alive(p);
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, 0); });
  // (the page has arrived, and its words with it)
  await p.waitForFunction(() => scrollY === 0 && [...document.querySelectorAll('.hero__statement, .hero__name')].every((e) => getComputedStyle(e).opacity === '1'), null, { timeout: 8000 });
  await stirs(p);
  await shut(p);
};
/** A part of the silk with hills, stars and road, and nothing written on it. */
const hills = (p) => light(p, 640, 300, 160, 420);
/** Waits for the hills to stand out from the ink that was `dark`; says how bright they became. */
const shines = async (p, dark, ms = 9000) => { let now = 0; for (const end = Date.now() + ms; Date.now() < end && now < dark * 1.15; await p.waitForTimeout(150)) now = await hills(p); return now; };
const toOrbit = async (p) => { await jump(p, '[data-orbit-stage]'); await p.waitForFunction(() => document.querySelector('[data-orbit-card][data-active]'), null, { timeout: 8000 }); await p.waitForTimeout(400); };

// ---- motion switched off, or reduced: everything still opens, answers and can be read -----------
for (const [mode, opts] of [['motion off', { off: true }], ['reduced motion', { reducedMotion: 'reduce' }]]) {
  check(`${mode}: the index opens and is visible`, { ...PHONE, ...opts }, async (p) => {
    await p.click('[data-index-open]');
    await p.waitForTimeout(900);
    // (what is seen, not what is under the finger: a dialog clipped to nothing still takes the touch)
    return p.evaluate(() => { const d = document.querySelector('[data-index]'), s = getComputedStyle(d); const open = /^none$|^inset\(0(px|%)?\)$/.test(s.clipPath) && s.opacity === '1'; return d.open && open ? true : `clip-path ${s.clipPath}, opacity ${s.opacity}`; });
  });
  check(`${mode}: a certificate opens and is visible`, opts, async (p) => {
    await jump(p, '[data-rail]');
    await p.waitForTimeout(900);
    await p.evaluate(() => document.querySelector('.sheet__paper').click());
    await p.waitForTimeout(700);
    return p.evaluate(() => { const d = document.querySelector('[data-lightbox-dialog]'); return d.open && getComputedStyle(d).opacity === '1'; });
  });
  check(`${mode}: the intro film's stage is visible`, opts, async (p) => {
    await p.evaluate(() => document.querySelector('[data-gust-open]').click());
    await p.waitForTimeout(1800);
    return p.evaluate(() => { let o = 1; for (let e = document.querySelector('[data-intro-video]').parentElement; e; e = e.parentElement) { o *= Number(getComputedStyle(e).opacity); if (e.matches('dialog')) break; } return document.querySelector('[data-gust]').open && o > 0.95 ? true : `opacity ${o}`; });
  });
  check(`${mode}: the orbit's arrow and stations turn it`, opts, async (p) => {
    await toOrbit(p);
    const a = await front(p);
    await p.evaluate(() => document.querySelector('[data-orbit-next]').click());
    await p.waitForTimeout(2200);
    const c = await front(p);
    await p.evaluate(() => document.querySelectorAll('[data-orbit-dot]')[4].click());
    await p.waitForTimeout(2200);
    const d = await front(p);
    return a !== c && c && c !== d && d ? true : `${a} → ${c} → ${d}`;
  });
  check(`${mode}: the mouse pointer stays visible on the candle stage`, opts, async (p) => {
    await jump(p, '[data-candle]');
    await p.waitForTimeout(300);
    return p.evaluate(() => getComputedStyle(document.querySelector('[data-candle]')).cursor !== 'none');
  });
  check(`${mode}: films wait for their play button`, opts, async (p) => {
    await jump(p, '[data-candle]');
    await p.waitForTimeout(2200);
    return p.evaluate(() => document.querySelector('[data-candle] video').paused);
  });
  check(`${mode}: the chapter line still follows the page`, opts, async (p) => {
    await jump(p, '#credentials');
    const full = () => /^(none|1|1 1)$/.test(getComputedStyle(document.querySelector('[data-seg] i')).scale);
    return p.waitForFunction(full, null, { timeout: 5000 }).then(() => true, () => p.evaluate(() => `scale ${getComputedStyle(document.querySelector('[data-seg] i')).scale}`));
  });
  check(`${mode}: the page changes at once when a chapter is chosen`, opts, async (p) => {
    await p.evaluate(() => document.querySelector('[data-rod-link="credentials"]').click());
    await p.waitForTimeout(120);
    return p.evaluate(() => { const t = document.querySelector('#creds-title').getBoundingClientRect().top; return t > -60 && t < innerHeight ? true : `heading at ${Math.round(t)}`; });
  });
}
check('motion off, then on again: the candle is lit', { off: true }, async (p) => {
  await jump(p, '[data-candle]');
  await p.waitForTimeout(400);
  await p.evaluate(() => document.querySelector('[data-motion-toggle]').click());
  await p.waitForTimeout(300);
  const at = () => p.evaluate(() => document.querySelector('[data-candle]').style.getPropertyValue('--x'));
  const x0 = await at();
  return p.waitForFunction((x) => document.querySelector('[data-candle]').style.getPropertyValue('--x') !== x, x0, { timeout: 5000 }).then(() => true, () => 'the flame stands still');
});

// ---- the orbit ------------------------------------------------------------------------------------
check('orbit: ctrl-click on a card at the back is left to the browser', {}, async (p) => {
  await toOrbit(p);
  return p.evaluate(() => new Promise((done) => {
    const card = document.querySelectorAll('[data-orbit-card]')[2];
    addEventListener('click', (e) => { const prevented = e.defaultPrevented; e.preventDefault(); done(!prevented); }, { once: true });
    card.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
  }));
});
check('orbit: after a drag, Enter still opens the card in front', {}, async (p) => {
  await toOrbit(p);
  const box = await p.locator('[data-orbit-stage]').boundingBox();
  const y = box.y + box.height * 0.45;
  await p.mouse.move(box.x + box.width * 0.5, y);
  await p.mouse.down();
  await p.mouse.move(box.x + box.width * 0.62, y, { steps: 6 });
  await p.mouse.up();
  await p.waitForTimeout(1500);
  return p.evaluate(() => new Promise((done) => {
    const card = document.querySelector('[data-orbit-card][data-active]');
    addEventListener('click', (e) => { const prevented = e.defaultPrevented; e.preventDefault(); done(!prevented); }, { once: true });
    card.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, detail: 0 })); // what Enter sends
  }));
});
check('orbit: a card can be taken hold of to turn the ring', {}, async (p) => {
  await toOrbit(p);
  await p.evaluate(() => document.querySelector('[data-orbit-pause]').click());
  await p.waitForTimeout(1700);
  const a = await front(p);
  const box = await p.locator('[data-orbit-card][data-active]').boundingBox();
  await p.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await p.mouse.down();
  await p.mouse.move(box.x + box.width / 2 - 420, box.y + box.height / 2, { steps: 14 });
  await p.mouse.up();
  await p.waitForTimeout(1900);
  const c = await front(p);
  return a !== c && c ? true : `${a} → ${c}`;
});
check('orbit: turning by itself is not read out after a visitor has turned it', {}, async (p) => {
  await toOrbit(p);
  await p.evaluate(() => document.querySelector('[data-orbit-next]').click());
  await p.waitForTimeout(3200);
  return p.evaluate(() => document.querySelector('[data-orbit-live]').getAttribute('aria-live') === 'off');
});
check('orbit (Arabic): the next project stands on the side its arrow points to', { route: '/ar/' }, async (p) => {
  await toOrbit(p);
  return p.evaluate(() => { const s = document.querySelector('[data-orbit-stage]').getBoundingClientRect(), c = document.querySelectorAll('[data-orbit-card]')[1].getBoundingClientRect(); return c.left + c.width / 2 < s.left + s.width / 2; });
});

// ---- the index and the name ------------------------------------------------------------------------
check('index: a quick look into a chapter and back leaves the right label', PHONE, async (p) => {
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; });
  const word = () => p.evaluate(() => document.querySelector('[data-chapter-label]').textContent.trim());
  const first = await word();
  await p.evaluate(() => scrollTo(0, document.querySelector('#work').offsetTop + 200));
  await p.waitForTimeout(90);
  await p.evaluate(() => scrollTo(0, 0));
  await p.waitForTimeout(900);
  const now = await word();
  return now === first ? true : `“${now}” at the top of the page`;
});
check('index: the page behind it does not scroll', PHONE, async (p) => {
  await p.click('[data-index-open]');
  await p.waitForTimeout(700);
  return p.evaluate(() => getComputedStyle(document.documentElement).overflowY === 'hidden' || getComputedStyle(document.body).overflowY === 'hidden');
});
check('index: following a chapter lands on it and stays', PHONE, async (p) => {
  await p.click('[data-index-open]');
  await p.waitForTimeout(700);
  await p.click('[data-index-link][href$="#credentials"]');
  const there = () => { const t = document.querySelector('#creds-title').getBoundingClientRect().top; return t > -40 && t < innerHeight * 0.6; };
  await p.waitForFunction(there, null, { timeout: 8000 }).catch(() => {});
  await p.waitForTimeout(900);
  return (await p.evaluate(there)) || p.evaluate(() => `heading at ${Math.round(document.querySelector('#creds-title').getBoundingClientRect().top)}`);
});
check('index: after choosing a chapter the keyboard goes on from there', PHONE, async (p) => {
  await p.click('[data-index-open]');
  await p.waitForTimeout(700);
  await p.click('[data-index-link][href$="#credentials"]');
  await p.waitForTimeout(1500);
  await p.keyboard.press('Tab');
  await p.waitForTimeout(700);
  return p.evaluate(() => { const e = document.activeElement; return e.closest('#credentials') ? true : `on ${e.tagName.toLowerCase()} in ${e.closest('[id]')?.id || 'the page'}`; });
});
check('index: its button says whether it is open, and its list is named in the page’s language', { route: '/ar/' }, async (p) => p.evaluate(() => {
  const btn = document.querySelector('[data-index-open]').getAttribute('aria-expanded');
  const nav = document.querySelector('.index__list').getAttribute('aria-label');
  return btn === 'false' && /[؀-ۿ]/.test(nav) ? true : `aria-expanded=${btn}, “${nav}”`;
}));

// ---- dialogs, dragging, copying ---------------------------------------------------------------------
check('certificate: the page behind it does not scroll', {}, async (p) => {
  await jump(p, '[data-rail]');
  await p.waitForTimeout(1200);
  await p.evaluate(() => document.querySelector('.sheet__paper').click());
  await p.waitForTimeout(500);
  const y = await p.evaluate(() => scrollY);
  await p.mouse.move(700, 400);
  await p.mouse.wheel(0, 900);
  await p.waitForTimeout(500);
  const y2 = await p.evaluate(() => scrollY);
  return y2 === y ? true : `moved ${y2 - y}px`;
});
check('certificate: one that stands alone has no previous / next', {}, async (p) => {
  await p.evaluate(() => [...document.querySelectorAll('[data-lightbox]')].find((x) => x.dataset.group !== 'certs').click());
  await p.waitForTimeout(400);
  return p.evaluate(() => { const n = document.querySelector('.lightbox__nav'); return n.hidden || getComputedStyle(n).display === 'none' ? true : document.querySelector('[data-lightbox-count]').textContent; });
});
check('certificates: after dragging the scroll, the keyboard still opens one', {}, async (p) => {
  await jump(p, '[data-rail]');
  await p.waitForTimeout(2300);
  const r = await p.locator('[data-rail]').boundingBox();
  await p.mouse.move(r.x + 700, r.y + r.height - 60);
  await p.mouse.down();
  await p.mouse.move(r.x + 300, r.y + r.height - 60, { steps: 6 });
  // let go outside the scroll: no click reaches it to clear the drag
  await p.mouse.move(r.x + 300, r.y + r.height + 60, { steps: 2 });
  await p.mouse.up();
  await p.waitForTimeout(500);
  await p.evaluate(() => document.querySelectorAll('.sheet__paper')[2].focus());
  await p.keyboard.press('Enter');
  await p.waitForTimeout(400);
  return p.evaluate(() => document.querySelector('[data-lightbox-dialog]').open);
});
check('certificates: a drag that is cancelled lets go', {}, async (p) => {
  await jump(p, '[data-rail]');
  await p.waitForTimeout(2300);
  return p.evaluate(async () => {
    const rail = document.querySelector('[data-rail]');
    const ev = (t, x) => new PointerEvent(t, { bubbles: true, pointerType: 'mouse', button: 0, clientX: x, clientY: 400 });
    rail.dispatchEvent(ev('pointerdown', 700));
    rail.dispatchEvent(ev('pointermove', 600));
    rail.dispatchEvent(ev('pointercancel', 600));
    await new Promise((r) => setTimeout(r, 60));
    const a = rail.scrollLeft;
    rail.dispatchEvent(ev('pointermove', 200));
    await new Promise((r) => setTimeout(r, 60));
    return Math.abs(rail.scrollLeft - a) < 2 && !rail.classList.contains('is-dragging');
  });
});
check('contact: copying twice quickly gives the button its own words back', {}, async (p) => {
  const label = () => p.evaluate(() => document.querySelector('[data-copy-label]').textContent.trim());
  const before = await label();
  await p.evaluate(async () => { const b = document.querySelector('[data-copy]'); b.click(); await new Promise((r) => setTimeout(r, 500)); b.click(); });
  await p.waitForTimeout(3200);
  const after = await label();
  return after === before ? true : `stuck on “${after}”`;
});
check('contact: without a clipboard the address is selected, to be copied by hand', {}, async (p) => {
  await p.evaluate(() => { navigator.clipboard.writeText = () => Promise.reject(new Error('refused')); document.querySelector('[data-copy]').click(); });
  await p.waitForTimeout(300);
  return p.evaluate(() => getSelection().toString().includes('@') && document.querySelector('[data-copy]').classList.contains('is-copied') === false);
});

// ---- lettering, the intro film, touch screens ------------------------------------------------------
for (const route of ['/en/', '/fr/', '/ar/', '/en/work/ai-eyes/', '/ar/work/cheezy/']) {
  check(`title: no letter is cut off (${route})`, { route, reducedMotion: 'reduce' }, async (p) => {
    // the same letters with and without their mask must be the same picture
    await p.evaluate(() => document.fonts.ready);
    const r = await p.evaluate(() => { const b = document.querySelector('.hero__name, .case__title').getBoundingClientRect(); return { x: Math.max(0, b.x - 60), y: Math.max(0, b.y - 60), width: Math.min(900, b.width + 120), height: b.height + 120 }; });
    // (a picture is taken once two in a row are the same: fonts and images have settled)
    const still = async () => { let a = await p.screenshot({ clip: r }); for (let i = 0; i < 12; i++) { await p.waitForTimeout(150); const c = await p.screenshot({ clip: r }); if (c.equals(a)) return c; a = c; } return a; };
    const raw = (png) => sharp(png).greyscale().raw().toBuffer();
    const masked = await raw(await still());
    await p.addStyleTag({ content: '.line-mask{overflow:visible !important; clip-path:none !important}' });
    await p.waitForTimeout(120);
    // (the graphics card may round a shade up or down; a letter cut short differs by far more)
    const bare = await raw(await still());
    const cut = masked.reduce((n, v, i) => n + (Math.abs(v - bare[i]) > 6), 0);
    return cut ? `${cut} pixels are missing` : true;
  });
}
check('headings: their lines are broken afresh when the window changes width', {}, async (p) => {
  await jump(p, '#creds-title');
  await p.waitForTimeout(1500);
  await p.setViewportSize({ width: 620, height: 860 });
  await p.waitForTimeout(700);
  // every line-mask must hold exactly one line of text
  return p.evaluate(() => { const bad = [...document.querySelectorAll('[data-lines] .line-mask > span')].filter((s) => { const g = document.createRange(); g.selectNodeContents(s); const tops = new Set([...g.getClientRects()].map((q) => Math.round(q.top / 6))); return tops.size > 1; }); return bad.length ? `${bad.length} lines wrapped inside their mask` : true; });
});
check('intro film: two quick clicks and an instant Escape leave nothing running', {}, async (p) => {
  await p.evaluate(() => { const g = document.querySelector('[data-gust-open]'); g.click(); g.click(); });
  await p.waitForFunction(() => document.querySelector('[data-gust]').open, null, { timeout: 8000 });
  await p.keyboard.press('Escape');
  await p.waitForTimeout(2600);
  return p.evaluate(() => { const d = document.querySelector('[data-gust]'), v = document.querySelector('[data-intro-video]'); return !d.open && !d.classList.contains('is-in') && v.paused && !document.documentElement.classList.contains('dialog-open') ? true : `open=${d.open} class=“${d.className}” playing=${!v.paused}`; });
});
check('intro film: it still shows if the graphics card lets go of the storm', {}, async (p) => {
  await p.evaluate(() => { const get = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (...a) { const c = get.apply(this, a); if (this.matches('[data-gust-air]')) window.__gl = c; return c; }; document.querySelector('[data-gust-open]').click(); });
  await p.waitForFunction(() => document.querySelector('[data-gust]').open, null, { timeout: 8000 });
  await p.waitForTimeout(400);
  await p.evaluate(() => window.__gl.getExtension('WEBGL_lose_context').loseContext());
  await p.waitForFunction(() => Number(getComputedStyle(document.querySelector('.gust__stage')).opacity) > 0.95, null, { timeout: 9000 }).catch(() => {});
  return p.evaluate(() => { const o = getComputedStyle(document.querySelector('.gust__stage')).opacity; return document.querySelector('[data-gust]').open && Number(o) > 0.95 && !document.querySelector('[data-intro-video]').hidden ? true : `stage opacity ${o}`; });
});
// ---- away from the usual screen ------------------------------------------------------------------------
const readable = (p) => p.evaluate(() => {
  const lost = [...document.querySelectorAll('main h1, main h2, main h3, main p, main li, main a')].filter((e) => {
    if (!e.innerText?.trim() || e.closest('dialog') || !e.checkVisibility()) return false;
    let v = 1;
    for (let a = e; a; a = a.parentElement) { const s = getComputedStyle(a); v *= s.visibility === 'hidden' ? 0 : Number(s.opacity); }
    return v < 0.5;
  });
  const cards = [...document.querySelectorAll('[data-orbit-card]')].map((c) => c.getBoundingClientRect());
  const piled = cards.some((a, i) => cards.some((b, j) => j > i && a.left < b.right - 2 && b.left < a.right - 2 && a.top < b.bottom - 2 && b.top < a.bottom - 2));
  return lost.length || piled ? `${lost.length} blocks of words cannot be seen, projects piled up: ${piled}` : true;
});
for (const route of ['/en/', '/ar/']) check(`paper: every chapter is printed (${route})`, { route }, async (p) => {
  await p.emulateMedia({ media: 'print' });
  await p.evaluate(() => dispatchEvent(new Event('beforeprint')));
  await p.waitForTimeout(400);
  const r = await readable(p);
  await p.evaluate(() => dispatchEvent(new Event('afterprint')));
  const after = await p.evaluate(() => document.documentElement.classList.contains('on-paper') || document.documentElement.classList.contains('motion-off'));
  return after ? 'the screen stays as on paper' : r;
});
check('no JavaScript: every chapter can be read, the projects stand side by side', { javaScriptEnabled: false }, readable);
for (const route of ['/en/', '/fr/work/cheezy/', '/ar/']) check(`layout: the page reaches the chapter scroll in every window (${route})`, { route, reducedMotion: 'reduce' }, async (p) => {
  const far = [];
  for (const width of [1100, 1280, 1366, 1440, 1536]) {
    await p.setViewportSize({ width, height: 760 });
    await p.waitForTimeout(250);
    const gap = await p.evaluate(() => {
      const rod = document.querySelector('.rod').getBoundingClientRect(), silk = document.querySelector('.hero__silk, .case__head'), r = silk.getBoundingClientRect(), rtl = document.dir === 'rtl';
      const inset = silk.matches('.case__head') ? parseFloat(getComputedStyle(silk, '::before')[rtl ? 'left' : 'right']) : 0;
      return Math.round(rtl ? r.left + inset - rod.right : rod.left - r.right + inset);
    });
    if (gap < 6 || gap > 30) far.push(`${width}: ${gap} px`);
  }
  return far.length ? far.join(', ') : true;
});
check('background: a painting that has not come yet shows nothing', {}, async (p) => p.evaluate(() => { const i = document.querySelector('.world .build'); i.removeAttribute('srcset'); i.removeAttribute('src'); const v = getComputedStyle(i).visibility; return v === 'hidden' ? true : `visibility ${v}`; }));
check('films: on a touch screen the pause button is in sight', { ...PHONE, route: '/en/work/cheezy/' }, async (p) => p.evaluate(() => Number(getComputedStyle(document.querySelector('.film-toggle')).opacity) > 0.5));
// ---- the silk the page opens on, and the ink ----------------------------------------------------------
for (const [mode, opts] of [['motion off', { off: true }], ['reduced motion', { reducedMotion: 'reduce' }]]) {
  check(`${mode}: the silk keeps its trace, and offers no button that would do nothing`, opts, async (p) => {
    await p.waitForTimeout(3000);
    return p.evaluate(() => {
      const seen = (s) => { const e = document.querySelector(s); return !e.hidden && getComputedStyle(e).display !== 'none'; };
      return seen('.hero__trace') && !seen('[data-gilt]') && !seen('[data-gilt-part]') ? true : `trace ${seen('.hero__trace')}, ink ${seen('[data-gilt]')}, button ${seen('[data-gilt-part]')}`;
    });
  });
}
check('motion off, then on again: the silk comes alive', { ...INK, off: true }, async (p) => {
  await p.waitForTimeout(1500);
  await p.evaluate(() => document.querySelector('[data-motion-toggle]').click());
  return p.waitForFunction(() => document.documentElement.classList.contains('has-gilt') && !document.querySelector('[data-gilt-part]').hidden, null, { timeout: 15000 }).then(() => true, () => 'it did not');
});
check('silk: the gold shows as the page opens, and the ink closes over it again', INK, async (p) => {
  await alive(p);
  await p.waitForTimeout(3200);
  const open = await hills(p);
  await shut(p);
  const closed = await hills(p);
  return open > closed * 1.15 ? true : `open ${open.toFixed(1)}, closed ${closed.toFixed(1)}`;
});
check('silk: on a phone it waits until the moon gate is on the screen', { ...PHONE, ...INK }, async (p) => {
  await alive(p);
  await p.waitForTimeout(2500);
  if (!(await p.evaluate(() => document.querySelector('[data-gilt]').hidden))) return 'it opened above, where nobody sees it';
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.querySelector('.gate__window').scrollIntoView({ block: 'center' }); });
  return stirs(p).then(() => true, () => 'it did not open at the gate');
});
check('silk: it opens for a visitor who comes up to it later, not before', { ...INK, below: true }, async (p) => {
  await alive(p);
  await p.waitForTimeout(1500);
  if (!(await p.evaluate(() => document.querySelector('[data-gilt]').hidden))) return 'it opened while nobody was there';
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, 0); });
  return stirs(p).then(() => true, () => 'it did not open');
});
check('gold leaf: a light passes over it and then stays on it', {}, async (p) => {
  await p.evaluate(() => { document.documentElement.style.scrollBehavior = 'auto'; document.querySelector('.album').scrollIntoView(); });
  await p.waitForFunction(() => document.querySelector('.album [data-gleam]').classList.contains('is-lit'), null, { timeout: 9000 });
  const shine = () => p.evaluate(() => { const c = document.querySelector('.album [data-gleam]'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 4) n += d[i] > 40; return n / (d.length / 4); });
  const first = await shine();
  await p.waitForTimeout(6000);
  const last = await shine();
  return first < 0.02 && last > 0.1 ? true : `share of the leaf lit: ${first.toFixed(2)}, then ${last.toFixed(2)}`;
});
check('the ending in Arabic: the riders are on the road', { route: '/ar/' }, async (p) => p.evaluate(() => {
  const at = (s) => { const r = document.querySelector(s).getBoundingClientRect(); return r.left + r.width / 2; }, road = document.querySelector('.dusk__road').getBoundingClientRect();
  return at('.dusk__riders') > road.left && at('.dusk__riders') < road.right && at('.dusk__hall') < at('.dusk__riders');
}));
check('gold leaf, lanterns: nothing shines with reduced motion', { reducedMotion: 'reduce' }, async (p) => p.evaluate(() => [...document.querySelectorAll('[data-gleam]')].every((g) => !g.getClientRects().length) && document.querySelector('[data-lanterns]').hidden));
check('silk: holding opens all of it, letting go closes it', SILK, async (p) => {
  await calmSilk(p);
  // (held at the far side, by the scroll cue: what opens over the hills has come from there)
  const before = await hills(p);
  await p.mouse.move(1000, 790); await p.mouse.down();
  const held = await shines(p, before);
  await p.waitForTimeout(2500);
  const still = await hills(p); // (as long as it is held, it stays open)
  await p.mouse.up();
  await shut(p);
  const after = await hills(p);
  return held > before * 1.15 && still > before * 1.15 && Math.abs(after - before) < 1 ? true : `before ${before.toFixed(1)}, held ${held.toFixed(1)}, still held ${still.toFixed(1)}, after ${after.toFixed(1)}`;
});
check('silk: its button opens it from the keyboard, for a while', SILK, async (p) => {
  await calmSilk(p);
  const before = await hills(p);
  await p.focus('[data-gilt-part]'); await p.keyboard.press('Enter');
  const open = await shines(p, before);
  await shut(p);
  const after = await hills(p);
  return open > before * 1.15 && Math.abs(after - before) < 1 ? true : `before ${before.toFixed(1)}, open ${open.toFixed(1)}, after ${after.toFixed(1)}`;
});
check('silk: the words on it can be selected, and pressing them is not holding it', SILK, async (p) => {
  await calmSilk(p);
  const r = await p.evaluate(() => { const r = document.querySelector('.hero__statement').getBoundingClientRect(); return [r.left, r.top, r.width]; });
  const before = await hills(p);
  await p.mouse.move(r[0] + 4, r[1] + 12); await p.mouse.down();
  await p.mouse.move(r[0] + r[2] * 0.6, r[1] + 14, { steps: 12 });
  await p.waitForTimeout(1500);
  const text = await p.evaluate(() => String(getSelection()));
  const now = await hills(p);
  await p.mouse.up();
  return text.length > 5 && now < before * 1.15 ? true : `selected “${text}”, ${before.toFixed(1)} → ${now.toFixed(1)}`;
});
check('silk: a pointer over the film does not stir the ink beneath it', SILK, async (p) => {
  await calmSilk(p);
  await p.evaluate(() => document.querySelector('[data-gust-open]').click());
  await p.waitForTimeout(1800);
  for (let i = 0; i < 20; i++) await p.mouse.move(500 + i * 20, 300 + i * 8);
  await p.waitForTimeout(200);
  return p.evaluate(() => document.querySelector('[data-gilt]').hidden);
});
check('ink: black on paper, gold on the night', { ...INK, below: true }, async (p) => {
  await alive(p);
  await p.waitForTimeout(2000);
  const stroke = async (sel, dy) => {
    await p.evaluate(([s, dy]) => { document.documentElement.style.scrollBehavior = 'auto'; scrollTo(0, document.querySelector(s).getBoundingClientRect().top + scrollY + dy); }, [sel, dy]);
    await p.waitForTimeout(3500); // (what the heading itself lets go of has gone)
    const at = await p.evaluate((s) => { const r = document.querySelector(s).getBoundingClientRect(); return [r.left + r.width / 2, r.top]; }, sel);
    const box = [Math.round(at[0]) - 130, Math.max(8, Math.round(at[1]) + 8), 260, 60];
    const before = await light(p, ...box);
    await p.mouse.move(box[0], box[1] + 30);
    await p.mouse.move(box[0] + 260, box[1] + 34, { steps: 26 });
    await p.waitForTimeout(150);
    return [before, await light(p, ...box)];
  };
  const paper = await stroke('.album', -300), night = await stroke('.dusk', -300);
  return paper[1] < paper[0] - 2 && night[1] > night[0] + 0.6 ? true : `paper ${paper.map((n) => n.toFixed(1)).join(' → ')}, night ${night.map((n) => n.toFixed(1)).join(' → ')}`;
});

check('404: a remembered language survives a wrong address', { route: '/404.html', store: { lang: 'ar' } }, async (p) => p.evaluate(() => localStorage.getItem('lang') === 'ar' ? true : `now ${localStorage.getItem('lang')}`));

// ---- run ---------------------------------------------------------------------------------------------
const [part, parts] = (process.env.PART || '1/1').split('/').map(Number);
checks.splice(0, checks.length, ...checks.filter((_, i) => i % parts === part - 1));
const results = new Map();
const go = async (list, lanes, limit) => { let at = 0; await Promise.all(Array.from({ length: lanes }, async () => {
  while (at < list.length) {
    const c = list[at++];
    let ctx;
    try {
      const o = await open(c.opts);
      ctx = o.ctx;
      const r = await Promise.race([c.run(o.p), wait(limit).then(() => 'timed out')]);
      results.set(c.name, r);
    } catch (e) { results.set(c.name, String(e.message).split('\n')[0]); }
    await ctx?.close().catch(() => {});
  }
})); };
await go(checks.filter((c) => !c.opts.ink), 5, 20000);
await go(checks.filter((c) => c.opts.ink), 2, 60000);
await b.close();
let failed = 0;
for (const c of checks) {
  const r = results.get(c.name);
  if (r !== true) failed++;
  console.log(`${r === true ? 'PASS' : 'FAIL'}  ${c.name}${r === true || r === false ? '' : `  — ${r}`}`);
}
console.log(`\n${checks.length - failed} of ${checks.length} pass`);
process.exitCode = failed ? 1 : 0;
