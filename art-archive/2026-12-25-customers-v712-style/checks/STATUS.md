# v7.0.12 Single-Style Unification Status (Updated 2026-12-25 evening)
- Run 1 pushed b2f8be8; Run 2 art pushed 99937f5 (final 8: rnurse, lady, rcritic, engineer, student, taike, rrider, rtaxi x walk/sit/eat).
- Version bumped to v7.0.12 (?v=712). version_sync PASS, static_check PASS.
- tests/v6cold_labels.js and tests/vessel_e2e.js: only the hard-coded ASSET_V '711' -> '712'. Kept.
- Full suite finished once: 40 suites, 38 PASS, banquet_e2e FAIL (known #35), ui_polish FAIL: worker/eat stool centre off by 15.5px.
  Cause: one reddish boot-highlight pixel at (60,432) of c_worker_eat.webp matched the red-stool detector, so measure_figs put the eat stool centre at 154 instead of 188, and figOriginX shifted the eat pose.
  Fix: archived the sprite to art-archive/2026-12-25-customers-v712-style/replaced-before-stoolfix/, changed that single pixel to the neighbouring boot colour, set CHAR_FIG worker eat stool x 154 -> 188. measure_figs now matches CHAR_FIG for all 26.
- Deliverables regenerated (seated, leftseat); previous copies kept in deliverables/superseded-before-worker-stoolfix/.
- Full suite rerun into /workspace/qa-ui/npm_test_712.log (interrupted log kept at npm_test_712_interrupted.log).

## Clip-fix run (2026-12-25 22:5x)
- Old npm test (started before fix) is no longer running; its log stopped mid-run (no summary).
- 8 clipped walk sprites (engineer, jptour, lady, rcritic, rfisher, student, taike, uncle) archived to art-archive/2026-12-25-customers-v712-style/replaced-before-clipfix/, refitted from raw generated images; rightmost alpha x now 292-293 (>=6px margin).
- Edge check: all 78 c_*_walk/sit/eat.webp, no alpha>20 within 2px of any edge; docs/ copies identical to www/.
- measure_figs matches NM.CHAR_FIG (engineer/jptour/rcritic/taike walk height updated; worker eat stool 188).
- Deliverables regenerated and inspected: lineup + part0-2, before711_after712 (top row from 66a1cd8), cmp711_712_g0..3, faces grid, seated_ingame (banner hidden), leftseat_zoom. Previous deliverables kept in deliverables/superseded-before-clipfix/.
- NEXT: commit+push, version_sync, static_check, full suite in background, PR #33 body.
