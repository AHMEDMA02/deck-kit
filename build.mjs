// Builds one presentation folder into a single offline index.html.
//
//   node build.mjs <deck-folder>                 pack from CONFIG.PACK (default: canvas)
//   node build.mjs <deck-folder> --pack swiss    override the pack
//   node build.mjs <deck-folder> --packs all     embed every pack; switch live with K or ?pack=<id>
//   node build.mjs --list                        list the packs
//
// The deck folder holds config.js and content.js (plus optional content.<lang>.js,
// data.js for large generated data, and an assets/ folder). The engine, layouts, packs and fonts come from the kit,
// so a deck never copies them. A deck that also holds film.js gets the 3D film engine (film/FILM.md); no other deck carries it.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const KIT = path.dirname(fileURLToPath(import.meta.url));
const SRC = path.join(KIT, 'src');
const THEMES = path.join(KIT, 'themes');
const FONT_DIR = path.join(KIT, 'assets', 'fonts');
const args = process.argv.slice(2);
const flag = (name) => { const i = args.indexOf(name); return i >= 0 ? args[i + 1] : undefined; };
const read = (dir, f) => fs.readFileSync(path.join(dir, f), 'utf8');

const allPacks = fs.readdirSync(THEMES).filter((d) => fs.existsSync(path.join(THEMES, d, 'theme.json'))).sort();
const loadPack = (id) => {
  if (!allPacks.includes(id)) { console.error(`unknown pack "${id}". Packs: ${allPacks.join(', ')}`); process.exit(1); }
  return { ...JSON.parse(read(path.join(THEMES, id), 'theme.json')), id };
};

if (args.includes('--list')) {
  for (const id of allPacks) { const p = loadPack(id); console.log(`${id.padEnd(10)} ${p.name} · ${p.stage} · ${p.mode} · ${p.summary}`); }
  process.exit(0);
}

const positional = args.filter((a, i) => !a.startsWith('--') && !(i > 0 && args[i - 1].startsWith('--') && args[i - 1] !== '--list'));
const DECK_DIR = path.resolve(positional[0] || path.join(KIT, 'example'));
const OUT = path.join(DECK_DIR, 'index.html');
const need = (f) => { if (!fs.existsSync(path.join(DECK_DIR, f))) { console.error(`missing ${path.join(DECK_DIR, f)}`); process.exit(1); } };
need('config.js'); need('content.js');

