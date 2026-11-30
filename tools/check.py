#!/usr/bin/env python3
"""Checks the science data and the chemistry model of the tool. Standard library only.

Run from the repository root:   python3 tools/check.py           (about 30 s)
                                python3 tools/check.py --quick   (skips the slow kinetics runs)
                                python3 tools/check.py --list    (prints every value still to verify)
Exit code 0 means every check passed. Run it before every commit.

What it checks
  1. Every science value carries a unit, a source and an allowed status.
  2. The thermodynamic fits are complete and join smoothly where their temperature ranges meet.
  3. Each reaction of the model conserves nitrogen and oxygen atoms.
  4. The model (tools/chem.py) reproduces the independent reference values (data/reference.json):
     equilibrium composition, the NO peak, the equilibrium constant, the frozen NO and its path,
     and the relaxation times.
  5. Two independent sets of thermodynamic data agree on the equilibrium constant within 2 %.
  6. Every calculated constant matches a fresh calculation.
  7. Every {token} in the stage, pre-game and tool text exists, and every value the tool text names.
  8. Every task is well formed, and every numeric answer matches a fresh calculation.
  9. The configuration names four modes, each with points, a code prefix and a secret.
 10. data/rain holds real snapshot files or nothing at all, and data/trajectories real endpoint files or nothing;
     the trajectory parser reads its format test (test/fixtures/) correctly and refuses broken files.
 11. The pre-game page (data/prelab.json) has one section for each stage, each with a reading,
     one explorer and an "In the tool" line; every worked example and every explorer answer
     matches a fresh calculation; every mode has enough self-check questions.
"""
import json, math, os, re, sys

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
DATA = os.path.join(ROOT, "data")
sys.path.insert(0, HERE)
import chem  # noqa: E402

STATUSES = {"sourced", "calculated", "to-verify", "draft"}
MODES = ["nonmajors", "intro", "genchem1", "genchem2"]
QUICK = "--quick" in sys.argv
fails, passes = [], 0


def ok(cond, msg):
    global passes
    if cond:
        passes += 1
    else:
        fails.append(msg)


def close(a, b, rel):
    return abs(a - b) <= rel * max(abs(a), abs(b), 1e-300)


def load(*parts):
    with open(os.path.join(DATA, *parts), encoding="utf-8") as f:
        return json.load(f)


constants = load("constants.json")["constants"]
cooling = load("cooling.json")
fate = load("fate.json")
config = load("config.json")
stages = load("stages.json")
prelab = load("prelab.json")
ref = load("reference.json")
thermo = load("thermo.json")
kinetics = load("kinetics.json")

# ---- 1. values carry unit, source and status
todo = []


def walk(obj, path):
    if isinstance(obj, dict):
        if "status" in obj or ("value" in obj and "unit" in obj and "source" in obj):
            ok(isinstance(obj.get("source"), str) and obj["source"].strip(), "%s: no source" % path)
            ok(obj.get("status") in STATUSES, "%s: status %r is not allowed" % (path, obj.get("status")))
            if obj.get("status") in ("to-verify", "draft"):
                todo.append((path, obj))
        for k, v in obj.items():
            walk(v, path + "." + k)
    elif isinstance(obj, list):
        for i, v in enumerate(obj):
            walk(v, "%s[%d]" % (path, i))


for name, obj in (("constants", constants), ("cooling", cooling), ("fate", fate),
                  ("prelab.textbooks", prelab["textbooks"]), ("prelab.sources", prelab["sources"]["more"])):
    walk(obj, name)
for key, c in constants.items():
    ok(isinstance(c, dict) and "value" in c and "unit" in c and "source" in c and c.get("status") in STATUSES,
       "constants.%s is not a complete value" % key)

if "--list" in sys.argv:
    print("Values still to verify (%d):" % len(todo))
    for path, obj in todo:
        if "value" in obj:
            shown = "%s %s" % (obj.get("display", obj["value"]), obj.get("unit", ""))
        elif "t" in obj and "T" in obj:
            shown = "%g %s at %g %s" % (obj["T"]["value"], obj["T"]["unit"], obj["t"]["value"], obj["t"]["unit"])
        else:
            shown = str(obj.get("values", obj.get("claim", obj.get("chapter", ""))))
        print("  %-45s %s   [%s]\n      %s" % (path, shown, obj["status"], obj["source"]))
    for st in stages["stages"]:
        if st.get("provisional"):
            print("  stage %d (%s) is provisional: it waits for the co-author's review" % (st["number"], st["title"]))
    for sec in prelab["sections"]:
        if sec.get("provisional"):
            print("  pre-game section %d (%s) is provisional: it waits for the co-author's review" % (sec["stage"], sec["title"]))
    print("  the pre-game readings, examples and questions have not been read by the owner")
    sys.exit(0)

