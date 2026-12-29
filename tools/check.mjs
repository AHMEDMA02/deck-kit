// One-command acceptance check for any deck built with the kit.
// Usage: node deck-kit/tools/check.mjs <deck-folder>/index.html [--shots <dir>]
// Checks: no page errors, no network requests, navigation keys, wheel, swipe, hash restore,
// presenter sync, the short (20-minute) variant, language switch, print page count.
// With --shots, also saves every slide (final step) at 1920x1080 and 390x844 for review.
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import fs from 'node:fs';

const file = path.resolve(process.argv[2] || 'index.html');
const shotsAt = process.argv.indexOf('--shots');
const SHOTS = shotsAt > 0 ? path.resolve(process.argv[shotsAt + 1]) : null;
const url = pathToFileURL(file).href;
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const out = [];
const ok = (name, pass, info = '') => out.push(`${pass ? 'PASS' : 'FAIL'}  ${name}${info ? `  (${info})` : ''}`);
const errors = [], network = [];
const watch = (p) => {
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (m) => { if (m.type() === 'error' && !/ERR_FILE_NOT_FOUND/.test(m.text())) errors.push(m.text()); });
  p.on('request', (r) => { if (!/^(file|data|blob):/.test(r.url())) network.push(r.url()); });
};
const ctx = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const p = await ctx.newPage(); watch(p);
await p.goto(url + '#/1', { waitUntil: 'load' }); await p.waitForTimeout(1500);
const st = () => p.evaluate(() => ({
  hash: location.hash, counter: document.getElementById('counter')?.textContent || '',
  overview: document.documentElement.classList.contains('overview') || document.body.classList.contains('overview'),
  notes: document.getElementById('notes').classList.contains('open'),
  theme: document.documentElement.dataset.theme, grid: document.body.classList.contains('no-grid'),
  help: !document.getElementById('help').hidden,
  main: document.querySelectorAll('.frame:not(.is-appendix)').length,
  appendix: document.querySelectorAll('.frame.is-appendix').length,
  optional: (window.DECK?.slides || []).filter((s) => s.optional).length,
  langs: [window.DECK?.lang || 'en', ...Object.keys(window.DECK_I18N || {})],
  lang: document.documentElement.lang,
}));
const info = await st();
const total = info.main;
const key = async (k, ms = 1300) => { await p.keyboard.press(k); await p.waitForTimeout(ms); return st(); };

let s = await key('End', 1700); ok('End jumps to the last slide', s.hash.startsWith(`#/${total}`), s.counter);
s = await key('Home', 1700); ok('Home jumps to slide 1', s.hash.startsWith('#/1'), s.counter);
s = await key('ArrowRight'); ok('→ advances', s.hash !== '#/1', s.hash);
s = await key('ArrowLeft'); ok('← goes back', s.hash === '#/1', s.hash);
await p.mouse.move(960, 540);
await p.mouse.wheel(0, 120); await p.waitForTimeout(1300); s = await st(); ok('Wheel down advances', s.hash !== '#/1', s.hash);
await p.mouse.wheel(0, -120); await p.waitForTimeout(1300); s = await st(); ok('Wheel up goes back', s.hash === '#/1', s.hash);
s = await key('1', 1700); ok('Digit 1 jumps to section 1', s.hash !== '#/1' || info.main === 1, s.hash);
s = await key('o', 1300); ok('O opens the overview', s.overview);
s = await key('Escape', 1000); ok('Esc closes the overview', !s.overview);
s = await key('s', 200); ok('S opens speaker notes', s.notes); await key('s', 200);
const th = (await st()).theme; s = await key('t', 200); ok('T toggles the theme', s.theme !== th, `${th} -> ${s.theme}`); await key('t', 200);
s = await key('g', 200); ok('G toggles the grid', s.grid); await key('g', 200);
s = await key('?', 200); ok('? opens help', s.help); s = await key('Escape', 200); ok('Esc closes help', !s.help);
const before = (await st()).hash;
await p.evaluate(() => {
  const vp = document.getElementById('viewport');
  const ev = (type, x) => vp.dispatchEvent(new PointerEvent(type, { pointerType: 'touch', clientX: x, clientY: 500, bubbles: true, isPrimary: true, pointerId: 7 }));
  ev('pointerdown', 1400); ev('pointerup', 900);
});
await p.waitForTimeout(1300);
s = await st(); ok('Swipe left advances', s.hash !== before, `${before} -> ${s.hash}`);
await p.goto(url + '#/2/1', { waitUntil: 'load' }); await p.waitForTimeout(1500);
s = await st(); ok('Hash #/2/1 restores slide and step', s.hash.startsWith('#/2'), s.hash);
const pv = await ctx.newPage(); watch(pv);
await pv.goto(url + '?presenter' + s.hash, { waitUntil: 'load' }); await pv.waitForTimeout(1500);
const h0 = s.hash;
await pv.keyboard.press('ArrowRight'); await pv.waitForTimeout(1500);
s = await st(); ok('Presenter window drives the main window', s.hash !== h0, `${h0} -> ${s.hash}`);
await pv.close();
await ctx.close();

