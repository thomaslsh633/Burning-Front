// Serves the repository for the greybox and the game page (no dependencies): node tools/greybox/serve.js [port] [dir] →
// http://localhost:8080/greybox.html, http://localhost:8080/game.html (dir: another folder to serve, e.g. dist/web)
// Listens on every interface, so a phone on the same network can open http://<this computer's IP>:<port>/greybox.html.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json' };

export function createServer(dir = root) {
  return http.createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/+/, '') || 'greybox.html';
    const file = path.resolve(dir, rel);
    if (!file.startsWith(dir + path.sep) || !TYPES[path.extname(file)] || !fs.existsSync(file)) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'content-type': TYPES[path.extname(file)], 'cache-control': 'no-store' });
    fs.createReadStream(file).pipe(res);
  });
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const port = Number(process.argv[2] ?? 8080);
  createServer(process.argv[3] ? path.resolve(process.argv[3]) : root).listen(port, () => console.log(`greybox: http://localhost:${port}/greybox.html`));
}