# ---- 2. thermodynamic fits
for s in chem.SPECIES:
    sp = thermo["species"].get(s)
    ok(sp is not None, "thermo: species %s missing" % s)
    if not sp:
        continue
    edges, rows = sp["temperature_ranges_K"], sp["coefficients"]
    ok(len(rows) == len(edges) - 1 and all(len(r) == 9 for r in rows), "thermo.%s: wrong shape" % s)
    ok(edges[0] <= 300 and edges[-1] >= 6000, "thermo.%s does not cover 300 K to 6000 K" % s)
    for T in edges[1:-1]:
        lo, hi = chem.g_RT(s, T * (1 - 1e-9)), chem.g_RT(s, T * (1 + 1e-9))
        ok(abs(lo - hi) < 1e-3, "thermo.%s: Gibbs energy jumps at %g K" % (s, T))

# ---- 3. reactions conserve atoms
ok(len(kinetics["reactions"]) == 3, "kinetics: expected three reactions")
for r in kinetics["reactions"]:
    for atom in ("N", "O"):
        left = sum(n * thermo["species"][s]["atoms"][atom] for s, n in r["reactants"].items())
        right = sum(n * thermo["species"][s]["atoms"][atom] for s, n in r["products"].items())
        ok(left == right, "kinetics.%s does not conserve %s" % (r["id"], atom))
    ok(r["A"] > 0 and r["Ea"] >= 0, "kinetics.%s: bad rate constant" % r["id"])

# ---- 4. the model reproduces the reference
for row in ref["equilibrium"]["rows"]:
    x = chem.equilibrium(row["T"])
    ok(close(sum(x.values()), 1.0, 1e-12), "equilibrium at %g K: fractions do not add to 1" % row["T"])
    for s in chem.SPECIES:
        if row[s] > 1e-14:
            ok(close(x[s], row[s], 1e-6), "equilibrium at %g K: %s is %.6g, reference %.6g" % (row["T"], s, x[s], row[s]))
T_peak, x_peak = chem.equilibrium_peak()
ok(abs(T_peak - ref["equilibrium_peak"]["T"]["value"]) <= 2.0, "NO peak temperature %.1f K differs from the reference" % T_peak)
ok(close(x_peak, ref["equilibrium_peak"]["x_NO"]["value"], 1e-5), "NO peak value differs from the reference")
for row in ref["K_N2_O2_2NO"]["rows"]:
    ok(close(chem.K_no(row["T"]), row["K"], 1e-5), "K at %g K differs from the reference" % row["T"])
    # ---- 5. independent thermodynamic data
    if "K_gri30_thermo" in row:
        ok(close(row["K"], row["K_gri30_thermo"], 0.02), "K at %g K: the two data sets differ by more than 2 %%" % row["T"])
for row in ref["ions_left_out"]["rows"]:
    ok(close(row["x_NO_five_species"], row["x_NO_with_ions"], 0.005), "leaving out ions changes NO by more than 0.5 %% at %g K" % row["T"])

if not QUICK:
    for run in ref["freeze_out"]["runs"]:
        times = [s["t"] for s in run["samples"]]
        out = chem.freeze_out(run["scale"], sample_times=times)
        ok(close(out["x_NO_frozen"], run["x_NO_frozen"], 0.005),
           "freeze-out, scale %g: frozen NO %.5g, reference %.5g" % (run["scale"], out["x_NO_frozen"], run["x_NO_frozen"]))
        ok(len(out["samples"]) == len(run["samples"]), "freeze-out, scale %g: sample count differs" % run["scale"])
        for a, b in zip(out["samples"], run["samples"]):
            ok(close(a["x_NO"], b["x_NO"], 0.01), "freeze-out, scale %g, t = %.3g s: NO %.5g, reference %.5g" % (run["scale"], b["t"], a["x_NO"], b["x_NO"]))
    for row in ref["relaxation"]["rows"]:
        if row["T"] in (4000, 3000, 2000):
            ok(close(chem.relaxation_time(row["T"]), row["t90"], 0.02), "relaxation time at %g K differs from the reference" % row["T"])

