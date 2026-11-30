# HANDOFF: Lightning to Nitrate (working title)

Build brief for an unattended build. Read all of it before writing code.
Owner: John Picione. Date of this handoff: 2026-11-30. Revised the same day: section 7 is now a pre-game page in the style of the owner's newest tools. Its content (`data/prelab.json`), its template, its builder and its browser test are in this package, and a first version of the page is already built. Revised again the same day at the request of the environmental chemist who co-authors the project: stages 5 and 6 can show real air trajectories (HYSPLIT, from NOAA's READY website) that a person supplies in `data/trajectories/`. The tool still runs no wind model of its own.

## 1. What you are building

A browser teaching tool in three.js. A chemistry student follows one lightning flash from a Florida thunderstorm to nitrate in rain, in six stages:

| Stage | Name | What the student sees and does |
|---|---|---|
| 1 | The storm | Sea breezes meet, a thundercloud grows and charges, the student triggers a flash |
| 2 | Inside the channel | A temperature slider takes air from 300 K to 6,000 K; bars show N₂, O₂, NO, N and O at equilibrium |
| 3 | The cool-down | The channel cools; two lines separate, the NO equilibrium allows and the NO actually left |
| 4 | Per flash | Moles of NO in one flash by two routes, against the published range; then the world total |
| 5 | From NO to nitrate | NO to NO₂ to HNO₃ to nitrate in cloud water, on a clock of hours |
| 6 | The rain gauge | One year of real rain nitrate beside lightning counts at a Florida site |

A short summary screen follows stage 6. Before they open the tool, students read its pre-game page (section 7).

It is used four ways, selected by a URL parameter:

| Mode | Course use | Calculations |
|---|---|---|
| `?mode=nonmajors` | Chemistry for non-science majors, the air chapter | None. Choices, a slider to set, steps to put in order |
| `?mode=intro` | Introductory chemistry | Balancing, moles to mass |
| `?mode=genchem1` | General Chemistry I | Enthalpy, the ideal gas law, stoichiometry up to the world total |
| `?mode=genchem2` | General Chemistry II | ΔG and K against temperature, rates, why kinetics sets the yield |

**The first classroom use is `nonmajors`, in spring 2027. Finish that mode completely before the others** (section 11).

With no `mode` parameter, show a start screen with the four modes as large buttons. `?stage=1` to `6` opens at a stage. `?review=1` turns on review marks (section 9).

Two people will mark corrections on paper after this build: the owner, and an environmental chemist who co-authors the project and owns stages 5 and 6. Expect the values and wording of those two stages to change. That is why rule 2 below matters more than any other.

## 2. Rules that hold throughout

