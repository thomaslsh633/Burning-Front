// The only place that touches localStorage. Keys are namespaced ("<namespace>.<key>"), values JSON. Storage can be missing
// or throw (private mode, blocked site data, quota): reads then return the fallback and writes return false.
export function createStorage(namespace, backend = globalThis.localStorage) {
  const k = key => `${namespace}.${key}`;
  const safe = (f, fallback) => { try { return f(); } catch { return fallback; } };
  return {
    get: (key, fallback = null) => safe(() => { const v = backend.getItem(k(key)); return v == null ? fallback : JSON.parse(v); }, fallback),
    set: (key, value) => safe(() => { backend.setItem(k(key), JSON.stringify(value)); return true; }, false),
    remove: key => safe(() => { backend.removeItem(k(key)); return true; }, false),
    keys: () => safe(() => Array.from({ length: backend.length }, (_, i) => backend.key(i))
      .filter(x => x?.startsWith(`${namespace}.`)).map(x => x.slice(namespace.length + 1)), []),
  };
}
