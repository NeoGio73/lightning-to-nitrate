# REVIEW

Working branch: `claude/modest-tesla-ug7kg8` (the environment allowed only this branch; nothing was merged).

Level P1 of `HANDOFF.md` (section 11) is built: the whole tool in `nonmajors` mode. Levels P2 and P3 are not started.
This file lists what waits for the owner and for the co-author, what could not be done, and every decision taken
where the brief did not settle a choice.

## Results of the checks at the last commit

| Command | Result |
|---|---|
| `python3 tools/check.py` | 2,224 checks passed, 0 failed |
| `node test/model.mjs` | 705 checks passed, 0 failed |
| `node tools/build-prelab.mjs && node test/prelab.mjs` | 1,106 checks passed, 0 failed |
| `node test/trajectories.mjs` | 12 checks passed, 0 failed |
| `node tools/build.mjs && node test/flash.mjs` | 44 checks passed, 0 failed |
| `node tools/build.mjs && node test/tool.mjs` | about 405 checks passed, 0 failed (the count moves by a few with the shuffled order task) |

## What could not be done in this build

1. **The owner's earlier tools could not be read.** This build had no read access to `NeoGio73/star-to-black-hole`,
   `NeoGio73/triplet` or `NeoGio73/CHM1025`. So:
   - The structure that HANDOFF.md rule 1 asks to copy (layout, panel machinery, beat system, graphics tiers, start
     screen, code screen, tests, workflow, esbuild set-up and package versions) was rebuilt from the brief's
     description instead. Names differ: the beats live in `src/app.js` and `src/stages.js`, not `src/director.js`.
   - **`src/code.js` is a stand-in.** It keeps the call `certCode(prefix, secret, username, points, day)` and gives a
     code of the form `LA6-XXXX-XXXX` from a keyed hash, but it is not the earlier tool's scheme, so the instructor's
     checker will not accept its codes. Copy the earlier tool's `src/code.js` over it, unchanged, before setting
     `features.code_registered` to true. The caller awaits the result, so a plain or an async `certCode` both work.
     `day` is passed as the local date `YYYY-MM-DD`; check that this is what the earlier tool passes.
   - The code screen's wording is new (`data/tool.json`, `code`), not the earlier tool's.
   - Package versions are current releases pinned exactly (three 0.187.0, three-stdlib 2.36.1, esbuild 0.28.2,
     playwright 1.63.0), not the earlier tool's.
   - Commits use the author name and email of this repository's own commits (`NeoGio73`), as asked.
2. **The rain data could not be fetched.** The network of this build environment refused both
   `nadp.slh.wisc.edu` and `www.ncei.noaa.gov`. `features.rain_data` stays false and `data/rain/` holds only its
   README. Stage 6 says plainly that the site data are not loaded, shows the card with the published answer, and
   skips `s6_season`. To do by hand, following `data/rain/README.md`:
   1. Check that NADP site FL99 (Kennedy Space Center) has a complete recent year of weekly nitrate. If not, stop and
      ask the co-author for another site.
   2. Export the NTN weekly data for the site and year (mg/L) from NADP, unchanged, as `nadp_fl99_<year>_weekly.csv`.
   3. Download `nldn-tiles-<year>.csv.gz` from NOAA NCEI, keep the tiles within 0.5° of the site, sum by month, and
      save `lightning_fl99_<year>_monthly.csv` (columns `month,strikes`, first comment line naming the file, the box
      and the date).
   4. Write `tools/build-rain.mjs` to make `summary.json` (section 3 of that README), and the stage 6 chart and the
      options and answer of `s6_season`, which this build did not write because there were no real data to test them
      with. Until then `s6_season` stays skipped even with data loaded.
   5. Set `features.rain_data` to true; add the NADP acknowledgment to the About box and README.
   6. **Notify NADP of the tool's address when it goes online** (https://nadp.slh.wisc.edu/?p=59).
