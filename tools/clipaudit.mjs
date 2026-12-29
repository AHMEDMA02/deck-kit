// Usage: node clipaudit.mjs <index.html> [lang]
// Finds boxes whose content is wider or taller than the box itself, with every build step applied:
// clipped text (overflow hidden/auto) and spill (overflow visible, content wider than its box).
import { chromium } from 'playwright-core';
import { pathToFileURL } from 'node:url';
import path from 'node:path';

const [, , file, lang = 'en'] = process.argv;
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await (await browser.newContext({ viewport: { width: 1920, height: 1080 } })).newPage();
page.on('pageerror', (e) => console.log('[pageerror]', e.message));
await page.goto(pathToFileURL(path.resolve(file)).href + `?lang=${lang}#/1`, { waitUntil: 'load' });
await page.waitForTimeout(1500);
const out = await page.evaluate(() => {
  const st = document.createElement('style');
  st.textContent = '.fi { content-visibility: visible !important; } * { transition: none !important; }';
  document.head.appendChild(st);
  window.dispatchEvent(new Event('beforeprint'));
  const rows = [];
  document.querySelectorAll('.frame .fi').forEach((fi) => {
    const id = fi.closest('.frame').id;
    fi.querySelectorAll('*').forEach((el) => {
      if (el.closest('.actor, .pin, .selbox, .packet, .sr-only, svg, .flow-scroll, [hidden]')) return;
      if (!el.checkVisibility({ opacityProperty: true, visibilityProperty: true })) return;
      const cs = getComputedStyle(el);
      if (cs.display === 'inline' || cs.display === 'contents') return;
      const dx = el.scrollWidth - el.clientWidth, dy = el.scrollHeight - el.clientHeight;
      if (dx <= 2 && dy <= 2) return;
      const clipped = cs.overflowX !== 'visible' || cs.overflowY !== 'visible';
      if (!clipped && !/nowrap|pre/.test(cs.whiteSpace)) return;
      if (!el.textContent.trim()) return;
      const cls = String(el.className && el.className.baseVal !== undefined ? el.className.baseVal : el.className || '').trim().split(/\s+/).filter(Boolean).join('.');
      rows.push(`${id}\t${clipped ? 'CLIPPED' : 'spill'}\t+${dx}x +${dy}y\t${el.tagName.toLowerCase()}${cls ? '.' + cls : ''}\t"${el.textContent.trim().replace(/\s+/g, ' ').slice(0, 50)}"`);
    });
  });
  return rows;
});
console.log(out.length ? out.join('\n') : 'no clipped or spilling boxes');
console.log(`\n${lang}: ${out.length} boxes`);
await browser.close();
