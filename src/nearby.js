// Nearby worlds: real planets around the closest stars (NASA Exoplanet Archive, pscomppars, 2026-12-18).
// None of these has a measured atmosphere, so each gets an ASSUMED one by planet size:
//   rocky (R < 1.6 Earth radii)   -> nitrogen air, mean molecular weight 28 g/mol
//   mini-Neptune (1.6 to 3)       -> hydrogen-rich, 4 g/mol
//   gas giant (R > 3)             -> solar hydrogen and helium, 2.3 g/mol
// Temperature is the planet's equilibrium temperature (no greenhouse), so real air would be warmer.
// Sound speed c = sqrt(gamma R T / M), then the same model as "Design your own".
import { worldFromMix } from './design.js';

export const SCENARIO = {
  rocky: { M: 28.01, g: 1.4, v: 0, giant: false, label: 'rocky, assumed nitrogen air' },
  mini: { M: 4.0, g: 1.4, v: 0.4, giant: true, label: 'mini-Neptune, assumed hydrogen-rich' },
  giant: { M: 2.3, g: 1.4, v: 0.4, giant: true, label: 'gas giant, assumed solar hydrogen and helium' }
};

// name, host star, distance (parsecs), equilibrium temperature (K), radius (Earth radii; mostly estimated from mass)
const RAW = [
  ['Proxima b', 'Proxima Cen', 1.30119, 218, 1.02],
  ['Barnard b', "Barnard's Star", 1.82655, 438, 0.72],
  ['Epsilon Eridani b', 'Epsilon Eridani', 3.2026, 112.26, 13.8],
  ['GJ 887 c', 'GJ 887', 3.28679, 320, 2.43],
  ['Ross 128 b', 'Ross 128', 3.37454, 301, 1.11],
  ['Gliese 725 A b', 'Gliese 725 A', 3.5214, 376.1, 1.48],
  ['GJ 15 A b', 'GJ 15 A', 3.56228, 550, 1.55],
  ['Tau Ceti f', 'Tau Ceti', 3.60304, 201.97, 1.81],
  ['Epsilon Indi A b', 'Epsilon Indi A', 3.63857, 275, 12.7],
  ['GJ 1061 d', 'GJ 1061', 3.67278, 242.03, 1.16]
];

export const NEARBY = RAW.map(([name, host, pc, T, r]) => {
  const kind = r < 1.6 ? 'rocky' : r < 3 ? 'mini' : 'giant';
  const s = SCENARIO[kind];
  return worldFromMix(
    { id: name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, ''), name: name.toUpperCase(), host, ly: pc * 3.2616, nearby: true, kind, scenario: s.label, radius: r },
    { M: s.M, g: s.g, T, v: s.v, giant: s.giant }
  );
});
