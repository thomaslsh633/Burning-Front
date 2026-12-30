// D3 gate rehearsal (dev plan D3-6, ui-ux-plan §12): the web build (dist/web) on an emulated mid-range phone — Pixel 7
// held landscape, touch, CPU ×4, a 4G network with gzip as GitHub Pages serves it. Measures the cold load to the first
// battle frame, then plays a whole hot-seat match through the real page (store, event playback, curtains, autosave) with
// the greybox player (player.js) on both sides, recording frame times while events play, page errors and refused
// commands; finally reloads offline to check the service worker. It cannot judge readability or mis-taps: that part of
// the gate is the developer's own match on a real phone (docs/d3-gate.md).
// usage: node tools/greybox/phone.js [maxTurns=40] [port=8090] → reports/greybox/phone.md
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import { buildWeb } from '../build-web.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..'), dist = path.join(root, 'dist/web');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.json': 'application/json', '.css': 'text/css', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };
const NET = { name: '4G (9 Mbps down, 60 ms)', latency: 60, downloadThroughput: (9e6 / 8), uploadThroughput: (1.5e6 / 8) };

/** dist/web, plus the player (a test tool, not part of the game), gzipped like a static host. */
function serve(port) {
  return new Promise(ok => {
    const server = http.createServer((req, res) => {
      const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'index.html';
      const file = rel === 'tools/greybox/player.js' ? path.join(root, rel) : path.resolve(dist, rel);
      if (!(file.startsWith(dist + path.sep) || rel === 'tools/greybox/player.js') || !fs.existsSync(file) || !TYPES[path.extname(file)]) { res.writeHead(404); return res.end(); }
      const body = fs.readFileSync(file), gz = /gzip/.test(req.headers['accept-encoding'] ?? '');
      res.writeHead(200, { 'content-type': TYPES[path.extname(file)], 'cache-control': 'no-cache', ...(gz ? { 'content-encoding': 'gzip' } : {}) });
      res.end(gz ? zlib.gzipSync(body) : body);
    }).listen(port, () => ok(server));
  });
}

const pct = (xs, p) => { const s = [...xs].sort((a, b) => a - b); return s.length ? s[Math.min(s.length - 1, Math.floor(s.length * p))] : 0; };

async function rehearse(maxTurns, port) {
  const { chromium, devices } = createRequire(import.meta.url)('playwright');
  const phone = devices['Pixel 7'], view = { width: phone.viewport.height, height: phone.viewport.width };   // landscape
  const browser = await chromium.launch(), ctx = await browser.newContext({ ...phone, viewport: view, screen: { width: view.width, height: view.height } });
  const page = await ctx.newPage(), cdp = await ctx.newCDPSession(page), errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errors.push(m.text()); });
  await cdp.send('Network.enable');
  await cdp.send('Network.emulateNetworkConditions', { offline: false, latency: NET.latency, downloadThroughput: NET.downloadThroughput, uploadThroughput: NET.uploadThroughput });
  await cdp.send('Emulation.setCPUThrottlingRate', { rate: 4 });
  const url = `http://localhost:${port}/game.html?map=test32&blue=american&red=german&seed=1&lang=ko`;
  const t0 = Date.now();
  await page.goto(url);
  await page.waitForFunction(() => window.game?.store, null, { timeout: 60000 });
  const loadMs = Date.now() - t0;
  await page.evaluate(() => navigator.serviceWorker?.ready);
  // the match: the greybox player takes both sides' turns; each turn's events play (at most 4 s, then skipped), curtains lifted
  const match = await page.evaluate(async maxTurns => {
    const { playTurn } = await import('/tools/greybox/player.js'), { createRng } = await import('/src/services/rng/index.js');
    const g = window.game, pick = createRng(7919), stats = { produced: {}, destroyed: {}, commands: 0, refused: {}, used: {}, invariants: [] };
    const frames = [], wait = ms => new Promise(r => setTimeout(r, ms));
    let last = performance.now(), on = true;
    const tick = t => { if (g.animator.busy()) frames.push(t - last); last = t; if (on) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
    let error = null;
    try {
      while (!g.store.getState().match.over && g.store.getState().match.turn <= maxTurns) {
        let end = null;   // the turn's events play before EndTurn (a hand-over raises the curtain and skips what is left)
        const held = { getState: () => g.store.getState(), dispatch: cmd => (cmd.type === 'EndTurn' ? ((end = cmd), {}) : g.store.dispatch(cmd)) };
        if (!playTurn(held, g.data, pick, stats) || !end) break;
        for (let waited = 0; g.animator.busy() && waited < 4000; waited += 100) await wait(100);
        g.route({ type: 'playback', id: 'skip' });
        if (g.store.dispatch(end).error) break;
        g.route({ type: 'playback', id: 'curtain' });
        await wait(50);
      }
    } catch (e) { error = e.message; }
    on = false;
    // the frame's own work (JS): a drawn frame with events playing, timed directly; a frame shown between two, so the
    // canvas rasterises each one then (back to back, one draw paid for the twenty before it)
    const s0 = g.store.getState(), u = Object.values(s0.units).find(x => x.team), draw = [];
    if (u) g.animator.push([{ type: 'Moved', unit: u.id, from: u.pos, to: u.pos, facing: u.facing }], s0);
    for (let i = 0; i < 30; i++) { const a = performance.now(); g.drawMap(); draw.push(performance.now() - a); g.animator.step(1); await new Promise(r => requestAnimationFrame(r)); }
    g.animator.skip();
    const s = g.store.getState();
    return { frames, draw, stats, error, turn: s.match.turn, over: s.match.over, result: !document.querySelector('.hud-result').hidden,
      autosave: localStorage.getItem('burning_front.save.auto') != null };
  }, maxTurns);
  // offline: the service worker serves the page and every file
  await ctx.setOffline(true);
  await page.reload();
  const offline = await page.waitForFunction(() => window.game?.store || window.game?.show, null, { timeout: 30000 }).then(() => true, () => false);
  await browser.close();
  return { loadMs, match, offline, errors };
}

