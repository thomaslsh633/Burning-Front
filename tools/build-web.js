// The web build (dev plan D3 step 5): copies what the game page needs into dist/web — game.html, the manifest, service
// worker and icons, the browser code (src/app, logic, presentation, services) and the game data it fetches — plus an
// index.html that opens the game, ready for GitHub Pages or any static host. No bundling: the browser loads ES modules.
// usage: node tools/build-web.js → dist/web
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { gameFiles, LOCAL_FIGURES } from '../src/services/data/index.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), out = path.join(root, 'dist/web');
const KEEP = ['.js', '.css', '.json', '.html', '.webmanifest', '.svg', '.png'];
// posix joins: the names are also URLs (the service worker's cache list), so no backslashes on Windows
const walk = dir => fs.readdirSync(path.join(root, dir), { withFileTypes: true })
  .flatMap(e => (e.isDirectory() ? walk(path.posix.join(dir, e.name)) : KEEP.includes(path.extname(e.name)) ? [path.posix.join(dir, e.name)] : []));

export function webFiles() {
  return ['game.html', 'manifest.webmanifest', 'sw.js', ...walk('icons'), ...['app', 'logic', 'presentation', 'services'].flatMap(d => walk(`src/${d}`)),
    ...gameFiles(), 'data/generated/i18n.json', 'data/art/credits.json', ...walk('data/generated/maps'), ...walk('data/generated/missions'),
    ...(fs.existsSync(path.join(root, LOCAL_FIGURES)) ? walk(LOCAL_FIGURES) : [])];   // local-only figures: on this machine only (git-ignored, so never on Pages)
}

/** Write dist/web. → { files, bytes } */
export function buildWeb() {
  fs.rmSync(out, { recursive: true, force: true });
  const files = webFiles();
  for (const f of files) { fs.mkdirSync(path.dirname(path.join(out, f)), { recursive: true }); fs.copyFileSync(path.join(root, f), path.join(out, f)); }
  if (!fs.existsSync(path.join(root, LOCAL_FIGURES))) {   // no local figures here: an empty index, so the page's probe finds none instead of a 404
    const index = path.posix.join(LOCAL_FIGURES, 'index.json');
    fs.mkdirSync(path.join(out, LOCAL_FIGURES), { recursive: true }); fs.writeFileSync(path.join(out, index), '{}\n'); files.push(index);
  }
  const sw = path.join(out, 'sw.js');   // the service worker keeps every file at install (offline from the first visit)
  fs.writeFileSync(sw, fs.readFileSync(sw, 'utf8').replace('const FILES = [];', `const FILES = ${JSON.stringify(['./', ...files])};`));
  fs.writeFileSync(path.join(out, 'index.html'), '<!doctype html><meta charset="utf-8"><meta http-equiv="refresh" content="0; url=game.html"><title>Burning Front</title><a href="game.html">Burning Front</a>\n');
  return { files, bytes: files.reduce((n, f) => n + fs.statSync(path.join(out, f)).size, 0) };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { files, bytes } = buildWeb();
  console.log(`dist/web: ${files.length + 1} files, ${(bytes / 1048576).toFixed(1)} MB`);
}
