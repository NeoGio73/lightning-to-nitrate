#!/usr/bin/env python3
"""The chemistry model of the tool, written with the Python standard library only.

This file is the MODEL THE BROWSER CODE MUST REPRODUCE. src/model.js is a line-by-line port of it.
It reads its numbers from data/thermo.json, data/kinetics.json and data/cooling.json and contains
no science numbers of its own, apart from the gas constant.

Three things are calculated:
  1. equilibrium(T, P)      mole fractions of N2, O2, NO, N and O in hot air at chemical equilibrium
  2. K_no(T)                equilibrium constant of N2 + O2 <=> 2 NO
  3. freeze_out(scale)      NO left behind as the lightning channel cools (three reactions, stiff integrator)

Units are SI throughout: K, Pa, mol, m^3, s, J.
"""
import json, math, os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA = os.path.join(ROOT, "data")
R = 8.314462618            # J/(mol K), exact by definition of the SI (2019)
ATM = 101325.0             # Pa, exact by definition
SPECIES = ["N2", "O2", "NO", "N", "O"]


def _load(name):
    with open(os.path.join(DATA, name), encoding="utf-8") as f:
        return json.load(f)


THERMO = _load("thermo.json")
KINETICS = _load("kinetics.json")
COOLING = _load("cooling.json")
P_REF = THERMO["_about"]["reference_pressure"]["value"]
AIR = {"N2": 0.79, "O2": 0.21}
A_N = [THERMO["species"][s]["atoms"]["N"] for s in SPECIES]     # nitrogen atoms in each species
A_O = [THERMO["species"][s]["atoms"]["O"] for s in SPECIES]     # oxygen atoms in each species
MOLAR_MASS = [THERMO["species"][s]["molar_mass"]["value"] / 1000.0 for s in SPECIES]   # kg/mol


# ----------------------------------------------------------------------------- thermodynamics
def _coefficients(species, T):
    sp = THERMO["species"][species]
    edges = sp["temperature_ranges_K"]
    for i in range(len(edges) - 1):
        if T <= edges[i + 1] or i == len(edges) - 2:
            return sp["coefficients"][i]


def h_RT(species, T):
    """Standard molar enthalpy divided by R T (dimensionless)."""
    a = _coefficients(species, T)
    return (-a[0] / T**2 + a[1] * math.log(T) / T + a[2] + a[3] * T / 2 + a[4] * T**2 / 3
            + a[5] * T**3 / 4 + a[6] * T**4 / 5 + a[7] / T)


def s_R(species, T):
    """Standard molar entropy divided by R (dimensionless), at the reference pressure."""
    a = _coefficients(species, T)
    return (-a[0] / (2 * T**2) - a[1] / T + a[2] * math.log(T) + a[3] * T + a[4] * T**2 / 2
            + a[5] * T**3 / 3 + a[6] * T**4 / 4 + a[8])


def g_RT(species, T):
    """Standard molar Gibbs energy divided by R T (dimensionless)."""
    return h_RT(species, T) - s_R(species, T)


def reaction_thermo(reactants, products, T):
    """dH (J/mol), dS (J/(mol K)), dG (J/mol) and the dimensionless equilibrium constant Kp (pressures in units of P_REF)."""
    dh = sum(n * h_RT(s, T) for s, n in products.items()) - sum(n * h_RT(s, T) for s, n in reactants.items())
    ds = sum(n * s_R(s, T) for s, n in products.items()) - sum(n * s_R(s, T) for s, n in reactants.items())
    dg = dh - ds
    return dh * R * T, ds * R, dg * R * T, math.exp(-dg)


def K_no(T):
    """Equilibrium constant of N2 + O2 <=> 2 NO. Dimensionless, and the same in pressures or concentrations."""
    return reaction_thermo({"N2": 1, "O2": 1}, {"NO": 2}, T)[3]


# ----------------------------------------------------------------------------- equilibrium
def equilibrium(T, P=ATM, air=AIR):
    """Mole fractions at equilibrium for air heated to T (K) at pressure P (Pa).

    Method: element potentials. Each species obeys  ln x_j = -g_j/RT - ln(P/P_REF) + aN_j*lamN + aO_j*lamO.
    The two unknowns lamN and lamO are found by Newton's method from two conditions:
    the mole fractions add up to 1, and the ratio of nitrogen atoms to oxygen atoms stays that of the air.
    """
    ratio = (2 * air["N2"]) / (2 * air["O2"])          # nitrogen atoms per oxygen atom
    g = [g_RT(s, T) for s in SPECIES]
    lnp = math.log(P / P_REF)
    lam_n = (g[0] + math.log(air["N2"]) + lnp) / 2     # first guess: nothing has reacted
    lam_o = (g[1] + math.log(air["O2"]) + lnp) / 2
    for _ in range(200):
        x = [math.exp(-g[j] - lnp + A_N[j] * lam_n + A_O[j] * lam_o) for j in range(5)]
        w = [A_N[j] - ratio * A_O[j] for j in range(5)]
        f1 = sum(x) - 1.0
        f2 = sum(w[j] * x[j] for j in range(5))
        if abs(f1) < 1e-13 and abs(f2) < 1e-13:
            break
        j11 = sum(A_N[j] * x[j] for j in range(5))
        j12 = sum(A_O[j] * x[j] for j in range(5))
        j21 = sum(w[j] * A_N[j] * x[j] for j in range(5))
        j22 = sum(w[j] * A_O[j] * x[j] for j in range(5))
        det = j11 * j22 - j12 * j21
        d_n = (-f1 * j22 + f2 * j12) / det
        d_o = (-f2 * j11 + f1 * j21) / det
        biggest = max(abs(d_n), abs(d_o))
        if biggest > 2.0:                              # keep each Newton step modest
            d_n, d_o = d_n * 2.0 / biggest, d_o * 2.0 / biggest
        lam_n += d_n
        lam_o += d_o
    else:
        raise RuntimeError("equilibrium did not converge at T = %g K" % T)
    total = sum(x)
    return {s: x[j] / total for j, s in enumerate(SPECIES)}