# ---- 6. calculated constants
V = {k: c["value"] for k, c in constants.items()}
frozen1 = next(r for r in ref["freeze_out"]["runs"] if r["scale"] == 1)["x_NO_frozen"]
dH298, dS298, dG298, K298 = chem.reaction_thermo({"N2": 1, "O2": 1}, {"NO": 2}, 298.15)
recalc = {
    "dHf_NO_table": V["dH_table"] / 2,
    "crossover_T_table": V["dH_table"] * 1000 / V["dS_table"],
    "dH_model_298": dH298 / 1000,
    "K_298": K298,
    "K_2000": chem.K_no(2000),
    "bond_N2": chem.reaction_thermo({"N2": 1}, {"N": 2}, 298.15)[0] / 1000,
    "bond_O2": chem.reaction_thermo({"O2": 1}, {"O": 2}, 298.15)[0] / 1000,
    "bond_NO": chem.reaction_thermo({"NO": 1}, {"N": 1, "O": 1}, 298.15)[0] / 1000,
    "peak_T": T_peak,
    "peak_x_NO": 100 * x_peak,
    "frozen_x_NO": 100 * frozen1,
    "seconds_per_year": 365.25 * 86400,
    "n_mass_per_flash": V["no_per_flash"] * V["molar_mass_N"] / 1000,
    "no_mass_per_flash": V["no_per_flash"] * V["molar_mass_NO"] / 1000,
    "percent_N_in_NO": 100 * V["molar_mass_N"] / V["molar_mass_NO"],
    "molar_mass_NO3": V["molar_mass_N"] + 3 * V["molar_mass_O"],
    "energy_route_low": V["yield_per_joule"] * V["flash_energy_low"] / V["avogadro"],
    "energy_route_high": V["yield_per_joule_price"] * V["flash_energy_high"] / V["avogadro"],
    "heated_air_per_flash": V["no_per_flash"] / frozen1,
    "heated_air_volume": V["heated_air_per_flash"] * V["gas_constant"] * 298.15 / V["atmosphere"],
    "global_from_flash_rate": V["no_per_flash"] * V["global_flash_rate"] * V["seconds_per_year"] * V["molar_mass_N"] / 1e12,
    "lightning_share_of_fixation": 100 * V["global_from_flash_rate"] / V["fixation_total"],
    "energy_stored_per_flash": V["no_per_flash"] / 2 * V["dH_table"] * 1000,
    "fixation_microbes_natural": V["fixation_total"] - V["fixation_human"] - V["global_from_flash_rate"],
}
for key, fresh in recalc.items():
    ok(close(V[key], fresh, 0.006), "constants.%s is %g but a fresh calculation gives %g" % (key, V[key], fresh))
for key, c in constants.items():
    if c["status"] == "calculated" and key not in recalc:
        ok(key in ("air_model_N2", "air_model_O2"), "constants.%s is marked calculated but tools/check.py has no formula for it" % key)
    for dep in c.get("from", []):
        ok(dep in constants, "constants.%s names %r in 'from', which does not exist" % (key, dep))
ok(V["global_lightning_N_low"] <= V["global_from_flash_rate"] <= V["global_lightning_N_high"],
   "the global total from the flash rate falls outside the published range")
ok(V["energy_route_low"] <= V["no_per_flash"] <= V["energy_route_high"], "the measured NO per flash is not bracketed by the two energy-route estimates")
for sp, key in (("N", "molar_mass_N"), ("O", "molar_mass_O"), ("NO", "molar_mass_NO")):
    ok(close(V[key], thermo["species"][sp]["molar_mass"]["value"], 1e-9), "constants.%s differs from data/thermo.json" % key)
for a, b in zip(cooling["nodes"], cooling["nodes"][1:]):
    ok(a["t"]["value"] < b["t"]["value"] and a["T"]["value"] > b["T"]["value"], "cooling nodes must run forward in time and downward in temperature")

# ---- 7. tokens
EXTRA_TOKENS = {"peak_temperature"}
PAGE_TOKENS = {"title", "prelab_minutes", "run_minutes", "points", "max_flashes"}  # from config.json; pre-game page only


def tokens(text):
    return re.findall(r"\{([A-Za-z0-9_]+)\}", text)


def check_text(text, where, more=frozenset()):
    for t in tokens(text):
        ok(t in constants or t in EXTRA_TOKENS or t in more, "%s uses {%s}, which is not in constants.json" % (where, t))


def texts_of(obj):
    if isinstance(obj, str):
        yield obj
    elif isinstance(obj, dict):
        for v in obj.values():
            yield from texts_of(v)
    elif isinstance(obj, list):
        for v in obj:
            yield from texts_of(v)