function markdown(r, build, maxTurns) {
  const f = r.match.frames, s = r.match.stats;
  const refused = Object.entries(s.refused).map(([k, v]) => `${k} ${v}`).join(', ') || 'none';
  return ['# D3 gate rehearsal: emulated phone', '',
    `Generated by \`node tools/greybox/phone.js ${maxTurns}\`: the web build (${build.files.length + 1} files, ${(build.bytes / 1048576).toFixed(1)} MB before gzip) on an emulated Pixel 7 held landscape (touch), CPU ×4, ${NET.name}, headless Chromium (software rendering: frame times are pessimistic). Gate targets (dev plan §6): 60 fps on 32×24, load under 5 s, offline.`, '',
    '| Check | Result | Target |', '| --- | --- | --- |',
    `| Cold load to the first battle frame | ${(r.loadMs / 1000).toFixed(1)} s | under 5 s |`,
    `| Frame work (JS: draw with events playing) | median ${pct(r.match.draw, 0.5).toFixed(1)} ms, 95th percentile ${pct(r.match.draw, 0.95).toFixed(1)} ms | well under 16.7 ms |`,
    `| Frame interval while events play (headless, no GPU) | ${f.length} frames, median ${pct(f, 0.5).toFixed(1)} ms, 95th percentile ${pct(f, 0.95).toFixed(1)} ms | 16.7 ms (60 fps): judge on the real phone |`,
    `| Match (greybox player both sides, test32) | ${r.match.over ? `${r.match.over.winner ?? 'draw'} won (${r.match.over.reason}) in turn ${r.match.turn}` : `no result by turn ${r.match.turn}`}; result screen ${r.match.result ? 'shown' : 'not shown'} | ends with a result screen |`,
    `| Commands | ${s.commands}, refused: ${refused} | refusals are the player trying things |`,
    `| Unit invariants broken | ${s.invariants.length} | 0 |`,
    `| Page errors | ${r.errors.length + (r.match.error ? 1 : 0)} | 0 |`,
    `| Offline reload | ${r.offline ? 'loads' : 'fails'} | loads |`, '',
    'Without a GPU, showing the map canvas each frame (and smooth scrolling it) costs headless Chromium far more than the frame\'s own work; a phone composites the canvas on its GPU. The interval row is a floor, not the phone\'s frame rate: the 60 fps check is the real-phone match (docs/d3-gate.md).', '',
    ...(r.match.error ? [`Match error: ${r.match.error}`, ''] : []), ...r.errors.slice(0, 10).map(e => `- ${e}`), ''].join('\n');
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const maxTurns = Number(process.argv[2] ?? 40), port = Number(process.argv[3] ?? 8090);
  const build = buildWeb(), server = await serve(port);
  const r = await rehearse(maxTurns, port);
  server.close();
  fs.mkdirSync(path.join(root, 'reports/greybox'), { recursive: true });
  fs.writeFileSync(path.join(root, 'reports/greybox/phone.md'), markdown(r, build, maxTurns));
  console.log(markdown(r, build, maxTurns));
}
