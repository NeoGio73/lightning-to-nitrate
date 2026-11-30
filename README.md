# Lightning to Nitrate (working title)

A browser teaching tool for chemistry, built with three.js. A student follows one lightning flash from a Florida thunderstorm to nitrate in rain, in six stages. The amounts of nitrogen monoxide on screen are calculated by a small model of hot air while the student watches; they are not drawn by hand.

The title is set in `data/config.json` and nowhere else.

## Where this stands

**The `nonmajors` mode is built** (level P1 of `HANDOFF.md`): the start screen with its graphics check, all six stages and the summary with their tasks, the flash limit, the completion code, and the pre-game page linked both ways. The other three modes come next; their buttons on the start screen say "Not ready yet".

| Stage | Name | What the student sees and does |
|---|---|---|
| 1 | The storm | Sea breezes meet, a thundercloud grows and charges, the student triggers a flash |
| 2 | Inside the channel | A temperature slider takes air from 300 K to 6,000 K; bars show N₂, O₂, NO, N and O at equilibrium |
| 3 | The cool-down | The channel cools; two lines separate, the NO equilibrium allows and the NO actually left |
| 4 | Per flash | Moles of NO in one flash, against the published range; then the world total |
| 5 | From NO to nitrate | NO to NO₂ to HNO₃ to nitrate in cloud water, on a clock of hours |
| 6 | The rain gauge | One year of real rain nitrate beside lightning counts at a Florida site |

Stages 5 and 6 are provisional: they wait for review by the project's environmental chemist.

**Data not loaded yet.** The rain and lightning data for stage 6 (`data/rain/`) and the air trajectories for stages 5 and 6 (`data/trajectories/`) are real data that a person fetches or makes; each folder's README says how. Until they are there, stage 6 says plainly that the site data and the paths of air are not loaded, and stage 5 labels its drifting air as an illustration. The tool never shows invented or sample data.

## The four modes

| Mode | Course use | Calculations | State |
|---|---|---|---|
| `?mode=nonmajors` | Chemistry for non-science majors, the air chapter | None. Choices, a slider to set, steps to put in order | Built |
| `?mode=intro` | Introductory chemistry | Balancing, moles to mass | Next |
| `?mode=genchem1` | General Chemistry I | Enthalpy, the ideal gas law, stoichiometry up to the world total | Next |
| `?mode=genchem2` | General Chemistry II | ΔG and K against temperature, rates, why kinetics sets the yield | Next |

The first classroom use is `nonmajors`, in spring 2027. Other parameters: `?stage=1` to `6` opens at a stage; `?tier=high|medium|low` sets the graphics without the check.

## Build and run

```
npm install
npm run build          # dist/app.js and dist/app.css (about 0.75 MB), then the pre-game page
npm run serve          # http://localhost:8080/  (the pre-game page is at /prelab/)
```

`index.html` loads `dist/`, which the build writes and git does not keep. The pre-game page links to the tool at `../?mode=…`, so serve the repository root with `prelab/` beside `index.html`.

## What is here

| Path | Holds |
|---|---|
| `HANDOFF.md` | The build brief |
| `REVIEW.md` | What waits for the owner's and the co-author's reading, and the decisions made during the build |
| `data/` | Every science value with its unit, source and status; the six stages and their tasks; the text of the tool (`tool.json`) and of the pre-game page (`prelab.json`) |
| `data/rain/`, `data/trajectories/` | Real data for stages 5 and 6, once a person adds it. Each holds only its README for now |
| `src/` | The tool. `model.js` is the chemistry model; `app.js` the screens; `stages.js` and `scenes/` the six stages |
| `prelab/` | The pre-game page: `template.html`, and the built `index.html` |
| `tools/` | `check.py` (the checks), `chem.py` (the model in Python), `build.mjs`, `build-prelab.mjs`, `serve.mjs`, `trajectories.py` |
| `test/` | The tests below |
| `licenses/` | Licenses of the libraries the tool ships |

## The pre-game page

`prelab/index.html` is one self-contained file: a storm briefing, six sections (one for each stage, each with a reading, an explorer and a line on what the student does in the tool), "Before you start", a self-check and the sources. `prelab/?mode=nonmajors` (or `intro`, `genchem1`, `genchem2`) picks the course; a link that names a course hides the course chips.

Never edit `prelab/index.html` by hand. Change `data/prelab.json` or `prelab/template.html`, then run `npm run prelab`.

## Checks

```
python3 tools/check.py                                 # 2,224 checks on the data, the model and the trajectory parser
python3 tools/check.py --list                          # every value still to verify
node test/model.mjs                                    # 705 checks: the JavaScript model against the reference values
node test/trajectories.mjs                             # the trajectory maps, with the parser's format test
node tools/build-prelab.mjs && node test/prelab.mjs    # 1,106 checks on the pre-game page in a headless browser
node tools/build.mjs && node test/flash.mjs            # the flash limit at every graphics tier
node tools/build.mjs && node test/tool.mjs             # the tool in nonmajors mode, by keyboard, on a desktop and a phone
```

The browser tests need the `playwright` package (`npm install`). `npm test` runs them all; the workflow in `.github/workflows/checks.yml` runs them on every push. Run `python3 tools/check.py` before every commit.

## Flashes

The tool never flashes the whole screen and never shows more than the number of flashes in one second set in `data/config.json`. A "Reduce flashes" switch in the top bar turns each flash into a slow glow; it starts on when the device is set to reduce motion.

## No student data

The tool and the pre-game page collect nothing: no analytics, no names, no scores, no logs. The tool keeps only the student's settings and which stages are finished, in their own browser. The username typed for a completion code is used on the student's own device to make the code and is not stored or sent.

## Licenses

Code: MIT (`LICENSE`). Text and data: CC BY 4.0 (`LICENSE-CONTENT`). Third-party libraries: `licenses/`.
