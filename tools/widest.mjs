// Lists elements wider than the viewport on a phone, for each pack.
// Usage: node tools/widest.mjs <index.html> [packs]
import { chromium } from 'playwright-core';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
const [file, list] = process.argv.slice(2);
const browser = await chromium.launch({ channel: 'msedge', headless: true });
const page = await (await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true })).newPage();
const base = pathToFileURL(path.resolve(file)).href;
await page.goto(base);
const packs = list ? list.split(',') : await page.evaluate(() => Object.keys(window.PACKS));
for (const p of packs) {
  await page.goto(base + '?pack=' + p);
  await page.waitForTimeout(1200);
  const out = await page.evaluate(() => {
    const W = innerWidth, res = [];
    document.querySelectorAll('#viewport *').forEach((el) => {
      const r = el.getBoundingClientRect();
      if (r.width && r.right > W + 1 && !el.closest('.flow-scroll')) res.push(`${(el.closest('.frame') || {dataset:{}}).dataset.layout} <${el.tagName.toLowerCase()} class="${el.className}"> right=${Math.round(r.right)}`);
    });
    return { sw: document.querySelector('#viewport').scrollWidth, res: res.slice(0, 12) };
  });
  console.log(p, 'scrollWidth', out.sw, '\n  ' + out.res.join('\n  '));
}
await browser.close();
