import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { MACHINES } from '../../../src/logic/commands/index.js';

// The HUD shows a refused order as data/i18n reason.<code> (toast, greyed tray button); a code without text shows raw.
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const strings = lang => JSON.parse(fs.readFileSync(path.join(root, `data/i18n/${lang}.json`), 'utf8')).strings;
const NOT_REASONS = ['building', 'infantry'];   // arguments the scan also catches (a terrain group, a move class)

/** Every refusal of the unit state machines: each denies reason, and logic/fsm permits' `<axis>_<state>` for a state that lists what it allows. */
function machineCodes() {
  return MACHINES.flatMap(m => Object.entries(m.states).flatMap(([st, def]) =>
    [...Object.values(def.denies ?? {}), ...(def.allows ? [`${m.axis}_${st.toLowerCase()}`] : [])]));
}

/** Quoted codes that a validate… / can… / …Check function in src/logic returns. shortcut: a source scan, so a code built at
 * run time or returned by a helper with another name slips through; upgrade to a declared reason list if that happens. */
function validatorCodes() {
  const walk = d => fs.readdirSync(d, { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(path.join(d, e.name)) : e.name.endsWith('.js') ? [path.join(d, e.name)] : []);
  const codes = [];
  for (const f of walk(path.join(root, 'src/logic'))) {
    const s = fs.readFileSync(f, 'utf8');
    for (const m of s.matchAll(/function\s+(\w+)\s*\([^)]*\)\s*\{/g)) {
      if (!/^(validate|can)|Check$/.test(m[1])) continue;
      let i = m.index + m[0].length, depth = 1;
      while (depth && i < s.length) { if (s[i] === '{') depth++; else if (s[i] === '}') depth--; i++; }
      const body = s.slice(m.index, i).replace(/\/\/.*$/gm, '');
      for (const n of body.matchAll(/(?:return|\?|:|\?\?|\|\|)\s*'([a-z][a-z0-9_]+)'/g)) codes.push(n[1]);
    }
  }
  return codes.filter(c => !NOT_REASONS.includes(c));
}

test('every reason an order can be refused has text in English and Korean', () => {
  const machine = machineCodes(), checks = validatorCodes();
  assert.ok(machine.includes('pinned') && machine.includes('action_overwatch'), 'the machine walk finds denies and generated codes');
  assert.ok(checks.includes('held_by_enemy') && checks.includes('out_of_range'), 'the scan finds the order checks');
  const codes = [...new Set([...machine, ...checks])];
  for (const lang of ['en', 'ko']) {
    const s = strings(lang), missing = codes.filter(c => !s[`reason.${c}`]);
    assert.deepEqual(missing, [], `${lang}: reason text missing`);
  }
});
