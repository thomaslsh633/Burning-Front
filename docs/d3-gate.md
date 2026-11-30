# D3 gate: one match on a real phone

The last step of D3 (dev plan §5 D3-6, §6 "D3 end"; UI/UX plan §12 first row). The emulated rehearsal
(`node tools/greybox/phone.js` → `reports/greybox/phone.md`) covers load time, a whole match through the real page,
errors and offline; what it cannot judge — the frame rate on a real GPU, readability outdoors, mis-taps — is this check.

## 1. Get the game on the phone

- **GitHub Pages (recommended; offline works):** once, in the repository's Settings → Pages, set Source to
  "GitHub Actions". Every push to `main` then publishes the game (`.github/workflows/pages.yml`); the address is
  `https://<owner>.github.io/<repository>/`. To publish this branch before it is merged, run the Pages workflow by hand
  from the Actions tab (allow the branch in Settings → Environments → github-pages if it is refused).
- **Same Wi-Fi, no install:** on a computer, `npm run build:web`, then `node tools/greybox/serve.js 8080 dist/web` and open
  `http://<computer's IP>:8080/` on the phone. Plays fine; offline and "install" need HTTPS, so check those on Pages.

On the phone: open the address, Add to Home Screen, start it from the icon (full screen, landscape).

## 2. Play

A whole 1 vs 1 victory-point match on `Test Front (32 × 24)`, hot-seat (pass the phone), outdoors or by a window at
about 50 % brightness, ten minutes or more.

## 3. Pass / fail

| Check | Pass |
| --- | --- |
| Load | from tapping the icon to the title screen, and from Start battle to the map, each under 5 s |
| Smoothness | scrolling, pinch zoom, twist and the move / shot playback look smooth (60 fps; no visible stutter) |
| 2-second read | at a glance: whose units are where, which can still act (banner move number), which are hurt, pinned or retreating |
| Mis-taps | none in 10 minutes (a tap that selected, moved or attacked something you did not mean) |
| Flow | select, move, attack, use an ability, produce, end turn — all without help |
| Saving | close the app mid-match, reopen: Continue resumes at the same turn |
| Offline | airplane mode, open from the icon: the game starts and plays |
| End | the match ends on the result screen; Main menu returns to the title |

## 4. Report back

For each row: pass, or what happened (a screenshot helps). Every failure becomes a task before D4; when all pass, D3
is done and new work moves from `legacy/` to the new code (dev plan §4).
