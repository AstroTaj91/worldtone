// Take it with you: render a sound as it would be heard on a world into an audio file (MP3, or WAV if MP3 fails).
import * as Tone from 'tone';
import { Engine } from './audio.js';
import { Mp3Encoder } from '@breezystack/lamejs';

// buffer: a decoded AudioBuffer. kind: 'song' (loops from the start) or 'voice' (one shot plus the world's echo tail).
export async function renderWorld({ buffer, world, soft, kind, seconds }) {
  const sr = 44100;
  const out = await Tone.Offline(async () => {
    const e = new Engine();
    await e.init();
    e.soft = !!soft;
    e.setBuffer(buffer);
    e.setWorld(world, true);
    e.tick(1); // lands the pitch shifter on its target at once
    if (kind === 'voice') e.playVoice(buffer);
    else e.play();
  }, seconds, 2, sr);
  const ab = out.get();
  const ch = [ab.getChannelData(0), ab.numberOfChannels > 1 ? ab.getChannelData(1) : ab.getChannelData(0)].map((d) => Float32Array.from(d));
  // fade the end, then bring the peak up to about -1 dB so quiet worlds like Mars are still loud enough for a ringtone
  const fade = Math.min(ch[0].length, Math.floor(sr * 0.5));
  let peak = 0;
  ch.forEach((d) => {
    for (let i = 0; i < fade; i++) d[d.length - 1 - i] *= i / fade;
    for (let i = 0; i < d.length; i++) peak = Math.max(peak, Math.abs(d[i]));
  });
  if (peak < 1e-4) throw new Error('silent');
  const gain = 0.89 / peak;
  ch.forEach((d) => { for (let i = 0; i < d.length; i++) d[i] *= gain; });
  try { return { blob: mp3(ch, sr), ext: 'mp3' }; } catch (e) { console.warn('mp3 failed, using wav', e); return { blob: wav(ch, sr), ext: 'wav' }; }
}

const i16 = (f) => { const o = new Int16Array(f.length); for (let i = 0; i < f.length; i++) o[i] = Math.max(-1, Math.min(1, f[i])) * 32767; return o; };

function mp3([l, r], sr) {
  const enc = new Mp3Encoder(2, sr, 160);
  const L = i16(l), R = i16(r), parts = [];
  for (let i = 0; i < L.length; i += 1152) {
    const b = enc.encodeBuffer(L.subarray(i, i + 1152), R.subarray(i, i + 1152));
    if (b.length) parts.push(new Uint8Array(b));
  }
  const end = enc.flush();
  if (end.length) parts.push(new Uint8Array(end));
  return new Blob(parts, { type: 'audio/mpeg' });
}

function wav([l, r], sr) {
  const n = l.length, buf = new ArrayBuffer(44 + n * 4), v = new DataView(buf);
  const s = (o, t) => [...t].forEach((c, i) => v.setUint8(o + i, c.charCodeAt(0)));
  s(0, 'RIFF'); v.setUint32(4, 36 + n * 4, true); s(8, 'WAVE'); s(12, 'fmt ');
  v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 2, true);
  v.setUint32(24, sr, true); v.setUint32(28, sr * 4, true); v.setUint16(32, 4, true); v.setUint16(34, 16, true);
  s(36, 'data'); v.setUint32(40, n * 4, true);
  const L = i16(l), R = i16(r);
  for (let i = 0; i < n; i++) { v.setInt16(44 + i * 4, L[i], true); v.setInt16(46 + i * 4, R[i], true); }
  return new Blob([buf], { type: 'audio/wav' });
}
