// Menu page boot (D3-5): title, main menu, missions and briefing (D4-4), skirmish setup, load, settings
// (presentation/ui/menu.js). A battle starts by loading game.html with the setup as URL options (boot.js startMatch:
// ?map=… or ?mission=<id>), a saved game with ?resume=<slot>. Wiring only.
import { fetchJson, appStorage, appSaves } from './boot.js';
import { mountMenu, withDefaults } from '../presentation/ui/index.js';
import { createI18n } from '../services/i18n/index.js';

export async function bootMenu(doc, root = '.') {
  const win = doc.defaultView, q = new URLSearchParams(doc.location.search), storage = appStorage(), saves = appSaves();
  const settings = withDefaults(storage.get('settings'));
  const lang = q.get('lang') ?? settings.lang ?? (win.navigator.language?.startsWith('ko') ? 'ko' : 'en');
  const get = fetchJson(root), [i18n, maps, missions, economy, victory] = await Promise.all(['generated/i18n.json', 'generated/maps/index.json', 'generated/missions/index.json',
    'balance/economy.json', 'balance/victory.json'].map(f => get(`data/${f}`)));
  const { t } = createI18n(i18n, lang);
  doc.documentElement.lang = lang;
  const list = saves.list().map(slot => { try { return { slot, meta: saves.load(slot).meta }; } catch { return null; } }).filter(Boolean);   // unreadable saves are left out
  const go = params => { win.location.href = `game.html?${new URLSearchParams({ ...params, ...(q.get('lang') ? { lang: q.get('lang') } : {}) })}`; };
  const storageOk = storage.set('probe', 1) && storage.remove('probe');
  return mountMenu(doc.getElementById('hud'), { t, maps, missions, loadMission: id => get(`data/generated/missions/${id}.json`),
    loadCredits: async () => ({ credits: await get('data/art/credits.json'), patterns: (await get('data/art/patterns.json')).patterns }), balance: { economy, victory }, saves: list, settings, storageOk,
    onStart: s => go(s), onLoad: slot => go({ resume: slot }), onSettings: s => storage.set('settings', s) });
}