for t in texts_of(stages):
    check_text(t, "stages.json")
for t in texts_of(prelab):
    check_text(t, "prelab.json", PAGE_TOKENS | {"chapter", "book"})
tool = load("tool.json")
for t in texts_of(tool):
    check_text(t, "tool.json", {"title"})


def keys_of(obj):
    if isinstance(obj, dict):
        for k, v in obj.items():
            if k == "key" and isinstance(v, str):
                yield v
            elif k == "range" and isinstance(v, list):
                yield from v
            else:
                yield from keys_of(v)
    elif isinstance(obj, list):
        for v in obj:
            yield from keys_of(v)


for k in keys_of(tool):
    ok(k in constants, "tool.json names the value %r, which is not in constants.json" % k)
ok([r["scale"] for r in tool["cooldown"]["rates"]] == cooling["scale_choices"]["values"], "tool.json must name the cooling rates of data/cooling.json, in order")
labels = tool["numbers"]["labels"]
for k in labels:
    ok(k in constants, "tool.json numbers.labels names %r, which is not in constants.json" % k)
for st in stages["stages"] + [{"id": "summary", "tasks": {m: [stages["summary"]["task"]] for m in MODES}}]:
    for mode in MODES:
        if not config["modes"][mode]["calculations"]:
            continue
        for task in st["tasks"][mode]:
            for k in set(task.get("from", [])) | set(re.findall(r"\{([A-Za-z0-9_]+)\}", task["prompt"])):
                ok(k in labels, "task %s needs %r on the Numbers tab, but tool.json numbers.labels has no name for it" % (task["id"], k))

# ---- 8. tasks
R = V["gas_constant"]
dG2000 = V["dH_table"] - 2000 * V["dS_table"] / 1000
relax = {r["T"]: r["t90"] for r in ref["relaxation"]["rows"]}
fresh_answers = {
    "s2_dH": 2 * V["dHf_NO_table"],
    "s2_dG": dG2000,
    "s2_K": math.exp(-dG2000 * 1000 / (R * 2000)),
    "s3_ratio": relax[2000] / relax[4000],
    "s4_mass_no": recalc["no_mass_per_flash"],
    "s4_mass_n": recalc["n_mass_per_flash"],
    "s4_stored": recalc["energy_stored_per_flash"],
    "s4_energy_route": recalc["energy_route_low"],
    "s4_volume": recalc["heated_air_volume"],
    "s4_global": recalc["global_from_flash_rate"],
    "s4_global_g2": recalc["global_from_flash_rate"],
}
DATA_NEEDS = {"rain_data", "trajectories"}
ok([s["number"] for s in stages["stages"]] == [1, 2, 3, 4, 5, 6], "stages.json must hold stages 1 to 6 in order")
for st in stages["stages"]:
    for entry in st["say"]:
        if isinstance(entry, dict):
            n = entry.get("needs", [])
            n = [n] if isinstance(n, str) else n
            ok(set(n) <= DATA_NEEDS and set(entry.get("modes", MODES)) <= set(MODES), "stage %s: a 'say' entry names an unknown mode or need" % st["id"])
            ok(not n or st["number"] in (5, 6), "stage %s: only stages 5 and 6 may hold sentences that need data" % st["id"])
