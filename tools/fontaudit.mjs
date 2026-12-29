// Usage: node fontaudit.mjs <index.html> [w] [h] [min]
// Reports text rendered smaller than `min` px on screen, per slide, with every build step applied.
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const [, , file, w = '1920', h = '1080', min = '18'] = process.argv;
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await (await browser.newContext({ viewport: { width: +w, height: +h } })).newPage();
await page.goto(pathToFileURL(path.resolve(file)).href + '#/1', { waitUntil: 'load' });
await page.waitForTimeout(1500);
const res = await page.evaluate((MIN) => {
  const st = document.createElement('style');
  st.textContent = '.fi { content-visibility: visible !important; }';
  document.head.appendChild(st);
  window.dispatchEvent(new Event('beforeprint'));
  const out = {};
  for (const frame of document.querySelectorAll('.frame')) {
    const fi = frame.querySelector('.fi');
    if (!fi) continue;
    const rows = [];
    const seen = new Set();
    const walker = document.createTreeWalker(fi, NodeFilter.SHOW_TEXT);
    let n;
    while ((n = walker.nextNode())) {
      if (!n.textContent.trim()) continue;
      const el = n.parentElement;
      if (!el || seen.has(el)) continue;
      seen.add(el);
      if (el.closest('.sr-only, [hidden], template, style, script')) continue;
      const cs = getComputedStyle(el);
      if (cs.display === 'none') continue;
      let ratio;
      if (el instanceof SVGElement) {
        const bb = el.getBBox ? el.getBBox() : null;
        const r = el.getBoundingClientRect();
        if (!bb || !bb.height) continue;
        ratio = r.height / bb.height;
      } else {
        const r = el.getBoundingClientRect();
        if (!el.offsetWidth) continue;
        ratio = r.width / el.offsetWidth;
      }
      const px = parseFloat(cs.fontSize) * ratio;
      if (px < MIN) {
        const vis = el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
        const cls = (el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className) || '';
        const host = el.closest('[class]');
        rows.push(`${px.toFixed(1)}px ${vis ? '' : '(hidden) '}<${el.tagName.toLowerCase()}${cls ? '.' + String(cls).trim().split(/\s+/).join('.') : ''}> in .${String(host?.className?.baseVal ?? host?.className ?? '').split(' ')[0]} "${n.textContent.trim().slice(0, 40)}"`);
      }
    }
    if (rows.length) out[frame.id] = rows;
  }
  return out;
}, +min);
for (const [id, rows] of Object.entries(res)) {
  console.log(`\n${id} (${rows.length})`);
  rows.slice(0, 40).forEach((r) => console.log('  ' + r));
}
console.log('\nframes with small text:', Object.keys(res).length);
await browser.close();