const config = read(DECK_DIR, 'config.js');
const content = read(DECK_DIR, 'content.js');
const configPack = (config.match(/\bPACK:\s*['"]([\w-]+)['"]/) || [])[1];
const chosen = flag('--pack') || configPack || 'canvas';
const ids = flag('--packs') === 'all' ? [chosen, ...allPacks.filter((p) => p !== chosen)] : [chosen];
const packs = ids.map(loadPack);

// Fonts are embedded as data URIs: Chromium refuses @font-face files over file:// (CORS),
// and the deck must work when opened by double-click. Only the packs' own fonts are embedded.
const fontSeen = new Set();
const fontsCSS = packs.flatMap((p) => p.fonts || []).filter((f) => !fontSeen.has(f.file) && fontSeen.add(f.file)).map((f) => {
  const b64 = fs.readFileSync(path.join(FONT_DIR, f.file)).toString('base64');
  return `@font-face { font-family: "${f.family}"; src: url(data:font/woff2;base64,${b64}) format("woff2"); ${f.style ? `font-style: ${f.style};` : ''} ${f.descriptors || ''} font-display: swap; }`;
}).join('\n');

// 3D film engine: opt-in, embedded only when the deck has a film.js.
const film = fs.existsSync(path.join(DECK_DIR, 'film.js')) ? read(DECK_DIR, 'film.js') : '';
if (!film && /\blayout:\s*['"]film['"]/.test(content)) { console.error("layout 'film' needs a film.js in the deck folder, see film/FILM.md"); process.exit(1); }
const ENGINE = ['icons.js', 'util.js', 'actors.js', 'deck.js', 'engine.js', 'layouts.js', ...(film ? ['../film/layout.js'] : []), 'main.js'];
const STYLES = ['styles.css', 'styles.layouts.css', 'styles.draw.css', 'styles.zz.css', 'styles.stage.css', ...(film ? ['../film/film.css'] : [])];
// Optional deck data (e.g. terrain mosaics from tools/terrain.py), inlined before content.js.
const data = fs.existsSync(path.join(DECK_DIR, 'data.js')) ? read(DECK_DIR, 'data.js') : '';
const extraLangs = fs.readdirSync(DECK_DIR).filter((f) => /^content\.[a-z]{2}\.js$/.test(f)).sort();

// Title for the tab: read DECK.title without executing the content.
const title = (content.match(/\btitle:\s*(['"`])((?:(?!\1).)*)\1/) || [])[2] || 'Presentation';
const lang = (content.match(/\blang:\s*['"]([a-z]{2})['"]/) || [])[1] || 'en';
const escHTML = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;');
const packData = Object.fromEntries(packs.map(({ fonts, summary, fit, ...p }) => [p.id, p]));
const first = packs[0];

const html = `<!doctype html>
<html lang="${lang}" data-theme="${first.mode === 'light' ? 'light' : 'dark'}" data-pack="${first.id}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="color-scheme" content="dark light">
<title>${escHTML(title)}</title>
<style>
${STYLES.map((f) => read(SRC, f)).join('\n')}
</style>
${packs.map((p) => `<!-- THEME PACK: ${p.id} (${p.name}) -->\n<style id="pack-${p.id}">\n${read(path.join(THEMES, p.id), 'theme.css')}\n</style>`).join('\n')}
</head>
<body>
${read(SRC, 'body.html')}
<!-- ============================================================
     CONFIG: presenter, language, duration, pack, theme hues
     ============================================================ -->
<script id="deck-config">
${config}
</script>
<script id="deck-packs">
window.PACKS = ${JSON.stringify(packData)};
</script>
<!-- ============================================================
     DRAW: helpers for drawn, animated scenes (window.DRAW), used by content
     ============================================================ -->
<script id="deck-draw">
${read(SRC, 'draw.js')}
</script>
${data ? `<script id="deck-data">
${data}
</script>` : ''}
<!-- ============================================================
     CONTENT: every slide, its layout, its text and speaker notes
     ============================================================ -->
<script id="deck-content">
${content}
</script>
${extraLangs.map((f) => `<!-- CONTENT, second language (${f}): merged slide by slide -->\n<script id="deck-${f.replace(/\.js$/, '').replace('.', '-')}">\n${read(DECK_DIR, f)}\n</script>`).join('\n')}
${film ? `<!-- ============================================================
     FILM: 3D film engine (window.FILM), then this deck's films (film.js)
     ============================================================ -->
<script id="deck-film-engine">
${read(path.join(KIT, 'film'), 'film.js')}
</script>
<script id="deck-film">
${film}
</script>
` : ''}<!-- Fonts (SIL OFL), embedded -->
<style id="deck-fonts">
${fontsCSS}
</style>
<!-- ============================================================
     ENGINE: stage, navigation, layouts, presenter (do not edit per deck)
     ============================================================ -->
<script id="deck-engine">
(() => {
'use strict';
${ENGINE.map((f) => `/* ---- ${f} ---- */\n${read(SRC, f)}`).join('\n')}
})();
</script>
</body>
</html>
`;
fs.writeFileSync(OUT, html);
console.log(`built ${OUT} (${(fs.statSync(OUT).size / 1024).toFixed(1)} KB) · pack ${ids.join(', ')}${extraLangs.length ? ' + ' + extraLangs.join(', ') : ''}${film ? ' + 3D film' : ''}`);