for st in stages["stages"]:
    ok(set(st["tasks"]) == set(MODES), "stage %s must list tasks for the four modes" % st["id"])
    for mode in MODES:
        ok(len(st["tasks"][mode]) >= 1, "stage %s has no task in mode %s" % (st["id"], mode))
        seen = set()
        for task in st["tasks"][mode]:
            tid = task.get("id", "?")
            ok(tid not in seen, "stage %s, mode %s: task id %s is used twice" % (st["id"], mode, tid))
            seen.add(tid)
            kind = task.get("type")
            ok(kind in ("choice", "find", "order", "number"), "task %s: unknown type %r" % (tid, kind))
            ok(isinstance(task.get("prompt"), str) and task["prompt"], "task %s has no prompt" % tid)
            needs = task.get("needs", [])
            needs = [needs] if isinstance(needs, str) else needs
            ok(set(needs) <= DATA_NEEDS, "task %s needs %s, which is not one of %s" % (tid, needs, sorted(DATA_NEEDS)))
            if kind == "choice" and "options" in task and "answer_from" in task:
                ok(bool(needs) and "answer" not in task and len(task["options"]) >= 3, "task %s: an answer taken from data needs 'needs' and no fixed answer" % tid)
                ok(len(set(task["options"])) == len(task["options"]) and bool(task.get("why")), "task %s repeats an option or has no explanation" % tid)
            elif kind == "choice" and "options" in task:
                ok(len(task["options"]) >= 3 and 0 <= task["answer"] < len(task["options"]), "task %s: answer is out of range" % tid)
                ok(len(set(task["options"])) == len(task["options"]), "task %s repeats an option" % tid)
                ok(bool(task.get("why")), "task %s has no explanation" % tid)
            elif kind == "choice":
                ok(bool(needs) and "answer_from" in task, "task %s has no options" % tid)
            elif kind == "find":
                ok(task["target"]["key"] in constants and task["tolerance"]["value"] > 0, "task %s: bad target" % tid)
            elif kind == "order":
                ok(len(task["items"]) >= 3, "task %s needs at least three items" % tid)
            elif kind == "number":
                ok(tid in fresh_answers, "task %s: tools/check.py has no formula for its answer" % tid)
                if tid in fresh_answers:
                    ok(close(task["answer"]["value"], fresh_answers[tid], 0.01),
                       "task %s: answer %g but a fresh calculation gives %g" % (tid, task["answer"]["value"], fresh_answers[tid]))
                for dep in task.get("from", []):
                    ok(dep in constants, "task %s names %r in 'from', which does not exist" % (tid, dep))
                ok(bool(task.get("worked")), "task %s has no worked answer" % tid)
ok(all(s.get("provisional") for s in stages["stages"] if s["number"] in (5, 6)), "stages 5 and 6 must stay marked provisional")
# ---- 9. configuration
ok(list(config["modes"]) == MODES, "config.json must name the four modes in order")
prefixes = [m.get("code_prefix") for m in config["modes"].values()]
ok(len(set(prefixes)) == 4 and all(isinstance(p, str) and len(p) == 2 for p in prefixes), "the four code prefixes must be different two-letter strings")
for name, m in config["modes"].items():
    ok(isinstance(m.get("extra_credit_points"), int) and m["extra_credit_points"] > 0, "mode %s has no points" % name)
    ok(isinstance(m.get("code_secret"), str) and len(m["code_secret"]) >= 16, "mode %s has no secret" % name)
ok(config["flash_safety"]["max_flashes_per_second"] <= 3, "more than three flashes per second is not allowed")

# ---- 10. real rain data or none
rain_dir = os.path.join(DATA, "rain")
found = sorted(f for f in os.listdir(rain_dir) if f != "README.md")
if config["features"]["rain_data"]:
    ok("summary.json" in found, "features.rain_data is true but data/rain/summary.json is missing")
    ok(any(f.startswith("nadp_") for f in found) and any(f.startswith("lightning_") for f in found), "data/rain lacks the two snapshot files")
    if "summary.json" in found:
        s = load("rain", "summary.json")
        for key in ("site", "year", "retrieved", "months", "seasons", "peak_nitrate_season", "peak_lightning_season", "season_note"):
            ok(key in s, "data/rain/summary.json has no %r" % key)
else:
    ok(not found, "features.rain_data is false, so data/rain must hold only README.md (found %s)" % ", ".join(found))

# ---- 10b. real trajectories or none, and the parser reads the format
import trajectories as traj  # noqa: E402
traj_dir = os.path.join(DATA, "trajectories")
found = sorted(f for f in os.listdir(traj_dir) if f != "README.md")
if config["features"]["trajectories"]:
    ends = [f for f in found if f.endswith(".tdump")]
    ok("summary.json" in found and ends, "features.trajectories is true but data/trajectories lacks endpoint files or summary.json")
    ok(set(found) == set(ends) | {"summary.json"}, "data/trajectories holds files other than endpoint files and summary.json")
    for f in ends:
        ok(traj.NAME.match(f) is not None, "data/trajectories/%s is not named forward_<yyyymmdd>_<place>.tdump or backward_<site>_<yyyymmdd>.tdump" % f)
    if "summary.json" in found:
        try:
            fresh = traj.summarize(traj_dir)
            ok(load("trajectories", "summary.json") == json.loads(json.dumps(fresh)), "data/trajectories/summary.json is not what tools/trajectories.py makes from the files: run it again")
        except traj.FormatError as err:
            ok(False, "data/trajectories: %s" % err)
else:
    ok(not found, "features.trajectories is false, so data/trajectories must hold only README.md (found %s)" % ", ".join(found))