1. **Start from the owner's earlier tool.** Clone `https://github.com/NeoGio73/star-to-black-hole` and copy its structure into this repository: the page layout (3D view beside a panel), the panel machinery, the beat system in `src/director.js`, the graphics tiers and start-screen check in `src/engine.js`, the pre-lab and print builds in `tools/` (this tool's pre-lab is its pre-game page, section 7), `src/code.js` and the code screen, the tests in `test/`, the GitHub workflow, and the esbuild setup with the same package versions. Remove everything about stars: its data files, the periodic table, the nuclear equations, the star scene and all related text.
2. **No science in the code.** Every number, limit, equation and sentence of science text comes from `data/*.json`, imported through esbuild. Nothing scientific is typed into `src/`. If you need a value that is not in the data files, add it to the right data file with a `source` and `"status": "to-verify"`, and list it in `REVIEW.md`. Do not invent a source.
3. **The chemistry is calculated, not drawn.** The equilibrium bars and the cooling curves come from the model in section 4, running in the browser. Do not replace it with a lookup of stored curves.
4. **Units on every number shown.** No bare numbers anywhere in the interface. A value with an `uncertainty` is shown as, for example, "250 ± 150 mol".
5. **Scale is always declared.** The storm view is labeled "not to scale". The channel view carries a scale bar with units.
6. **Nothing blocks completion.** A wrong answer gives the task's hint, if it has one, and another try. After three tries, show the explanation (and the worked answer for a number task) and let the student continue.
7. **No student data.** No analytics, no network calls after load, no names, IDs, scores or logs stored or sent. `localStorage` may hold interface preferences and progress (which stages are finished in each mode), nothing else. The username typed for the completion code is used in memory only and is never stored or sent.
8. **The subject is a flashing light, so flashes are limited.** Never more than `flash_safety.max_flashes_per_second` from `data/config.json`, at any graphics setting. No full-screen white flash: the bolt and a local glow brighten, the rest of the scene changes little. A "Reduce flashes" switch replaces each flash with a steady glow that fades in and out over one second; it starts on when the browser reports `prefers-reduced-motion`. Add a test that drives the flash trigger as fast as it can and fails if the limit is ever passed.
9. **Keyboard, mouse and touch.** Everything is reachable by keyboard with a visible focus ring. Every plot and bar chart has a text description that updates with it, and every plotted value can be read as text. Color is never the only signal: each species also has a label and a pattern. Text contrast meets WCAG 2.1 AA.
10. **Light and fast, with graphics chosen on the start screen**, exactly as in the earlier tool: three tiers, a measured check, a manual override, `?tier=high|medium|low`. First load at or under 5 MB. It must run on a Chromebook and a phone. Text, numbers, plots and tasks are identical in all tiers.
11. **`python3 tools/check.py` passes before every commit.** It needs only the Python standard library. Use `--quick` while working and the full run before each push.
12. **Git.** Commit in small steps. Use the same author name and email as the owner's recent commits in `https://github.com/NeoGio73/triplet` (author name `NeoGio73`); read them from that repository's log. The commit author is never an assistant. Keep the co-author and session lines at the end of each commit message, as that repository's commits do. If the environment only allows a working branch, use it and name the branch at the top of `REVIEW.md`. Do not change repository settings or enable hosting.

## 3. The data you have been given

