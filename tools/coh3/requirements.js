// CoH3 squad production requirements (sbps squad_requirement_ext requirement_table) read for a skirmish (2026-12-11):
// campaign company upgrades are never owned; a battlegroup's upgrades only once that battlegroup is picked (choices inside
// it that would exclude the squad can be avoided); research and every other requirement are reachable.
const kind = r => r?.template_reference?.value?.split('\\').pop() ?? '';

/** Is one requirement met with battlegroup `bg` picked (null: none)? */
function met(req, bg) {
  const k = kind(req);
  if (k === 'required_player_upgrade') {
    const u = req.upgrade_name?.instance_reference ?? '', present = req.is_present === 'True';
    if (/\/campaign\//.test(u)) return !present;
    const m = /\/battlegroups\/([a-z_]+)\//.exec(u);
    return m ? !present || m[1] === bg : true;
  }
  if (k === 'required_any_in_list') return (req.requirements || []).some(x => met(x.requirement, bg));
  if (k === 'required_all_in_list') return (req.requirements || []).every(x => met(x.requirement, bg));
  return true;
}

/**
 * How a squad becomes available in a skirmish: { unlock: 'base' } from the start, { unlock: 'doctrine', battlegroups }
 * once one of those CoH3 battlegroups is picked, or { unlock: 'campaign' } never (campaign companies only).
 */
export function gateOf(sbpsRec) {
  const reqs = (sbpsRec?.extensions || []).flatMap(e => e.squadexts?.requirement_table || []).map(r => r.required);
  if (reqs.every(r => met(r, null))) return { unlock: 'base' };
  const named = [...new Set((JSON.stringify(reqs).match(/battlegroups\/[a-z_]+\//g) ?? []).map(x => x.split('/')[1]))];
  const battlegroups = named.filter(bg => reqs.every(r => met(r, bg))).sort();
  return battlegroups.length ? { unlock: 'doctrine', battlegroups } : { unlock: 'campaign' };
}
