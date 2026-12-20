#!/usr/bin/env node
/**
 * Review gallery: every project card's front, with its Hairline figure live
 * in the frame, plus controls for autoplay, intensity, stroke and size. Writes
 * one self-contained page, hairline/gallery.html (not committed).
 *
 *   node hairline/build-gallery.mjs
 *
 * Reads what the app serves: public/hairline/kernel.js (the hairline-create
 * skill's engine, unchanged), public/hairline/figures/<figure>.js, each
 * project's `figure` in projects.json, and each figure's motion box in
 * src/components/hairline/figureFrames.json. After changing a figure, open the
 * gallery, run measureFigures() in the console (about 35s) and paste its JSON
 * into figureFrames.json so the cards frame the new motion.
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = (p) => fileURLToPath(new URL(p, import.meta.url));
const read = (p) => readFileSync(here(p), 'utf8');
const FIG_DIR = '../public/hairline/figures';
const BOXES = JSON.parse(read('../src/components/hairline/figureFrames.json'));

const sketch = await import(
  'data:text/javascript,' + encodeURIComponent(read('../src/components/sketch/sketchPaths.js'))
);
const projects = JSON.parse(read('../src/assets/json/projects.json')).sort(
  (a, b) => new Date(b.createdDate) - new Date(a.createdDate)
);

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const date = (d) => {
  const [y, m] = String(d || '').split('-').map(Number);
  return y && m ? `${MONTHS[m - 1]} '${String(y).slice(-2)}` : '';
};
const esc = (s) =>
  String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const script = (s) => s.replace(/<\/(script)/gi, '<\\/$1');

const card = (p) => {
  const w = sketch.makeWobble(sketch.seededRandom(p.id * 7919 + 13));
  const underline = sketch.sketchLine(2, 6, 150 + w(30), 5, 4, w);
  const frame = sketch.sketchBox(4, 4, 236, 182, 5, w);
  const inner = sketch.sketchBox(6, 6, 232, 179, 6, w);
  const fig = p.figure;
  const rot = ((p.id * 37) % 7) - 3;
  return `<figure class="card" style="--rot:${rot * 0.5}deg" data-figure="${fig}">
  <div class="sheet">
    <span class="tape"></span>
    <h2 class="title${p.title.length > 14 ? ' long' : ''}">${esc(p.title)}</h2>
    <svg class="underline" viewBox="0 0 160 10" aria-hidden="true"><path d="${underline}"/></svg>
    <div class="frame">
      <svg class="lines" viewBox="0 0 244 190" preserveAspectRatio="none" aria-hidden="true"><path d="${frame}"/><path class="in" d="${inner}"/></svg>
      <div class="hero"><div class="stage"></div><span class="read" aria-hidden="true"></span></div>
    </div>
    <p class="note">${esc(p.note)}</p>
    <span class="date">${date(p.createdDate)}</span>
  </div>
  <figcaption><b>${fig}</b> <span class="means"></span></figcaption>
</figure>`;
};

const names = projects.map((p) => p.figure).filter(Boolean);
const figures = names
  .filter((n) => existsSync(here(`${FIG_DIR}/${n}.js`)))
  .map((n) => `<script type="module" data-name="${n}">\n${script(read(`${FIG_DIR}/${n}.js`))}\n</script>`);

const page = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Project card figures</title>
<meta name="claude:search" content="A prototype gallery of 21 sketchbook-style project cards, each with a live isometric line figure in its frame that plays a short loop and answers the pointer. Hover a card's drawing to drive it; controls set intensity, stroke weight, size and autoplay. Looks like taped-in notebook pages on a grid canvas.">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link href="https://fonts.googleapis.com/css2?family=Cabin+Sketch:wght@700&family=Caveat:wght@700&family=Figtree:wght@400;700&display=swap" rel="stylesheet">
<style>
:root{color-scheme:light dark;--bg:light-dark(#fafaf5,#16150f);--grid:light-dark(rgba(0,0,0,.055),rgba(255,255,255,.05));--grid2:light-dark(rgba(0,0,0,.12),rgba(255,255,255,.09));--text:light-dark(#111,#eceae2);--muted:light-dark(#6b665c,#a39d90);--ink:#111;--yellow:#f5c842;--teal:#1f9e80}
:root[data-theme=light]{color-scheme:light}:root[data-theme=dark]{color-scheme:dark}
*{box-sizing:border-box;min-width:0}
body{margin:0;background:var(--bg);color:var(--text);font:16px/1.55 Figtree,system-ui,sans-serif;overflow-x:clip;
  background-image:linear-gradient(to right,var(--grid) 1px,transparent 1px),linear-gradient(to bottom,var(--grid) 1px,transparent 1px),linear-gradient(to right,var(--grid2) 1px,transparent 1px),linear-gradient(to bottom,var(--grid2) 1px,transparent 1px);
  background-size:32px 32px,32px 32px,160px 160px,160px 160px}
header{max-width:1240px;margin:0 auto;padding:40px 20px 8px}
h1{font:700 clamp(34px,5vw,50px)/1.05 'Cabin Sketch',cursive;margin:0}
header p{margin:10px 0 0;max-width:62ch;color:var(--muted)}
.bar{position:sticky;top:0;z-index:5;display:flex;flex-wrap:wrap;gap:8px 20px;align-items:center;max-width:1240px;margin:0 auto;padding:12px 20px;background:color-mix(in srgb,var(--bg) 88%,transparent);backdrop-filter:blur(6px)}
.bar label{display:flex;align-items:center;gap:8px;font-size:14px;color:var(--muted)}
.bar input[type=range]{width:120px;accent-color:var(--ink)}
.bar output{min-width:3ch;font-variant-numeric:tabular-nums;color:var(--text)}
.bar button{font:700 14px Figtree,sans-serif;min-height:40px;padding:0 14px;border:2px solid var(--text);border-radius:8px;background:transparent;color:var(--text);cursor:pointer}
.bar button[aria-pressed=true]{background:var(--text);color:var(--bg)}
.bar button:focus-visible,.bar input:focus-visible{outline:2px solid var(--teal);outline-offset:2px}
main{max-width:1240px;margin:0 auto;padding:24px 20px 80px;display:grid;grid-template-columns:repeat(auto-fill,minmax(calc(280px * var(--z,1)),1fr));gap:44px 28px;justify-items:center}
.card{margin:0;width:280px;zoom:var(--z,1)}
.sheet{position:relative;width:280px;height:380px;background:#fdfcf6;transform:rotate(var(--rot));transition:transform .18s ease;
  box-shadow:1px 2px 0 rgba(10,10,10,.08),3px 8px 16px rgba(10,10,10,.14);
  clip-path:polygon(0 0,100% 0,100% 97%,95% 99%,88% 97.5%,80% 99.5%,70% 97.8%,61% 99.4%,50% 97.6%,40% 99.5%,30% 97.7%,20% 99.3%,11% 97.8%,4% 99.4%,0 98%)}
.card:hover .sheet{transform:rotate(0) translate(-2px,-3px)}
.tape{position:absolute;top:-2px;left:50%;width:84px;height:22px;margin-left:-42px;background:rgba(245,200,66,.72);transform:rotate(-4deg)}
.title{position:absolute;left:20px;right:20px;top:20px;margin:0;font:700 28px/1.05 'Cabin Sketch',cursive;color:var(--ink);white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.title.long{font-size:23px;top:23px}
.underline{position:absolute;left:18px;top:54px;width:160px;height:10px;overflow:visible}
.underline path{fill:none;stroke:var(--yellow);stroke-width:5;stroke-linecap:round;opacity:.85}
.frame{position:absolute;left:18px;right:18px;top:74px;height:190px}
.lines{position:absolute;inset:0;width:100%;height:100%;overflow:visible}
.lines path{fill:none;stroke:var(--ink);stroke-width:1.6;stroke-linecap:round;opacity:.55;vector-effect:non-scaling-stroke}
.lines path.in{stroke-width:1;opacity:.3}
.hero{position:absolute;inset:12px;display:grid;place-items:center}
.stage{width:min(100%,calc(166px * 1.25));
  --hairline-plate:#fdfcf6;--hairline-hi:#111111;--hairline-edge:#7c766b;--hairline-mid:#b3ac9f;--hairline-lo:#dbd4c6;--hairline-stroke:var(--sw,1)}
.stage:empty::after{content:'drawing…';display:grid;place-items:center;aspect-ratio:5/4;font:700 20px Caveat,cursive;color:#a39d90}
.read{position:absolute;right:2px;top:-2px;font:700 15px/1 Caveat,cursive;color:#8a7a6a;pointer-events:none}
.note{position:absolute;left:22px;right:70px;top:280px;margin:0;font:700 22px/1.05 Caveat,cursive;color:var(--teal);transform:rotate(-3deg);transform-origin:left center}
.date{position:absolute;right:22px;bottom:22px;font:700 17px Caveat,cursive;color:#8a7a6a}
figcaption{margin:14px 4px 0;font-size:13px;line-height:1.45;color:var(--muted)}
figcaption b{color:var(--text)}
@media (prefers-reduced-motion:reduce){.sheet{transition:none}}
</style>
</head>
<body>
<header>
  <h1>Project card figures</h1>
  <p>Each card's drawing plays its own short loop while it is on screen. Move the pointer over a drawing to take over; leave and the loop comes back.</p>
</header>
<div class="bar" role="group" aria-label="Figure controls">
  <button id="play" type="button" aria-pressed="true">Autoplay</button>
  <label for="int">Intensity <input id="int" type="range" min="0" max="1" step="0.01" value="0.5"><output id="intv" for="int">0.5</output></label>
  <label for="sw">Stroke <input id="sw" type="range" min="0.6" max="1.8" step="0.05" value="1"><output id="swv" for="sw">1</output></label>
  <label for="zoom">Size <input id="zoom" type="range" min="1" max="2" step="0.25" value="1"><output id="zv" for="zoom">1×</output></label>
</div>
<main id="cards">
${projects.map(card).join('\n')}
</main>
<script id="hl-kernel">
${script(read('../public/hairline/kernel.js'))}
</script>
<script>
{
  // Each figure module ends with hairline({ ... }): collect them by name
  window.FIGS = {};
  window.hairline = (fig) => { window.FIGS[fig.name] = fig; };
}
</script>
${figures.join('\n')}
<script type="module">
{
  const $ = (id) => document.getElementById(id);
  const at = (range, i) => {
    const [lo, mid, hi] = range;
    return i <= 0.5 ? lo + (i / 0.5) * (mid - lo) : mid + ((i - 0.5) / 0.5) * (hi - mid);
  };
  HL.inject(document);
  const mounted = [];

  // Figures are fitted to a 400 x 320 box with room for their widest pose, so at
  // card size the rest pose can sit small. Scale the stage (not the drawing) so
  // the rest pose fills the hero; the kernel reads the pointer from the stage's
  // client rect, so hover stays exact. ZOOM caps or overrides per figure.
  // BOX: each figure's ink box over a full tour, in viewBox units (from #measure).
  // Without one, the rest pose is framed with a margin for motion.
  const BOX = ${JSON.stringify(BOXES)};
  const frameTo = (stage, svg, name) => {
    const hero = stage.parentElement;
    const uw = (400 * hero.clientWidth) / stage.offsetWidth, uh = (320 * hero.clientHeight) / stage.offsetHeight;
    let box = BOX[name], room = 0.97;
    if (!box) {
      const b = svg.getBBox();
      if (!b.width || !b.height) return;
      box = [b.x, b.y, b.x + b.width, b.y + b.height];
      room = 0.82;
    }
    const [x0, y0, x1, y1] = box;
    const s = Math.max(1, Math.min(1.6, (room * uw) / (x1 - x0), (room * uh) / (y1 - y0)));
    const tx = -(((x0 + x1) / 2 - 200) / 400) * 100 * s;
    const ty = -(((y0 + y1) / 2 - 160) / 320) * 100 * s;
    stage.style.transform = 'translate(' + tx.toFixed(2) + '%,' + ty.toFixed(2) + '%) scale(' + s.toFixed(3) + ')';
  };

  // #measure (or measureFigures() in the console): let every tour run two laps, then print
  // fresh JSON for src/components/hairline/figureFrames.json. Rerun after a figure changes.
  const measure = async () => {
    const pre = document.createElement('pre');
    pre.style.cssText = 'position:fixed;inset:auto 12px 12px auto;max-width:60ch;max-height:50vh;overflow:auto;background:#111;color:#eee;padding:12px;font-size:12px;z-index:9;white-space:pre-wrap';
    document.body.append(pre);
    document.documentElement.style.setProperty('--z', '0.4');
    const acc = {};
    const t0 = performance.now();
    while (performance.now() - t0 < 32000) {
      for (const m of mounted) {
        const b = m.stage.querySelector('svg').getBBox(), a = (acc[m.fig.name] ||= [1e9, 1e9, -1e9, -1e9]);
        a[0] = Math.min(a[0], b.x); a[1] = Math.min(a[1], b.y);
        a[2] = Math.max(a[2], b.x + b.width); a[3] = Math.max(a[3], b.y + b.height);
      }
      pre.textContent = 'measuring… ' + Math.round((performance.now() - t0) / 1000) + 's';
      await new Promise((r) => setTimeout(r, 80));
    }
    for (const k in acc) acc[k] = acc[k].map((v) => Math.round(v));
    pre.textContent = JSON.stringify(acc, null, 2);
    console.log(JSON.stringify(acc, null, 2));
    document.documentElement.style.setProperty('--z', '1');
  };
  let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  $('play').setAttribute('aria-pressed', String(playing));

  for (const el of document.querySelectorAll('.card')) {
    const fig = FIGS[el.dataset.figure];
    if (!fig) continue;
    const stage = el.querySelector('.stage'), out = el.querySelector('.read');
    el.querySelector('.means').textContent = fig.means;
    stage.setAttribute('data-hairline', fig.name);
    stage.setAttribute('role', 'img');
    stage.setAttribute('aria-label', fig.means);
    const svg = HL.mk('svg', { viewBox: '0 0 400 320', 'aria-hidden': 'true' }, stage);
    const read = { set textContent(v) { out.textContent = v && v !== 'rest' ? String(v) : ''; }, get textContent() { return out.textContent || 'rest'; } };
    try {
      const handle = fig.mount({ stage, svg, read }, at(fig.range, 0.5));
      const m = { fig, stage, handle, tour: null };
      frameTo(stage, svg, fig.name);
      if (playing) m.tour = HL.tour(stage, fig.tour || HL.LAP);
      mounted.push(m);
    } catch (err) {
      stage.textContent = 'error: ' + err.message;
      console.error(fig.name, err);
    }
  }

  window.measureFigures = measure;
  if (location.hash === '#measure') {
    if (!playing) $('play').click();
    measure();
  }

  $('play').addEventListener('click', () => {
    playing = !playing;
    $('play').setAttribute('aria-pressed', String(playing));
    for (const m of mounted) {
      if (playing && !m.tour) m.tour = HL.tour(m.stage, m.fig.tour || HL.LAP);
      else if (!playing && m.tour) { m.tour.stop(); m.tour = null; }
    }
  });
  $('int').addEventListener('input', (e) => {
    const i = Number(e.target.value);
    $('intv').textContent = i.toFixed(2);
    for (const m of mounted) m.handle.set(Math.round(at(m.fig.range, i) * 1000) / 1000);
  });
  $('sw').addEventListener('input', (e) => {
    $('swv').textContent = e.target.value;
    document.documentElement.style.setProperty('--sw', e.target.value);
  });
  $('zoom').addEventListener('input', (e) => {
    $('zv').textContent = e.target.value + '×';
    document.documentElement.style.setProperty('--z', e.target.value);
  });
}
</script>
</body>
</html>
`;

writeFileSync(here('./gallery.html'), page);
console.log(`gallery.html: ${figures.length} of ${names.length} figures`);
