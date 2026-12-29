// Renders frames of a deck's 3D film to images, to look at them before presenting.
//   node deck-kit/film/frames.mjs <deck> [film-id] --at 2,9.5,20 --out <folder>    those times (film seconds), as PNG
//   node deck-kit/film/frames.mjs <deck> [film-id] --sheet 12 --out <folder>       12 frames spread over the film, on one contact sheet
//   node deck-kit/film/frames.mjs <deck> [film-id] --poster                        writes the film's poster file, without text (all languages)
//   node deck-kit/film/frames.mjs <deck> [film-id] --time                          milliseconds per frame, act by act
// Options: --pack swiss, --lang fr. Build the deck first. Needs Microsoft Edge, like the other tools.
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
const { chromium } = createRequire(new URL('../tools/', import.meta.url))('playwright-core');

const args = process.argv.slice(2), opt = (n) => { const i = args.indexOf('--' + n); return i < 0 ? null : args[i + 1]; }, has = (n) => args.includes('--' + n);
const plain = args.filter((a, i) => !a.startsWith('--') && !(i && args[i - 1].startsWith('--') && !['--poster', '--time'].includes(args[i - 1])));
const deck = path.resolve(plain[0] || '.'), out = path.resolve(opt('out') || path.join(deck, 'review')), file = path.join(deck, 'index.html');
if (!fs.existsSync(file)) { console.error(`missing ${file}: build the deck first`); process.exit(1); }
const browser = await chromium.launch({ channel: 'msedge', headless: true, args: ['--force-color-profile=srgb', '--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } }), logs = [];
page.on('pageerror', (e) => logs.push(e.message)); page.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !/ERR_FILE_NOT_FOUND/.test(m.text())) logs.push(m.text()); });
await page.goto(`${pathToFileURL(file).href}?${new URLSearchParams({ ...(opt('pack') && { pack: opt('pack') }), ...(opt('lang') && { lang: opt('lang') }) })}`, { waitUntil: 'load' }); await page.waitForTimeout(1200);
const info = await page.evaluate((want) => { const id = want || Object.keys(window.FILM?.films || {})[0], f = window.FILM?.films[id], n = [...document.querySelectorAll('.frame')].findIndex((e) => e.querySelector(`.film[data-film="${id}"]`)); return f && { id, T: f.T, acts: f.acts, poster: f.poster, still: f.still ?? f.T.end, n: n + 1 }; }, plain[1]);
if (!info) { console.error(`no film ${plain[1] || ''} in ${file}`); process.exit(1); }
await page.evaluate((n) => { location.hash = '#/' + n; }, info.n); await page.waitForTimeout(1500);
const shot = async (t, bare = false, type = 'image/png') => Buffer.from((await page.evaluate(([id, t, bare, type]) => { const w = document.querySelector(`.frame.is-current .film[data-film="${id}"]`), gl = w.querySelector('.film-gl'), cv = w.querySelector('.film-2d'); window.FILM.bare = bare; w.film.pause(t); const c = Object.assign(document.createElement('canvas'), { width: 1920, height: 1080 }), x = c.getContext('2d'); x.drawImage(gl, 0, 0); x.drawImage(cv, 0, 0, 1920, 1080); window.FILM.bare = false; return c.toDataURL(type, 0.86); }, [info.id, t, bare, type])).split(',')[1], 'base64');
const save = (name, b) => { fs.mkdirSync(path.dirname(name), { recursive: true }); fs.writeFileSync(name, b); console.log(name); }, mark = (t) => t.toFixed(1).padStart(5, '0').replace('.', '_');
if (has('poster')) { if (!info.poster) console.error('the film has no poster field'); else save(path.join(deck, info.poster), await shot(info.still, true, 'image/jpeg')); }
if (opt('at')) for (const t of opt('at').split(',').map(Number)) save(path.join(out, `film-${info.id}-${mark(t)}.png`), await shot(t));
if (opt('sheet')) {
  const n = Number(opt('sheet')), ts = Array.from({ length: n }, (_, i) => info.T.open + ((i + 0.5) / n) * (info.T.end - info.T.open)), list = []; for (const t of ts) list.push([t.toFixed(1), (await shot(t, false, 'image/jpeg')).toString('base64')]);
  const url = await page.evaluate(async (list) => { const k = 3, w = 800, h = 450, c = Object.assign(document.createElement('canvas'), { width: w * k, height: h * Math.ceil(list.length / k) }), x = c.getContext('2d'); for (let i = 0; i < list.length; i++) { const im = new Image(); im.src = 'data:image/jpeg;base64,' + list[i][1]; await im.decode(); const a = (i % k) * w, b = Math.floor(i / k) * h; x.drawImage(im, a, b, w, h); x.font = '600 24px monospace'; x.fillStyle = '#000'; x.fillRect(a, b, 88, 36); x.fillStyle = '#fff'; x.fillText(list[i][0], a + 12, b + 26); } return c.toDataURL('image/jpeg', 0.88); }, list); save(path.join(out, `film-${info.id}-sheet.jpg`), Buffer.from(url.split(',')[1], 'base64'));
}
if (has('time')) for (const [i, [k, name]] of info.acts.entries()) { const a = info.T[k], b = info.acts[i + 1] ? info.T[info.acts[i + 1][0]] : info.T.end; const ms = await page.evaluate(([id, a, b]) => { const w = document.querySelector(`.frame.is-current .film[data-film="${id}"]`), gl = w.querySelector('.film-gl').getContext('webgl2'), px = new Uint8Array(4), sync = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); w.film.pause(a); sync(); const t0 = performance.now(); for (let i = 0; i < 12; i++) { w.film.pause(a + ((b - a) * i) / 12); sync(); } return (performance.now() - t0) / 12; }, [info.id, a, b]); console.log(`${ms.toFixed(1).padStart(6)} ms  ${name}`); }
if (logs.length) { console.log('PAGE MESSAGES:\n  ' + [...new Set(logs)].join('\n  ')); process.exitCode = 1; }
await browser.close();
