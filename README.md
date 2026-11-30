# Lightning to Nitrate (working title)

A browser teaching tool for chemistry, built with three.js. A student follows one lightning flash from a Florida thunderstorm to nitrate in rain, in six stages. The amounts of nitrogen monoxide on screen are calculated by a small model of hot air while the student watches; they are not drawn by hand.

The title is set in `data/config.json` and nowhere else.

## Where this stands

**All four modes are built** (levels P1 to P3 of `HANDOFF.md`): the start screen with its graphics check, all six stages and the summary with each mode's tasks, number tasks and the Numbers tab in the three calculating modes, the flash limit, the completion code, review marks, the paper copy for the reviewers (`print.html`), the pre-game page linked both ways, thunder (off by default), three tuned graphics tiers and a reduced-motion pass.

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

| Mode | Course use | Calculations | The tool | Its pre-game page |
|---|---|---|---|---|
| `nonmajors` | Chemistry for non-science majors, the air chapter | None. Choices, a slider to set, steps to put in order | [`?mode=nonmajors`](index.html?mode=nonmajors) | [`prelab/?mode=nonmajors`](prelab/index.html?mode=nonmajors) |
| `intro` | Introductory chemistry | Balancing, moles to mass | [`?mode=intro`](index.html?mode=intro) | [`prelab/?mode=intro`](prelab/index.html?mode=intro) |
| `genchem1` | General Chemistry I | Enthalpy, the ideal gas law, stoichiometry up to the world total | [`?mode=genchem1`](index.html?mode=genchem1) | [`prelab/?mode=genchem1`](prelab/index.html?mode=genchem1) |
| `genchem2` | General Chemistry II | ΔG and K against temperature, rates, why kinetics sets the yield | [`?mode=genchem2`](index.html?mode=genchem2) | [`prelab/?mode=genchem2`](prelab/index.html?mode=genchem2) |

The first classroom use is `nonmajors`, in spring 2027. The links above are relative: they work where the repository is served (`npm run serve` locally). On a course page, link the pre-game page first; its two start buttons lead to the tool in the same mode.

Other parameters: `?stage=1` to `6` opens at a stage; `?tier=high|medium|low` sets the graphics without the check; `?review=1` shows the review marks.

### Embedding on a course page

Replace the address with wherever the tool is served, and the mode with the course's:

```html
<iframe src="https://YOUR-SITE.example/lightning-to-nitrate/?mode=nonmajors"
        title="Chemistry teaching tool" width="100%" height="760"
        style="border:0; max-width:1280px" allow="fullscreen"></iframe>
<p><a href="https://YOUR-SITE.example/lightning-to-nitrate/prelab/?mode=nonmajors">Read the pre-game review first</a></p>
```

The tool needs no account and sends nothing, so the frame needs no extra permissions.

## Build and run

```
npm install
npm run build          # dist/app.js and dist/app.css (about 0.76 MB), the pre-game page, print.html and REVIEW.md's appendix
npm run serve          # http://localhost:8080/  (the pre-game page is at /prelab/)
```

`index.html` loads `dist/`, which the build writes and git does not keep. The pre-game page links to the tool at `../?mode=…`, so serve the repository root with `prelab/` beside `index.html`.

## What is here

| Path | Holds |
|---|---|
| `HANDOFF.md` | The build brief |
| `REVIEW.md` | What waits for the owner's and the co-author's reading, and the decisions made during the build |
| `print.html` | The paper copy for the two reviewers: every value, sentence, task and question, stages 5 and 6 first. Written by `tools/build-print.mjs` |
| `data/` | Every science value with its unit, source and status; the six stages and their tasks; the text of the tool (`tool.json`) and of the pre-game page (`prelab.json`) |
| `data/rain/`, `data/trajectories/` | Real data for stages 5 and 6, once a person adds it. Each holds only its README for now |
| `src/` | The tool. `model.js` is the chemistry model; `app.js` the screens; `stages.js` and `scenes/` the six stages |
| `prelab/` | The pre-game page: `template.html`, and the built `index.html` |
| `tools/` | `check.py` (the checks), `chem.py` (the model in Python), `build.mjs`, `build-prelab.mjs`, `build-print.mjs`, `build-review.mjs`, `serve.mjs`, `trajectories.py` |
| `test/` | The tests below |
| `licenses/` | Licenses of the libraries the tool ships |

## The pre-game page

`prelab/index.html` is one self-contained file: a storm briefing, six sections (one for each stage, each with a reading, an explorer and a line on what the student does in the tool), "Before you start", a self-check and the sources. `prelab/?mode=nonmajors` (or `intro`, `genchem1`, `genchem2`) picks the course; a link that names a course hides the course chips.

Never edit `prelab/index.html` by hand. Change `data/prelab.json` or `prelab/template.html`, then run `npm run prelab`.

## Checks

```
python3 tools/check.py                                 # about 2,270 checks on the data, the model and the trajectory parser
python3 tools/check.py --list                          # every value still to verify
node test/model.mjs                                    # 705 checks: the JavaScript model against the reference values
node test/answer.mjs                                   # how typed answers to number tasks are read
node test/trajectories.mjs                             # the trajectory maps, with the parser's format test
node tools/build-print.mjs && node test/print.mjs      # the paper copy
node tools/build-prelab.mjs && node test/prelab.mjs    # 1,106 checks on the pre-game page in a headless browser
node tools/build.mjs && node test/flash.mjs            # the flash limit at every graphics tier
node tools/build.mjs && node test/tool.mjs             # the tool in all four modes, by keyboard, on a desktop and a phone
node tools/build.mjs && node tools/bench-tiers.mjs     # frames drawn per second by each graphics tier (for tuning)
```

The browser tests need the `playwright` package (`npm install`). `npm test` runs them all; the workflow in `.github/workflows/checks.yml` runs them on every push. Run `python3 tools/check.py` before every commit.

## Flashes, sound and motion

The tool never flashes the whole screen and never shows more than the number of flashes in one second set in `data/config.json`. A "Reduce flashes" switch in the top bar turns each flash into a slow glow; it starts on when the device is set to reduce motion. With that device setting the 3D views also stand still.

Sound is off at every visit. The Sound switch in the top bar turns on thunder after each flash, made in the browser; nothing depends on hearing it.

## No student data

The tool and the pre-game page collect nothing: no analytics, no names, no scores, no logs. The tool keeps only the student's settings and which stages are finished, in their own browser. The username typed for a completion code is used on the student's own device to make the code and is not stored or sent.

## Licenses

Code: MIT (`LICENSE`). Text and data: CC BY 4.0 (`LICENSE-CONTENT`). Third-party libraries: `licenses/`.
