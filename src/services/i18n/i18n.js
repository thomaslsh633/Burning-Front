// Player-visible text: key → text from data/generated/i18n.json ({ en: { key: text }, ko: … }, data/i18n + mods).
// A missing key falls back to English, then to the key itself. {name} in a text is filled from params.
export function createI18n(generated, lang = 'en') {
  const t = (key, params = {}) => String(generated[lang]?.[key] ?? generated.en?.[key] ?? key).replace(/\{(\w+)\}/g, (m, p) => (p in params ? params[p] : m));
  const fmt = new Intl.NumberFormat(lang);
  return { lang, t, num: n => fmt.format(n) };
}