3. **The trajectory format page could not be read.** `www.ready.noaa.gov` was refused too. `tools/trajectories.py`
   reads the HYSPLIT endpoint layout as published in the HYSPLIT documentation (number of weather-data grids, one
   record per grid, the trajectory count with direction and vertical motion, one starting record per path, the
   diagnostic variable names, then one record per point). It reads whitespace-separated fields and stops on
   anything it does not expect. **Check it against the first real `tdump` file** before setting
   `features.trajectories` to true. No trajectory was run, as asked: the settings are the co-author's.
4. **The NOAA Air Resources Laboratory acknowledgment** in `data/tool.json` (`about.trajectories_ack`) is the
   wording ARL publishes for publications, written from memory because its page could not be read. Check it before
   trajectories are shown.

## Points in the science text to look at (not changed)

1. Stage 4, first sentence: "Measurements from aircraft and satellites put one flash at {no_per_flash} of NO, give or
   take 150 mol." The value prints with its uncertainty ("250 ± 150 mol"), so the sentence states the ± twice.
2. Task `s1_flash`, right option: "Heats it to tens of thousands of kelvins for a few thousandths of a second."
   The cooling curve has the channel at 4,000 K by 7 ms, so the tens of thousands of kelvins last much less than a few
   thousandths of a second. Consider "for a moment".
3. `wet_deposition_increase` (43 %): the stage 6 card's sentence ("adding lightning to a model raised its wet
   deposition of oxidized nitrogen by 43%") is my reading of the source note in `constants.json`. The co-author
   should confirm it says what Allen et al. (2012) found.
4. Nothing in `thermo.json`, `kinetics.json`, `reference.json`, `tools/chem.py` or the calculations of `src/model.js`
   looked wrong; none was changed. `src/worker.js` repeats `freezeOut`'s integration with the model's own exported
   functions, only to get all five species for the particles of stage 3; every plotted value comes from `freezeOut`.

## Added to the data during the build

- `data/tool.json` (new): every sentence and label of the tool outside `stages.json`. All of it was written during
  the build and is unread by the owner. The sentences under `fate` and `rain` belong to stages 5 and 6 and wait for
  the co-author. The charge regions of stage 1 (positive at the top, negative in the middle, a small positive region
  at the base) are a standard picture written for the build, with no source yet.
