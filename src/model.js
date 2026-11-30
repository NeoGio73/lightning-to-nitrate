// The chemistry model of the tool. A line-by-line port of tools/chem.py: same method, same tolerances.
// It contains no science numbers of its own, apart from the gas constant and the standard atmosphere.
// Everything else comes from data/thermo.json, data/kinetics.json and data/cooling.json, passed to createModel().
// Units are SI throughout: K, Pa, mol, m^3, s, J.

export const R = 8.314462618; // J/(mol K), exact by definition of the SI (2019)
export const ATM = 101325.0; // Pa, exact by definition
export const SPECIES = ['N2', 'O2', 'NO', 'N', 'O'];

export function createModel({ thermo, kinetics, cooling }) {
  const P_REF = thermo._about.reference_pressure.value;
  const AIR = { N2: 0.79, O2: 0.21 };
  const A_N = SPECIES.map((s) => thermo.species[s].atoms.N);
  const A_O = SPECIES.map((s) => thermo.species[s].atoms.O);
  const MOLAR_MASS = SPECIES.map((s) => thermo.species[s].molar_mass.value / 1000); // kg/mol

  // ------------------------------------------------------------------ thermodynamics
  function coefficients(species, T) {
    const sp = thermo.species[species];
    const edges = sp.temperature_ranges_K;
    for (let i = 0; i < edges.length - 1; i++) {
      if (T <= edges[i + 1] || i === edges.length - 2) return sp.coefficients[i];
    }
    return sp.coefficients[sp.coefficients.length - 1];
  }
  function hRT(species, T) {
    const a = coefficients(species, T);
    return -a[0] / T ** 2 + (a[1] * Math.log(T)) / T + a[2] + (a[3] * T) / 2 + (a[4] * T ** 2) / 3 +
      (a[5] * T ** 3) / 4 + (a[6] * T ** 4) / 5 + a[7] / T;
  }
  function sR(species, T) {
    const a = coefficients(species, T);
    return -a[0] / (2 * T ** 2) - a[1] / T + a[2] * Math.log(T) + a[3] * T + (a[4] * T ** 2) / 2 +
      (a[5] * T ** 3) / 3 + (a[6] * T ** 4) / 4 + a[8];
  }
  const gRT = (species, T) => hRT(species, T) - sR(species, T);

  // dH (J/mol), dS (J/(mol K)), dG (J/mol) and the dimensionless equilibrium constant
  function reactionThermo(reactants, products, T) {
    let dh = 0, ds = 0;
    for (const [s, n] of Object.entries(products)) { dh += n * hRT(s, T); ds += n * sR(s, T); }
    for (const [s, n] of Object.entries(reactants)) { dh -= n * hRT(s, T); ds -= n * sR(s, T); }
    const dg = dh - ds;
    return { dH: dh * R * T, dS: ds * R, dG: dg * R * T, K: Math.exp(-dg) };
  }
  const K_no = (T) => reactionThermo({ N2: 1, O2: 1 }, { NO: 2 }, T).K;

  // ------------------------------------------------------------------ equilibrium
  // Element potentials: ln x_j = -g_j/RT - ln(P/P_REF) + aN_j*lamN + aO_j*lamO.
  // Newton's method finds lamN and lamO from: fractions add to 1; N atoms per O atom stay those of the air.
  function equilibrium(T, P = ATM, air = AIR) {
    const ratio = (2 * air.N2) / (2 * air.O2);
    const g = SPECIES.map((s) => gRT(s, T));
    const lnp = Math.log(P / P_REF);
    let lamN = (g[0] + Math.log(air.N2) + lnp) / 2;
    let lamO = (g[1] + Math.log(air.O2) + lnp) / 2;
    let x = [];
    let done = false;
    for (let it = 0; it < 200; it++) {
      x = g.map((gj, j) => Math.exp(-gj - lnp + A_N[j] * lamN + A_O[j] * lamO));
      const w = A_N.map((an, j) => an - ratio * A_O[j]);
      let f1 = -1, f2 = 0, j11 = 0, j12 = 0, j21 = 0, j22 = 0;
      for (let j = 0; j < 5; j++) {
        f1 += x[j]; f2 += w[j] * x[j];
        j11 += A_N[j] * x[j]; j12 += A_O[j] * x[j];
        j21 += w[j] * A_N[j] * x[j]; j22 += w[j] * A_O[j] * x[j];
      }
      if (Math.abs(f1) < 1e-13 && Math.abs(f2) < 1e-13) { done = true; break; }
      const det = j11 * j22 - j12 * j21;
      let dN = (-f1 * j22 + f2 * j12) / det;
      let dO = (-f2 * j11 + f1 * j21) / det;
      const biggest = Math.max(Math.abs(dN), Math.abs(dO));
      if (biggest > 2.0) { dN *= 2.0 / biggest; dO *= 2.0 / biggest; }
      lamN += dN; lamO += dO;
    }
    if (!done) throw new Error(`equilibrium did not converge at T = ${T} K`);
    const total = x.reduce((a, b) => a + b, 0);
    const out = {};
    SPECIES.forEach((s, j) => { out[s] = x[j] / total; });
    return out;
  }

  // Temperature (K) at which equilibrium NO is highest, and that mole fraction. Golden-section search.
  function equilibriumPeak(P = ATM) {
    let lo = 2000.0, hi = 7000.0;
    const k = (Math.sqrt(5) - 1) / 2;
    let c = hi - k * (hi - lo), d = lo + k * (hi - lo);
    let fc = equilibrium(c, P).NO, fd = equilibrium(d, P).NO;
    while (hi - lo > 0.01) {
      if (fc > fd) { hi = d; d = c; fd = fc; c = hi - k * (hi - lo); fc = equilibrium(c, P).NO; }
      else { lo = c; c = d; fc = fd; d = lo + k * (hi - lo); fd = equilibrium(d, P).NO; }
    }
    const T = (lo + hi) / 2;
    return { T, x_NO: equilibrium(T, P).NO };
  }

  // ------------------------------------------------------------------ kinetics
  const REACTIONS = kinetics.reactions.map((r) => {
    const nu = [0, 0, 0, 0, 0];
    for (const [s, n] of Object.entries(r.reactants)) nu[SPECIES.indexOf(s)] -= n;
    for (const [s, n] of Object.entries(r.products)) nu[SPECIES.indexOf(s)] += n;
    return {
      reactants: Object.entries(r.reactants).map(([s, n]) => [SPECIES.indexOf(s), n]),
      products: Object.entries(r.products).map(([s, n]) => [SPECIES.indexOf(s), n]),
      nu, dnu: nu.reduce((a, b) => a + b, 0), thirdBody: r.third_body, A: r.A, b: r.b, Ea: r.Ea,
    };
  });

  // Time derivative of n (mol of each species per kg of gas) at temperature T and pressure P
  function rates(T, P, n) {
    const total = n[0] + n[1] + n[2] + n[3] + n[4];
    const rho = P / (R * T * total); // kg/m^3, from the ideal gas law
    const c = n.map((v) => Math.max(v, 0) * rho); // mol/m^3
    const cM = total * rho; // third body: every molecule counts once
    const g = SPECIES.map((s) => gRT(s, T));
    const dn = [0, 0, 0, 0, 0];
    for (const r of REACTIONS) {
      const kf = r.A * T ** r.b * Math.exp(-r.Ea / (R * T));
      let dg = 0;
      for (let j = 0; j < 5; j++) dg += r.nu[j] * g[j];
      const kc = Math.exp(-dg) * (P_REF / (R * T)) ** r.dnu; // equilibrium constant in concentrations
      let fwd = kf, rev = kf / kc;
      for (const [j, order] of r.reactants) fwd *= c[j] ** order;
      for (const [j, order] of r.products) rev *= c[j] ** order;
      let q = fwd - rev;
      if (r.thirdBody) q *= cM;
      for (let j = 0; j < 5; j++) dn[j] += (r.nu[j] * q) / rho;
    }
    return dn;
  }

  // Solve the 5 x 5 linear system a y = b by Gaussian elimination with partial pivoting
  function solve(aIn, b) {
    const m = b.length;
    const a = aIn.map((row, i) => [...row, b[i]]);
    for (let col = 0; col < m; col++) {
      let piv = col;
      for (let i = col + 1; i < m; i++) if (Math.abs(a[i][col]) > Math.abs(a[piv][col])) piv = i;
      [a[col], a[piv]] = [a[piv], a[col]];
      for (let i = col + 1; i < m; i++) {
        const f = a[i][col] / a[col][col];
        for (let k = col; k <= m; k++) a[i][k] -= f * a[col][k];
      }
    }
    const y = new Array(m).fill(0);
    for (let i = m - 1; i >= 0; i--) {
      let s = a[i][m];
      for (let k = i + 1; k < m; k++) s -= a[i][k] * y[k];
      y[i] = s / a[i][i];
    }
    return y;
  }

  // One backward-Euler step of size h from time t. Returns the new n, or null if Newton fails.
  function backwardEuler(t, n0, h, temperature, P) {
    let n = n0.slice();
    const T = temperature(t + h);
    for (let it = 0; it < 12; it++) {
      const f = rates(T, P, n);
      const res = n.map((v, j) => v - n0[j] - h * f[j]);
      const jac = [0, 1, 2, 3, 4].map(() => [0, 0, 0, 0, 0]);
      for (let k = 0; k < 5; k++) {
        const step = Math.max(Math.abs(n[k]), 1e-12) * 1e-7;
        const bumped = n.slice();
        bumped[k] += step;
        const fb = rates(T, P, bumped);
        for (let j = 0; j < 5; j++) jac[j][k] = (j === k ? 1 : 0) - (h * (fb[j] - f[j])) / step;
      }
      const dn = solve(jac, res.map((v) => -v));
      n = n.map((v, j) => v + dn[j]);
      let worst = 0;
      for (let j = 0; j < 5; j++) worst = Math.max(worst, Math.abs(dn[j]) / Math.max(Math.abs(n[j]), 1e-14));
      if (worst < 1e-10) return n;
    }
    return null;
  }

  // Follow the chemistry from t0 to t1 while the temperature follows temperature(t).
  // Backward Euler, each step taken once whole and once as two halves; the difference sets the next step
  // size and the two results are combined (Richardson) for second order.
  function integrate(temperature, t0, t1, n0, P = ATM, rtol = 2e-5, sampleTimes = null) {
    const todo = (sampleTimes || []).filter((t) => t > t0 && t <= t1).sort((a, b) => a - b);
    const out = sampleTimes && sampleTimes.includes(t0) ? [[t0, n0.slice()]] : [];
    let t = t0, n = n0.slice(), h = (t1 - t0) * 1e-6;
    while (t < t1 * (1 - 1e-13)) {
      const target = todo.length ? todo[0] : t1;
      h = Math.min(h, target - t);
      const whole = backwardEuler(t, n, h, temperature, P);
      const half = backwardEuler(t, n, h / 2, temperature, P);
      const halves = half ? backwardEuler(t + h / 2, half, h / 2, temperature, P) : null;
      if (whole === null || halves === null) { h /= 4; continue; }
      let err = 0;
      for (let j = 0; j < 5; j++) err = Math.max(err, Math.abs(halves[j] - whole[j]) / (rtol * Math.max(Math.abs(halves[j]), 1e-9)));
      if (err > 1.0) { h *= Math.max(0.2, 0.9 / Math.sqrt(err)); continue; }
      t += h;
      n = halves.map((v, j) => Math.max(2 * v - whole[j], 0));
      if (todo.length && Math.abs(t - todo[0]) <= 1e-12 * Math.max(1, Math.abs(t))) out.push([todo.shift(), n.slice()]);
      h *= Math.min(4.0, 0.9 / Math.sqrt(Math.max(err, 1e-4)));
    }
    return { n, samples: out };
  }

  function toAmounts(x) {
    let meanMass = 0;
    SPECIES.forEach((s, j) => { meanMass += x[s] * MOLAR_MASS[j]; });
    return SPECIES.map((s) => x[s] / meanMass);
  }
  function toFractions(n) {
    const total = n.reduce((a, b) => a + b, 0);
    const out = {};
    SPECIES.forEach((s, j) => { out[s] = n[j] / total; });
    return out;
  }

  // ------------------------------------------------------------------ the cooling channel
  function coolingCurve(scale = 1) {
    const ts = cooling.nodes.map((node) => node.t.value * scale);
    const Ts = cooling.nodes.map((node) => node.T.value);
    const logs = ts.map(Math.log);
    const temperature = (t) => {
      const lt = Math.log(t);
      if (lt <= logs[0]) return Ts[0];
      for (let i = 0; i < logs.length - 1; i++) {
        if (lt <= logs[i + 1]) return Ts[i] + ((Ts[i + 1] - Ts[i]) * (lt - logs[i])) / (logs[i + 1] - logs[i]);
      }
      return Ts[Ts.length - 1];
    };
    return { temperature, t0: ts[0], t1: ts[ts.length - 1] };
  }

  // NO mole fraction left when the channel has cooled, and the path taken
  function freezeOut(scale = 1, sampleTimes = null, P = ATM) {
    const { temperature, t0, t1 } = coolingCurve(scale);
    const start = toAmounts(equilibrium(temperature(t0), P));
    const { n, samples } = integrate(temperature, t0, t1, start, P, 2e-5, sampleTimes);
    return {
      x_NO_frozen: toFractions(n).NO,
      samples: samples.map(([t, ns]) => {
        const T = temperature(t);
        return { t, T, x_NO: toFractions(ns).NO, x_NO_equilibrium: equilibrium(T, P).NO };
      }),
    };
  }

  // Time (s) for unreacted air held at T to reach the given fraction of its equilibrium NO
  function relaxationTime(T, fraction = 0.9, P = ATM) {
    const goal = fraction * equilibrium(T, P).NO;
    let n = toAmounts({ N2: AIR.N2, O2: AIR.O2, NO: 0, N: 0, O: 0 });
    let tPrev = 0, xPrev = 0, t = 1e-9;
    while (t < 1e9) {
      n = integrate(() => T, tPrev, t, n, P).n;
      const x = toFractions(n).NO;
      if (x >= goal) {
        if (tPrev === 0) return t;
        return Math.exp(Math.log(tPrev) + ((Math.log(t) - Math.log(tPrev)) * (goal - xPrev)) / (x - xPrev));
      }
      tPrev = t; xPrev = x; t *= 1.05;
    }
    throw new Error(`no relaxation time found at T = ${T} K`);
  }

  return { equilibrium, equilibriumPeak, K_no, reactionThermo, freezeOut, relaxationTime, coolingCurve, integrate, toAmounts, toFractions };
}
