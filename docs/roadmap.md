# Burning Front: roadmap (2026-12-28)

Only what public release 1 needs: Campaign 1 (North Africa) and three 1 vs 1 maps, on itch.io and GitHub Pages, with no
fatal bugs, checked on three phones. Stages: `docs/dev-plan.ko.md` §4; open issues: `docs/handover.md` §5; gaps:
`docs/feature-gap.md`. Done: D0–D5 (engine, greybox, screens, missions, AI), most of D7 art, and gameplay items 1–7
(`CHANGELOG.md`).

## Essential for release 1

1. ~~**The AI buys upgrades and conversions.**~~ Done (2026-12-28, `docs/ai-upgrades-plan.md`): those a duel can measure.
2. ~~**Korean text**~~ Done (2026-12-28): every name the game shows has Korean and English text (`reports/data-links.md`).
3. **Campaign 1** (paused by you): your review of 1-1-2, then the 15 missions left (1-2-1 to 1-6-3), each with its
   briefing, radio text and portraits.
4. **Three 1 vs 1 maps** (paused by you): desert ridge, coastal road, hill town.
5. **Balance** (paused by you): the Wehrmacht is weakest (24 % of AI-vs-AI wins, 2026-12-08), then per-squad tuning
   (`docs/balance-analysis.md`).
6. **Release steps (need you):**
   - one match on a real phone at 60 fps (`docs/d3-gate.md`). The emulated phone (2026-12-29,
     `reports/greybox/phone.md`) loads in 7.9 s (target 5 s) and draws a frame in 14–16 ms since sprites bake in a
     worker; the ground paint is what is left (`docs/performance-plan.md` step 4);
   - a closed alpha: 5–10 players; it passes if 4 of 5 new players can select, move, attack and end a turn within 15
     minutes without help;
   - licensed swatches for the three smock patterns, your review of the portraits, a check that the name "Burning
     Front" is free; your call on the CoH3 unit data and on the game's own licence (`assets/LICENSES.md`, open items).
     `assets/LICENSES.md` and the Credits screen are done (2026-12-28).

## Later (after release 1)

- Gameplay: medics and aid stations (C1), off-map artillery and air strikes (C3, B4, L8; CoH3 publishes no shells),
  multi-hex emplacements and towing (L10), global upgrades, mod maps, smaller rules (`docs/feature-gap.md`).
- Data: 4 upgrades with no published number (Wehrmacht and 4×4 side skirts, 221 radio, 4×4 Scout Commander), abilities
  not imported (Scout package, Semovente barrages, artillery squads), the research command's numbers.
- Art and sound: the three stand-in models, parts floating on older vehicles, more infantry kit, real sound and music.
- Campaign 2 (Italy, 18 missions), then release 2 (1.0).
- Excluded: forest fire, command points, bailing out, watch fire for every crew, naval guns and beach landings,
  Faymonville in the release (SPEC §10).
