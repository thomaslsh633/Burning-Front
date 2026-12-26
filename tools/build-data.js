// Builds the unit data the game loads: data/base (importer output) → data/units (designer overrides) → enabled mods,
// merged by id (src/services/data), then checked (schemas, category profiles, word lists, links) and written to
// data/generated/units.json, and data/i18n + mod text into data/generated/i18n.json. reports/overrides.md lists every override
// next to the base value; reports/data-links.md the link and text warnings.
//
// usage: node tools/build-data.js           build and write
//        node tools/build-data.js --check   build in memory; fail on errors or when data/generated/units.json is stale
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mergeKind, combineFiles, UNIT_KINDS } from '../src/services/data/index.js';
import { compileMap } from '../src/logic/terrain/index.js';
import { compileMission } from '../src/logic/mission/index.js';
import { distance, disk, fromKey } from '../src/logic/hex/index.js';
import { validate, loadContext } from './validate.js';
import { checkGroupedFile } from './profiles.js';
import { checkLinks, checkI18n } from './data-links.js';
import { loadMods, mergeVocab } from './mods.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = f => (fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null);

const subdirs = dir => (fs.existsSync(dir) ? fs.readdirSync(dir).filter(f => fs.statSync(path.join(dir, f)).isDirectory()).sort() : []);

/**
 * A layer's files of one kind for one faction: <faction>/<kind>.json and <faction>/<folder>/<kind>.json, where a folder
 * is one unit (named by squad id) or shared/ (records several units use). → [{ name: "folder/kind.json", data }]
 */
export function layerFiles(dir, kind) {
  const file = `${kind}.json`;
  return ['', ...subdirs(dir)].map(sub => path.join(sub, file)).filter(rel => fs.existsSync(path.join(dir, rel)))
    .map(rel => ({ name: rel.split(path.sep).join('/'), data: readJson(path.join(dir, rel)) }));
}

/** Override and mod folders may only hold known factions, one level of unit folders and kind files; anything else would be ignored. */
export function strayFiles(rootDir, factions, mods) {
  const errors = [], kinds = Object.keys(UNIT_KINDS).map(k => `${k}.json`);
  const roots = [{ name: 'data/units', dir: path.join(rootDir, 'data/units') },
    ...mods.map(m => ({ name: `mod:${m.id} units`, dir: path.join(m.dir, 'units') }))];
  const checkFiles = (where, dir, allowFolders) => {
    for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
      if (e.isDirectory() && allowFolders) checkFiles(`${where}/${e.name}`, path.join(dir, e.name), false);
      else if (e.isDirectory()) errors.push(`${where}/${e.name}: folders go one level deep (<faction>/<unit or shared>/<kind>.json)`);
      else if (!kinds.includes(e.name)) errors.push(`${where}/${e.name}: unknown file (expected ${kinds.join(', ')})`);
    }
  };
  for (const { name, dir } of roots) {
    for (const f of subdirs(dir)) {
      if (!factions.includes(f)) { errors.push(`${name}/${f}: no faction "${f}" in data/base`); continue; }
      checkFiles(`${name}/${f}`, path.join(dir, f), true);
    }
  }
  return errors;
}

/**
 * Text per language: data/i18n/<lang>.json, then each enabled mod's i18n/<lang>.json (later wins; a mod may add a language).
 * → { i18n: { lang: { key: text } }, errors }
 */
export function mergeI18n(rootDir, mods, ctx) {
  const layers = [{ name: 'data/i18n', dir: path.join(rootDir, 'data/i18n') }, ...mods.map(m => ({ name: `mod:${m.id} i18n`, dir: path.join(m.dir, 'i18n') }))];
  const i18n = {}, errors = [];
  for (const { name, dir } of layers) {
    if (!fs.existsSync(dir)) continue;
    for (const file of fs.readdirSync(dir).filter(f => f.endsWith('.json')).sort()) {
      const lang = file.slice(0, -5), data = readJson(path.join(dir, file));
      if (!/^[a-z]{2}(_[a-z]{2})?$/.test(lang)) { errors.push(`${name}/${file}: file name must be a language code (ko.json, en.json)`); continue; }
      const bad = validate(ctx.schemas['i18n.schema.json'], data, ctx).map(e => `${name}/${file} ${e.path}: ${e.message}`);
      errors.push(...bad);
      if (!bad.length) i18n[lang] = { ...i18n[lang], ...data.strings };
    }
  }
  for (const lang of Object.keys(i18n)) i18n[lang] = Object.fromEntries(Object.entries(i18n[lang]).sort(([a], [b]) => a.localeCompare(b)));
  return { i18n, errors };
}

