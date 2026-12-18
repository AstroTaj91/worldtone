// Record the planet and its sound as a short vertical clip, then save or share it.
import * as Tone from 'tone';
import { orbBackground } from './worlds.js';

const W = 720, H = 1280;

const MIMES = [
  'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
  'video/mp4;codecs=avc1,mp4a.40.2',
  'video/webm;codecs=vp9,opus',
  'video/webm;codecs=vp8,opus',
  'video/webm'
];
export const pickMime = () => (typeof MediaRecorder === 'undefined' ? '' : MIMES.find((m) => MediaRecorder.isTypeSupported(m)) || '');

function spaced(ctx, text, cx, y, gap) {
  const chars = [...text];
  const widths = chars.map((c) => ctx.measureText(c).width);
  const total = widths.reduce((a, b) => a + b, 0) + gap * (chars.length - 1);
  let x = cx - total / 2;
  ctx.textAlign = 'left';
  chars.forEach((c, i) => { ctx.fillText(c, x, y); x += widths[i] + gap; });
}

// engine: audio engine, view: scene, info(): {name, line, st, a, b, g}
export async function recordClip({ engine, view, info, seconds = 10, onTick, signal }) {
  if (typeof MediaRecorder === 'undefined') throw new Error('norecorder');
  const mime = pickMime();
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');

  const dest = Tone.getContext().createMediaStreamDestination();
  Tone.connect(engine.master, dest);

  const stream = cv.captureStream(30);
  dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t));
  const rec = new MediaRecorder(stream, mime ? { mimeType: mime, videoBitsPerSecond: 3_500_000 } : undefined);
  const chunks = [];
  rec.ondataavailable = (e) => e.data && e.data.size && chunks.push(e.data);
  const stopped = new Promise((res) => (rec.onstop = res));

  const t0 = performance.now();
  let flatRaf = 0;
  const draw = (gl) => {
    const i = info();
    const el = (performance.now() - t0) / 1000;
    // sky
    const bg = ctx.createRadialGradient(W / 2, 470, 40, W / 2, 470, 900);
    bg.addColorStop(0, '#0d131b'); bg.addColorStop(1, '#05070a');
    ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
    // glow
    const gl2 = ctx.createRadialGradient(W / 2, 470, 20, W / 2, 470, 460);
    gl2.addColorStop(0, `rgba(${i.g},0.38)`); gl2.addColorStop(0.45, `rgba(${i.g},0.12)`); gl2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = gl2; ctx.fillRect(0, 0, W, H);
    // planet
    if (gl && gl.width) {
      const p = view.planetRect();
      const half = p.r * 2.15;
      ctx.drawImage(gl, (p.cx - half) * p.dpr, (p.cy - half) * p.dpr, half * 2 * p.dpr, half * 2 * p.dpr, W / 2 - 330, 470 - 330, 660, 660);
    } else {
      const g = ctx.createRadialGradient(W / 2 - 70, 400, 20, W / 2, 470, 230);
      g.addColorStop(0, i.a); g.addColorStop(0.55, i.b); g.addColorStop(1, '#05070a');
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(W / 2, 470, 230, 0, Math.PI * 2); ctx.fill();
    }
    // words
    ctx.fillStyle = '#eef3f8';
    ctx.font = '700 64px ui-rounded, "SF Pro Rounded", Inter, system-ui, sans-serif';
    spaced(ctx, i.name, W / 2, 900, 16);
    ctx.font = '500 30px ui-rounded, Inter, system-ui, sans-serif';
    ctx.fillStyle = `rgb(${i.g})`;
    ctx.textAlign = 'center';
    ctx.fillText(i.shift, W / 2, 956);
    ctx.fillStyle = '#8a97a6';
    ctx.font = '400 26px ui-rounded, Inter, system-ui, sans-serif';
    ctx.fillText(i.line, W / 2, 1004);
    if (i.host) { ctx.fillStyle = `rgb(${i.g})`; ctx.font = '500 24px ui-rounded, Inter, system-ui, sans-serif'; ctx.fillText(i.host, W / 2, 1044); }
    // bars
    const { bars } = engine.spectrum(24);
    const bw = 14, gap = 10, total = 24 * bw + 23 * gap;
    for (let k = 0; k < 24; k++) {
      const h = 6 + bars[k] * 90;
      ctx.fillStyle = `rgba(${i.g},${0.45 + bars[k] * 0.55})`;
      const x = W / 2 - total / 2 + k * (bw + gap);
      ctx.beginPath(); ctx.roundRect(x, 1120 - h, bw, h, 7); ctx.fill();
    }
    ctx.textAlign = 'center';
    ctx.fillStyle = '#5d6975';
    ctx.font = '500 22px ui-rounded, Inter, system-ui, sans-serif';
    ctx.letterSpacing = '8px';
    ctx.fillText('WORLDTONE', W / 2, 1182);
    ctx.letterSpacing = '0px';
    if (i.credit) {
      ctx.fillStyle = '#6d7885';
      ctx.font = '400 20px ui-rounded, Inter, system-ui, sans-serif';
      let c = i.credit;
      while (c.length > 4 && ctx.measureText(c).width > W - 80) c = c.slice(0, -2);
      ctx.fillText(c === i.credit ? c : c.trimEnd() + '…', W / 2, 1222);
    }
    ctx.fillStyle = `rgba(${i.g},0.9)`;
    ctx.font = '600 24px ui-rounded, Inter, system-ui, sans-serif';
    ctx.fillText('worldtone.vercel.app', W / 2, 1256);
    // progress line
    ctx.fillStyle = `rgba(${i.g},0.85)`;
    ctx.fillRect(0, H - 6, W * Math.min(1, el / seconds), 6);
    if (onTick) onTick(Math.max(0, seconds - el));
  };

  if (view.onFrame) view.onFrame(draw);
  else { const loop = () => { draw(null); flatRaf = requestAnimationFrame(loop); }; loop(); }

  rec.start(250);
  let cancelled = false;
  const finishAt = setTimeout(() => rec.state === 'recording' && rec.stop(), seconds * 1000);
  if (signal) signal.addEventListener('abort', () => { cancelled = true; clearTimeout(finishAt); rec.state === 'recording' && rec.stop(); });
  await stopped;
  clearTimeout(finishAt);
  if (view.onFrame) view.onFrame(null); else cancelAnimationFrame(flatRaf);
  try { engine.master.disconnect(dest); } catch {}
  stream.getTracks().forEach((t) => t.stop());
  if (cancelled) return null;
  const type = rec.mimeType || mime || 'video/webm';
  return { blob: new Blob(chunks, { type }), type, ext: type.includes('mp4') ? 'mp4' : 'webm' };
}

export async function shareFile(blob, name, text) {
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    await navigator.share({ files: [file], title: 'Worldtone', text });
    return 'shared';
  }
  return 'nofiles';
}

export function download(blob, name) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
