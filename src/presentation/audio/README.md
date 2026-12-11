# src/presentation/audio/

**Layer 1 — Input / Presentation** — Plays sound for events and UI actions.

## Owns
- event → sound cue table (`audio.js` EVENT_CUES; cues synthesised with Web Audio until there are sound files)
- volume (0 = mute), at most three cues a batch

## Public API (exported from `index.js`)
- `createAudio(win, volume)` → `{ onEvents(events), ui(cue), volume(v?) }` — done (2026-12-11); the page passes it the
  events the animator reports as started, so sound follows playback
- `cuesFor(events)` — pure: the cue names a batch plays

## May import
- `presentation/*`, `logic/<system>/index.js`, `services/<system>/index.js`

## Must not
- load files itself (services/assets does that)
- change any state