/**
 * Every map definition (data/maps/<id>/map.json) checked and compiled (src/logic/terrain compileMap). Placements must name
 * squads in the merged unit data. → { maps: { id: compiled }, errors, textKeys }
 */
export function buildMaps(rootDir, ctx, factions) {
  const dir = path.join(rootDir, 'data/maps'), maps = {}, errors = [], textKeys = [];
  const rules = readJson(path.join(rootDir, 'data/rules/terrain.json'));
  const squads = new Set(Object.values(factions).flatMap(f => Object.values(f.sbps || {}).flatMap(Object.keys)));
  for (const id of subdirs(dir)) {
    const def = readJson(path.join(dir, id, 'map.json'));
    if (!def) { errors.push(`data/maps/${id}: no map.json`); continue; }
    const bad = validate(ctx.schemas['map.schema.json'], def, ctx).map(e => `map ${id} ${e.path}: ${e.message}`);
    if (def.meta?.id !== id) bad.push(`map ${id}: meta.id "${def.meta?.id}" must match the folder name`);
    errors.push(...bad);
    if (bad.length) continue;
    const r = compileMap(def, rules);
    errors.push(...r.errors.map(e => `map ${id}: ${e}`));
    for (const p of def.placements || []) if (!squads.has(p.sbps)) errors.push(`map ${id}: placement at ${p.hex} names unknown squad "${p.sbps}"`);
    textKeys.push(...[def.meta.name, def.meta.briefing, ...(def.points || []).map(p => p.name), ...(def.structures || []).map(s => s.name)].filter(Boolean));
    maps[id] = r.map;
  }
  return { maps, errors, textKeys };
}

/**
 * Every mission (data/missions/<id>/mission.json) checked against its schema, then compiled against its compiled map and the
 * merged squads (logic/mission compileMission). → { missions: { id: compiled }, errors, textKeys }
 */
export function buildMissions(rootDir, ctx, maps, factions) {
  const dir = path.join(rootDir, 'data/missions'), missions = {}, errors = [], textKeys = [];
  if (!fs.existsSync(dir)) return { missions, errors, textKeys };
  const squads = new Set(Object.values(factions).flatMap(f => Object.values(f.sbps || {}).flatMap(Object.keys)));
  for (const id of subdirs(dir)) {
    const def = readJson(path.join(dir, id, 'mission.json'));
    if (!def) { errors.push(`data/missions/${id}: no mission.json`); continue; }
    const bad = validate(ctx.schemas['mission.schema.json'], def, ctx).map(e => `mission ${id} ${e.path}: ${e.message}`);
    if (def.id !== id) bad.push(`mission ${id}: id "${def.id}" must match the folder name`);
    if (!maps[def.map]) bad.push(`mission ${id}: unknown map "${def.map}"`);
    errors.push(...bad);
    if (bad.length) continue;
    const r = compileMission(def, maps[def.map], squads);
    errors.push(...r.errors.map(e => `mission ${id}: ${e}`));
    textKeys.push(...[def.name, def.briefing, ...def.objectives.map(o => o.text), ...(def.triggers ?? []).flatMap(t => t.do.map(d => d.message))].filter(Boolean));
    missions[id] = r.mission;
  }
  return { missions, errors, textKeys };
}

/**
 * Fairness (D6-2): for each kind of capture point, the distances from each side's HQ to each point's nearest zone hex must
 * match as sets — a point one hex nearer one side decided AI matches (greybox: 86 % for the side it favoured). → warnings
 */