def equilibrium_peak(P=ATM):
    """Temperature (K) at which equilibrium NO is highest, and that mole fraction. Golden-section search."""
    lo, hi = 2000.0, 7000.0
    k = (math.sqrt(5) - 1) / 2
    c, d = hi - k * (hi - lo), lo + k * (hi - lo)
    fc, fd = equilibrium(c, P)["NO"], equilibrium(d, P)["NO"]
    while hi - lo > 0.01:
        if fc > fd:
            hi, d, fd = d, c, fc
            c = hi - k * (hi - lo)
            fc = equilibrium(c, P)["NO"]
        else:
            lo, c, fc = c, d, fd
            d = lo + k * (hi - lo)
            fd = equilibrium(d, P)["NO"]
    T = (lo + hi) / 2
    return T, equilibrium(T, P)["NO"]


# ----------------------------------------------------------------------------- kinetics
_REACTIONS = []
for _r in KINETICS["reactions"]:
    _nu = [0.0] * 5
    for _s, _n in _r["reactants"].items():
        _nu[SPECIES.index(_s)] -= _n
    for _s, _n in _r["products"].items():
        _nu[SPECIES.index(_s)] += _n
    _REACTIONS.append({"reactants": [(SPECIES.index(s), n) for s, n in _r["reactants"].items()],
                       "products": [(SPECIES.index(s), n) for s, n in _r["products"].items()],
                       "nu": _nu, "dnu": sum(_nu), "third_body": _r["third_body"],
                       "A": _r["A"], "b": _r["b"], "Ea": _r["Ea"]})


def rates(T, P, n):
    """Time derivative of n (mol of each species per kg of gas) at temperature T and pressure P."""
    total = sum(n)
    rho = P / (R * T * total)                          # kg/m^3, from the ideal gas law
    c = [max(v, 0.0) * rho for v in n]                 # mol/m^3
    c_m = total * rho                                  # third body: every molecule counts once
    g = [g_RT(s, T) for s in SPECIES]
    dn = [0.0] * 5
    for r in _REACTIONS:
        kf = r["A"] * T ** r["b"] * math.exp(-r["Ea"] / (R * T))
        dg = sum(r["nu"][j] * g[j] for j in range(5))
        kc = math.exp(-dg) * (P_REF / (R * T)) ** r["dnu"]     # equilibrium constant in concentrations
        kr = kf / kc
        fwd, rev = kf, kr
        for j, order in r["reactants"]:
            fwd *= c[j] ** order
        for j, order in r["products"]:
            rev *= c[j] ** order
        q = fwd - rev
        if r["third_body"]:
            q *= c_m
        for j in range(5):
            dn[j] += r["nu"][j] * q / rho
    return dn


def _solve(a, b):
    """Solve the 5 x 5 linear system a y = b by Gaussian elimination with partial pivoting."""
    m = len(b)
    a = [row[:] + [b[i]] for i, row in enumerate(a)]
    for col in range(m):
        piv = max(range(col, m), key=lambda i: abs(a[i][col]))
        a[col], a[piv] = a[piv], a[col]
        for i in range(col + 1, m):
            f = a[i][col] / a[col][col]
            for k in range(col, m + 1):
                a[i][k] -= f * a[col][k]
    y = [0.0] * m
    for i in range(m - 1, -1, -1):
        y[i] = (a[i][m] - sum(a[i][k] * y[k] for k in range(i + 1, m))) / a[i][i]
    return y


def _backward_euler(t, n0, h, temperature, P):
    """One backward-Euler step of size h from time t. Returns the new n, or None if Newton fails."""
    n = n0[:]
    T = temperature(t + h)
    for _ in range(12):
        f = rates(T, P, n)
        res = [n[j] - n0[j] - h * f[j] for j in range(5)]
        jac = [[0.0] * 5 for _ in range(5)]
        for k in range(5):
            step = max(abs(n[k]), 1e-12) * 1e-7
            bumped = n[:]
            bumped[k] += step
            fb = rates(T, P, bumped)
            for j in range(5):
                jac[j][k] = (1.0 if j == k else 0.0) - h * (fb[j] - f[j]) / step
        dn = _solve(jac, [-v for v in res])
        n = [n[j] + dn[j] for j in range(5)]
        if max(abs(dn[j]) / max(abs(n[j]), 1e-14) for j in range(5)) < 1e-10:
            return n
    return None


