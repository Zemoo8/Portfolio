// Rules that depend on a state of the whole page (Arabic, motion off, scripts on …) but can never
// match: a component's scoped style puts its own attribute on the <html> part of the selector
// unless that part is wrapped in :global(). Lists every such rule that matches nothing although the
// same rule without the state does.
//   node scripts/qa/dead-css.mjs        (needs `astro preview` on :4321, or QA_BASE)
import { chromium } from 'playwright';
const base = process.env.QA_BASE || 'http://localhost:4321';
const b = await chromium.launch();
const found = new Map();
const pages = ['/ar/', '/ar/work/cheezy/', '/ar/work/wickfall/', '/ar/work/echo/', '/404.html'];
await Promise.all(pages.map(async (route) => {
  const p = await b.newPage({ viewport: { width: 1440, height: 900 } });
  await p.goto(base + route, { waitUntil: 'load' });
  await p.waitForTimeout(600);
  const dead = await p.evaluate(() => {
    const out = [];
    const root = document.documentElement;
    const states = [[/\[dir=["']?rtl["']?\]/g, () => root.setAttribute('dir', 'rtl')], [/:lang\(ar\)/g, () => root.setAttribute('lang', 'ar')], [/\.motion-off/g, () => root.classList.add('motion-off')], [/\.reduced/g, () => root.classList.add('reduced')], [/\.js(?![\w-])/g, () => root.classList.add('js')], [/\[data-nav-tone=["']?dark["']?\]/g, () => (root.dataset.navTone = 'dark')]];
    const rules = [];
    const walk = (list) => { for (const r of list) { if (r.selectorText) rules.push(r.selectorText); if (r.cssRules) walk(r.cssRules); } };
    for (const s of document.styleSheets) try { walk(s.cssRules); } catch {}
    const bare = (s) => s.replace(/::?(before|after|backdrop|marker|placeholder|view-transition[\w-]*(\([^)]*\))?)/g, '').replace(/:(hover|focus-visible|focus|active)/g, '');
    const match = (s) => { try { return !!document.querySelector(s); } catch { return null; } };
    for (const text of rules) for (const one of text.split(/,(?![^(]*\))/)) {
      for (const [re, on] of states) {
        re.lastIndex = 0;
        if (!re.test(one)) continue;
        on();
        const sel = bare(one).trim();
        // the same rule with the state's whole compound (and its scope attribute) dropped
        const free = sel.replace(/^(\[data-astro-cid-[^\]]+\])*(html|:root)?(\[data-astro-cid-[^\]]+\])*(\[dir=["']?rtl["']?\]|:lang\(ar\)|\.motion-off|\.reduced|\.js|\[data-nav-tone=["']?dark["']?\])(\[data-astro-cid-[^\]]+\])*\s+/, '');
        if (free === sel) continue;
        if (match(sel) === false && match(free) === true) out.push(one.trim().replace(/\[data-astro-cid-[^\]]+\]/g, '§'));
      }
    }
    return [...new Set(out)];
  });
  for (const d of dead) found.set(d, [...(found.get(d) ?? []), route]);
  await p.close();
}));
await b.close();
console.log(found.size ? `${found.size} dead rules` : 'PASS  no dead state rules');
for (const [rule, where] of found) console.log(`  ${rule}   (${where.join(' ')})`);
process.exitCode = found.size ? 1 : 0;
