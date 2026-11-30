# REVIEW

Working branch: `claude/modest-tesla-ug7kg8` (the environment allowed only this branch; nothing was merged).

All three levels of `HANDOFF.md` (section 11) are built: P1 and P2 (the whole tool in all four modes, the Numbers
tab, review marks, the paper copy `print.html` and this file) and P3 (thunder, off by default; the three graphics
tiers tuned; a reduced-motion pass; the storm's look). This file lists what waits for the owner and the co-author, what could not be done, and every
decision taken where the brief did not settle a choice. The appendix at the end lists every reading, worked example
and question of the pre-game page and every sentence of the tool's own, as text the owner has not yet read.

## How to review

- **On paper:** print `print.html` (black and white, wide margins, boxes to write in). Stages 5 and 6 come first,
  for the co-author.
- **On screen with marks:** add `&review=1` to a tool link (`?mode=intro&review=1`). Every value still to verify then
  carries a † and its source. On the pre-game page the switch at the bottom does the same, and `?review=1` works there too.
- **The list:** `python3 tools/check.py --list` prints every value still to verify, with its source.

## Results of the checks at the last commit

| Command | Result |
|---|---|
| `python3 tools/check.py` | 2,272 checks passed, 0 failed |
| `node test/model.mjs` | 705 checks passed, 0 failed |
| `node tools/build-prelab.mjs && node test/prelab.mjs` | 1,106 checks passed, 0 failed |
| `node test/answer.mjs` | 33 checks passed, 0 failed |
| `node test/trajectories.mjs` | 12 checks passed, 0 failed |
| `node test/print.mjs` | 74 checks passed, 0 failed |
| `node test/flash.mjs` | 44 checks passed, 0 failed |
| `node test/tool.mjs` | about 1,180 checks passed, 0 failed, in all four modes on a desktop and two on a phone, with sound and reduced motion (the count moves by a few with the shuffled order task) |

## What could not be done in this build

1. **The owner's earlier tools could not be read.** This build had no read access to `NeoGio73/star-to-black-hole`,
   `NeoGio73/triplet` or `NeoGio73/CHM1025`. So:
   - The structure that HANDOFF.md rule 1 asks to copy (layout, panel machinery, beat system, graphics tiers, start
     screen, code screen, print build, tests, workflow, esbuild set-up and package versions) was rebuilt from the
     brief's description instead. Names differ: the beats live in `src/app.js` and `src/stages.js`, not `src/director.js`.
   - **`src/code.js` is a stand-in.** It keeps the call `certCode(prefix, secret, username, points, day)` and gives a
     code of the form `LA6-XXXX-XXXX` from a keyed hash, but it is not the earlier tool's scheme, so the instructor's
     checker will not accept its codes. Copy the earlier tool's `src/code.js` over it, unchanged, before setting
     `features.code_registered` to true. The caller awaits the result, so a plain or an async `certCode` both work.
     `day` is passed as the local date `YYYY-MM-DD`; check that this is what the earlier tool passes.
   - The code screen's wording is new (`data/tool.json`, `code`), not the earlier tool's.
   - `print.html` follows section 9 of the brief, not the earlier tool's print build.
   - Item 4 of section 7 (bringing the pre-game page's look closer to Daughter's and Triplet's) could not be done
     without seeing them.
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
   reads the HYSPLIT endpoint layout as published in the HYSPLIT documentation and stops on anything it does not
   expect. **Check it against the first real `tdump` file** before setting `features.trajectories` to true. No
   trajectory was run, as asked: the settings are the co-author's.
4. **The NOAA Air Resources Laboratory acknowledgment** in `data/tool.json` (`about.trajectories_ack`) is the
   wording ARL publishes for publications, written from memory because its page could not be read. Check it before
   trajectories are shown.

## The pre-game page checked against the finished tool (P2)

In each mode, the page's promises were compared with the tool:

- "In the tool" lines: stages 1, 2, 3 and 5 match in every mode. Stage 4 matches: one card in nonmajors and intro,
  the energy and heated-air routes in genchem1 (where the student also calculates them in tasks) and genchem2.
  **Stage 6 does not match yet:** it promises "a year of nitrate in rain beside a year of lightning counts", which
  the tool shows only once the rain data are loaded. Left as it is, since the data are meant to come.
- "What you need": the calculator line and "The Numbers tab lists every value a task needs, with its unit" hold in
  intro, genchem1 and genchem2, and the tool shows the Numbers tab only there.
- The Controls table now names the Numbers tab for the calculating courses, and Sound in the top bar.
- "Sound is off until you turn it on, and nothing depends on hearing it": true. The Sound switch is in the top bar,
  and every flash is also shown and announced in text.
- Tries and points, the flash limit and Reduce flashes, and privacy hold in every mode.

## Points in the science text to look at (not changed)

1. Stage 4, first sentence: "Measurements from aircraft and satellites put one flash at {no_per_flash} of NO, give or
   take 150 mol." The value prints with its uncertainty ("250 ± 150 mol"), so the sentence states the ± twice.
2. Task `s1_flash`, right option: "Heats it to tens of thousands of kelvins for a few thousandths of a second."
   The cooling curve has the channel at 4,000 K by 7 ms, so the tens of thousands of kelvins last much less than a few
   thousandths of a second. Consider "for a moment".
3. `wet_deposition_increase` (43 %): the stage 6 card's sentence ("adding lightning to a model raised its wet
   deposition of oxidized nitrogen by 43%") is my reading of the source note in `constants.json`. The co-author
   should confirm it says what Allen et al. (2012) found.
4. Worked answers print some pure numbers without a unit (K, the slow-down factor in `s3_ratio`, exp(−2) = 0.135 in
   `s5_first_order`). They are dimensionless, so this is right, but the owner may want "(no unit)" written out.
5. Stage 3 in genchem2 states the temperature at which equilibrium gives the NO that is left: about 2,250 K with
   lightning's cooling rate, inside the published 2,000 ± 500 K. It is found from the model, not typed in.
6. Nothing in `thermo.json`, `kinetics.json`, `reference.json`, `tools/chem.py` or the calculations of `src/model.js`
   looked wrong; none was changed. `src/worker.js` repeats `freezeOut`'s integration with the model's own exported
   functions, only to get all five species for the particles of stage 3; every plotted value comes from `freezeOut`.

## Added to the data during the build

- `data/tool.json` (new): every sentence and label of the tool outside `stages.json`, listed in the appendix. All of
  it was written during the build and is unread by the owner. The sentences under `fate` and `rain` belong to stages
  5 and 6 and wait for the co-author. The charge regions of stage 1 (positive at the top, negative in the middle, a
  small positive region at the base) are a standard picture written for the build, with no source yet. For P2:
  the names of the values on the Numbers tab, the words of number tasks, stage 4's two routes and stage 3's
  matching-temperature sentence (genchem2).
- `constants.fixation_microbes_natural` = 198 Tg N/year, `calculated` (all fixation less the human-made share and
  lightning's), for the summary's third bar. `tools/check.py` repeats the calculation.
- `data/stages.json`: four task options now carry their unit: "Leaves it at exactly pH 7" (`s5_acid`), "Leaves it at
  pH 7" and "Makes it pH 14" (`s5_acid_i`). For the trajectories change: `_about.needs`, one `say` sentence in stage 5
  and one in stage 6 marked `"needs": "trajectories"`, and task `s6_crossed` in all four modes, marked
  `"needs": ["trajectories", "rain_data"]`, with its answer taken from the data.
- `data/prelab.json`: the Controls table under `before_you_start`, corrected to match the tool (HANDOFF section 7,
  item 3), now naming the Numbers tab.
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
examples and questions have not been read by the owner (appendix).

## Questions

For the owner: the three in `data/prelab.json` (`questions_for_the_reviewer.owner`), listed in the appendix and in
`print.html` with room to write.

For the co-author: the questions in `data/fate.json` (`questions_for_the_reviewer`, now nine) and in
`data/prelab.json` (`questions_for_the_reviewer.co_author`, five), at the front of `print.html`.

## P3: polish

- **Thunder**, off at every visit, from a Sound switch in the top bar. It is made in the browser from filtered noise,
  so nothing is loaded; a crack and a rolling rumble after a ground flash, a later and softer one after an in-cloud
  flash. No audio device is opened until the switch is pressed.
- **The three tiers**, tuned with `tools/bench-tiers.mjs`, which counts the frames the tool draws. In a headless
  browser (software rendering, 1280 × 800, so far below any real device; what matters is how the tiers compare), the
  last run gave, in frames per second:

  | Stage | High | Medium | Low |
  |---|---|---|---|
  | 1, the storm | 14.4 | 19.1 | 30.0 (its cap) |
  | 2, the channel | 18.9 | 18.7 | 30.0 (its cap) |
  | 5, above the clouds | 10.1 | 23.3 | 30.0 (its cap) |
  | 6, the rain gauge | 60.0 | 60.0 | 30.0 (its cap) |

  Stage 5's background cloud tops and stage 2's particles were trimmed to get there. On a real device the start
  screen's check picks High only if the storm draws at 45 frames a second or more at High.
- **Reduced motion** (the device's own setting): still particles in stages 2 and 3 with a note saying so, no storm
  intro, still molecules and clouds in stage 5, no coasting after a drag, no transitions on the page. Reduce flashes
  already starts on with this setting.
- **The storm's look**: sky, horizon, beach, a thundercloud with a raised dark base, tower and anvil, a rain shaft,
  distant clouds, and local glows along each bolt.
- Stage 5's molecules now differ in shape as well as color, with the same shapes in the legend.

## Decisions made during the build

- Built the earlier tool's structure from the brief's description, because this build could not read it (see above).
- `src/code.js` is a stand-in with the same call; `day` is the local date `YYYY-MM-DD`.
- three.js 0.187 no longer ships `LightningStrike`; the bolt uses three-stdlib's copy (MIT, in `licenses/`).
- Dependencies are pinned to exact current versions; playwright to the version whose browser this environment has.
- `dist/` is not committed; the workflow builds it. `prelab/index.html`, `print.html` and this file's appendix stay committed, and the workflow fails if they are out of date.
- The tool's own text that is not in `stages.json` goes in a new `data/tool.json`; `tools/check.py` checks its tokens.
- Value formatting moved to `src/format.js`, shared by the tool and the pre-game builder; the built page did not change.
- The pre-game page's reading renderer moved to `tools/prelab-blocks.mjs`, shared with the paper copy and this file's appendix; the built page did not change.
- The start screen always shows; a tier chosen by hand is remembered in the browser and skips the check next time.
- Every tier draws the same 160 particles, so that the scale bar's sentence is the same in all tiers.
- Stage 2's bars sit under the 3D view, so they stay in sight with the slider; the NO plot is in the Plot tab.
- Stage 2's scale bar comes from the ideal gas law: the box is the space its 160 particles take up at 1 atm.
- Stage 3's particles show all five species along the path, from the same integration as `freezeOut`.
- Stage 3's matching temperature (genchem2) is found by bisection on the model's equilibrium, below the NO peak, rounded to 10 K.
- Stage 4's energy route uses `yield_per_joule` across the slider, as the brief says; its slider moves in steps of 10^8 J.
- Stage 4's heated-air route takes stage 3's model result for lightning's cooling rate from the worker; its slider runs 1,000 to 40,000 mol.
- In stage 4 the General Chemistry modes show the two routes instead of the one-card summary, as the brief says.
- Stage 5's clock runs 3 h each second, to 96 h at most (display settings in `data/tool.json`).
- Stage 5 turns NO into NO₂ as soon as the clock starts, since `fate.json` gives "minutes" and no value.
- Stage 6's site chart and `s6_season`'s options are not written until real data exist to test them.
- The summary's microbe bar is a new calculated constant, not a sum done in the code.
- A stage counts as finished when its tasks are done; reading every sentence is not required.
- One new task at a time is shown; finished tasks stay visible; skipped tasks show why.
- Tasks need three tries before the answer for a find task too ("Check my setting" counts a try).
- A number task reads plain or scientific notation, with or without the unit shown; an unreadable answer or another unit costs no try. A decimal comma is not read, so 1,500 stays one thousand five hundred.
- The Numbers tab lists the task's `from` values and every value named in its question; each needs a name in `data/tool.json`, which `tools/check.py` enforces.
- Review marks show the status in words and the source, after the value; the † is hidden from screen readers, which hear "Still to verify" instead.
- `print.html` is generated by `tools/build-print.mjs` and kept in the repository so that it can be printed without building.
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
- The README's mode links are relative; its embed snippet uses the GitHub Pages address, which works once Pages is switched on.
- The site is published by a workflow (`.github/workflows/pages.yml`) rather than by committing the built files: it runs only after the checks pass on `main`, and only once the owner has set Settings → Pages → Source to GitHub Actions. It never switches Pages on itself.
- The published site holds only what students need (`index.html`, `dist/`, `prelab/index.html`). The paper copy and REVIEW.md, which carry the reviewers' notes, stay in the repository; the repository is public, so they can still be read there.
- Thunder is synthesized, not recorded: no sound files to license or load. Its timings are display settings in `data/tool.json`.
- Sound is off at every visit and not remembered, so that it is always off by default.
- The low tier draws at most 30 frames a second; the high and medium tiers at most 60.
- Every tier draws the same particles and the same molecules; tiers differ in how round, how smooth and how much scenery.
- With reduced motion the particles stand still rather than move slowly, and a sentence in `data/tool.json` says so.

<!-- text listing: start (written by tools/build-review.mjs; do not edit by hand) -->

## Appendix: text the owner has not yet read

Generated from the data files. The same text, with every value and its source, is in `print.html` for reading on paper.

### The pre-game page

**Cover.** Lightning to Nitrate · Storm briefing · Florida · a summer afternoon. Storm briefing. The pre-game review for Lightning to Nitrate. Six stages, the chemistry you need at each one, and an explorer to try for each. Read it before the storm, try the explorers, then check yourself at the end. Button: Follow the flash. Not graded · about 20 minutes

**What you are about to follow.** On a summer afternoon in Florida, sea breezes from the two coasts meet over the middle of the peninsula. The air rises, a thundercloud builds, and lightning begins. Florida is at or near the top of the United States for lightning, with about 244.1 lightning events per square mile per year. Each flash heats a thread of air to 28,000 K to 34,000 K. For a few hundredths of a second, the two main gases of air do something they refuse to do at ordinary temperatures: they react with each other. What they make ends up, hours or days later, dissolved in rain as nitrate, a plant nutrient. In Lightning to Nitrate you follow one flash through six stages, from the storm to a rain gauge. One section below covers each stage. Learn the ideas here, where nothing is timed and nothing is scored.

**What is real.** All of it. This page has no story. The measured values come from published work, and each one is listed with its source at the bottom of the page. The amounts of NO are not drawn by hand: a small model of hot air calculates them, here and in the tool. The pictures are not to scale. The page is a study guide and is not graded.

#### Section 1 · Air that will not react (stage: The storm)

*Chemistry:* What air is made of, and why nitrogen resists reacting

- Every breath you take is mostly nitrogen. Dry air is 78.08% by volume nitrogen, N2, and 20.95% by volume oxygen, O2. The small remainder is mostly argon.
- Living things need nitrogen. It is in every protein and in DNA. But almost no living thing can use the N2 in air. Plants take up nitrogen only after it has been joined to other elements, in compounds such as nitrate, NO3^−, and ammonium, NH4^+. Turning N2 into compounds like these is called **nitrogen fixation**, or fixing nitrogen.
- N2 is hard to fix because its two atoms are held together by a **triple bond**, one of the strongest bonds in chemistry. Breaking the bonds in a mole of N2 molecules takes 945 kJ/mol. (A mole is the chemist's counting unit; Stage 4 comes back to it.) The double bond in O2 takes 498 kJ/mol, about half as much. At ordinary temperatures, collisions between molecules are far too gentle to break either one. That is why nitrogen and oxygen stay mixed in air without reacting.
- Nitrogen is fixed in three ways. **Microbes** in soil, in the roots of plants such as beans and clover, and in the sea do it with enzymes. **People** do it in fertilizer factories and, without meaning to, in hot engines and furnaces. **Lightning** does it with heat alone. This tool follows the third way.
- A thunderstorm builds where warm, moist air rises. Inside the cloud, positive and negative electric charge separate into different regions. When the difference grows too large, it is released as a lightning flash, and for an instant the air in its channel reaches 28,000 K to 34,000 K.
- *Figure:* The bonds in the two main gases of air, and the energy it takes to break a mole of each. Not to scale.
- In a Lewis structure, N2 has a triple bond and one lone pair on each atom; O2 is drawn with a double bond. The bond energies above are the enthalpy changes for N2 → 2 N and O2 → 2 O at 298.15 K. *(only in genchem1, genchem2)*
- *Explorer, BREAK AND MAKE:* what does it cost to make NO? Three steps the student switches on in any order: break the bonds in 1 mol of N2 (945 kJ/mol taken in), break the bonds in 1 mol of O2 (498 kJ/mol taken in), form the bonds in 2 mol of NO (2 × 631 kJ/mol given out). An energy bar rises and falls with each step, and a sentence states the running total with its unit. With all three on, the sentence says that the total is the heat the reaction takes in, and that tables give 180.6 kJ/mol; the small difference is rounding. Its sentences: “Nothing has happened yet. Switch the steps on, in any order.” “The bonds broken cost more than the bonds formed give back, so the reaction takes in heat. Tables give 180.6 kJ/mol; the small difference is rounding.”
- *In the tool:* In Stage 1 you watch two sea breezes meet over Florida and a thundercloud grow and charge. Then you trigger a flash yourself and read how hot the channel gets.

*Self-check questions:*

1. Which gas makes up most of the air? *(nonmajors, intro, genchem1, genchem2)* Options: **Nitrogen** / Oxygen / Carbon dioxide / Argon. Why: Dry air is 78.08% by volume nitrogen.
1. What does 'fixing nitrogen' mean? *(nonmajors, intro, genchem1, genchem2)* Options: **Turning N2 into compounds that living things can use** / Repairing damaged nitrogen molecules / Removing nitrogen from the air for good / Cooling nitrogen into a liquid. Why: Plants cannot use N2. They need nitrogen in compounds such as nitrate.
1. Which of these does NOT fix nitrogen? *(nonmajors, intro, genchem1, genchem2)* Options: **Rain washing dust out of the air** / Lightning / Certain microbes / Fertilizer factories. Why: Rain moves nitrogen compounds from the air to the ground, but it does not make them from N2.

#### Section 2 · Heat changes the balance (stage: Inside the channel)

*Chemistry:* Equilibrium, and how heat shifts it

- When air gets hot enough, nitrogen and oxygen react to make a colorless gas, **nitrogen monoxide**, NO (also called nitric oxide):
- *Equation:* N2 + O2 ⇌ 2 NO
- The equation is balanced: two nitrogen atoms and two oxygen atoms on each side. Because the reaction takes in heat, heat can be written in as a reactant: N2 + O2 + heat ⇌ 2 NO. *(only in intro)*
- The double arrow means the reaction runs both ways. N2 and O2 combine to make NO, and at the same time NO molecules break back down into N2 and O2. When the two directions go at the same rate, the amounts stop changing. That state is called **equilibrium**. This page calls it the balance.
- Where the balance sits depends on temperature. Making NO takes in heat, 180.6 kJ/mol for the equation as written. A reaction that takes in heat is **endothermic**. Heating a mixture that is at equilibrium pushes the balance toward the side that takes in heat, so hotter air holds more NO.
- *Aside:* Temperatures on this page are in kelvins, K. Room temperature is about 300 K.
- *Table:* Air at equilibrium at a pressure of 1 atm (columns: Temperature (K), NO (% of all particles), O atoms (%), N atoms (%); filled in from reference.equilibrium)
- At room temperature the balance lies so far toward N2 and O2 that air holds essentially no NO. The amount climbs with temperature and peaks near 3,490 K, where 5.06% of the particles are NO. Hotter than that, the NO falls again, because the heat now pulls molecules apart into single atoms, the O2 first.
- A lightning channel starts far hotter than the peak, at 28,000 K to 34,000 K. At that temperature there are no molecules at all, only atoms and charged particles. The NO forms as the channel cools down through a few thousand kelvins. How much of it survives depends on how fast the channel cools, which is Stage 3.
- The enthalpy change of a reaction can be worked out from standard enthalpies of formation: add them up for the products and subtract the sum for the reactants. An element in its standard state, such as N2(g) or O2(g), has an enthalpy of formation of zero. *(only in genchem1)*
- The **equilibrium constant**, K, puts a number on where the balance sits. For this reaction K = (PNO)^2 / (PN2 × PO2). K is tied to the standard free-energy change by K = exp(−ΔG/(RT)), with ΔG = ΔH − T ΔS and R = 8.314463 J/(mol·K). Here K is 2.05 × 10^−31 at 298 K and 3.55 × 10^−4 at 2,000 K. *(only in genchem2)*
- *Worked example, ΔG and K at 3,000 K* *(only in genchem2)*: (1) ΔG = ΔH − T ΔS = 180.6 kJ/mol − (3,000 K)(0.0249 kJ/(mol·K)) = 105.9 kJ/mol (2) K = exp(−ΔG/(RT)) = exp(−105,900 J/mol / (8.314 J/(mol·K) × 3,000 K)) = exp(−4.246) = 0.0143 (K has no unit) (3) K is still far below 1, so most of the air is still N2 and O2. This estimate uses the 298 K values of ΔH and ΔS; the tool's model lets them change with temperature.
- *Explorer, WHERE THE BALANCE SITS:* slide the temperature A temperature slider from 300 K to 6,000 K in steps of 100 K. Bars show N2, O2, NO, O atoms and N atoms as percentages of all particles, read from the equilibrium table in data/reference.json. Because NO stays small, a second NO bar is magnified ten times and labeled so. A sentence under the bars states the temperature and the NO percentage with their units. A 'Is this the most NO?' button says whether the slider is within 100 K of 3,490 K. Its sentences: “Yes. The most NO comes near 3,490 K, where it reaches 5.06%.” “Not yet. Try hotter.” “Not yet. Try cooler.”
- *In the tool:* In Stage 2 you hold a parcel of channel air and set its temperature with a slider, from 300 K to 6,000 K. Bars show what the air is made of at each temperature, and you hunt for the temperature that gives the most NO.

*Self-check questions:*

1. Heating air to several thousand kelvins makes a small amount of which gas? *(nonmajors, intro, genchem1, genchem2)* Options: **Nitrogen monoxide, NO** / Helium / Methane / Ammonia. Why: N2 + O2 ⇌ 2 NO, and heat shifts the balance toward NO.
1. Making NO from N2 and O2 takes in heat. What does raising the temperature do? *(nonmajors, intro, genchem1, genchem2)* Options: **Shifts the balance toward more NO** / Shifts the balance toward less NO / Nothing / Destroys the nitrogen. Why: Adding heat favors the direction that takes heat in.
1. For a reaction with a positive ΔG at some temperature, K at that temperature is: *(genchem2)* Options: **Less than 1** / Greater than 1 / Exactly 1 / Negative. Why: K = exp(−ΔG/(RT)). A positive ΔG gives a negative exponent, so K is between 0 and 1.
1. For an endothermic reaction, raising the temperature makes K: *(genchem2)* Options: **Larger** / Smaller / Unchanged / Zero. Why: Heat acts like a reactant, so more heat favors products.

#### Section 3 · Fast cooling freezes the mixture (stage: The cool-down)

*Chemistry:* Reaction rates and freeze-out

- The balance tells you how much NO hot air can hold. It does not tell you how long the air takes to get there. That is a question of **reaction rate**, and rates depend very strongly on temperature.
- *Table:* Time for air to get nine-tenths of the way to its NO balance (columns: Temperature (K), Time; filled in from reference.relaxation)
- Air at 4,000 K reaches its balance in less than a thousandth of a second. Air at 2,000 K needs several seconds. Air at 1,500 K needs most of a day.
- Now look at how fast a lightning channel cools.
- *Table:* Temperature at the center of a lightning channel after the flash (columns: Time after the flash (ms), Temperature (K); filled in from cooling.nodes)
- Put the two tables side by side. Above about 3,000 K the reactions are faster than the cooling, so the amount of NO keeps up with the balance. By 2,000 K the reactions need seconds, and the channel does not wait. The NO made while the air was hot has no time to break back down. It is left behind. Chemists say it is **frozen in**, and they call the moment it happens **freeze-out**.
- In the model behind this tool, 1.26% of the heated air is still NO when the channel is cold, even though the balance at room temperature allows essentially none. Published work puts freeze-out at 2,000 ± 500 K.
- So the NO that a flash leaves behind is set by speed, not by where the balance finally lies. The same thing happens wherever air is heated and then cooled quickly, including inside a car engine. That is why engines make NO too.
- A rate constant rises with temperature as k = A exp(−Ea/(RT)). The larger the activation energy, Ea, the more sharply the rate falls as the gas cools. Three reactions carry the chemistry in the tool's model. The slow one is an oxygen atom attacking N2, because it has to break the triple bond. *(only in genchem2)*
- *Equations from* kinetics.reactions *(only in genchem2)*
- *Explorer, RACE THE COOLING:* pick how fast the channel cools Buttons for three of the cooling speeds in data/cooling.json: lightning (scale 1), 100 times slower and 100,000 times slower. Each shows the NO left when the air is cold, from the freeze_out runs in data/reference.json, as a bar beside a fixed bar for the most NO the balance ever allows, 5.06%. A sentence states the cooling speed and the NO left with its unit. Its sentences: “The most the balance ever allows is 5.06%. The slower the cooling, the more NO has time to break back down.”
- *In the tool:* In Stage 3 you let the channel cool and watch two lines pull apart: the NO the balance allows, and the NO actually there. Then you slow the cooling down, as far as 100,000 times, and see what changes.

*Self-check questions:*

1. Why is NO still there after a lightning flash has cooled? *(nonmajors, intro, genchem1, genchem2)* Options: **The air cooled too quickly for the NO to break back down** / NO cannot break down at any temperature / Lightning removes all the oxygen / The NO has turned into ice. Why: Cool reactions are slow. The NO is left behind, frozen in.
1. Compared with cool air, very hot air reaches its NO balance: *(nonmajors, intro, genchem1, genchem2)* Options: **Much faster** / Much more slowly / In the same time / Never. Why: Reaction rates rise steeply with temperature. Above about 3,000 K the balance is reached in thousandths of a second.

#### Section 4 · How much one flash makes (stage: Per flash)

*Chemistry:* Moles, mass and scaling up

- Chemists count molecules by the **mole**. A mole is a counting unit, in the way a dozen is, but far larger, so that a mole of molecules is an amount you can weigh. The **molar mass** of NO is 30.006 g/mol: each mole of NO weighs that many grams.
- Avogadro's number, the number of particles in one mole, is 6.022 × 10^23 mol^−1. *(only in intro, genchem1, genchem2)*
- A review of the published measurements puts the NO made by one flash at about 250 ± 150 mol. That is 7.5 kg of NO, holding 3.5 kg of nitrogen. A newer satellite study gives 175 ± 100 mol when the flashes are counted by a sensor in orbit, and 120 ± 65 mol when they are counted by radio sensors on the ground.
- The plus-or-minus matters. Flashes differ in length and energy, and the NO spreads out and reacts before anyone can measure it. An honest value carries its uncertainty. In the tool you will see the range drawn as a band.
- One flash is small. But across the whole Earth there are 44 ± 5 flashes/s, day and night. Added up over a year, lightning fixes between 2 Tg N/year and 8 Tg N/year. (Tg N is short for teragrams of nitrogen. One **teragram** is a million metric tons.)
- How does that compare? All nitrogen fixation, by microbes, people and lightning together, comes to 413 Tg N/year, and 210 Tg N/year of that is human-made, mostly fertilizer. Lightning's share is about 1.18%, the smallest of the three. It still matters, because lightning makes its nitrogen oxides high in the air, far from any farm or factory: about 10% of all the nitrogen oxides released worldwide.
- *Worked example, Moles to mass* *(only in intro, genchem1, genchem2)*: (1) Suppose a flash made 100 mol of NO. (2) Mass of NO = 100 mol × 30.006 g/mol = 3,001 g = 3.00 kg (3) Each mole of NO holds one mole of N. Mass of nitrogen = 100 mol × 14.007 g/mol = 1,401 g = 1.40 kg
- *Worked example, Molecules to moles* *(only in genchem1)*: (1) Laboratory sparks make about (9 ± 2) × 10^16 molecules/J of NO. Take a flash of 1.0 × 10^9 J. (2) Molecules of NO = (9 × 10^16 molecules/J)(1.0 × 10^9 J) = 9 × 10^25 molecules (3) Moles of NO = 9 × 10^25 molecules / (6.022 × 10^23 molecules/mol) = 149 mol
- *Worked example, The volume of a gas* *(only in genchem1)*: (1) What volume do 1,000 mol of air fill at 1 atm (101,325 Pa) and 298.15 K? (2) V = nRT/P = (1,000 mol)(8.314 J/(mol·K))(298.15 K) / (101,325 Pa) = 24.5 m^3
- *Worked example, From one flash to one year* *(only in genchem1, genchem2)*: (1) Suppose every flash made 100 mol of NO, and so fixed 100 mol of N. (2) Each second: 100 mol/flash × 44 flashes/s = 4,400 mol/s (3) Each year: 4,400 mol/s × 31,557,600 s/year = 1.389 × 10^11 mol/year (4) As mass: 1.389 × 10^11 mol/year × 14.007 g/mol = 1.94 × 10^12 g/year = 1.94 Tg N/year
- *Explorer, ONE FLASH, ONE YEAR:* set the NO per flash and scale it to the whole Earth A slider for the NO made by one flash, from 100 mol to 400 mol in steps of 10 mol (the range of 250 ± 150 mol), starting at 250 mol. Three results update, each with its unit: the mass of nitrogen in one flash (moles × 14.007 g/mol), the nitrogen fixed worldwide in one second (x 44 ± 5 flashes/s), and in one year (x 31,557,600 s), in Tg N/year. The year value is drawn as a marker on a bar that shades the published range, 2 Tg N/year to 8 Tg N/year. Its sentences: “That is inside the published range.” “That is just outside the published range.”
- *In the tool:* In Stage 4 you see what one flash makes, set against the published range, and scale it up to the whole Earth for a year.
- *In the tool (genchem1):* In Stage 4 you work out the NO in one flash by two routes, from the flash's energy and from the air it heats, set both against the published range, and scale the result up to the whole Earth for a year.
- *In the tool (genchem2):* In Stage 4 you see the NO in one flash reached by two routes, from the flash's energy and from the air it heats, set against the published range, and you scale it up to the whole Earth for a year.

*Self-check questions:*

1. The NO made by one flash is given as 250 ± 150 mol. Why does the value carry a plus-or-minus range? *(nonmajors, intro, genchem1, genchem2)* Options: **Flashes differ, and the NO is hard to measure** / Chemists do not agree on the formula of NO / The number of molecules in a mole changes / It is a rounding rule for all numbers. Why: Flashes differ in length and energy, and the gas spreads and reacts before it can be measured.
1. What is the mass of 2.00 mol of NO? Its molar mass is 30.006 g/mol. *(intro, genchem1, genchem2)* Options: **60.0 g** / 30.0 g / 15.0 g / 28.0 g. Why: 2.00 mol × 30.006 g/mol = 60.0 g.
1. What volume does 1.00 mol of an ideal gas fill at 1 atm and 298.15 K? *(genchem1, genchem2)* Options: **24.5 L** / 22.4 L / 1.00 L / 298 L. Why: V = nRT/P = (1.00 mol)(8.314 J/(mol·K))(298.15 K)/(101,325 Pa) = 0.0245 m^3 = 24.5 L. The familiar 22.4 L is for 273.15 K.

#### Section 5 · From gas to acid to rain (stage: From NO to nitrate) · Provisional

*Chemistry:* Nitric acid, nitrate and pH

- The NO does not stay NO for long. Within minutes it reacts with ozone in the air and becomes **nitrogen dioxide**, NO2, a brown gas. Chemists write the two gases together as **NOx**.
- Over the next hours to days, NO2 is turned into **nitric acid**, HNO3.
- *Equations from* fate.steps
- Nitric acid dissolves easily in cloud droplets. In water it comes apart completely into a hydrogen ion, H^+, and a **nitrate** ion, NO3^−. An acid that comes apart completely is a **strong acid**.
- The amount of H^+ in water is reported as **pH**. The lower the pH, the more acidic the water, and each step of one pH unit means ten times as much H^+. Pure water is pH 7. Rain is slightly acidic even in clean air, about pH 5.6, because carbon dioxide dissolves in it and makes a weak acid, carbonic acid. Nitric acid, along with sulfuric acid from burning fuels that hold sulfur, pushes the pH lower. That is **acid rain**.
- Nitrate is also a nutrient. Rain that carries it fertilizes soil. In lakes, lagoons and estuaries, too much of it can feed blooms of algae.
- *Figure:* What becomes of the NO, and how long each step takes.
- To find an oxidation number, give oxygen −2 and hydrogen +1, then solve for the atom you want so that the numbers add up to the charge. In NH4^+, the unknown number plus 4(+1) must equal +1, so nitrogen is −3. In N2 it is 0. *(only in genchem1)*
- When something is removed at a rate proportional to how much is left, the loss is first order: fraction left = exp(−t / lifetime). *(only in genchem2)*
- *Worked example, First-order loss* *(only in genchem2)*: (1) After one lifetime, fraction left = exp(−1) = 0.368, or 36.8% (2) After three lifetimes, fraction left = exp(−3) = 0.050, or 5.0%
- *Explorer, ACID IN A RAINDROP:* add nitric acid and watch the pH A pH scale from 0 to 14 with two fixed markers, pure water at pH 7 and clean rain at pH 5.6, and a third marker that the student moves by adding nitric acid with a slider, from 0 to 100 micromoles per liter in steps of 5. The pH is calculated as described under 'model', not looked up. A sentence states the nitric acid added and the pH. In mode nonmajors the slider also carries words (none, a little, more, a lot). Say under the explorer that the slider range is for exploring and is not a measurement. Its sentences: “Clean rain, slightly acidic from carbon dioxide alone.” “Lower than clean rain: more H^+, more acidic.” “The slider range is for exploring. It is not a measurement.”
- *In the tool:* In Stage 5 you rise above the cloud and follow the NO downwind for hours as it becomes NO2, then nitric acid, then nitrate in cloud water. You choose when to make it rain.

*Self-check questions:*

1. A lower pH means a solution is: *(nonmajors, intro, genchem1, genchem2)* Options: **More acidic** / More basic / Neutral / Hotter. Why: pH falls as the amount of H^+ rises.
1. Which formula is the nitrate ion? *(nonmajors, intro, genchem1, genchem2)* Options: **NO3^−** / NO / N2 / NH4^+. Why: Nitrate has one nitrogen atom and three oxygen atoms and carries one negative charge.

#### Section 6 · Measuring rain (stage: The rain gauge) · Provisional

*Chemistry:* Concentration, deposition and reading data

- How do we know what is in rain? In the United States, the National Atmospheric Deposition Program collects rain every week at 260 sites and measures what is dissolved in it. The results are posted on the program's website.
- Nitrate in rain is reported as a **concentration**, in milligrams of nitrate per liter of rain water (mg/L). Concentration alone does not tell you how much nitrate reached the ground, because a drizzle and a downpour deliver very different amounts of water. The amount delivered is called **wet deposition**:
- *Equation:* nitrate deposited (mg per square meter) = concentration (mg/L) × rainfall (mm)
- The units work because 1 millimeter of rain on 1 square meter of ground is exactly 1 liter of water.
- Lightning is counted too, by networks of radio sensors on the ground and by cameras on weather satellites.
- Computer models of the atmosphere, checked against the rain measurements, estimate that lightning raised the nitrate and related nitrogen compounds delivered by rain over the eastern United States by 43% in the summer of 2006, and that it supplied about 24% of them across the contiguous United States in July 2016.
- Two cautions. A weekly rain sample mixes everything that fell that week: it can show a season, but it cannot be traced to one storm. And lightning is never the only source. Cars, power plants and soils release nitrogen oxides too.
- The chart in Stage 6 has two vertical scales, one for nitrate and one for lightning. Read each set of marks against its own axis and its own unit.
- *Figure:* One millimeter of rain on one square meter of ground is one liter of water. Not to scale.
- *Worked example, From concentration to deposition* *(only in intro, genchem1, genchem2)*: (1) A week's rain holds 0.80 mg/L of nitrate, and 25 mm of rain fell. (2) 25 mm of rain puts 25 L of water on each square meter. (3) Nitrate deposited = 0.80 mg/L × 25 L per square meter = 20 mg per square meter
- *Worked example, Milligrams per liter to moles per liter* *(only in genchem1, genchem2)*: (1) The molar mass of the nitrate ion is 62.004 g/mol, or 62,004 mg/mol. (2) 0.62 mg/L / (62,004 mg/mol) = 1.0 × 10^−5 mol/L
- *Explorer, HOW MUCH CAME DOWN?:* set the concentration and the rainfall Two sliders: nitrate in the rain, from 0 mg/L to 3 mg/L in steps of 0.1 mg/L, and rainfall, from 0 mm to 150 mm in steps of 5 mm. The result is the nitrate deposited on one square meter, in mg, and the same amount in kilograms per hectare (1 mg per square meter = 0.01 kg per hectare). In the three calculating modes, also show it as nitrogen: multiply by 14.007 g/mol and divide by 62.004 g/mol. Say under the explorer that the slider ranges are for exploring and are not measurements. No site values appear here. Its sentences: “The slider ranges are for exploring. They are not measurements.”
- *In the tool:* In Stage 6 you stand at a rain collector in Florida and read a year of nitrate in rain beside a year of lightning counts.

*Self-check questions:*

1. Which two measurements together tell you how much nitrate rain delivered to the ground? *(nonmajors, intro, genchem1, genchem2)* Options: **The concentration of nitrate in the rain and how much rain fell** / The temperature of the rain and the wind speed / The pH of the rain and the time of day / The number of flashes and the height of the cloud. Why: Nitrate deposited = concentration × rainfall.
1. A week's rain holds 2.0 mg/L of nitrate, and 10 mm of rain fell. How much nitrate landed on each square meter? *(intro, genchem1, genchem2)* Options: **20 mg** / 2.0 mg / 0.20 mg / 200 mg. Why: 10 mm of rain is 10 L on each square meter, and 2.0 mg/L × 10 L = 20 mg.

#### Before you start

- *Tries and points:* Nothing locks you out. A wrong answer gives a hint and another try. After three tries the tool shows the explanation, and you go on.
- *Tries and points:* A wrong answer never costs points. *(needs completion_code)*
- *Tries and points:* Finish all six stages and the summary and you get a **completion code**, worth 6666 points of extra credit. You type your username at the end, and you enter the code where your instructor tells you to. *(needs completion_code)*
- *Controls:* Tab, Shift + Tab: Move between buttons, sliders, tabs and answers; Enter or Space: Press a button or pick an answer; Left and right arrows: Move a slider one step (Page Up and Page Down take bigger steps); switch between the panel's tabs: Stage, Task, Plot, and Numbers in the three calculating courses; Esc: Close the About box, or the note that shows where a value comes from; Mouse or finger: Drag in the 3D view to look around; drag a slider; tap a button; tap a value to see where it comes from; Top bar: Stage picker, Graphics, Sound, Reduce flashes, About
- *What you need:* A current version of Chrome, Edge, Firefox or Safari, on a computer, a Chromebook, a tablet or a phone.
- *What you need:* The tool checks your device's graphics on its start screen and picks a setting. You can change it there.
- *What you need:* About 25 minutes. The tool remembers which stages you have finished, in this browser only, so you can stop and come back on the same device.
- *What you need:* Sound is off until you turn it on, and nothing depends on hearing it.
- *What you need:* A calculator. The Numbers tab lists every value a task needs, with its unit. *(only in intro, genchem1, genchem2)*
- *What to expect:* Lightning flashes. The tool never flashes the whole screen, and never shows more than 2 flashes in one second. If flashing lights bother you, turn on **Reduce flashes** in the top bar: each flash becomes a slow glow. It is already on if your device is set to reduce motion.
- *What to expect:* The lightning at the top of this page keeps to the same limit. Its switch turns it off, and it stays off if your device is set to reduce motion.
- *Your privacy:* The tool and this page collect nothing. No names, answers or scores are stored or sent.
- *Your privacy:* The username you type for the completion code is used on your own device to make the code. It is not stored and not sent. *(needs completion_code)*

#### Check yourself

- Not graded. Pick an answer to see whether it is right and why. You can change your answer as often as you like.
- Ready? The storm is building. Button: Follow the flash

### The owner's three questions (from data/prelab.json)

1. Textbook map for mode nonmajors: are 13.1, 13.2, 13.4 and 13.6 the sections your course copy uses for these six stages?
1. Which textbook and sections should the other three modes name? Left blank, those pages show no textbook entries.
1. The cover has no memo from a fictional person, because the tool has no story. Do you want one added?

### The tool's own text (data/tool.json, written during the build)

A name in square brackets is filled in by the tool while it runs.

- `start.intro`: Follow one lightning flash from a Florida thunderstorm to nitrate in rain, in six stages.
- `start.choose`: Choose your course
- `start.prelab_link`: Read the pre-game review first
- `start.not_ready`: Not ready yet
- `start.start_button`: Start
- `start.graphics_checking`: Checking what your device's graphics can do…
- `start.graphics_chosen`: Graphics: [tier]. You can change it here or in the top bar.
- `start.no_webgl`: This tool draws its scenes with WebGL, and this browser does not offer it. Try a current version of Chrome, Edge, Firefox or Safari. You can still read the pre-game review:
- `view.not_to_scale`: Not to scale
- `storm.places.florida`: Florida
- `storm.places.gulf`: Gulf of Mexico
- `storm.places.atlantic`: Atlantic Ocean
- `storm.breeze`: Sea breeze
- `storm.breezes_meet`: The sea breezes meet
- `storm.cloud`: Thundercloud
- `storm.charges[0].label`: positive charge, top of the cloud
- `storm.charges[1].label`: negative charge, middle of the cloud
- `storm.charges[2].label`: small positive charge, cloud base
- `storm.cg_button`: Trigger a flash
- `storm.ic_button`: In-cloud flash
- `storm.thermometer`: Channel temperature
- `storm.thermometer_waiting`: Trigger a flash, then read the thermometer.
- `storm.thermometer_after`: The channel reached 28,000 K to 34,000 K for a moment.
- `storm.described`: The storm scene: a map of Florida seen from the south-east, not to scale. Two sea breezes, drawn as rows of arrows, move inland from the two coasts and meet over the middle of the peninsula. A thundercloud grows where they meet. Its charge regions are marked: positive at the top, negative in the middle, a small positive region at the base.
- `storm.flash_said`: A flash strikes from the cloud to the ground.
- `storm.ic_said`: A flash lights up the inside of the cloud.
- `storm.glow_said`: Reduce flashes is on: the channel glows and fades instead of flashing.
- `channel.slider.label`: Temperature of the air
- `channel.species.N2`: N2, nitrogen
- `channel.species.O2`: O2, oxygen
- `channel.species.NO`: NO, nitrogen monoxide
- `channel.species.N`: N, nitrogen atoms
- `channel.species.O`: O, oxygen atoms
- `channel.magnified`: NO, magnified ×10
- `channel.bars_title`: What the air is made of at equilibrium (% of the air)
- `channel.readout`: At [T], NO is [x] of the air.
- `channel.plot_title`: NO in the air against temperature
- `channel.plot_x`: Temperature (K)
- `channel.plot_y`: NO (% of the air)
- `channel.plot_empty`: Move the temperature slider. The plot keeps every temperature you visit.
- `channel.plot_said`: The plot holds [n] temperatures you have visited, from [lo] to [hi]. NO is highest at [peak_T] of those, with [peak_x] of the air.
- `channel.scale`: Scale bar: [L]. The box is [box] across, the space that [n] particles of air take up at [T] and 1 atm. The particles are drawn far larger than life so that you can see them.
- `channel.described`: A box of air from inside the channel, seen up close. Nitrogen atoms are drawn blue and oxygen atoms red; a molecule is two atoms side by side. The mix of particles follows the model at the temperature you set, and they move faster as the air gets hotter.
- `channel.still`: Your device asks for reduced motion, so the particles stand still. Otherwise they move, faster as the air gets hotter.
- `channel.find_status`: Hold the slider there for a moment.
- `channel.find_held`: Found.
- `cooldown.run_button`: Cool the channel
- `cooldown.rate_label`: How fast the channel cools
- `cooldown.rates[0].label`: 10 times faster than lightning (×0.1)
- `cooldown.rates[1].label`: about 3 times faster than lightning (×0.3)
- `cooldown.rates[2].label`: lightning: a 1 cm channel (×1)
- `cooldown.rates[3].label`: 3 times slower (×3)
- `cooldown.rates[4].label`: 10 times slower (×10)
- `cooldown.rates[5].label`: 100 times slower (×100)
- `cooldown.rates[6].label`: 1,000 times slower (×1,000)
- `cooldown.rates[7].label`: 10,000 times slower (×10,000)
- `cooldown.rates[8].label`: 100,000 times slower (×100,000)
- `cooldown.working`: The model is working out this cooling rate…
- `cooldown.now`: [t] after the flash: [T]. Equilibrium allows [eq] NO; [x] is actually present.
- `cooldown.result`: When the air has cooled to [T], [x] of it is left as NO. Equilibrium at that temperature allows [eq].
- `cooldown.plot_title`: The cool-down: NO and temperature against time
- `cooldown.plot_x`: Time after the flash (s, logarithmic scale)
- `cooldown.plot_y_left`: NO (% of the air)
- `cooldown.plot_y_right`: Temperature (K)
- `cooldown.line_eq`: equilibrium allows
- `cooldown.line_actual`: actually present
- `cooldown.line_T`: temperature
- `cooldown.table_t`: Time after the flash
- `cooldown.plot_said`: Cooling rate: [rate]. Over [span], the temperature falls from [T0] to [T1]. The NO that equilibrium allows falls from [eq0] to [eq1]. The NO actually present starts at [x0] and ends at [x1].
- `cooldown.plot_empty`: Press “Cool the channel” to run the model.
- `cooldown.same_T`: Equilibrium gives that much NO at about [T]. The mixture left behind is the one the air had near that temperature, when the reactions became too slow to keep up with the cooling. *(only in genchem2)*
- `cooldown.nodes_to_verify`: The last two points of the cooling curve are an assumed tail, not measured:
- `cooldown.described`: The same box of air, cooling. Its glow fades as the temperature falls. The particles drawn as NO follow the line “actually present”; the rest stand for the nitrogen and oxygen of the model's air.
- `per_flash.card_title`: What one flash makes
- `per_flash.rows[0].label`: Nitrogen monoxide, NO
- `per_flash.rows[1].label`: Mass of that NO
- `per_flash.rows[2].label`: Mass of the nitrogen in it
- `per_flash.band_title`: Published values of NO per flash
- `per_flash.band_x`: NO per flash (mol)
- `per_flash.band_main`: Range: 250 ± 150 mol
- `per_flash.band_points[0].label`: flashes counted by a satellite sensor
- `per_flash.band_points[1].label`: flashes counted by a ground radio network
- `per_flash.band_said`: The band covers 250 ± 150 mol. Two other estimates sit inside it: 175 ± 100 mol (flashes counted by a satellite sensor) and 120 ± 65 mol (flashes counted by a ground radio network).
- `per_flash.world_title`: One flash, then the whole Earth for a year
- `per_flash.world`: One flash's NO, at 44 ± 5 flashes/s all year round, adds up to about 4.86 Tg N/year. Published estimates run from 2 Tg N/year to 8 Tg N/year.
- `per_flash.world_x`: Nitrogen fixed by lightning (Tg N/year)
- `per_flash.world_said`: The estimate from one flash, 4.86 Tg N/year, falls inside the published range of 2 Tg N/year to 8 Tg N/year.
- `per_flash.described`: The whole storm again, seen from further away and not to scale. A faint column marks where the channel heated the air.
- `per_flash.routes.energy.title`: Energy route
- `per_flash.routes.energy.slider.label`: Energy of the flash
- `per_flash.routes.energy.result`: A flash of [E], at (9 ± 2) × 10^16 molecules/J, makes [n] of NO.
- `per_flash.routes.air.title`: Heated-air route
- `per_flash.routes.air.slider.label`: Air heated by the flash
- `per_flash.routes.air.result`: If [x] of [air] of heated air is left as NO, the flash makes [n] of NO.
- `per_flash.routes.air.fraction_note`: The share left as NO is the one stage 3's model gives for lightning's cooling rate.
- `per_flash.routes.mark_energy`: energy route
- `per_flash.routes.mark_air`: heated-air route
- `per_flash.routes.said`: The energy route gives [e] and the heated-air route [a]. The published value is 250 ± 150 mol.
- `fate.badge`: Provisional
- `fate.note`: Provisional: this stage waits for the co-author's review.
- `fate.clock_label`: Time since the flash
- `fate.clock_start`: Start the clock
- `fate.clock_pause`: Pause
- `fate.clock_reset`: Start again
- `fate.lifetime_label`: Lifetime of the NOx
- `fate.rain_button`: Make it rain
- `fate.species.NO`: NO
- `fate.species.NO2`: NO2
- `fate.species.HNO3`: HNO3
- `fate.species.NO3`: NO3^− in rain
- `fate.steps_title`: What has happened so far
- `fate.result`: After [t], with a lifetime of [tau], [f] of the NOx has become nitric acid, and this rain brings it down as nitrate. The rest, [rest], is still in the air as NO and NO2.
- `fate.plot_title`: NOx left and nitric acid made, against time
- `fate.plot_x`: Time since the flash (h)
- `fate.plot_y`: Share of the NOx from the flash (%)
- `fate.line_left`: still NOx
- `fate.line_acid`: become nitric acid
- `fate.plot_said`: With a lifetime of [tau], after [t] the NOx left is [left] and the share that has become nitric acid is [f].
- `fate.described`: The view from above the cloud tops, drifting downwind. Each dot is a molecule from the flash, labeled by what it has become: NO, NO2 or nitric acid. When it rains, the nitric acid falls as nitrate.
- `fate.illustration`: Illustration: not a real path of air
- `fate.trajectories.not_loaded`: Real paths of the air are not loaded yet. The drift in the view above is an illustration, not a real path.
- `fate.trajectories.map_title`: Real forward paths of the air from the storm
- `fate.trajectories.path_label`: Path [i]: starts [h] above ground
- `fate.trajectories.map_said`: [n] paths start at [place] ([lat], [lon]) at [time] UTC, one for each starting height. After [t] on the clock: [where] NOx left: [left].
- `fate.trajectories.where`: path [i] is at [lat], [lon], [h] above ground;
- `fate.trajectories.ended`: path [i] ended at [end];
- `fate.trajectories.weather`: Weather data: [data]. Paths worked out with NOAA's HYSPLIT model on the READY website.
- `rain.badge`: Provisional
- `rain.note`: Provisional: this stage waits for the co-author's review.
- `rain.collector`: Rain collector
- `rain.not_loaded_label`: Site data not loaded.
- `rain.not_loaded`: The site data are not loaded yet. When they are, this stage shows one year of nitrate in rain at a Florida monitoring site beside the lightning strikes counted near it, month by month.
- `rain.card_title`: What published studies found
- `rain.card[0]`: Across the contiguous United States in July 2016, lightning supplied about 24% of the oxidized nitrogen that rain and snow brought down.
- `rain.card[1]`: In the eastern United States in summer 2006, adding lightning to a model raised its wet deposition of oxidized nitrogen by 43%.
- `rain.card[2]`: Models that leave lightning out predict up to 30% too little nitrate in summer rain at the network's sites.
- `rain.skipped`: This task needs the site data, which are not loaded yet. It is skipped and does not hold you back.
- `rain.described`: A rain collector standing in an open field, not to scale. Rain falls into it.
- `rain.trajectories.not_loaded_label`: Paths of air not loaded.
- `rain.trajectories.not_loaded`: The paths of the air that arrived at the rain site are not loaded yet. When they are, a map here shows them over the lightning counted near the site that week.
- `rain.trajectories.map_title`: Backward paths of the air arriving at the rain site
- `rain.trajectories.path_label`: Path [i]: arrives [h] above ground
- `rain.trajectories.map_said`: [n] paths arrive at [site] on [time] UTC, traced back [hours]. Yellow squares mark lightning counted in the week from [start] to [end], in squares [size] on a side.
- `rain.trajectories.no_lightning`: The lightning counts for the week are not loaded, so the map shows the paths alone.
- `rain.trajectories.caveat`: A path that crosses lightning suggests a link between that lightning and the nitrate in this rain. It does not prove one.
- `rain.trajectories.skipped`: This task needs the paths of air and the week's lightning counts, which are not loaded yet. It is skipped and does not hold you back.
- `summary.bars_title`: Three ways to fix nitrogen, each year
- `summary.bars_x`: Nitrogen fixed (Tg N/year)
- `summary.bars[0].label`: Lightning
- `summary.bars[1].label`: Microbes on land and in the sea
- `summary.bars[2].label`: Human activity, mostly fertilizer
- `summary.range_said`: published range 2 Tg N/year to 8 Tg N/year
- `summary.described`: The storm again, calm now.
- `about.heading`: About this tool
- `about.intro`: Lightning to Nitrate follows one lightning flash from a Florida thunderstorm to nitrate in rain. The amounts of NO in stages 2 and 3 are calculated by a small model of hot air while you watch; they are not drawn by hand. The scenes are not to scale.
- `about.model_heading`: What the model leaves out
- `about.model_limits[0]`: The pressure stays at 1 atm.
- `about.model_limits[1]`: The air is one well-mixed parcel. It does not mix with the cold air around the channel.
- `about.model_limits[2]`: Three reactions only.
- `about.model_limits[3]`: Air is simplified to nitrogen (79% by volume) and oxygen (21% by volume).
- `about.model_limits[4]`: Charged particles are left out.
- `about.reactions_heading`: The three reactions
- `about.privacy_heading`: Your privacy
- `about.privacy`: This tool collects nothing. It sends nothing over the network after it has loaded. It keeps two things in this browser only: your settings (graphics and Reduce flashes) and which stages you have finished in each course. It stores no names, answers or scores.
- `about.sources_heading`: Sources
- `about.sources_note`: Every value in the tool comes from the sources below. Press a value anywhere in the tool to see its own source.
- `about.prelab`: The pre-game review for this course
- `about.licenses`: Code under the MIT license; text and data under CC BY 4.0. three.js and three-stdlib are used under the MIT license.
- `about.trajectories_heading`: Paths of air
- `about.trajectories_ack`: The authors gratefully acknowledge the NOAA Air Resources Laboratory (ARL) for the provision of the HYSPLIT transport and dispersion model and/or READY website (https://www.ready.noaa.gov) used in this publication.
- `about.trajectories_cite[0]`: Stein et al., Bull. Amer. Meteor. Soc. 96, 2059 (2015)
- `about.trajectories_cite[1]`: Rolph et al., Environ. Model. Softw. 95, 210 (2017)
- `code.heading`: Completion code
- `code.offer`: You have finished all six stages and the summary. Type your username to make your completion code, worth [points] points of extra credit.
- `code.username`: Your username
- `code.make`: Make my code
- `code.result`: Your completion code
- `code.enter`: Enter this code where your instructor tells you to. Your username was used on this device to make the code; it is not stored and not sent.
- `code.not_registered`: This tool's codes are not yet registered with your instructor. Keep your code, and check with your instructor before you count on the points.
- `code.not_yet`: Finish all six stages and the summary to get your completion code.
- `summary_note`: Stages finished: [done] of [all].
- `sound.label`: Sound
- `sound.unavailable`: This browser cannot play sound. Nothing in the tool depends on hearing it.
- `sound.on_said`: Sound is on. Thunder follows each flash.
- `sound.off_said`: Sound is off.
- `numbers.title`: Values for this task
- `numbers.intro`: Each value the current task needs, with its unit. Press a value to see where it comes from.
- `numbers.none`: This task needs no values beyond the ones in its question.
- `numbers.done`: Every task of this stage is finished.
- `numbers.labels.K_298`: K of N2 + O2 ⇌ 2 NO at 298 K
- `numbers.labels.atmosphere`: One standard atmosphere
- `numbers.labels.avogadro`: Avogadro constant
- `numbers.labels.dH_table`: ΔH of N2 + O2 → 2 NO at 298 K
- `numbers.labels.dHf_NO_table`: Standard enthalpy of formation of NO(g)
- `numbers.labels.dS_table`: ΔS of N2 + O2 → 2 NO at 298 K
- `numbers.labels.flash_energy_low`: Energy of one flash, low estimate
- `numbers.labels.frozen_x_NO`: Share of the heated air left as NO (stage 3, lightning's cooling rate)
- `numbers.labels.gas_constant`: Gas constant, R
- `numbers.labels.global_flash_rate`: Lightning flashes on the whole Earth
- `numbers.labels.heated_air_per_flash`: Air that one flash must heat
- `numbers.labels.molar_mass_N`: Molar mass of N
- `numbers.labels.molar_mass_NO`: Molar mass of NO
- `numbers.labels.no_per_flash`: NO made by one flash
- `numbers.labels.seconds_per_year`: Seconds in one year
- `numbers.labels.yield_per_joule`: NO made per joule by laboratory sparks
- `answer.label`: Your answer
- `answer.check`: Check
- `answer.no_unit`: no unit: a pure number
- `answer.unreadable`: That could not be read as a number. Type it as, for example, 1500, 1,500, 1.5e3 or 1.5 × 10^3. This does not count as a try.
- `answer.wrong_unit`: Give the answer in [unit]. This does not count as a try.
- `answer.worked`: Worked answer
- `answer.the_answer`: The answer is [a].
- `review.says`: Still to verify
- `review.statuses.to-verify`: not yet checked against a source
- `review.statuses.draft`: a placeholder

<!-- text listing: end -->