fixture = os.path.join(ROOT, "test", "fixtures", "FORMAT-TEST-not-real-data.tdump")
with open(fixture, encoding="utf-8") as fh:
    parsed = traj.parse_tdump(fh.read())
ok(parsed["direction"] == "BACKWARD" and parsed["grids"][0]["model"] == "FMTTEST" and parsed["variables"] == ["PRESSURE"], "trajectory parser: the header of the format test is misread")
ok([t["height_m"] for t in parsed["trajectories"]] == [500.0, 1500.0] and all(len(t["points"]) == 4 for t in parsed["trajectories"]), "trajectory parser: the paths of the format test are misread")
last = parsed["trajectories"][1]["points"][-1]
ok(last == {"time": "2000-01-01T09:00Z", "age_h": -3.0, "lat": 10.3, "lon": -20.6, "height_m": 1440.0}, "trajectory parser: a point of the format test is misread: %s" % last)
for name, good in (("forward_20240715_kennedy.tdump", True), ("backward_fl99_20240716.tdump", True), ("tdump", False), ("forward_2024_kennedy.tdump", False), ("backward_FL99_20240716.tdump", False)):
    ok((traj.NAME.match(name) is not None) == good, "trajectory parser: the name rule is wrong for %s" % name)
for bad in ("", "     1\n   GDAS1 24 7 15 0 0\n     1 SIDEWAYS OMEGA\n", parsed and open(fixture, encoding="utf-8").read().rsplit("\n", 2)[0] + "\n 1 1 0 1 1 9 0 0\n"):
    try:
        traj.parse_tdump(bad)
        ok(False, "trajectory parser: a broken file was read without complaint")
    except traj.FormatError:
        ok(True, "")

# ---- 11. the pre-game page
def near(a, b):
    """Equal within 1 %, or within rounding to two decimals for values of 0.1 and more."""
    return close(a, b, 0.01) or (abs(a) >= 0.1 and abs(a - b) <= 0.006)


def shown_in(block, mode):
    inner = block.get("example", {})
    return mode in block.get("modes", MODES) and mode in inner.get("modes", MODES)


def word_count(blocks, mode):
    n = 0
    for b in blocks:
        if shown_in(b, mode):
            n += sum(len(b[k].split()) for k in ("p", "note") if k in b)
            n += sum(len(step.split()) for step in b.get("example", {}).get("steps", []))
    return n


M_N, M_NO, M_NO3 = V["molar_mass_N"], V["molar_mass_NO"], V["molar_mass_NO3"]
eq_NO = {row["T"]: 100 * row["NO"] for row in ref["equilibrium"]["rows"]}
frozen = {run["scale"]: 100 * run["x_NO_frozen"] for run in ref["freeze_out"]["runs"]}
h0 = 10 ** -V["rain_pH_natural"]


def year_total(mol):
    return mol * V["global_flash_rate"] * V["seconds_per_year"] * M_N / 1e12


def rain_pH(umol):
    n = umol * 1e-6
    return -math.log10((n + math.sqrt(n * n + 4 * h0 * h0)) / 2)


fresh_examples = {
    "e2_K3000": math.exp(-(V["dH_table"] - 3000 * V["dS_table"] / 1000) * 1000 / (R * 3000)),
    "e4_mass": 100 * M_NO / 1000,
    "e4_molecules": V["yield_per_joule"] * 1e9 / V["avogadro"],
    "e4_gas": 1000 * R * 298.15 / V["atmosphere"],
    "e4_year": year_total(100),
    "e5_first_order": 100 * math.exp(-3),
    "e6_deposition": 0.80 * 25,
    "e6_molar": 0.62 / (M_NO3 * 1000) * 1e5,
}
fresh_known = {
    "x1_break": lambda at: V["bond_N2"] * at["break_N2"] + V["bond_O2"] * at["break_O2"] - 2 * V["bond_NO"] * at["form_NO"],
    "x1_net": lambda at: V["bond_N2"] * at["break_N2"] + V["bond_O2"] * at["break_O2"] - 2 * V["bond_NO"] * at["form_NO"],
    "x2": lambda at: eq_NO[at["T_K"]],
    "x3": lambda at: frozen[at["scale"]],
    "x4": lambda at: year_total(at["no_mol"]),
    "x5": lambda at: rain_pH(at["nitric_umol_per_L"]),
    "x6_mg": lambda at: at["nitrate_mg_per_L"] * at["rain_mm"],
    "x6_kg": lambda at: at["nitrate_mg_per_L"] * at["rain_mm"] * 0.01,
    "x6_n": lambda at: at["nitrate_mg_per_L"] * at["rain_mm"] * M_N / M_NO3,
}
ok(abs(V["bond_N2"] + V["bond_O2"] - 2 * V["bond_NO"] - V["dH_table"]) <= 3, "the three bond energies no longer add up to the enthalpy of reaction within 3 kJ")