/**
 * What keeps a compiled map from being the same turned 180° about its centre, (c, r) → (cols − 1 − c, rows − 1 − r) with
 * blue and red swapped (docs/map-design.md): terrain, structures, tier sites, point zones, deploy zones and rally. → [problem]
 */
export function mapSymmetry(m) {
  const mk = k => { const [c, r] = k.split(',').map(Number); return `${m.cols - 1 - c},${m.rows - 1 - r}`; }, sw = t => ({ blue: 'red', red: 'blue' })[t] ?? t;
  const same = (a, b) => JSON.stringify(a ?? {}) === JSON.stringify(b ?? {});
  const sites = (list, f) => { const a = new Set(list.map(x => f(x, false))); return list.filter(x => !a.has(f(x, true))); };
  const where = (s, t) => s.hexes.map(h => (t ? mk(h) : h)).sort().join(' ');
  const hq = t => Object.values(m.structures).filter(s => s.kind === 'hq' && s.team === t).flatMap(s => s.hexes).map(fromKey);
  const near = (p, t) => Math.min(...p.zone.flatMap(z => hq(t).map(h => distance(h, fromKey(z)))));
  // a lone VP beside the middle of an even-sized map (no hex is the middle, and a point has one hex): it needs no mirror
  // when it is as near both HQs (2026-12-21)
  const even = p => p.kind === 'vp' && near(p, 'blue') === near(p, 'red');
  return [
    ...Object.keys(m.hexes).filter(k => !same(m.hexes[k], m.hexes[mk(k)])).slice(0, 5).map(k => `hex ${k} differs from ${mk(k)}`),
    ...sites(Object.values(m.structures), (s, t) => `${s.kind}|${t ? sw(s.team) : s.team}|${where(s, t)}`).map(s => `structure ${s.kind} at ${s.hexes.join(' ')} has no mirror`),
    ...sites(m.production, (s, t) => `${s.type}|${t ? sw(s.team) : s.team}|${where(s, t)}`).map(s => `tier site ${s.id} has no mirror`),
    ...sites(m.points.filter(p => !even(p)), (p, t) => `${p.kind}|${p.zone.map(h => (t ? mk(h) : h)).sort().join(' ')}`).map(p => `point ${p.id} has no mirror`),
    ...(m.deploy.blue && m.deploy.red && same(m.deploy.blue.zone.map(mk).sort(), [...m.deploy.red.zone].sort()) && mk(m.deploy.blue.rally) === m.deploy.red.rally ? [] : ['deploy zones or rally points are not mirrored']),
  ];
}

export function pointFairness(id, def) {
  const hq = t => (def.structures ?? []).filter(s => s.kind === 'hq' && s.team === t).flatMap(s => s.hexes).map(fromKey);
  if (!hq('blue').length || !hq('red').length) return [];
  const near = (p, t) => Math.min(...disk(fromKey(p.hex), p.radius ?? 0).flatMap(z => hq(t).map(h => distance(h, z))));
  const kinds = [...new Set((def.points ?? []).map(p => p.kind))];
  return kinds.flatMap(k => {
    const ps = def.points.filter(p => p.kind === k), b = ps.map(p => near(p, 'blue')).sort((x, y) => x - y), r = ps.map(p => near(p, 'red')).sort((x, y) => x - y);
    return b.join() === r.join() ? [] : [`map ${id}: ${k} points are not as near to both HQs (blue ${b.join(', ')}; red ${r.join(', ')})`];
  });
}

/** Layers in merge order for one faction: base, designer, then each enabled mod. */
export function layersFor(rootDir, faction, mods) {
  return [
    { name: 'base', dir: path.join(rootDir, 'data/base', faction) },
    { name: 'units', dir: path.join(rootDir, 'data/units', faction) },
    ...mods.map(m => ({ name: `mod:${m.id}`, dir: path.join(m.dir, 'units', faction) })),
  ];
}

