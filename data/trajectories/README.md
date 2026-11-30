# data/trajectories: real air paths for stages 5 and 6

This folder holds HYSPLIT trajectory endpoint files and the summary the tool reads from them.
It starts empty on purpose. **Never put invented, estimated or sample trajectories here.**
The tool runs no wind model of its own: it only shows paths that a person has made.

## Who makes the files

A person makes them on NOAA's READY website (https://www.ready.noaa.gov), with the HYSPLIT
trajectory model, using the settings the environmental chemist who co-authors the project
chooses: the storm, the starting heights, the hours, the rain week and the weather data. The
build does not run trajectories, even when it can reach the site, because the settings are hers.
Her open choices are listed in `questions_for_the_reviewer` in `data/fate.json`.

## What goes here

- The trajectory endpoint files exactly as READY gives them (plain text, usually named `tdump`),
  unchanged, renamed only:
  - `forward_<yyyymmdd>_<place>.tdump`: forward paths from the storm, for stage 5. The date is the
    start date of the paths (UTC); the place is a short name for where they start, such as `kennedy`.
  - `backward_<site>_<yyyymmdd>.tdump`: backward paths arriving at the rain site, for stage 6. The
    site is the NADP site ID in lower case, such as `fl99`; the date is the arrival date (UTC), the
    start of the backward run.
  - One file may hold several paths, one for each starting height. The tool draws one line for each.
- `summary.json`, written by `tools/trajectories.py`. Do not edit it by hand.

## Steps

1. Put the endpoint files here, named as above.
2. Run `python3 tools/trajectories.py`. It reads every `*.tdump` here (format:
   https://www.ready.noaa.gov/hypub/trajinfo.html) and writes `summary.json`: for each path its
   direction, start time, start place, start height, weather data, and its points (time, age in h,
   latitude, longitude, height in m above ground). It stops with a message if a file does not
   follow the format or its name.
3. Check the summary against the READY plot of the same run.
4. Set `features.trajectories` to `true` in `data/config.json`, then run `python3 tools/check.py`
   and `npm run build`.
5. Stage 6's map also shows the lightning counted near the site in the rain week. That needs the
   week's lightning tiles in `data/rain/summary.json` (see `data/rain/README.md`, section 4).

While `features.trajectories` is false, `tools/check.py` fails if this folder holds anything but
this README.

## Acknowledgment

When trajectories are shown, the About box and `README.md` carry the acknowledgment NOAA's Air
Resources Laboratory asks for, and cite:

- Stein et al., Bull. Amer. Meteor. Soc. 96, 2059 (2015)
- Rolph et al., Environ. Model. Softw. 95, 210 (2017)

The wording of the acknowledgment is in `data/tool.json` (`about.trajectories_ack`). Check it
against the Air Resources Laboratory's own request before the tool goes online.

## The parser's format test

`test/fixtures/FORMAT-TEST-not-real-data.tdump` is a made-up file that only tests that
`tools/trajectories.py` reads the format. Its weather-data name is `FMTTEST`. It is never copied
here and never shown in the tool.
