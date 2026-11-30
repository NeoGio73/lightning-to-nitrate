# Lightning to Nitrate (working title)

A browser teaching tool for chemistry, to be built with three.js. A student follows one lightning flash from a Florida thunderstorm to nitrate in rain, in six stages. The amounts of nitrogen monoxide on screen are calculated by a small model of hot air while the student watches; they are not drawn by hand.

The title is set in `data/config.json` and nowhere else.

## Where this stands

**The tool itself is not built yet.** This repository holds what the build starts from: the build brief, the science data, the chemistry model with its tests, and the pre-game page that students read first.

| Stage | Name | What the student sees and does |
|---|---|---|
| 1 | The storm | Sea breezes meet, a thundercloud grows and charges, the student triggers a flash |
| 2 | Inside the channel | A temperature slider takes air from 300 K to 6,000 K; bars show N₂, O₂, NO, N and O at equilibrium |
| 3 | The cool-down | The channel cools; two lines separate, the NO equilibrium allows and the NO actually left |
| 4 | Per flash | Moles of NO in one flash, against the published range; then the world total |
| 5 | From NO to nitrate | NO to NO₂ to HNO₃ to nitrate in cloud water, on a clock of hours |
| 6 | The rain gauge | One year of real rain nitrate beside lightning counts at a Florida site |

Stages 5 and 6 are provisional: they wait for review by the project's environmental chemist.

## The four modes

| Mode | Course use | Calculations |
|---|---|---|
| `?mode=nonmajors` | Chemistry for non-science majors, the air chapter | None. Choices, a slider to set, steps to put in order |
| `?mode=intro` | Introductory chemistry | Balancing, moles to mass |
| `?mode=genchem1` | General Chemistry I | Enthalpy, the ideal gas law, stoichiometry up to the world total |
| `?mode=genchem2` | General Chemistry II | ΔG and K against temperature, rates, why kinetics sets the yield |

The first classroom use is `nonmajors`, in spring 2027.

## What is here

| Path | Holds |
|---|---|
| `HANDOFF.md` | The build brief. Read all of it before writing code |
| `data/` | Every science value with its unit, source and status; the six stages and their tasks; the text of the pre-game page |
| `tools/chem.py` | The chemistry model in plain Python: five species, three reactions, 1 atm |
| `src/model.js` | The same model in JavaScript, for the browser |
| `tools/check.py` | The checks on the data and the model. Standard library only |
| `tools/make_reference.py` | How the reference values in `data/reference.json` were made (needs Cantera) |
| `prelab/` | The pre-game page: `template.html`, and the built `index.html` |
| `tools/build-prelab.mjs` | Writes `prelab/index.html` from the template and the data |
| `test/` | The tests of the model and of the pre-game page |

## The pre-game page

`prelab/index.html` is one self-contained file: a storm briefing, six sections (one for each stage, each with a reading, an explorer and a line on what the student does in the tool), "Before you start", a self-check and the sources. `prelab/?mode=nonmajors` (or `intro`, `genchem1`, `genchem2`) picks the course.

Never edit `prelab/index.html` by hand. Change `data/prelab.json` or `prelab/template.html`, then run the builder.

The lightning on its cover is generated, a new bolt for each strike. It keeps the flash limit in `data/config.json`, has a switch that stops it, and does not strike by itself when a device is set to reduce motion.

## Checks

```
python3 tools/check.py                                 # 2,084 checks on the data and the model
python3 tools/check.py --list                          # every value still to verify
node test/model.mjs                                    # 705 checks: the JavaScript model against the reference values
node tools/build-prelab.mjs && node test/prelab.mjs    # 1,043 checks on the pre-game page in a headless browser
```

`test/prelab.mjs` needs the `playwright` package. Run `python3 tools/check.py` before every commit.

## No student data

The tool and the pre-game page collect nothing: no analytics, no names, no scores, no logs. The username typed for a completion code is used on the student's own device to make the code and is not stored or sent.

## Licenses

Code: MIT (`LICENSE`). Text and data: CC BY 4.0 (`LICENSE-CONTENT`).