BLOCK_KINDS = ("p", "note", "equation", "table", "equations_from", "figure", "example")
TABLE_SOURCES = ("reference.equilibrium", "reference.relaxation", "cooling.nodes")
stage_title = {st["number"]: st["title"] for st in stages["stages"]}
secs = prelab["sections"]
ok([sec.get("stage") for sec in secs] == [1, 2, 3, 4, 5, 6], "prelab.json must hold one section for each of stages 1 to 6, in order")
ok(len({sec["id"] for sec in secs}) == len(secs), "prelab.json repeats a section id")
books = prelab["textbooks"]
ok(set(books) - {"_about"} == set(MODES), "prelab.json 'textbooks' must name the four modes (null where no textbook is set)")
seen_examples, seen_known, seen_explorers = set(), set(), set()
for sec in secs:
    sid = sec["id"]
    ok(sec.get("modes") == MODES, "pre-game section %s must be shown in all four modes" % sid)
    ok(sec.get("place") == stage_title.get(sec["stage"]), "pre-game section %s: 'place' must be the title of stage %s in stages.json" % (sid, sec["stage"]))
    ok(bool(sec.get("title")) and bool(sec.get("chemistry")), "pre-game section %s needs a title and a 'chemistry' line for the stage map" % sid)
    ok(bool(sec.get("provisional")) == (sec["stage"] in (5, 6)), "pre-game section %s: only the sections for stages 5 and 6 are provisional, and they must stay so" % sid)
    for mode, ref_text in sec.get("textbook", {}).items():
        ok(mode in MODES and books.get(mode) is not None and bool(ref_text), "pre-game section %s names a textbook section for mode %s, which has no textbook set" % (sid, mode))
    for b in sec["reading"]:
        kinds = [k for k in BLOCK_KINDS if k in b]
        ok(len(kinds) == 1, "pre-game section %s has a block that is not exactly one of %s" % (sid, ", ".join(BLOCK_KINDS)))
        ok(set(b.get("modes", MODES)) <= set(MODES), "pre-game section %s: a block names an unknown mode" % sid)
        if "table" in b:
            t = b["table"]
            ok(t.get("from") in TABLE_SOURCES and t.get("caption") and len(t.get("columns", [])) >= 2, "pre-game section %s: a table is malformed" % sid)
            ok(all(T in eq_NO for T in t.get("rows_at_K", [])), "pre-game section %s: a table asks for a temperature that data/reference.json does not hold" % sid)
        if "equations_from" in b:
            ok(b["equations_from"] in ("fate.steps", "kinetics.reactions"), "pre-game section %s: unknown 'equations_from'" % sid)
        if "example" in b:
            e = b["example"]
            eid = e.get("id", "?")
            ok(eid not in seen_examples, "pre-game example id %s is used twice" % eid)
            seen_examples.add(eid)
            ok(set(e.get("modes", [])) <= set(MODES) and e.get("modes"), "pre-game example %s must name its modes" % eid)
            ok(len(e.get("steps", [])) >= 2 and e.get("title"), "pre-game example %s needs a title and at least two steps" % eid)
            ok(eid in fresh_examples, "pre-game example %s: tools/check.py has no formula for its result" % eid)
            if eid in fresh_examples:
                ok(near(e["result"]["value"], fresh_examples[eid]) and e["result"].get("unit"),
                   "pre-game example %s: result %g but a fresh calculation gives %g" % (eid, e["result"]["value"], fresh_examples[eid]))
    for mode in MODES:
        ok(sum(1 for b in sec["reading"] if "p" in b and shown_in(b, mode)) >= 3, "pre-game section %s has fewer than three paragraphs in mode %s" % (sid, mode))
        ok(150 <= word_count(sec["reading"], mode) <= 800, "pre-game section %s is %d words long in mode %s (allowed: 150 to 800)" % (sid, word_count(sec["reading"], mode), mode))
    x = sec.get("explorer") or {}
    ok(all(x.get(k) for k in ("id", "label", "sub", "what")), "pre-game section %s needs exactly one explorer with id, label, sub and what" % sid)
    ok(x.get("id") not in seen_explorers, "pre-game explorer id %s is used twice" % x.get("id"))
    seen_explorers.add(x.get("id"))
    ok(all(u in constants for u in x.get("uses", [])), "pre-game explorer %s names a value that is not in constants.json" % x.get("id"))
    ok(len(x.get("known_answers", [])) >= 2, "pre-game explorer %s needs at least two known answers" % x.get("id"))
    ok(isinstance(x.get("controls"), dict) and x["controls"], "pre-game explorer %s needs its 'controls'" % x.get("id"))
    for k in x.get("known_answers", []):
        kid = k.get("id", "?")
        ok(kid not in seen_known, "pre-game known answer %s is used twice" % kid)
        seen_known.add(kid)
        formula = fresh_known.get(kid) or fresh_known.get(kid.split("_")[0])
        ok(formula is not None and k.get("set") and "at" in k and k.get("expect", {}).get("unit"), "pre-game known answer %s is malformed or has no formula in tools/check.py" % kid)
        for name, setting in k.get("at", {}).items():
            c = x.get("controls", {}).get(name)
            if isinstance(c, dict) and "min" in c:
                steps = (setting - c["min"]) / c["step"]
                ok(c["min"] <= setting <= c["max"] and abs(steps - round(steps)) < 1e-6,
                   "pre-game known answer %s: %s = %g cannot be set on the explorer's control" % (kid, name, setting))
        if formula is not None and "at" in k:
            try:
                fresh = formula(k["at"])
                ok(near(k["expect"]["value"], fresh), "pre-game known answer %s: expects %g but a fresh calculation gives %g" % (kid, k["expect"]["value"], fresh))
            except KeyError as err:
                ok(False, "pre-game known answer %s: setting %s cannot be calculated from the data" % (kid, err))
    line = sec.get("in_tool")
    if isinstance(line, dict):
        ok(bool(line.get("default")) and set(line) - {"default"} <= set(MODES), "pre-game section %s: 'in_tool' needs a default and may add modes only" % sid)
    else:
        ok(isinstance(line, str) and line.startswith("In Stage %d" % sec["stage"]), "pre-game section %s needs an 'In the tool' line that starts 'In Stage %d'" % (sid, sec["stage"]))

