// Every confirmed planet with a known size and temperature (NASA Exoplanet Archive, pscomppars, 2026-12-18).
// Row: name, host, discovery year, distance (light-years), equilibrium temperature (K), radius (Earth radii).
// None has a measured atmosphere here: each gets the same ASSUMED one as the nearby worlds, by size.
import rows from './planets.json';
import { worldFromMix } from './design.js';
import { SCENARIO } from './nearby.js';

export const kindOf = (r) => (r < 1.6 ? 'rocky' : r < 3 ? 'mini' : 'giant');
export const KIND_LABEL = { rocky: 'Rocky', mini: 'Mini-Neptune', giant: 'Giant' };
export const CATALOG = rows.map(([name, host, year, ly, T, r]) => ({ name, host, year, ly, T, r, kind: kindOf(r), q: (name + ' ' + host).toLowerCase() }));

export function catalogWorld(c) {
  const s = SCENARIO[c.kind];
  return worldFromMix(
    { id: 'cat', name: c.name.toUpperCase(), host: c.host, ly: c.ly, nearby: true, kind: c.kind, scenario: s.label, radius: c.r, year: c.year },
    { M: s.M, g: s.g, T: c.T, v: s.v, giant: s.giant }
  );
}
