# src/services/clock/

**Layer 3 — Data / Service** — The only reader of time.

## Owns
- now(), frame scheduling (requestAnimationFrame), timers

## Public API (exported from `index.js`)
- `createClock(env?)` → `{ now(), onFrame(fn) → stop, after(ms, fn) → cancel }` — done (D3-1)

## May import
- `services/*` only (other systems through their `index.js`)