export function buildData(rootDir = root) {
  const ctx = loadContext(rootDir);
  const errors = [], warnings = [], overrides = [];
  const { mods, errors: modErrors } = loadMods(rootDir, ctx);
  const vocab = mergeVocab(ctx.vocab, mods, ctx);
  ctx.vocab = vocab.vocab;
  errors.push(...modErrors, ...vocab.errors);
  const profiles = readJson(path.join(rootDir, 'data/schema/profiles.json'));
  const factions = subdirs(path.join(rootDir, 'data/base'));
  errors.push(...strayFiles(rootDir, factions, mods));
  const out = { factions: {} };
  for (const faction of factions) {
    const layers = layersFor(rootDir, faction, mods);
    const merged = {};
    for (const [kind, shape] of Object.entries(UNIT_KINDS)) {
      const data = layers.map(l => {
        const files = layerFiles(l.dir, kind);
        const c = combineFiles(shape, files);
        for (const e of c.errors) errors.push(`${faction}/${kind} ${l.name}: ${e}`);
        return { name: l.name, data: files.length ? c.data : null };
      });
      const r = mergeKind(shape, data);
      merged[kind] = r.data;
      for (const e of r.errors) errors.push(`${faction}/${kind}: ${e}`);
      const where = key => `${faction}/${kind} ${key} (from ${(r.origin[key] || ['?']).join(' → ')})`;
      for (const e of validate(ctx.schemas[`${kind}.schema.json`], r.data, ctx)) {
        const key = e.path.split('.').slice(shape === 'flat' ? 1 : 2, shape === 'flat' ? 2 : 3).join('');
        errors.push(`${where(key)} ${e.path}: ${e.message}`);
      }
      if (profiles[kind]) for (const e of checkGroupedFile(profiles, kind, r.data)) errors.push(`${where(e.path.split('.')[2])}: ${e.message}`);
      // overrides report: each non-base layer's fields next to the base value
      const base = data[0].data || {};
      for (const layer of data.slice(1)) {
        for (const [group, recs] of Object.entries(shape === 'flat' ? { _: layer.data || {} } : layer.data || {})) {
          for (const [id, patch] of Object.entries(recs || {})) {
            const baseRec = shape === 'flat' ? base[id] : Object.values(base).map(g => (shape === 'sections' ? base[group] : g)?.[id]).find(Boolean);
            for (const [field, value] of flatten(patch)) {
              const was = baseRec ? getPath(baseRec, field) : undefined;
              overrides.push({ faction, kind, layer: layer.name, id, field, base: was, value, redundant: JSON.stringify(was) === JSON.stringify(value) });
            }
          }
        }
      }
    }
    const links = checkLinks(merged);
    for (const e of links.errors) errors.push(`${faction}: ${e}`);
    for (const w of links.warnings) warnings.push(`${faction}: ${w}`);
    out.factions[faction] = merged;
  }
  out.layers = { mods: mods.map(m => ({ id: m.id, version: m.version })) };
  const text = mergeI18n(rootDir, mods, ctx);
  errors.push(...text.errors);
  const maps = buildMaps(rootDir, ctx, out.factions), missions = buildMissions(rootDir, ctx, maps.maps, out.factions);
  errors.push(...maps.errors, ...missions.errors);
  warnings.push(...checkI18n(out.factions, text.i18n, [...maps.textKeys, ...missions.textKeys]).warnings);
  for (const [id, m] of Object.entries(maps.maps)) if (m.kind === 'balanced') {   // historical maps are uneven by design
    errors.push(...mapSymmetry(m).map(e => `map ${id} (balanced): ${e}`));
    warnings.push(...pointFairness(id, readJson(path.join(rootDir, 'data/maps', id, 'map.json'))));
  }
  return { out, i18n: text.i18n, maps: maps.maps, missions: missions.missions, errors, warnings, overrides };
}

const flatten = (o, pre = '') => Object.entries(o).flatMap(([k, v]) =>
  v !== null && typeof v === 'object' && !Array.isArray(v) && k !== 'remove' ? flatten(v, `${pre}${k}.`) : [[`${pre}${k}`, v]]);
