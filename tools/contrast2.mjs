// Usage: node contrast2.mjs <index.html> <dark|light> [pack]
// Pixel-true contrast check. Pass 1 records every visible text run (line boxes, colour, opacity).
// Pass 2 hides all text, screenshots each frame, and takes the median colour behind each run.
import { chromium } from 'playwright-core';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const require = createRequire(import.meta.url);
const { PNG } = require('playwright-core/lib/utilsBundle');
const [, , file, theme = 'dark', pack] = process.argv;
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--force-color-profile=srgb'] });
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(pathToFileURL(path.resolve(file)).href + `?theme=${theme}${pack ? '&pack=' + pack : ''}#/1`, { waitUntil: 'load' });
await page.waitForTimeout(1500);
await page.evaluate(() => {
  const st = document.createElement('style');
  st.textContent = '* { transition: none !important; animation: none !important; }';
  document.head.appendChild(st);
  window.dispatchEvent(new Event('beforeprint'));
});
await page.emulateMedia({ media: 'print' });
await page.waitForTimeout(800);

const runs = await page.evaluate(() => {
  const cv = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
  const rgba = (str) => {
    if (!str || str === 'transparent') return [0, 0, 0, 0];
    cv.clearRect(0, 0, 1, 1); cv.fillStyle = '#000'; cv.fillStyle = str; cv.fillRect(0, 0, 1, 1);
    const d = cv.getImageData(0, 0, 1, 1).data; const a = d[3] / 255;
    return a ? [d[0] / a, d[1] / a, d[2] / a, a] : [0, 0, 0, 0];
  };
  const out = [];
  document.querySelectorAll('.frame').forEach((frame, fiIdx) => {
    const fr = frame.getBoundingClientRect();
    const fi = frame.querySelector('.fi');
    const w = document.createTreeWalker(fi, NodeFilter.SHOW_TEXT);
    let t;
    while ((t = w.nextNode())) {
      if (!t.textContent.trim()) continue;
      const el = t.parentElement;
      if (!el || el.closest('.sr-only, [hidden], style, script')) continue;
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) continue;
      const cs = getComputedStyle(el);
      let op = 1;
      for (let n = el; n && n !== frame; n = n.parentElement) op *= parseFloat(getComputedStyle(n).opacity);
      if (op < 0.05) continue;
      const r = document.createRange(); r.selectNodeContents(t);
      const rects = [...r.getClientRects()].filter((x) => x.width > 2 && x.height > 2)
        .map((x) => [x.left - fr.left, x.top - fr.top, x.width, x.height]);
      if (!rects.length) continue;
      const fill = el instanceof SVGElement ? cs.fill : cs.color;
      const size = parseFloat(cs.fontSize) * 0.9;
      const bold = parseInt(cs.fontWeight, 10) >= 600;
      const cls = String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className || '').trim().split(/\s+/).filter(Boolean).join('.');
      out.push({ f: fiIdx, id: frame.id, rects, fg: rgba(fill), op, large: size >= 24 || (bold && size >= 18.66), sel: el.tagName.toLowerCase() + (cls ? '.' + cls : ''), text: t.textContent.trim().slice(0, 40) });
    }
  });
  return out;
});

// Pass 2: hide the text, keep everything else.
await page.addStyleTag({ content: `.fi, .fi * { color: transparent !important; -webkit-text-fill-color: transparent !important; text-shadow: none !important; }
.fi svg text, .fi svg tspan { fill: transparent !important; stroke: transparent !important; }` });
await page.waitForTimeout(300);
const frames = await page.$$('.frame');
const lin = (c) => { c /= 255; return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; };
const lum = (c) => 0.2126 * lin(c[0]) + 0.7152 * lin(c[1]) + 0.0722 * lin(c[2]);
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };
const fails = [];
for (let i = 0; i < frames.length; i++) {
  const mine = runs.filter((r) => r.f === i);
  if (!mine.length) continue;
  const png = PNG.sync.read(await frames[i].screenshot());
  const px = (x, y) => { const o = (png.width * y + x) << 2; return [png.data[o], png.data[o + 1], png.data[o + 2]]; };
  for (const r of mine) {
    const samples = [];
    for (const [x, y, w, h] of r.rects) {
      for (let yy = Math.max(0, Math.floor(y)); yy < Math.min(png.height, y + h); yy += 2)
        for (let xx = Math.max(0, Math.floor(x)); xx < Math.min(png.width, x + w); xx += 2) samples.push(px(xx, yy));
    }
    if (!samples.length) continue;
    samples.sort((a, b) => lum(a) - lum(b));
    const bg = samples[samples.length >> 1];
    const a = r.fg[3] * r.op;
    const fg = [0, 1, 2].map((k) => r.fg[k] * a + bg[k] * (1 - a));
    const cr = ratio(fg, bg);
    const need = r.large ? 3 : 4.5;
    if (cr < need) fails.push(`${r.id}\t${cr.toFixed(2)} (<${need})\t${r.sel}\top=${r.op.toFixed(2)}\t"${r.text}"`);
  }
}
console.log(fails.length ? [...new Set(fails)].join('\n') : 'no contrast failures');
console.log(`\n${theme}: ${new Set(fails).size} text runs under the AA threshold (of ${runs.length})`);
await browser.close();