def integrate(temperature, t0, t1, n0, P=ATM, rtol=2e-5, sample_times=None):
    """Follow the chemistry from t0 to t1 while the temperature follows temperature(t).

    Method: backward Euler, with each step taken once whole and once as two halves. The difference is the
    error estimate that sets the next step size; the two results are combined (Richardson) for second order.
    Returns (final n, list of (t, n) at sample_times).
    """
    todo = sorted(t for t in (sample_times or []) if t0 < t <= t1)
    out = [(t0, n0[:])] if sample_times and t0 in sample_times else []
    t, n, h = t0, n0[:], (t1 - t0) * 1e-6
    while t < t1 * (1 - 1e-13):
        target = todo[0] if todo else t1
        h = min(h, target - t)
        whole = _backward_euler(t, n, h, temperature, P)
        half = _backward_euler(t, n, h / 2, temperature, P)
        halves = _backward_euler(t + h / 2, half, h / 2, temperature, P) if half else None
        if whole is None or halves is None:
            h /= 4
            continue
        err = max(abs(halves[j] - whole[j]) / (rtol * max(abs(halves[j]), 1e-9)) for j in range(5))
        if err > 1.0:
            h *= max(0.2, 0.9 / math.sqrt(err))
            continue
        t += h
        n = [max(2 * halves[j] - whole[j], 0.0) for j in range(5)]
        if todo and abs(t - todo[0]) <= 1e-12 * max(1.0, abs(t)):
            out.append((todo.pop(0), n[:]))
        h *= min(4.0, 0.9 / math.sqrt(max(err, 1e-4)))
    return n, out


def to_amounts(x):
    """Mole fractions -> mol of each species per kg of gas."""
    mean_mass = sum(x[s] * MOLAR_MASS[j] for j, s in enumerate(SPECIES))
    return [x[s] / mean_mass for s in SPECIES]


def to_fractions(n):
    total = sum(n)
    return {s: n[j] / total for j, s in enumerate(SPECIES)}


# ----------------------------------------------------------------------------- the cooling channel
def cooling_curve(scale=1.0):
    """Returns (temperature function of time, start time, end time) for the channel, time axis multiplied by scale."""
    ts = [node["t"]["value"] * scale for node in COOLING["nodes"]]
    Ts = [node["T"]["value"] for node in COOLING["nodes"]]
    logs = [math.log(v) for v in ts]

    def temperature(t):
        lt = math.log(t)
        if lt <= logs[0]:
            return Ts[0]
        for i in range(len(logs) - 1):
            if lt <= logs[i + 1]:
                return Ts[i] + (Ts[i + 1] - Ts[i]) * (lt - logs[i]) / (logs[i + 1] - logs[i])
        return Ts[-1]
    return temperature, ts[0], ts[-1]


def freeze_out(scale=1.0, sample_times=None, P=ATM):
    """NO mole fraction left when the channel has cooled, and the path taken.

    Returns {"x_NO_frozen": ..., "samples": [{"t", "T", "x_NO", "x_NO_equilibrium"}, ...]}.
    """
    temperature, t0, t1 = cooling_curve(scale)
    start = to_amounts(equilibrium(temperature(t0), P))
    final, path = integrate(temperature, t0, t1, start, P, sample_times=sample_times)
    samples = []
    for t, n in path:
        T = temperature(t)
        samples.append({"t": t, "T": T, "x_NO": to_fractions(n)["NO"], "x_NO_equilibrium": equilibrium(T, P)["NO"]})
    return {"x_NO_frozen": to_fractions(final)["NO"], "samples": samples}


def relaxation_time(T, fraction=0.9, P=ATM):
    """Time (s) for unreacted air held at T to reach the given fraction of its equilibrium NO."""
    goal = fraction * equilibrium(T, P)["NO"]
    n = to_amounts({"N2": AIR["N2"], "O2": AIR["O2"], "NO": 0.0, "N": 0.0, "O": 0.0})
    t_prev, x_prev, t = 0.0, 0.0, 1e-9
    while t < 1e9:
        n, _ = integrate(lambda _t: T, t_prev, t, n, P)
        x = to_fractions(n)["NO"]
        if x >= goal:                                   # interpolate on a logarithmic time axis
            if t_prev == 0.0:
                return t
            return math.exp(math.log(t_prev) + (math.log(t) - math.log(t_prev)) * (goal - x_prev) / (x - x_prev))
        t_prev, x_prev, t = t, x, t * 1.05
    raise RuntimeError("no relaxation time found at T = %g K" % T)


if __name__ == "__main__":
    T, x = equilibrium_peak()
    print("Equilibrium NO peaks at %.0f K with %.2f %% NO (1 atm)" % (T, 100 * x))
    for scale in COOLING["scale_choices"]["values"]:
        print("Cooling time x %-8g  NO left: %.3f %%" % (scale, 100 * freeze_out(scale)["x_NO_frozen"]))