| File | Holds |
|---|---|
| `data/thermo.json` | NASA nine-coefficient fits for N₂, O₂, NO, N and O (the model's thermodynamics) |
| `data/kinetics.json` | The three reversible reactions of the model with their rate constants |
| `data/cooling.json` | The measured cooling curve of a 1 cm channel, the assumed tail, and the cooling-rate choices |
| `data/reference.json` | Independent reference values: equilibrium table, NO peak, K, frozen NO and its path for nine cooling rates, relaxation times |
| `data/constants.json` | Every other science number, each with `value`, `unit`, `source`, `status` |
| `data/stages.json` | The six stages: the scene, the points each must make, and the tasks in each mode |
| `data/fate.json` | Stage 5's steps, lifetimes and open questions. All provisional |
| `data/prelab.json` | The pre-game page: cover, stage map, six sections (each a reading, one explorer and an "In the tool" line), "Before you start", 16 self-check questions, sources |
| `data/config.json` | The title, the four modes with points and completion-code settings, feature switches, the flash limit |
| `data/rain/README.md` | How to fetch the real rain and lightning data for stage 6. The folder is otherwise empty on purpose |
| `data/trajectories/README.md` | Where real HYSPLIT trajectory endpoint files for stages 5 and 6 go, how they are named and who makes them. The folder is otherwise empty on purpose |
| `tools/trajectories.py` | Reads the trajectory endpoint files and writes `data/trajectories/summary.json`. Standard library only |
| `tools/chem.py` | The chemistry model in plain Python, the reference for the browser's model |
| `src/model.js` | The same model in JavaScript, already written and tested. Section 4 |
| `test/model.mjs` | The test that holds `src/model.js` to `reference.json` |
| `prelab/template.html` | The pre-game page's layout, styles and script (the six explorers and the self-check). It holds no science value |
| `tools/build-prelab.mjs` | Writes `prelab/index.html` from the template and the data files. No dependencies. `--preview` switches the start buttons off |
| `prelab/index.html` | The built pre-game page. Never edit it by hand |
| `test/prelab.mjs` | The page's browser test: four modes, on a desktop, on a phone and with reduced motion |
| `tools/check.py` | The checks. Read its header |
| `tools/make_reference.py` | How `reference.json`, `thermo.json` and `kinetics.json` were made. Needs Cantera; you do not need to run it |

Status is one of `sourced`, `calculated`, `to-verify`, `draft`. Show the value and unit; keep the source available in an "About this value" popover.

Text in `stages.json` and `prelab.json` uses tokens in braces, such as `{no_per_flash}`. Replace each with the value and unit of that entry in `constants.json`. Format large and small values as, for example, "4 × 10⁸ J"; use thousands separators elsewhere. `{peak_temperature}` is the range in `cooling.json`. A value whose unit is `pH` is printed with the unit first, as "pH 5.6". In `prelab.json`, five more tokens come from `config.json` (`{title}`, `{prelab_minutes}`, `{run_minutes}`, `{points}` for the current mode, `{max_flashes}`), and `{chapter}` and `{book}` come from the mode's entry under `textbooks`. `quantity()` in `tools/build-prelab.mjs` already formats values by these rules; the tool must print each value exactly as the pre-game page does.

Do not edit `thermo.json`, `kinetics.json`, `reference.json`, `tools/chem.py` or the calculations in `src/model.js`. If one of them looks wrong, say so in `REVIEW.md` and keep going.

## 4. The chemistry model

`src/model.js` is given. It is a line-by-line port of `tools/chem.py`, and it already passes `test/model.mjs`. Use it as it is: `createModel({ thermo, kinetics, cooling })` takes the three data files and returns the functions below.

- `equilibrium(T, P)`: mole fractions of the five species, by Newton's method on two element potentials.
- `K_no(T)` and `reactionThermo(reactants, products, T)`: the equilibrium constant, ΔH, ΔS and ΔG of a reaction.
- `equilibriumPeak(P)`: the temperature at which equilibrium NO is highest, and that mole fraction.
- `freezeOut(scale, sampleTimes)`: the three reactions integrated along the cooling curve by backward Euler with step doubling. It returns the NO left and the path.
- `relaxationTime(T)`: the time for unreacted air to reach 90% of its equilibrium NO.

`test/model.mjs` runs in Node. It loads `data/reference.json` and applies the same comparisons as part 4 of `tools/check.py`, with the same tolerances: equilibrium within 1 part in a million, the peak within 2 K, K within 1 part in 100,000, frozen NO within 0.5%, each path sample within 1%, relaxation times within 2%. Add it to the workflow. The build is not done unless it still passes.

One `freezeOut` run takes a few tenths of a second. In the browser, run each in a Web Worker or in slices so the page never stalls, and keep the results for the nine cooling rates once calculated. The equilibrium calculation is fast enough to run on every slider movement.

The model's limits, to state in the About box in the words of `reference.json` and this list: constant pressure of 1 atm, one well-mixed parcel of air, no mixing with cold air, three reactions, air simplified to 79% nitrogen and 21% oxygen, charged particles left out.

## 5. Screen layout

- **Top bar:** title, mode, stage picker (1 to 6, then Summary), Sound, Graphics, Reduce flashes, About.
- **3D view:** the scene of the current stage.
- **Panel tabs:** Stage (what is happening, in the sentences under `say`), Task, Plot. In the three calculating modes add Numbers, which lists the values the current task needs, each with its unit.
- **Progress strip:** the six stages and the summary as segments, with the finished ones marked.

Below 900 px wide the panel moves under the 3D view, as in the earlier tool. The start screen and the graphics check work as in the earlier tool, with a storm behind the mode buttons. If WebGL is not available, show a plain message and the link to the pre-game page. The start screen and the About box link to the pre-game page too, carrying the mode.

## 6. What happens in a run

Each stage is a beat. The panel shows the stage's `say` sentences one at a time, then its tasks for the current mode, in the order given. A `say` entry that is an object with `text` and `modes` is shown only in those modes.

1. **The storm.** A simple Florida coastline seen from the south-east, labeled "not to scale". Two sea-breeze fronts move inland from the two coasts as lines of small arrows and meet. Where they meet, a cumulonimbus grows. Mark its charge regions with plus and minus signs and labels. A "Trigger a flash" button fires one cloud-to-ground bolt; a second button fires an in-cloud flash. A thermometer readout shows the channel's peak temperature range from `cooling.json`. For the bolt, use the `LightningStrike` geometry that three.js shipped in its examples through release r152: take it from the `three-stdlib` package, or copy that file into `src/vendor/` with its license text in `licenses/`. If neither works with the current three.js within an hour, draw the bolt as a jagged glowing line with your own code and note it in `REVIEW.md`.
2. **Inside the channel.** A close view of one parcel of air, drawn as moving particles whose mix follows the model. A temperature slider from 300 K to 6,000 K. Five bars show the mole fractions as percentages. Because NO never passes about 5%, add a second NO bar labeled "NO, magnified ×10". Under the bars, a plot of NO against temperature is drawn as the slider moves and keeps what has been drawn. A `find` task is satisfied when the slider rests within the task's tolerance of its target for one second.
3. **The cool-down.** The parcel starts at 4,000 K and cools along the curve. A plot with a logarithmic time axis shows temperature (right axis) and two NO lines (left axis): "equilibrium allows" and "actually present". A cooling-rate control offers the nine choices in `cooling.json`, labeled in words and numbers ("lightning", "10 times slower", and so on). When the run ends, state the NO left as a percentage. In `genchem2`, also state the temperature at which equilibrium would give the same amount.
4. **Per flash.** In `genchem1` and `genchem2`, two cards side by side. *Energy route:* a flash-energy slider between `flash_energy_low` and `flash_energy_high` gives moles of NO from `yield_per_joule`. *Heated-air route:* the NO fraction from stage 3 times an amount of heated air the student sets. Behind both, a band shows `no_per_flash` with its uncertainty and the two satellite values. In `nonmajors` and `intro`, show one card instead: what a flash makes, from `no_per_flash`, `no_mass_per_flash` and `n_mass_per_flash`, with the same band. In every mode, one line then scales a flash to the world total with `global_flash_rate`, against the published range.
5. **From NO to nitrate.** The view rises above the cloud and drifts downwind. A clock runs in hours. NO becomes NO₂, then HNO₃, then H⁺ and NO₃⁻ in cloud droplets, with each equation from `fate.json` shown as it happens. A lifetime control runs between `nox_lifetime.low` and `nox_lifetime.high`. A "Make it rain" button brings down whatever has become nitric acid by then and reports the fraction. Show a visible "Provisional" badge on this stage until `fate.json` says otherwise.
   **Trajectories** (`features.trajectories` in `data/config.json`). When real forward trajectories are loaded (`data/trajectories/summary.json`, see section 6a), the air follows the real forward path on a map, one line for each starting height, and the clock in hours moves the parcel along each line while the NOₓ left is shown. When they are not loaded, keep the plain drift and label it as an illustration, not a real path. Either way the 3D drift itself is an illustration.
6. **The rain gauge.** A rain collector at the site named in `data/rain/summary.json`. One chart: nitrate deposited each month as bars, strikes each month as a line, each against its own labeled axis, with a text table of the same values under it. Beside it, a card states the published answer from `constants.json` (`wet_deposition_share`, `wet_deposition_increase`, `model_low_bias_without_lightning`). Tasks marked `"needs": "rain_data"` take their options and answer from `summary.json`.
   **If the real data could not be fetched** (`features.rain_data` is false): show the collector, the card with the published answer and a plain note that the site data are not loaded yet, and skip the tasks that need them. Never show invented or sample data. Follow `data/rain/README.md`.
   **Trajectories.** When real backward trajectories are loaded, a map shows the backward paths arriving at the rain site for the chosen week, over that week's lightning counts, with a task that asks whether the air passed over lightning and a sentence saying that a path crossing lightning suggests a link and does not prove one. When they are not loaded, say so plainly. Tasks marked `"needs": "trajectories"` are skipped while they are not loaded, and do not hold back the completion code.

6a. **Trajectories.** The tool runs no model of transport by wind. It shows real trajectories that a person supplies: HYSPLIT trajectory endpoint files (plain text, usually named `tdump`), made on NOAA's READY website with settings the environmental chemist chooses, saved unchanged in `data/trajectories/` as `forward_<yyyymmdd>_<place>.tdump` and `backward_<site>_<yyyymmdd>.tdump`. Do not run trajectories yourself, even if you can reach the site: the settings are hers. `tools/trajectories.py` (standard library only) reads the files (format: https://www.ready.noaa.gov/hypub/trajinfo.html) and writes `data/trajectories/summary.json`: for each path its direction, start time, start place, start height, weather data, and its points (time, age in h, latitude, longitude, height in m above ground). `features.trajectories` in `data/config.json` stays false until real files are there, and `tools/check.py` fails if the folder holds anything but `README.md` while it is false. Never put invented or sample trajectories in `data/`. A made-up file to test the parser may live in `test/fixtures/`, clearly named as a format test, and is never shown in the tool. Every sentence and task about trajectories goes in the data files, marked to need trajectories, and stays provisional like the rest of stages 5 and 6. Her open choices (the storm, the starting heights, the hours, the rain week, the weather data) are listed in `questions_for_the_reviewer` in `data/fate.json`.
7. **Summary.** The three routes of nitrogen fixation as three bars from `constants.json`, the closing task, and a line tying a flash to a car engine: both make NO by heating air.

Task types are described at the top of `stages.json`. Shuffle the options of each choice task and the items of each order task when shown. Number tasks accept the answer in the unit shown, with ordinary or scientific notation, within the task's tolerance.

## 7. The pre-game page

The owner's students read a pre-game page before they open one of his tools. This tool's page follows the pattern of his two newest ones:

- `https://github.com/NeoGio73/CHM1025`, file `daughter/prelab/index.html` ("Daughter: pre-game review")
- `https://github.com/NeoGio73/triplet`, file `game/public/prelab/index.html` ("Triplet: pre-flight briefing"), and its test, `game/test/prelab.mjs`

**A first version is already in this package, built and tested.** `node tools/build-prelab.mjs` writes `prelab/index.html` (one self-contained file, about 100 KB) from `prelab/template.html` and the data files, and `node test/prelab.mjs` passes 1,043 checks on it. Keep it. Do not rebuild it from the earlier tool's pre-lab. The folder keeps the name `prelab/`, as in the owner's other repositories; the page calls itself a pre-game review.

**What the page holds, from top to bottom**

1. **Cover.** A storm briefing: a strip of three labels, the heading, the blurb, the start button and the line under it, beside a storm sky in which lightning strikes (see "The storm on the cover" below). There is no memo from a fictional person, because this tool has no story.
2. **Course chips.** The four modes. `prelab/?mode=…` selects one; with no mode the page opens in `nonmajors`.
3. **Briefing.** The boxed paragraphs and the "What is real" note, which names the textbook chapter when the mode has an entry under `textbooks`.
4. **Stage map.** One card for each section: the stage number, its place, its chemistry, and its textbook section if the mode has one.
5. **Six sections, one for each stage.** Each has its reading (paragraphs, tables filled in from the data files, a figure, worked examples in the calculating modes), then **one explorer**, then an "In the tool" line that says what the student does in that stage. Sections 5 and 6 carry the "Provisional" badge.
6. **Before you start.** Tries and points, controls, what you need, what to expect (the flash limit and the "Reduce flashes" switch), privacy.
7. **Check yourself.** The questions for the mode, options shuffled, not graded, answers can be changed. Then the closing line and a second start button.
8. **Sources.** Every source behind a value on the page, then a switch that shows review marks and the self-check answers.

**Rules that keep it right**

- Every word on the page comes from `data/prelab.json`, including the sentences the explorers show (`says`) and the ranges of their sliders (`controls`). Every number comes from `data/constants.json`, `data/cooling.json`, `data/reference.json` or `data/fate.json`. Nothing scientific is typed into the template or the builder. To change the page's text, change the data file and run the builder.
- The block types, text marks, `controls`, `says` and `known_answers` are explained under `_about` in `data/prelab.json`.
- Each explorer lists known answers: settings, and the value it must then show. `tools/check.py` recalculates each one from the data, and `test/prelab.mjs` drives the explorer to each one in the browser.
- Explorer 5 calculates the pH with the formula under its `model`. Do not replace it with a lookup.
- **The storm on the cover.** The owner asked for a real bolt, not a drawn line. Two functions in the template's `bolt-lib` script, `makeBolt` and `skySVG`, generate one: a main channel from the cloud base to the ground with forks that die out in the air, a white core, a blue glow, a lit cloud base and a horizon. Each strike draws a new bolt. The first comes 0.7 s after the page loads, then one every 9 to 16 s while the cover is on screen; a click on the sky strikes too. Keep these limits, which `test/prelab.mjs` checks: one flash for each strike; never more strikes in a second than `flash_safety.max_flashes_per_second`; only the bolt and the air around it brighten, never the page; a "Lightning: on/off" switch stops it; with the device set to reduce motion it does not strike by itself and nothing animates; no text ever sits over the bolt (on a narrow screen the sky becomes a band above the text). The builder runs the same two functions with a fixed seed for the still picture shown without JavaScript. The sky is not printed. Use the same generator for the tool's own bolt if `LightningStrike` (section 6) gives trouble.
- Without JavaScript the readings, tables, examples and sources can still be read, and a notice takes the place of the explorers and the self-check.
- The page fetches nothing after it loads and stores nothing. It fits a screen 375 px wide and prints in black and white.

**Left for you**

1. Add the builder to the project's build (`npm run prelab`, and as a step of `npm run build`), and add `node test/prelab.mjs` to the workflow. The test needs the `playwright` package as a development dependency, as Triplet's does.
2. The two start buttons link to `../?mode=…`. Confirm that this is where the tool is served, and change `TOOL_HREF` in the builder if it is not. Link the tool's start screen, its About box and its no-WebGL message back to `prelab/?mode=…`.
3. Correct the Controls table under `before_you_start` in `data/prelab.json` so that it matches the tool you built.
4. Put the page side by side with Daughter's and Triplet's and bring its look closer wherever it differs for no reason. Keep the storm cover, and keep every check passing.
5. If you change the tool's stage names, tasks or controls, change the matching `place`, "In the tool" line or table in `data/prelab.json`. `tools/check.py` holds each section's `place` to the stage title in `data/stages.json`.
6. Print the page's content in `print.html` as section 9 says.

**Review.** List in `REVIEW.md`, as text the owner has not yet read: every reading, worked example and question on the page, and the three `owner` questions in `data/prelab.json`. The textbook map for `nonmajors` is a proposal marked `to-verify`; the other three modes have no textbook set, and their pages show none.

## 8. Extra credit and the completion code

Use the owner's existing scheme without changing it: `src/code.js` copied unchanged from the earlier tool, called as `certCode(prefix, secret, username, points, day)`, with the same code screen and the same wording.

- Prefix, secret and points for each mode are in `data/config.json`. The four prefixes are new and must stay as given. The points are placeholders until the owner sets them.
- The code is offered only when all six stages and the summary are finished in the current mode. Tasks skipped because the rain data are missing do not hold it back.
- While `features.code_registered` is false, show the "not yet registered" warning, as the earlier tool does.
- If `features.completion_code` is false, remove the code screen and every mention of points and codes, in the tool and on the pre-game page.
- Two courses use different learning systems, so do not name a system.

## 9. Review marks and the paper copy

With `?review=1`, mark every value whose status is `to-verify` or `draft` with a small symbol and show its source inline. Without the parameter, hide those marks. The "Provisional" badges on stages 5 and 6 show always.

Build `print.html` as the earlier tool does: one long page for printing in black and white, generated from the same data, with wide margins and room to write. It holds, in this order:

1. Stages 5 and 6 first: every step, value, unit, source and status in `fate.json`; the `questions_for_the_reviewer` in `fate.json` and the `co_author` questions in `prelab.json`, each followed by space to write; the rain site, year and data sources; the stage text and tasks for all four modes; sections 5 and 6 of the pre-game page in full, with the pH explorer's `model`.
2. Stages 1 to 4 and the summary: every value, the stage text, and every task with its answer and explanation, mode by mode.
3. The model: the three reactions and their rate constants, the cooling curve, the table of equilibrium NO against temperature, the frozen NO for the nine cooling rates, and the model's limits.
4. The pre-game page for sections 1 to 4: every reading, table, worked example and question, mode by mode, and each explorer's description with its known answers. Then the `owner` questions from `prelab.json`, each followed by space to write.

Both reviewers work on paper, so this page matters as much as the tool.

Write `REVIEW.md` listing every `to-verify` and `draft` item (`python3 tools/check.py --list` prints them), every piece of text you wrote, and anything you added.

## 10. Licenses and credits

- `LICENSE`: MIT, "Copyright (c) 2026 John Picione", for the code. `LICENSE-CONTENT`: CC BY 4.0 for text and data.
- `licenses/`: third-party license texts (three.js, KaTeX, fonts, and the lightning geometry if copied).
- The About box credits the sources named in the data files, states the model's limits, and states that the tool collects no data.
- When rain data are present, the About box and `README.md` carry the acknowledgment the National Atmospheric Deposition Program asks for, and name NOAA's National Centers for Environmental Information as the source of the lightning counts.
- When trajectories are loaded, the About box and `README.md` carry the acknowledgment NOAA's Air Resources Laboratory asks for, and cite Stein et al., Bull. Amer. Meteor. Soc. 96, 2059 (2015) and Rolph et al., Environ. Model. Softw. 95, 210 (2017).

## 11. Order of work

Finish each level completely before starting the next.

- **P1. The whole tool in `nonmajors` mode.** Repository set up from the earlier tool with all star material removed and `tools/check.py` passing. The given `src/model.js` wired in, with `test/model.mjs` passing and added to the workflow. Start screen with the graphics check. All six stages and the summary with their `nonmajors` tasks. The flash limit and its test. The rain data fetched if it can be. The pre-game page wired into the build and linked both ways, with `test/prelab.mjs` in the workflow (section 7, items 1 to 3). The completion code.
- **P2. The other three modes.** Their tasks, the Numbers tab, a check of the pre-game page in those modes against the finished tool, `print.html`, `REVIEW.md`, review marks, `README.md` with the four mode links, the four pre-game links and an embed snippet for a course page.
- **P3. Polish.** Sound (thunder, off by default), tuning of the three graphics tiers, a reduced-motion pass, the storm scene's look.

Out of scope for this build: ozone made by corona discharge, ozone made from NOₓ, hydroxyl chemistry, ice-crystal effects, a Unity version, any change to the science values.

## 12. Done means

- `python3 tools/check.py` prints zero failures, and `node test/model.mjs` and `node test/prelab.mjs` pass.
- `npm run build` succeeds and the page loads from a static server with no console errors.
- All six stages and the summary can be finished in each mode using only the keyboard.
- The start screen checks the graphics and settles on a tier, and each tier can also be chosen by hand.
- Every number on screen has a unit. The storm view says "not to scale"; the channel view has a scale bar.
- A wrong answer never traps the student.
- The flash limit holds at every graphics setting, and "Reduce flashes" removes every flash.
- Stage 6 shows real data, or says plainly that the data are not loaded. `data/rain/` holds real snapshot files or only its README.
- Stages 5 and 6 show real trajectories, or keep the drift labeled as an illustration and say plainly that the paths are not loaded. `data/trajectories/` holds real endpoint files and their summary, or only its README.
- The pre-game page works in each mode, on a phone and in print, with one explorer in each of its six sections, and with every explorer and the self-check usable by keyboard. Every explorer shows each of its known answers.
- A completion code appears only after a mode is finished, and matches what `certCode` gives for the same inputs.
- `print.html` prints cleanly in black and white, with stages 5 and 6 first.
- `REVIEW.md` exists and lists every unverified value and every piece of text written during the build.

If you hit a choice this brief does not settle, take the simpler option, write one line about it under "Decisions made during the build" at the end of `REVIEW.md`, and keep going.
