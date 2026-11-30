#!/usr/bin/env python3
"""Regenerates data/thermo.json, data/kinetics.json and data/reference.json.

This is the INDEPENDENT reference calculation. It needs Cantera, NumPy and SciPy:
    pip install cantera numpy scipy
    python3 tools/make_reference.py
The tool itself and tools/check.py do not need any of them.

Thermodynamic data: NASA Glenn nine-coefficient polynomials as shipped with Cantera (airNASA9.yaml).
Rate constants: GRI-Mech 3.0 as shipped with Cantera (gri30.yaml).
"""
import json, os, datetime
import numpy as np
import cantera as ct
from scipy.integrate import solve_ivp

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
SPECIES = ["N2", "O2", "NO", "N", "O"]
AIR = {"N2": 0.79, "O2": 0.21}
P = ct.one_atm

# ---------------------------------------------------------------- thermo.json
src = ct.Solution("airNASA9.yaml")
thermo = {"_about": {
    "what": "NASA Glenn nine-coefficient polynomials for the five species of the model",
    "form": "Cp/R = a1/T^2 + a2/T + a3 + a4 T + a5 T^2 + a6 T^3 + a7 T^4 ; "
            "H/RT = -a1/T^2 + a2 ln(T)/T + a3 + a4 T/2 + a5 T^2/3 + a6 T^3/4 + a7 T^4/5 + b1/T ; "
            "S/R = -a1/(2 T^2) - a2/T + a3 ln(T) + a4 T + a5 T^2/2 + a6 T^3/3 + a7 T^4/4 + b2",
    "coefficient_order": ["a1", "a2", "a3", "a4", "a5", "a6", "a7", "b1", "b2"],
    "reference_pressure": {"value": 100000.0, "unit": "Pa"},
    "source": "McBride, Zehe and Gordon, NASA Glenn Coefficients for Calculating Thermodynamic Properties of "
              "Individual Species, NASA/TP-2002-211556 (2002), as distributed in Cantera %s, file airNASA9.yaml" % ct.__version__,
    "status": "sourced"}, "species": {}}
for s in SPECIES:
    d = src.species(s).thermo.input_data
    assert d["model"] == "NASA9", d["model"]
    comp = src.species(s).composition
    thermo["species"][s] = {
        "atoms": {"N": int(comp.get("N", 0)), "O": int(comp.get("O", 0))},
        "molar_mass": {"value": round(float(src.molecular_weights[src.species_index(s)]), 5), "unit": "g/mol"},
        "temperature_ranges_K": [float(x) for x in d["temperature-ranges"]],
        "coefficients": [[float(c) for c in row] for row in d["data"]],
    }
pref = src.species("N2").thermo.reference_pressure
thermo["_about"]["reference_pressure"]["value"] = float(pref)

# ---------------------------------------------------------------- kinetics.json
g = ct.Solution("gri30.yaml")
want = {"2 O + M <=> O2 + M": "o_recombination", "N + NO <=> N2 + O": "zeldovich_1", "N + O2 <=> NO + O": "zeldovich_2"}
kin = {"_about": {
    "what": "The three reversible reactions of the freeze-out model. Forward rate constant k = A T^b exp(-Ea/(R T)). "
            "The reverse rate constant comes from the equilibrium constant (thermo.json), never from a second fit.",
    "units": {"A": "m^3/(mol s) for two-body reactions; m^6/(mol^2 s) for the three-body reaction", "Ea": "J/mol", "T": "K"},
    "third_body": "M is every species with efficiency 1; its concentration is the total concentration P/(R T)",
    "source": "GRI-Mech 3.0 (Smith et al., http://www.me.berkeley.edu/gri_mech/), as distributed in Cantera %s, file gri30.yaml" % ct.__version__,
    "status": "sourced"}, "reactions": []}
picked = []
for r in g.reactions():
    if r.equation in want:
        rc = r.input_data["rate-constant"]   # Cantera reports A in kmol, m, s and Ea in J/kmol
        order = sum(r.reactants.values()) + (1 if "M" in r.equation.split("<=>")[0].split() else 0)
        A = rc["A"] / (1000.0 ** (order - 1))
        kin["reactions"].append({"id": want[r.equation], "equation": r.equation,
                                 "reactants": dict(r.reactants), "products": dict(r.products),
                                 "third_body": order == 3 and "M" in r.equation,
                                 "A": A, "b": rc["b"], "Ea": rc["Ea"] / 1000.0})
        picked.append(r)