- `constants.fixation_microbes_natural` = 198 Tg N/year, `calculated` (all fixation less the human-made share and
  lightning's), for the summary's third bar. `tools/check.py` repeats the calculation.
- `data/stages.json`: the option "Leaves it at exactly 7" of `s5_acid` now reads "Leaves it at exactly pH 7", so that
  no number appears without its unit. For the trajectories change: `_about.needs`, one `say` sentence in stage 5 and
  one in stage 6 marked `"needs": "trajectories"`, and task `s6_crossed` in all four modes, marked
  `"needs": ["trajectories", "rain_data"]`, with its answer taken from the data.
- `data/prelab.json`: the Controls table under `before_you_start`, corrected to match the tool (HANDOFF section 7,
  item 3).
- `data/config.json`: `features.trajectories` (false) and its note.
- `data/fate.json`: five questions for the reviewer about trajectories (the storm, the starting heights, the hours,
  the rain week, the weather data).
- `data/trajectories/README.md` (new) and section 4 of `data/rain/README.md` (the rain week's lightning tiles).
- `HANDOFF.md`: the trajectories change (section 6a and lines in sections 3, 6, 10 and 12), and "any model of
  transport by wind" removed from the out-of-scope list, at the co-author's request.
- `test/fixtures/FORMAT-TEST-not-real-data.tdump`: a made-up file that only tests the parser. Never shown in the tool.

## Values still to verify

`python3 tools/check.py --list` prints them with their sources. At this build: `air_N2`, `air_O2`, `rain_pH_natural`,
`pH_pure_water`, the two assumed cooling nodes (1,200 K at 0.3 s and 500 K at 2 s), the cooling-rate choices, the
three time scales and the three lifetimes in `fate.json`, `release_height`, the nonmajors textbook map, and four
sources of the pre-game page. Stages 5 and 6 and pre-game sections 5 and 6 are provisional. The pre-game readings,
examples and questions have not been read by the owner.

## Questions

For the owner (from `data/prelab.json`):

1. Textbook map for mode nonmajors: are 13.1, 13.2, 13.4 and 13.6 the sections your course copy uses for these six stages?
2. Which textbook and sections should the other three modes name? Left blank, those pages show no textbook entries.
3. The cover has no memo from a fictional person, because the tool has no story. Do you want one added?

For the co-author: the questions in `data/fate.json` (`questions_for_the_reviewer`, now nine) and in
`data/prelab.json` (`questions_for_the_reviewer.co_author`, five).

## Left for P2 and P3

P2: the other three modes, their tasks and the Numbers tab; number tasks; `print.html`; review marks (`?review=1`);
the full REVIEW.md listing of every reading and question; README with the four mode links and an embed snippet.
P3: sound (the pre-game page's "What you need" still says sound is off until turned on; the tool has no Sound switch
yet), tuning of the tiers, a reduced-motion pass (stage 5's molecules are told apart by color in the 3D view, with
their counts in text beside it), the look of the storm.

## Decisions made during the build

- Built the earlier tool's structure from the brief's description, because this build could not read it (see above).
- `src/code.js` is a stand-in with the same call; `day` is the local date `YYYY-MM-DD`.
- three.js 0.187 no longer ships `LightningStrike`; the bolt uses three-stdlib's copy (MIT, in `licenses/`).
- Dependencies are pinned to exact current versions; playwright to the version whose browser this environment has.
- `dist/` is not committed; the workflow builds it. `prelab/index.html` stays committed, and the workflow fails if it is out of date.
- The tool's own text that is not in `stages.json` goes in a new `data/tool.json`; `tools/check.py` checks its tokens.
- Value formatting moved to `src/format.js`, shared by the tool and the pre-game builder; the built page did not change.
- The other three modes show on the start screen as "Not ready yet" and cannot be started.
- The start screen always shows; a tier chosen by hand is remembered in the browser and skips the check next time.
- Every tier draws the same 160 particles, so that the scale bar's sentence is the same in all tiers.
- Stage 2's bars sit under the 3D view, so they stay in sight with the slider; the NO plot is in the Plot tab.
- Stage 2's scale bar comes from the ideal gas law: the box is the space its 160 particles take up at 1 atm.
- Stage 3's particles show all five species along the path, from the same integration as `freezeOut`.
- Stage 5's clock runs 3 h each second, to 96 h at most (display settings in `data/tool.json`).
- Stage 5 turns NO into NO₂ as soon as the clock starts, since `fate.json` gives "minutes" and no value.
- Stage 6's site chart and `s6_season`'s options are not written until real data exist to test them.
- The summary's microbe bar is a new calculated constant, not a sum done in the code.
- A stage counts as finished when its tasks are done; reading every sentence is not required.
- One new task at a time is shown; finished tasks stay visible; skipped tasks show why.
- Tasks need three tries before the answer for a find task too ("Check my setting" counts a try).
- The flash buttons take one flash at a time (a flash lasts 0.7 s, a glow 1 s), behind the flash gate.
- No web fonts and no KaTeX: formulas are set with HTML subscripts and superscripts, as on the pre-game page.
- The Florida outline is a hand-rounded drawing (`src/outline.js`), not data.
- Values in running text are buttons that open "About this value"; inside answer buttons they are plain text.
- The pre-game page hides its course chips when the link names a mode (owner's request during the build).
- Sound is left for P3 and taken out of the Controls table's top-bar row.
- The bundle is a classic script (not a module), so the page also works when opened from disk.
- Without WebGL, `src/main.js` shows the plain message and never loads the 3D code.
- Trajectories are drawn on a 2D map under the view; the 3D drift stays labeled as an illustration even then.
- `s6_crossed` counts a crossing when any sampled point of a path falls in a 0.1° tile with strikes that week.
- Stage 6's trajectory map takes the week's lightning from `data/rain/summary.json` (`rain_week`), documented in `data/rain/README.md`.
- The trajectory parser also accepts a minute field in the starting records, as newer endpoint files may have.
