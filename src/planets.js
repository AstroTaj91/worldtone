// Every confirmed planet with a known size and temperature (NASA Exoplanet Archive, pscomppars, 2026-12-18).
// Row: name, host, discovery year, distance (light-years), equilibrium temperature (K), radius (Earth radii).
// None has a measured atmosphere here: each gets the same ASSUMED one as the nearby worlds, by size.
import rows from './planets.json';
import mrows from './measured.json';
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

// Measured worlds: gas mix measured high in the atmosphere by JWST or 8-metre telescopes
// (ExoComp library, Lothringer et al. 2025, MIT licence; published or in-press results only).
// Row: name, host, year, ly, T (K), radius, [M/H] (log10 x solar), C/O, mean molecular weight (g/mol), c, c low, c high (m/s), references.
export const MEASURED = mrows.map(([name, host, year, ly, T, r, mh, co, mu, c, clo, chi, refs]) => ({ name, host, year, ly, T, r, mh, co, mu, c, clo, chi, refs, kind: kindOf(r), measured: true, q: (name + ' ' + host).toLowerCase() }));
const byName = new Map(MEASURED.map((m) => [m.name, m]));
CATALOG.forEach((c) => { if (byName.has(c.name)) c.m = byName.get(c.name); });
// Relative pitch: every measured world is slowed by the same factor so the fastest one lands on the
// playback cap (1,360 m/s). The intervals between measured worlds stay true; the whole set is shifted down.
const CAP = 1360;
export const MEASURED_SHIFT = CAP / Math.max(...MEASURED.map((m) => m.c));
export const MEASURED_SHIFT_OCT = Math.log2(1 / MEASURED_SHIFT);
export function measuredWorld(m) {
  return worldFromMix(
    { id: 'cat', name: m.name.toUpperCase(), host: m.host, ly: m.ly, nearby: true, measured: true, relative: true, cTrue: m.c, kind: m.kind, mh: m.mh, co: m.co, mu: m.mu, refs: m.refs, scenario: 'measured', radius: m.r, year: m.year },
    { M: m.mu / MEASURED_SHIFT ** 2, g: 1.4, T: m.T, v: 0.4, giant: true }
  );
}
export const solarX = (mh) => { const x = 10 ** mh; return x >= 10 ? Math.round(x) : x >= 1 ? x.toFixed(1).replace(/\.0$/, '') : x.toFixed(2); };