assert len(kin["reactions"]) == 3, kin["reactions"]

yaml = "units: {length: m, quantity: kmol, activation-energy: J/kmol}\nphases:\n- name: zeld\n  thermo: ideal-gas\n  kinetics: gas\n" \
       "  species:\n  - airNASA9.yaml/species: [N2, O2, NO, N, O]\n  reactions: all\n  state: {T: 300.0, P: 1 atm}\nreactions:\n"
for r in picked:
    rc = r.input_data["rate-constant"]
    yaml += "- equation: %s\n" % r.equation
    if "M" in r.equation.split("<=>")[0].split():
        yaml += "  type: three-body\n"
    yaml += "  rate-constant: {A: %r, b: %r, Ea: %r}\n" % (rc["A"], rc["b"], rc["Ea"])
gas = ct.Solution(yaml=yaml)
W = gas.molecular_weights

def equil(T, p=P):
    gas.TPX = T, p, AIR
    gas.equilibrate("TP")
    return {s: float(gas[s].X[0]) for s in SPECIES}

ref = {"_about": {
    "what": "Reference values for the model, calculated independently of the tool's own code",
    "made_with": "tools/make_reference.py, Cantera %s, SciPy BDF integrator (rtol 1e-9)" % ct.__version__,
    "made_on": datetime.date.today().isoformat(),
    "air": {"N2": 0.79, "O2": 0.21, "note": "Dry air simplified to nitrogen and oxygen. Argon (0.93 %) is left out."},
    "pressure": {"value": P, "unit": "Pa"},
    "status": "calculated"}}

# equilibrium table
rows = []
for T in list(range(300, 1000, 100)) + list(range(1000, 6001, 100)):
    x = equil(T)
    rows.append({"T": T, **{s: x[s] for s in SPECIES}})
ref["equilibrium"] = {"unit_T": "K", "unit_x": "mole fraction", "rows": rows}
Ts = np.arange(3000, 4000.5, 1.0)
xs = [equil(T)["NO"] for T in Ts]
i = int(np.argmax(xs))
ref["equilibrium_peak"] = {"T": {"value": float(Ts[i]), "unit": "K"}, "x_NO": {"value": float(xs[i]), "unit": "mole fraction"}}
ref["equilibrium_peak_by_pressure"] = []
for p_atm in (0.1, 1.0, 10.0, 100.0):
    Tg = np.arange(2500, 7000, 5.0)
    v = [equil(T, p_atm * ct.one_atm)["NO"] for T in Tg]
    j = int(np.argmax(v))
    ref["equilibrium_peak_by_pressure"].append({"P": {"value": p_atm, "unit": "atm"}, "T": {"value": float(Tg[j]), "unit": "K"},
                                               "x_NO": {"value": float(v[j]), "unit": "mole fraction"}})

# effect of leaving out ions: compare with the full 11-species air model
full = ct.Solution("airNASA9.yaml")
cmp_rows = []
for T in (4000, 5000, 6000):
    full.TPX = T, P, AIR
    full.equilibrate("TP")
    ions = sum(float(full[s].X[0]) for s in full.species_names if s.endswith("+") or s == "e-" or s == "Electron")
    cmp_rows.append({"T": T, "x_NO_five_species": equil(T)["NO"], "x_NO_with_ions": float(full["NO"].X[0]), "x_all_charged_species": ions})
ref["ions_left_out"] = {"note": "Mole fractions with and without charged species, to show what the five-species model neglects", "rows": cmp_rows}

# equilibrium constant of N2 + O2 <=> 2 NO, two independent data sets
def K_from(sol, T):
    sol.TP = T, P
    gRT = sol.standard_gibbs_RT
    ix = {s: sol.species_index(s) for s in ("N2", "O2", "NO")}
    lnK = -(2 * gRT[ix["NO"]] - gRT[ix["N2"]] - gRT[ix["O2"]])
    hRT = sol.standard_enthalpies_RT
    dH = (2 * hRT[ix["NO"]] - hRT[ix["N2"]] - hRT[ix["O2"]]) * ct.gas_constant * T / 1e6   # kJ/mol
    return float(np.exp(lnK)), float(dH), float(-lnK * ct.gas_constant * T / 1e6)
