# Balance log

Every tuning change after the CoH3 import, with its reason and the evidence (D6, `node tools/greybox/selfplay.js` →
`reports/greybox/selfplay.md`). Unit numbers stay CoH3's unless a line here says otherwise; overrides live in
`data/units/<faction>/<squad>/` and `reports/overrides.md` lists them next to the base value.

## 2026-12-01 — D6

| Change | Where | Reason | Evidence |
| --- | --- | --- | --- |
| Victory point moved to a hex as far from both HQs (greybox 9,6 → 9,7; test32 16,12 → 16,10) | `data/maps/` | one hex nearer one side decided AI matches | mirror matches: the favoured side won 86 % (greybox) / 75 % (test32); centred, the first mover won 45–48 % |
| Production slot fallback | `data/rules/production.json` | factions with branch-only or no-branch tiers lost buildings on maps with other slots (Afrikakorps: 3 of 6 on test32, no tank building) | every faction now gets a building in every map slot |
| Capture rate capped at about 0.6 per 100 manpower: Scouts (US) 1.5 → 0.95, Captain (US) 1 → 0.9, Officer (British, North Africa) 1 → 0.9 (Pioneers: by price instead, next row) | `data/units/*/<squad>/sbps.json` | in the hex capture mode any squad on a point captures it, so the cheapest capturers decide matches; CoH3 offsets cheap 3-man squads in real-time fights, a turn game does not. Every other base squad is at 0.6 or below | Wehrmacht 97 % / 81 % with Pioneers (125 MP, 0.80 per 100) bought every other turn; factions ranked by their cheapest capturer |
| Pioneers (German) 125 → 180 MP, the US Engineers' price (capture rate back to CoH3's 1.0, 0.56 per 100) | `data/units/german/pioneer_ger/sbps.json` | in a turn game every squad acts once a turn and holds a hex or a point whatever it costs, so the cheapest squad decides by numbers; the Pioneers were the cheapest engineers by far (others 180–220) and the Wehrmacht bought one every other turn. The capture cap alone did not move it (81 % → 88 %, noise) | units fielded per match: Wehrmacht 13.9, US 12.3, AK 10.8, British 9.9, British Africa 8.1 — the faction ranking |
