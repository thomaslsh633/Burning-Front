// Saves: a whole GameState as JSON with a version number; older versions are migrated step by step on load. Slots live in
// services/storage. The v214 game's coh1944.* saves are a different game and are not read.
export const SAVE_VERSION = 2;

/** version n → n + 1, one function per step. */
const MIGRATIONS = {
  // 2026-12-03: British and British (North Africa) are one faction, `british`
  1: s => ({ ...s, version: 2, state: { ...s.state, teams: Object.fromEntries(Object.entries(s.state.teams ?? {}).map(([t, v]) => [t, v.faction === 'british_africa' ? { ...v, faction: 'british' } : v])) } }),
};

export const serialize = (state, meta = {}) => JSON.stringify({ version: SAVE_VERSION, meta, state });

export function migrate(save) {
  let s = save;
  while (s.version < SAVE_VERSION) {
    if (!MIGRATIONS[s.version]) throw new Error(`no migration from save version ${s.version}`);
    s = MIGRATIONS[s.version](s);
  }
  return s;
}

/** → { version, meta, state }; throws on text that is not a save or comes from a newer game version. */
export function deserialize(text) {
  const s = JSON.parse(text);
  if (!s || typeof s.version !== 'number' || !s.state?.match || !s.state?.units) throw new Error('not a save');
  if (s.version > SAVE_VERSION) throw new Error(`save version ${s.version} is newer than this game (${SAVE_VERSION})`);
  return migrate(s);
}

/** Save slots on a storage (services/storage): save(slot, state, meta), load(slot) → save | null, list() → slot names. */
export function createSaves(storage) {
  return {
    save: (slot, state, meta = {}) => storage.set(`save.${slot}`, serialize(state, meta)),
    load(slot) { const text = storage.get(`save.${slot}`); return text == null ? null : deserialize(text); },
    list: () => storage.keys().filter(k => k.startsWith('save.')).map(k => k.slice(5)),
    remove: slot => storage.remove(`save.${slot}`),
  };
}
