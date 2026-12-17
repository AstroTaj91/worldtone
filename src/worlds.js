// One list drives everything: the sound, the planet colours and the meters.
// c = speed of sound near the surface (m/s). Sarin and Vong are invented worlds.
export const SPEED_EARTH = 340;

export const WORLDS = [
  { id: 'earth',   name: 'EARTH',   c: 340, a: '#8ad8ff', b: '#1d6fd1', g: '80,170,255',  weight: 35, echo: 30,  lp: 20000, vol: 0.80, wet: 0.12, decay: 1.2, bright: 0.60, bands: 0.15 },
  { id: 'mars',    name: 'MARS',    c: 240, a: '#ffb08a', b: '#c2401f', g: '255,110,60',  weight: 10, echo: 12,  lp: 1800,  vol: 0.35, wet: 0.04, decay: 0.5, bright: 0.30, bands: 0.10 },
  { id: 'titan',   name: 'TITAN',   c: 195, a: '#ffd98a', b: '#b8761c', g: '255,180,60',  weight: 55, echo: 75,  lp: 14000, vol: 0.90, wet: 0.45, decay: 3.5, bright: 0.45, bands: 0.20 },
  { id: 'venus',   name: 'VENUS',   c: 410, a: '#fff1b8', b: '#d89a2b', g: '255,210,100', weight: 95, echo: 80,  lp: 5000,  vol: 1.00, wet: 0.50, decay: 3.0, bright: 0.30, bands: 0.25 },
  { id: 'jupiter', name: 'JUPITER', c: 900, a: '#f1d3b0', b: '#a8643a', g: '230,160,110', weight: 22, echo: 50,  lp: 12000, vol: 0.70, wet: 0.35, decay: 2.5, bright: 0.55, bands: 0.85 },
  { id: 'sarin',   name: 'SARIN',   c: 130, a: '#e3b8ff', b: '#6d2bd1', g: '170,100,255', weight: 85, echo: 70,  lp: 3500,  vol: 1.00, wet: 0.40, decay: 4.5, bright: 0.20, bands: 0.30 },
  { id: 'vong',    name: 'VỌNG',    c: 590, a: '#b9ffe9', b: '#0f9d7a', g: '80,240,190',  weight: 42, echo: 100, lp: 16000, vol: 0.85, wet: 0.70, decay: 6.5, bright: 0.75, bands: 0.20 }
];

// Semitones shift: how much faster or slower sound travels than on Earth.
export const pitchOf = (w) => 12 * Math.log2(w.c / SPEED_EARTH);

export function pitchLabel(w) {
  const s = pitchOf(w);
  if (Math.abs(s) < 0.05) return { chip: '0 st', val: '0', w: 50 };
  const sign = s > 0 ? '+' : '−';
  return {
    chip: (s > 0 ? '↑ ' : '↓ ') + Math.abs(s).toFixed(1) + ' st',
    val: sign + Math.abs(s).toFixed(1),
    w: Math.max(6, Math.min(94, 50 + s * 2.4))
  };
}

export const orbBackground = (w) =>
  (w.bands > 0.5 ? 'repeating-linear-gradient(8deg,rgba(110,55,30,.38) 0 7%,rgba(255,230,200,0) 7% 14%),' : '') +
  `radial-gradient(circle at 34% 28%,${w.a} 0%,${w.b} 52%,#05070a 100%)`;