sec_ids = {sec["id"] for sec in secs}
ids = [q["id"] for q in prelab["questions"]]
ok(len(ids) == len(set(ids)), "prelab.json repeats a question id")
for q in prelab["questions"]:
    ok(set(q["modes"]) <= set(MODES) and 0 <= q["answer"] < len(q["options"]) and q.get("why"), "pre-game question %s is malformed" % q["id"])
    ok(len(set(q["options"])) == len(q["options"]) >= 3, "pre-game question %s repeats an option or has fewer than three" % q["id"])
    ok(q.get("section") in sec_ids, "pre-game question %s does not name one of the six sections" % q["id"])
for mode in MODES:
    ok(sum(mode in q["modes"] for q in prelab["questions"]) >= 8, "the pre-game page has fewer than 8 questions for mode %s" % mode)
    for sec in secs:
        ok(any(mode in q["modes"] and q.get("section") == sec["id"] for q in prelab["questions"]),
           "the pre-game page has no question on section %s in mode %s" % (sec["id"], mode))
page = prelab["page"]
ok(all(page["cover"].get(k) for k in ("strip", "heading", "blurb", "start_button", "start_note")), "prelab.json: the cover is incomplete")
ok(page["notice"].get("text") and len(page["briefing"].get("paragraphs", [])) >= 2 and page["briefing"]["real_note"].get("text"), "prelab.json: the notice or the briefing is incomplete")
ok([b["id"] for b in prelab["before_you_start"]["blocks"]] == ["tries", "controls", "need", "expect", "privacy"], "prelab.json: 'before_you_start' must hold tries, controls, need, expect and privacy, in that order")
ok(prelab["check_yourself"].get("intro") and prelab["check_yourself"]["closing"].get("button"), "prelab.json: 'check_yourself' is incomplete")
ok(isinstance(config.get("prelab_minutes"), int) and isinstance(config.get("run_minutes"), int), "config.json needs prelab_minutes and run_minutes as whole numbers")
before = json.dumps(prelab["before_you_start"], ensure_ascii=False)
ok("{max_flashes}" in before and "Reduce flashes" in before, "'before_you_start' must state the flash limit ({max_flashes}) and name the Reduce flashes switch")


print("%d checks passed, %d failed%s" % (passes, len(fails), "  (quick run: kinetics skipped)" if QUICK else ""))
for f in fails[:60]:
    print("  FAIL:", f)
sys.exit(1 if fails else 0)
