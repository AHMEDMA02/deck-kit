// Screenshots every slide of a deck in one or more packs, at its final step.
// Usage: node tools/gallery.mjs <index.html> <outDir> [--packs a,b] [--slides 1,2,5] [--theme light|dark] [--w 1920 --h 1080]
// Needs the deck built with those packs embedded (build.mjs --packs all).
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const args = process.argv.slice(2);
const [file, outDir] = args;
const opt = (n, d) => { const i = args.indexOf('--' + n); return i >= 0 ? args[i + 1] : d; };
fs.mkdirSync(outDir, { recursive: true });
const W = Number(opt('w', 1920)), H = Number(opt('h', 1080));
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--force-color-profile=srgb'] });
const base = pathToFileURL(path.resolve(file)).href;
const ctx = await browser.newContext({ viewport: { width: W, height: H }, reducedMotion: 'reduce' });
const page = await ctx.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(base, { waitUntil: 'load' });
const allPacks = await page.evaluate(() => Object.keys(window.PACKS || {}));
const packs = (opt('packs', allPacks.join(','))).split(',');
for (const pack of packs) {
  const q = `?pack=${pack}${opt('theme') ? '&theme=' + opt('theme') : ''}`;
  await page.goto(base + q + '#/1', { waitUntil: 'load' });
  await page.waitForTimeout(900);
  const total = await page.evaluate(() => document.querySelectorAll('.frame:not(.is-appendix)').length);
  const list = opt('slides') ? opt('slides').split(',').map(Number) : Array.from({ length: total }, (_, i) => i + 1);
  for (const n of list) {
    await page.evaluate((h) => { location.hash = h; }, `#/${n}/99`);
    await page.waitForTimeout(450);
    await page.screenshot({ path: path.join(outDir, `${pack}-${String(n).padStart(2, '0')}.png`) });
  }
  console.log(`${pack}: ${list.length} slides`);
}
console.log(errors.length ? 'ERRORS:\n' + [...new Set(errors)].join('\n') : 'no errors');
await browser.close();
