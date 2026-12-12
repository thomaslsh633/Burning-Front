// Builds the local-only base figures (docs/infantry-art-plan.md §1-3) from the fitted captures: for every faction file
// in tools/cod/bases, each soldier's glTF (tools/cod/fit.py: <fits>/<variant>/<variant>.gltf, the pack's soldier n is
// variant <pack key>_<n>) is imported (tools/import-figure.js) and zoned with its base's rules (zones.js), then
//   data/art/local/<variant>.json   the figure (git-ignored: a non-free derivative, never committed or published); a soldier
//                                   in no base only lends his face: his file keeps the head and nothing else
//   data/art/local/index.json       { bases: { <base>: [variant] }, faces: { <pool>: [variant] } }: the faction file's pool,
//                                   each distinct face once (packs repeat some heads).
// node tools/cod/build-local.js --fits <dir> --hands <reference figure.json> [--only us_1,wh_2]
// Faction file: { faces: <pool name>, pool: [the soldiers whose heads the squads wear], packs: { <key>: { pack: <folder>, soldiers: n } }, defaults: {rules}, bases: { <base>:
// { variants: [id], ...rules } }, variants: { <id>: {rules} } } (rules: zones.js); a variant's rules are the defaults,
// then its base's, then its own.
import fs from 'node:fs';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { zoneCapture } from './zones.js';
import { LOCAL_FIGURES } from '../../src/services/data/index.js';

const here = path.dirname(fileURLToPath(import.meta.url)), root = path.resolve(here, '../..');
const read = f => JSON.parse(fs.readFileSync(f, 'utf8'));

/** A faction file → [{ id, base, rules }] for every variant of every base, then every other soldier of its pool (base null: a face only). */
export function variantsOf(file) {
  const bodies = Object.entries(file.bases).flatMap(([base, { variants, ...own }]) =>
    variants.map(id => ({ id, base, rules: { ...file.defaults, ...own, ...file.variants?.[id] } })));
  return [...bodies, ...(file.pool ?? []).filter(id => !bodies.some(b => b.id === id)).map(id => ({ id, base: null, rules: { ...file.defaults, ...file.variants?.[id] } }))];
}

/** A figure's face, as a key: the same head in two packs (re-textured a little) gives the same key. */
export const faceKey = fig => fig.meshes.filter(m => m.face && m.material === 'fit_head').map(m => m.I.length / 3).join('+');

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2), opt = {};
  for (let i = 0; i < args.length; i += 2) opt[args[i].slice(2)] = args[i + 1];
  if (!opt.fits || !opt.hands) { console.error('usage: node tools/cod/build-local.js --fits <dir> --hands <reference figure.json> [--only id,id]'); process.exit(1); }
  const only = opt.only?.split(','), hands = read(opt.hands), look = read(path.join(root, 'data/art/body.json')), out = path.join(root, LOCAL_FIGURES);
  const index = fs.existsSync(path.join(out, 'index.json')) ? read(path.join(out, 'index.json')) : {};
  const bases = {}, faces = {};
  fs.mkdirSync(out, { recursive: true });
  for (const f of fs.readdirSync(path.join(here, 'bases')).filter(x => x.endsWith('.json'))) {
    const file = read(path.join(here, 'bases', f)), seen = new Map();
    for (const { id, base, rules } of variantsOf(file)) {
      if (base) (bases[base] ??= []).push(id);
      const dest = path.join(out, `${id}.json`);
      if (!only || only.includes(id)) {
        const gltf = path.join(opt.fits, id, `${id}.gltf`), raw = path.join(opt.fits, id, `${id}-raw.json`);
        const r = spawnSync(process.execPath, [path.join(root, 'tools/import-figure.js'), gltf, '--out', raw, '--height', '1.75', '--part', 'fit_head=head', '--part', 'fit_hair=head', '--part', 'fit_skin=bare',
          '--kit', 'local: fitted capture (non-free, never published)', '--licence', 'none: local use only'], { encoding: 'utf8' });
        if (r.status) throw new Error(`${id}: import failed\n${r.stderr}`);
        const zoned = zoneCapture(read(raw), { about: `${f} ${base ?? 'face'}`, ...rules }, hands, look);
        const fig = base ? zoned : { ...zoned, meshes: zoned.meshes.filter(m => m.face) };
        fs.writeFileSync(dest, JSON.stringify(fig));
        console.log(`${id} (${base}): ${fig.meshes.map(m => `${m.part}${m.face ? ' face' : ''} ${m.I.length / 3}`).join(', ')}`);
      }
      if (!fs.existsSync(dest) || !file.pool?.includes(id)) continue;
      const k = faceKey(read(dest));
      if (!seen.has(k)) { seen.set(k, id); (faces[file.faces] ??= []).push(id); }
    }
  }
  // an --only run keeps the variants it did not touch
  for (const [b, vs] of Object.entries(bases)) bases[b] = vs.filter(v => fs.existsSync(path.join(out, `${v}.json`)));
  fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify({ ...index, bases, faces }, null, 1));
  console.log('faces', Object.entries(faces).map(([p, v]) => `${p} ${v.length}`).join(', '));
}
