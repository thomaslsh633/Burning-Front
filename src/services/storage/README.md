# src/services/storage/

**Layer 3 — Data / Service** — The only place that touches localStorage.

## Owns
- namespaced keys
- quota and error handling

## Public API (exported from `index.js`)
- `createStorage(namespace, backend?)` → `{ get(key, fallback), set, remove, keys }` — done (D3-1); never throws

## May import
- `services/*` only (other systems through their `index.js`)