const c2 = await browser.newContext({ viewport: { width: 1920, height: 1080 } });
const p2 = await c2.newPage(); watch(p2);
await p2.goto(url + '?duration=20#/1', { waitUntil: 'load' }); await p2.waitForTimeout(1200);
const short = await p2.evaluate(() => document.querySelectorAll('.frame:not(.is-appendix)').length);
ok('?duration=20 drops optional slides', short === total - info.optional, `${total} -> ${short} (${info.optional} optional)`);
if (info.langs.length > 1) {
  const other = info.langs.find((l) => l !== info.lang);
  await p2.goto(url + `?lang=${other}#/1`, { waitUntil: 'load' }); await p2.waitForTimeout(1200);
  const lang = await p2.evaluate(() => document.documentElement.lang);
  ok(`?lang=${other} switches language`, lang === other, lang);
} else ok('Single language (L key hidden)', true, info.lang);
await p2.goto(url + '#/1', { waitUntil: 'load' }); await p2.waitForTimeout(2500);
await p2.emulateMedia({ media: 'print' });
await p2.evaluate(() => window.dispatchEvent(new Event('beforeprint')));
const pdf = await p2.pdf({ preferCSSPageSize: true, printBackground: true });
const pages = (pdf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) || []).length;
ok('Print: one page per slide', pages === total + info.appendix, `${pages} pages for ${total} + ${info.appendix} slides`);
await c2.close();

{
  const c3 = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
  const m = await c3.newPage(); watch(m);
  await m.goto(url + '#/1', { waitUntil: 'load' }); await m.waitForTimeout(2000);
  const w = await m.evaluate(() => ({ doc: document.documentElement.scrollWidth, vp: document.getElementById('viewport').scrollWidth, flow: document.documentElement.classList.contains('mode-flow') }));
  ok('Phone (390px): vertical layout, no sideways scroll', w.flow && w.doc <= 390 && w.vp <= 390, `page ${w.doc}px, viewport ${w.vp}px`);
  await c3.close();
}
if (SHOTS) {
  fs.mkdirSync(SHOTS, { recursive: true });
  for (const [w, h, tag, extra] of [[1920, 1080, 'desktop', {}], [390, 844, 'phone', { deviceScaleFactor: 2, isMobile: true, hasTouch: true }]]) {
    const c = await browser.newContext({ viewport: { width: w, height: h }, ...extra });
    const q = await c.newPage(); watch(q);
    const ids = [...Array(total).keys()].map((i) => String(i + 1)).concat([...Array(info.appendix).keys()].map((i) => 'A' + (i + 1)));
    for (const id of ids) {
      await q.goto(url + `#/${id}/99`, { waitUntil: 'load' });
      await q.waitForTimeout(id === '1' ? 5500 : 2400);
      await q.screenshot({ path: path.join(SHOTS, `${tag}-${id.padStart(2, '0')}.png`) });
    }
    await c.close();
  }
  out.push(`shots saved in ${SHOTS}`);
}
ok('No page or console errors', errors.length === 0, errors.slice(0, 3).join(' | '));
ok('No network requests (offline)', network.length === 0, network.slice(0, 3).join(' | '));
await browser.close();
console.log(out.join('\n'));
process.exitCode = out.some((l) => l.startsWith('FAIL')) ? 1 : 0;