const getPath = (o, p) => p.split('.').reduce((x, k) => x?.[k], o);

function overridesReport(overrides) {
  const L = ['# Overrides', '', 'Generated by `node tools/build-data.js`. Every field a designer override (`data/units`) or a mod changes, next to the base',
    '(CoH3 import, `data/base`) value. **redundant** = the base now has the same value; the override can go.', ''];
  if (!overrides.length) return L.concat(['No overrides.', '']).join('\n');
  L.push('| Faction | kind | layer | id | field | base | value | |', '| --- | --- | --- | --- | --- | --- | --- | --- |');
  for (const o of overrides) L.push(`| ${o.faction} | ${o.kind} | ${o.layer} | ${o.id} | ${o.field} | ${JSON.stringify(o.base) ?? '—'} | ${JSON.stringify(o.value)} | ${o.redundant ? 'redundant' : ''} |`);
  return L.join('\n') + '\n';
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const check = process.argv.includes('--check');
  const { out, i18n, maps, missions, errors, warnings, overrides } = buildData();
  const outputs = { 'data/generated/units.json': JSON.stringify(out, null, 1) + '\n', 'data/generated/i18n.json': JSON.stringify(i18n, null, 1) + '\n',
    ...Object.fromEntries(Object.entries(maps).map(([id, m]) => [`data/generated/maps/${id}.json`, JSON.stringify(m) + '\n'])),
    // the map list for the skirmish setup screen
    'data/generated/maps/index.json': JSON.stringify(Object.values(maps).map(m => ({ id: m.id, kind: m.kind, name: m.name, cols: m.cols, rows: m.rows })), null, 1) + '\n',
    ...Object.fromEntries(Object.entries(missions).map(([id, m]) => [`data/generated/missions/${id}.json`, JSON.stringify(m, null, 1) + '\n'])),
    // the mission list for the mission select screen
    'data/generated/missions/index.json': JSON.stringify(Object.values(missions).map(m => ({ id: m.id, name: m.name, map: m.map, player: m.player })), null, 1) + '\n' };
  for (const e of errors.slice(0, 40)) console.log(`error: ${e}`);
  if (errors.length > 40) console.log(`… ${errors.length - 40} more errors`);
  if (!check) {
    for (const d of ['maps', 'missions']) fs.mkdirSync(path.join(root, 'data/generated', d), { recursive: true });
    for (const [rel, json] of Object.entries(outputs)) fs.writeFileSync(path.join(root, rel), json);
    fs.writeFileSync(path.join(root, 'reports/overrides.md'), overridesReport(overrides));
    fs.writeFileSync(path.join(root, 'reports/data-links.md'), ['# Link warnings', '',
      'Generated by `node tools/build-data.js` (rules in `tools/data-links.js`). Links to things not imported yet; errors stop the build instead.', '',
      ...(warnings.length ? warnings.map(w => `- ${w}`) : ['None.']), ''].join('\n'));
  }
  const staleFiles = check ? Object.entries(outputs).filter(([rel, json]) => !fs.existsSync(path.join(root, rel)) || fs.readFileSync(path.join(root, rel), 'utf8').replace(/\r\n/g, '\n') !== json).map(([rel]) => rel) : [];
  for (const rel of staleFiles) console.log(`error: ${rel} is out of date (run npm run build:data)`);
  const stale = staleFiles.length > 0;
  const n = Object.values(out.factions).reduce((a, f) => a + Object.values(f.sbps).reduce((b, g) => b + Object.keys(g).length, 0), 0);
  console.log(`${errors.length || stale ? 'unit data has errors' : 'unit data ok'}: ${Object.keys(out.factions).length} factions, ${n} squads, ` +
    `${overrides.length} overridden fields, ${Object.keys(maps).length} maps, ${Object.keys(missions).length} missions, ${warnings.length} link warnings${check ? '' : ' → data/generated/'}`);
  process.exit(errors.length || stale ? 1 : 0);
}
