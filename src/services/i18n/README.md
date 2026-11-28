# src/services/i18n/

**Layer 3 — Data / Service** — Every player-visible text.

## Owns
- key → text, loaded from `data/generated/i18n.json` (data/i18n + mods); a missing key falls back to English, then to the key
- number formatting
- event → log line templates

## Public API (exported from `index.js`)
- `createI18n(generated, lang)` → `{ t(key, params), num(n) }` — done (D3-1); `logLine(event)` comes with the HUD (D3-3)

## May import
- `services/*` only (other systems through their `index.js`)
