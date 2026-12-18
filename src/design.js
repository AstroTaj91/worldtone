// Design-your-own-world: gas + temperature + pressure  ->  a world the audio engine can play.
// Speed of sound in an ideal gas: c = sqrt(gamma * R * T / M). Everything else is a simple,
// tuned-by-ear model that reproduces our hand-made worlds (Mars is thin and muffled, Venus is dense and heavy).
export const GASES = [
  { id: 'air', label: 'Air', g: 1.40, M: 28.97 },
  { id: 'co2', label: 'CO₂', g: 1.29, M: 44.01 },
  { id: 'n2',  label: 'N₂',  g: 1.40, M: 28.01 },
  { id: 'ch4', label: 'CH₄', g: 1.31, M: 16.04 },
  { id: 'h2',  label: 'H₂',  g: 1.41, M: 2.016 },
  { id: 'he',  label: 'He',  g: 1.67, M: 4.003 },
  { id: 'sf6', label: 'SF₆', g: 1.10, M: 146.06 }
];
const R = 8.314;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const T_MIN = 60, T_MAX = 800, V_MIN = -2, V_MAX = 2; // V = log10(pressure in bar)

export function speedOf(gasId, T) {
  const gas = GASES.find((x) => x.id === gasId) || GASES[0];
  return Math.sqrt((gas.g * R * T) / (gas.M / 1000));
}

function hsl(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  return [f(0), f(8), f(4)].map((v) => Math.round(v * 255));
}
const hex = (rgb) => '#' + rgb.map((v) => v.toString(16).padStart(2, '0')).join('');

// cold worlds are violet and blue, warm ones gold and red
const HUES = [[60, 268], [150, 225], [288, 200], [450, 48], [700, 22], [800, 8]];
function hueFor(T) {
  for (let i = 1; i < HUES.length; i++) {
    if (T <= HUES[i][0]) {
      const [t0, h0] = HUES[i - 1], [t1, h1] = HUES[i];
      return h0 + ((T - t0) / (t1 - t0)) * (h1 - h0);
    }
  }
  return HUES[HUES.length - 1][1];
}

const A = ['KA', 'LU', 'VO', 'NY', 'SE', 'TH', 'MI', 'RA', 'ZE', 'XI', 'QU', 'DRO', 'EL', 'PA', 'OR', 'BA'];
const B = ['RIN', 'NOX', 'LIA', 'VEK', 'TOR', 'MUS', 'DEN', 'SAL', 'PHI', 'RYX', 'LON', 'ZUL', 'NEA', 'KAI', 'VUN', 'TIS'];
function nameFor(gas, T, v) {
  const s = `${gas}|${Math.round(T / 10)}|${Math.round(v * 10)}`;
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619) >>> 0; }
  return A[h % 16] + B[(h >>> 8) % 16];
}

export function worldFrom({ gas, T, v }) {
  T = clamp(Math.round(T), T_MIN, T_MAX);
  v = clamp(Math.round(v * 20) / 20, V_MIN, V_MAX);
  return build({ id: 'yours', name: nameFor(gas, T, v), custom: true, gas, T, v, cRaw: speedOf(gas, T), giant: gas === 'h2' || gas === 'he' });
}

// Any atmosphere from its mean molecular weight M (g/mol), gamma g, temperature T (K) and log10 pressure v.
export const speedOfMix = (M, g, T) => Math.sqrt((g * R * T) / (M / 1000));
export function worldFromMix(extra, { M, g, T, v, giant }) {
  return build({ ...extra, T, v, cRaw: speedOfMix(M, g, T), giant, gas: giant ? 'h2' : 'n2' });
}

function build({ cRaw, T, v, giant, gas, ...extra }) {
  const x = v;
  const c = clamp(cRaw, 85, 1360); // keeps the pitch shift within about two octaves either way
  const lp = x < 0 ? 20000 * Math.pow(10, 0.5 * x) : 20000 * Math.pow(10, -0.3 * x);
  const vol = x < 0 ? 0.8 + 0.2 * x : Math.min(1, 0.8 + 0.1 * x);
  const weight = clamp(x < 0 ? 35 + 11.4 * x : 35 + 30.6 * x, 4, 99);
  const echo = clamp(x < 0 ? 30 + 8.2 * x : 30 + 25.5 * x, 5, 100);
  const wet = clamp(-0.041 + echo * 0.00676, 0.03, 0.7);
  const decay = clamp(0.5 + ((echo - 12) / 68) * 2.5, 0.4, 6.5);
  const bright = clamp(0.3 + (0.3 * Math.log10(Math.max(lp, 1800) / 1800)) / 1.046, 0.25, 0.8);
  const h = hueFor(T);
  return {
    ...extra, gas, T, v,
    c, cRaw, capped: Math.abs(cRaw - c) > 0.5,
    a: hex(hsl(h, 85, 80)), b: hex(hsl(h, 72, 40)), g: hsl(h, 90, 62).join(','),
    weight, echo, lp, vol, wet, decay, bright,
    bands: giant ? 0.85 : 0.2
  };
}

export const DEFAULT_DESIGN = { gas: 'he', T: 150, v: -0.3 };

export const pressureOf = (v) => Math.pow(10, v);
export function pressureLabel(v) {
  const p = pressureOf(v);
  return (p < 0.1 ? p.toFixed(3) : p < 10 ? p.toFixed(2) : p.toFixed(0)) + ' bar';
}

// shareable link: #w=he.150.-0.30
export const encodeDesign = (w) => `#w=${w.gas}.${w.T}.${w.v.toFixed(2)}`;
export function decodeDesign(hash) {
  const m = /^#w=([a-z0-9]+)\.(\d{2,3})\.(-?\d+(?:\.\d+)?)$/.exec(hash || '');
  if (!m || !GASES.some((g) => g.id === m[1])) return null;
  const T = Number(m[2]), v = Number(m[3]);
  if (!(T >= T_MIN && T <= T_MAX && v >= V_MIN && v <= V_MAX)) return null;
  return { gas: m[1], T, v };
}
