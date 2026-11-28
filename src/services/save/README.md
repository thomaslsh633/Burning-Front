# src/services/save/

**Layer 3 — Data / Service** — Save and load.

## Owns
- save schema with a version number
- migration of older saves
- autosave slots, legacy `coh1944.*` keys

## Public API (exported from `index.js`)
- `SAVE_VERSION`, `serialize(state, meta)`, `deserialize(text)`, `migrate(save)`, `createSaves(storage)` (slots) — done (D3-1); v214 `coh1944.*` saves are not read

## May import
- `services/*` only (other systems through their `index.js`)

## Must not
- touch localStorage directly (services/storage does that)