krows = []
for T in (298.15, 500, 1000, 1500, 2000, 2500, 3000, 3500, 4000, 5000, 6000):
    K, dH, dG = K_from(gas, T)
    row = {"T": T, "K": K, "dH_kJ_per_mol": dH, "dG_kJ_per_mol": dG}
    if T <= 3500:      # GRI-Mech thermodynamic fits for O2 stop at 3500 K
        row["K_gri30_thermo"] = K_from(g, T)[0]
    krows.append(row)
ref["K_N2_O2_2NO"] = {"note": "K is dimensionless (same number of moles on both sides). K_gri30_thermo uses a second, "
                              "independent set of thermodynamic fits (GRI-Mech 3.0) as a cross-check of the data.", "rows": krows}

# kinetics with a prescribed temperature history at constant pressure
def integrate(Tfun, t0, t1, X0, T0, equilibrate=False):
    gas.TPX = T0, P, X0
    if equilibrate:
        gas.equilibrate("TP")
    Y0 = gas.Y.copy()
    def rhs(t, Y):
        gas.TPY = Tfun(t), P, np.clip(Y, 0, None)
        return gas.net_production_rates * W / gas.density
    return solve_ivp(rhs, (t0, t1), Y0, method="BDF", rtol=1e-9, atol=1e-16, dense_output=True)

def xno_at(sol, t, T):
    gas.TPY = T, P, np.clip(sol.sol(t), 0, None)
    return {s: float(gas[s].X[0]) for s in SPECIES}

relax = []
for T in (4000, 3500, 3000, 2500, 2000, 1500):
    xeq = equil(T)["NO"]
    sol = integrate(lambda t: T, 0.0, 1e7, AIR, T)
    ts = np.logspace(-9, 7, 6401)
    xv = np.array([xno_at(sol, t, T)["NO"] for t in ts])
    assert xv.max() >= 0.9 * xeq
    j = int(np.argmax(xv >= 0.9 * xeq))
    relax.append({"T": T, "x_NO_equilibrium": xeq, "t90": float(ts[j])})
ref["relaxation"] = {"what": "Time for unreacted air, held at T and 1 atm, to reach 90 % of its equilibrium NO", "unit_t": "s", "rows": relax}

cool = json.load(open(os.path.join(DATA, "cooling.json")))
nodes = cool["nodes"]
t_nodes = np.array([n["t"]["value"] for n in nodes])
T_nodes = np.array([n["T"]["value"] for n in nodes])
def make(scale):
    lt = np.log(t_nodes * scale)
    return (lambda t: float(np.interp(np.log(t), lt, T_nodes))), float(t_nodes[0] * scale), float(t_nodes[-1] * scale)
runs = []
for scale in cool["scale_choices"]["values"]:
    Tf, t0, t1 = make(scale)
    sol = integrate(Tf, t0, t1, AIR, T_nodes[0], equilibrate=True)
    samples = []
    for t in sorted(set(list(t_nodes * scale) + list(np.geomspace(t0, t1, 41)))):
        T = Tf(t)
        x = xno_at(sol, t, T)
        samples.append({"t": float(t), "T": float(T), "x_NO": x["NO"], "x_O": x["O"], "x_O2": x["O2"], "x_NO_equilibrium": equil(T)["NO"]})
    xf = samples[-1]["x_NO"]
    Tg = np.arange(1200.0, 3490.0, 1.0)
    xe = np.array([equil(T)["NO"] for T in Tg])
    runs.append({"scale": scale, "x_NO_frozen": xf, "equivalent_freeze_out_T": float(np.interp(xf, xe, Tg)), "samples": samples})
ref["freeze_out"] = {"what": "NO left after the channel cools along data/cooling.json with its time axis multiplied by 'scale'. "
                             "Start: equilibrium at the first node. Constant pressure, one well-mixed parcel.",
                     "unit_t": "s", "unit_T": "K", "unit_x": "mole fraction", "runs": runs}

for name, obj in (("thermo.json", thermo), ("kinetics.json", kin), ("reference.json", ref)):
    with open(os.path.join(DATA, name), "w", encoding="utf-8") as f:
        json.dump(obj, f, indent=1)
        f.write("\n")
print("peak", ref["equilibrium_peak"])
for r in runs:
    print("scale %6.1f  frozen NO %.4f %%  Tfz %.0f K" % (r["scale"], 100 * r["x_NO_frozen"], r["equivalent_freeze_out_T"]))
for r in relax:
    print("T %d  t90 %.3e s" % (r["T"], r["t90"]))
for r in cmp_rows:
    print(r)
for r in krows:
    print(r)
