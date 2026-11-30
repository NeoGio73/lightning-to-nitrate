# data/rain: real data for stage 6

This folder holds snapshots of two public datasets. It starts empty on purpose.
**Never put invented, estimated or sample numbers here.** If the real files cannot be fetched,
leave the folder as it is, keep `features.rain_data` false in `data/config.json`, and list the
steps below in `REVIEW.md` for the owner to do by hand.

The environmental chemist who co-authors the project chooses the sites and the year. Until she
does, use the provisional choice below.

## Provisional choice

- Rain site: NADP National Trends Network site **FL99** (Kennedy Space Center, Florida). Whether
  it still reports weekly nitrate has not been confirmed. If it has no complete recent year, stop
  and record that in `REVIEW.md`; do not swap in another site without saying so.
- Year: the most recent calendar year that is complete in both datasets.

## 1. Rain chemistry (NADP)

- Source: National Atmospheric Deposition Program, National Trends Network, weekly data.
  Start at https://nadp.slh.wisc.edu/networks/national-trends-network/ and use the data export:
  network NTN, resolution weekly, the site ID, the year, concentration units mg/L.
- Save the export unchanged as `nadp_<site>_<year>_weekly.csv`.
- NADP asks that data be taken directly from NADP, that any published use acknowledge NADP, and
  that it be told the address of online uses (https://nadp.slh.wisc.edu/?p=59). Put the
  acknowledgment in the About box and in `README.md`, and add a line to `REVIEW.md` reminding
  the owner to notify NADP when the tool goes online.

## 2. Lightning counts (NOAA NCEI)

- Source: NOAA National Centers for Environmental Information, Severe Weather Data Inventory,
  lightning tile summaries: daily counts of cloud-to-ground strikes in tiles of 0.1 degree.
  Yearly files: https://www.ncei.noaa.gov/pub/data/swdi/database-csv/v2 , named
  `nldn-tiles-<year>.csv.gz` (about 11 to 17 MB each).
- Read the file's own header to learn its columns; do not assume them.
- Keep only tiles whose centre lies within 0.5 degree of latitude and longitude of the rain site.
  Sum the counts by month. Do not commit the full yearly file.
- Save the result as `lightning_<site>_<year>_monthly.csv` with columns `month,strikes` and a
  first comment line naming the source file, the box and the date retrieved.

## 3. Summary file

Write `summary.json` from the two snapshots with `tools/build-rain.mjs` (you write this script):
for each month, the precipitation-weighted mean nitrate concentration (mg/L), the precipitation
(mm), the nitrate deposited (the product of the two, in mg per square metre) and the strike
count; the four seasons (Dec-Feb, Mar-May, Jun-Aug, Sep-Nov) with the same quantities;
`peak_nitrate_season`; `peak_lightning_season`; a one-sentence `season_note` built from those
values; the site name, coordinates and year; and `retrieved`, the date of download.
Weeks that NADP flags as invalid are left out and counted in a `weeks_left_out` field.

## 4. The rain week's lightning (for the trajectory map in stage 6)

Added at the request of the environmental chemist, for the backward trajectories in
`data/trajectories/` (see its README). Only needed when trajectories are loaded.

- From the same yearly lightning file, keep the tiles inside the box that the backward paths
  cover, for the seven days of the rain week she chooses (NADP weeks run Tuesday to Tuesday).
- Save them as `lightning_<site>_<yyyymmdd>_week_tiles.csv`, the date being the last day of the
  week, with columns `lat,lon,strikes` (the tile centre and the week's total), and a first comment
  line naming the source file, the box, the days and the date retrieved.
- Add to `summary.json` a field `rain_week` with `start`, `end` (dates) and `tiles`, a list of
  `{ "lat", "lon", "strikes" }` taken from that file, and `tile_size_deg` (0.1 for these files).
