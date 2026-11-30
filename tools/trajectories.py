#!/usr/bin/env python3
"""Reads HYSPLIT trajectory endpoint files and writes data/trajectories/summary.json. Standard library only.

Run from the repository root:   python3 tools/trajectories.py
                                python3 tools/trajectories.py --parse FILE   (prints one file as JSON; no naming rules)

The files are made by a person on NOAA's READY website, with the settings the environmental chemist
chooses, and saved unchanged in data/trajectories/ as
    forward_<yyyymmdd>_<place>.tdump     forward paths from the storm (stage 5)
    backward_<site>_<yyyymmdd>.tdump     backward paths arriving at the rain site (stage 6)
This script never runs a trajectory. See data/trajectories/README.md.

The endpoint file, record by record (HYSPLIT trajectory endpoints format,
https://www.ready.noaa.gov/hypub/trajinfo.html). Fields are read as whitespace-separated values:
  1. number of meteorological grids [and, in newer files, a format number, which is ignored]
  2. one record per grid: model name, then year, month, day, hour and forecast hour of the data file
  3. number of trajectories, direction (FORWARD or BACKWARD), vertical motion method
  4. one record per trajectory: start year, month, day, hour [minute], latitude, longitude, height (m AGL)
  5. number of diagnostic variables, then their names (the first is PRESSURE)
  6. one record per point: trajectory number, grid number, year, month, day, hour, minute, forecast
     hour, age (h), latitude, longitude, height (m above ground), then the diagnostic variables
Two-digit years are read as 19xx from 70 and 20xx below. A file that does not follow this layout
stops the script with a message, so that nothing half-read reaches the tool.
"""
import datetime, glob, json, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
FOLDER = os.path.join(ROOT, "data", "trajectories")
NAME = re.compile(r"^(?:forward_(?P<fdate>\d{8})_(?P<place>[a-z0-9-]+)|backward_(?P<site>[a-z0-9-]+)_(?P<bdate>\d{8}))\.tdump$")


class FormatError(ValueError):
    pass


def year4(y):
    y = int(y)
    if y < 100:
        y += 1900 if y >= 70 else 2000
    return y


def stamp(y, mo, d, h, mi=0):
    return "%04d-%02d-%02dT%02d:%02dZ" % (year4(y), int(mo), int(d), int(h), int(mi))


def parse_tdump(text):
    """One endpoint file -> {grids, direction, vertical_motion, variables, trajectories: [{start..., points}]}"""
    lines = [ln for ln in text.splitlines() if ln.strip()]
    if not lines:
        raise FormatError("the file is empty")
    pos = 0

    def line():
        nonlocal pos
        if pos >= len(lines):
            raise FormatError("the file ends too early")
        pos += 1
        return lines[pos - 1].split()

    try:
        ngrids = int(line()[0])
        grids = []
        for _ in range(ngrids):
            f = line()
            if len(f) < 6:
                raise FormatError("a weather-data record has %d fields, not 6" % len(f))
            grids.append({"model": f[0], "file_start": stamp(f[1], f[2], f[3], f[4]), "forecast_hour": int(f[5])})
        f = line()
        ntraj, direction = int(f[0]), f[1].upper()
        if direction not in ("FORWARD", "BACKWARD"):
            raise FormatError("direction %r is neither FORWARD nor BACKWARD" % f[1])
        vertical = f[2] if len(f) > 2 else ""
        starts = []
        for _ in range(ntraj):
            f = line()
            if len(f) == 7:
                y, mo, d, h, lat, lon, z = f
                mi = 0
            elif len(f) == 8:
                y, mo, d, h, mi, lat, lon, z = f
            else:
                raise FormatError("a starting record has %d fields, not 7" % len(f))
            starts.append({"time": stamp(y, mo, d, h, mi), "lat": float(lat), "lon": float(lon), "height_m": float(z)})
        f = line()
        nvars = int(f[0])
        names = f[1:1 + nvars]
        if len(names) != nvars:
            raise FormatError("the diagnostic-variable record names %d variables, not %d" % (len(names), nvars))
        tokens = []
        while pos < len(lines):
            tokens.extend(line())
        width = 12 + nvars
        if len(tokens) % width:
            raise FormatError("the point records do not divide into records of %d fields" % width)
        trajs = [dict(s, points=[]) for s in starts]
        for i in range(0, len(tokens), width):
            r = tokens[i:i + width]
            k = int(r[0])
            if not 1 <= k <= ntraj:
                raise FormatError("a point names trajectory %d of %d" % (k, ntraj))
            trajs[k - 1]["points"].append({
                "time": stamp(r[2], r[3], r[4], r[5], r[6]), "age_h": float(r[8]),
                "lat": float(r[9]), "lon": float(r[10]), "height_m": float(r[11])})
    except (IndexError, ValueError) as err:
        if isinstance(err, FormatError):
            raise
        raise FormatError("a value could not be read (%s)" % err)
    for k, t in enumerate(trajs, 1):
        if not t["points"]:
            raise FormatError("trajectory %d has no points" % k)
        ages = [p["age_h"] for p in t["points"]]
        sign = 1 if direction == "FORWARD" else -1
        if any(sign * (b - a) <= 0 for a, b in zip(ages, ages[1:])) or abs(ages[0]) > 1e-9:
            raise FormatError("trajectory %d: ages must start at 0 h and run %s" % (k, "forward" if sign > 0 else "backward"))
    return {"grids": grids, "direction": direction, "vertical_motion": vertical, "variables": names, "trajectories": trajs}


