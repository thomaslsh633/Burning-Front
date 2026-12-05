// Who wears what (D7-2e, docs/character-plan.md §10.2): a soldier entity of the unit data → its outfit, class kit and
// cap, by the ordered rules of data/art/infantry.json, so every produced squad is dressed without a table per squad.

/**
 * table = data/art/infantry.json; faction = the unit data's faction key; entity = a squad member's entity id.
 * → { outfit, kit: [gear id], cap?: headgear shape } or null for a member that is not a soldier (a team weapon's gun).
 */
export function soldierFor(table, faction, entity) {
  if (table.skip && new RegExp(table.skip).test(entity)) return null;
  const first = list => (list ?? []).find(r => new RegExp(r.match).test(entity));
  const outfit = first(table.outfit_rules)?.outfit ?? table.outfits[faction];
  if (!outfit) throw new Error(`no outfit for ${faction}`);
  const cls = first(table.classes);
  if (!cls) throw new Error(`no class for ${entity}`);
  return { outfit, kit: cls.kit, ...(cls.cap ? { cap: cls.cap } : {}) };
}
