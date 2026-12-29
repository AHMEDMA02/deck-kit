// Usage: node shot.mjs <index.html> <outDir> <spec.json>
// spec: [{ name, hash, w, h, wait, keys:[...], keyDelay, query, reduced, theme, full }]
import { chromium } from 'playwright-core';
import fs from 'node:fs';
import path from 'node:path';
import { pathToFileURL } from 'node:url';

const [, , file, outDir, specPath] = process.argv;
const spec = JSON.parse(fs.readFileSync(specPath, 'utf8'));
fs.mkdirSync(outDir, { recursive: true });
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--force-color-profile=srgb'] });
const base = pathToFileURL(path.resolve(file)).href;
const report = [];
for (const s of spec) {
  const ctx = await browser.newContext({
    viewport: { width: s.w || 1920, height: s.h || 1080 },
    deviceScaleFactor: s.dpr || 1,
    reducedMotion: s.reduced ? 'reduce' : 'no-preference',
    colorScheme: 'dark',
    hasTouch: !!s.touch, isMobile: !!s.mobile,
  });
  const page = await ctx.newPage();
  const logs = [];
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning' || m.text().startsWith('OVERFLOW')) logs.push(`[${m.type()}] ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
  page.on('request', (r) => { if (!r.url().startsWith('file:') && !r.url().startsWith('data:')) logs.push(`[network] ${r.url()}`); });
  const q = s.query ? (s.query.startsWith('?') ? s.query : '?' + s.query) : '';
  if (s.theme) await page.addInitScript((t) => { try { localStorage.setItem('figma-deck-theme', t); } catch (e) {} }, s.theme);
  await page.goto(base + q + (s.hash || ''), { waitUntil: 'load' });
  await page.waitForTimeout(s.initWait ?? 1200);
  for (const k of s.keys || []) {
    if (typeof k === 'object' && k.click) { await page.click(k.click); }
    else if (typeof k === 'object' && k.eval) { await page.evaluate(k.eval); }
    else if (typeof k === 'object' && k.wait) { await page.waitForTimeout(k.wait); continue; }
    else await page.keyboard.press(k);
    await page.waitForTimeout(s.keyDelay ?? 900);
  }
  await page.waitForTimeout(s.wait ?? 600);
  const out = path.join(outDir, (s.name || 'shot') + '.png');
  await page.screenshot({ path: out, fullPage: !!s.full });
  if (s.dumpOverflow) { const r = await page.evaluate(() => window.__overflow || null); if (r) logs.push(JSON.stringify(r)); }
  report.push(`${s.name}: ${logs.length ? '\n  ' + logs.join('\n  ') : 'ok'}`);
  await ctx.close();
}
await browser.close();
console.log(report.join('\n'));