def paths_of(name, parsed):
    """The paths of one named file, checked against its name, in the shape summary.json holds"""
    m = NAME.match(name)
    if not m:
        raise FormatError("%s: name must be forward_<yyyymmdd>_<place>.tdump or backward_<site>_<yyyymmdd>.tdump" % name)
    direction = "forward" if m.group("fdate") else "backward"
    date = m.group("fdate") or m.group("bdate")
    place = m.group("place") or m.group("site")
    if parsed["direction"].lower() != direction:
        raise FormatError("%s: the file holds %s paths but its name says %s" % (name, parsed["direction"].lower(), direction))
    out = []
    for t in parsed["trajectories"]:
        if t["time"][:10].replace("-", "") != date:
            raise FormatError("%s: a path starts on %s, not on the date in the name" % (name, t["time"][:10]))
        out.append({
            "file": name, "direction": direction, "start_time": t["time"], "start_place": place,
            "start_lat": t["lat"], "start_lon": t["lon"],
            "start_height": {"value": t["height_m"], "unit": "m above ground"},
            "weather_data": parsed["grids"], "vertical_motion": parsed["vertical_motion"],
            "points": t["points"]})
    return out


def summarize(folder=FOLDER):
    files = sorted(os.path.basename(f) for f in glob.glob(os.path.join(folder, "*.tdump")))
    paths = []
    for name in files:
        with open(os.path.join(folder, name), encoding="utf-8") as fh:
            try:
                paths.extend(paths_of(name, parse_tdump(fh.read())))
            except FormatError as err:
                raise FormatError("%s: %s" % (name, err))
    return {
        "_about": {
            "what": "Real HYSPLIT trajectories for stages 5 and 6, read from the endpoint files in this folder by tools/trajectories.py. Do not edit by hand.",
            "source": "NOAA Air Resources Laboratory, HYSPLIT model, READY website (https://www.ready.noaa.gov); Stein et al., Bull. Amer. Meteor. Soc. 96, 2059 (2015); Rolph et al., Environ. Model. Softw. 95, 210 (2017)",
            "units": {"age_h": "h (negative for backward paths)", "lat": "degrees north", "lon": "degrees east", "height_m": "m above ground"},
            "status": "sourced"
        },
        "files": files,
        "paths": paths
    }


if __name__ == "__main__":
    try:
        if "--parse" in sys.argv:
            target = sys.argv[sys.argv.index("--parse") + 1]
            with open(target, encoding="utf-8") as fh:
                print(json.dumps(parse_tdump(fh.read()), indent=1))
            sys.exit(0)
        s = summarize()
        if not s["files"]:
            print("No endpoint files in data/trajectories; nothing written.")
            sys.exit(0)
        with open(os.path.join(FOLDER, "summary.json"), "w", encoding="utf-8") as fh:
            json.dump(s, fh, indent=1)
            fh.write("\n")
        print("data/trajectories/summary.json written: %d paths from %d files" % (len(s["paths"]), len(s["files"])))
    except FormatError as err:
        print("Not written. " + str(err))
        sys.exit(1)
