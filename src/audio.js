import * as Tone from 'tone';
import { pitchOf } from './worlds.js';

/* ---------- procedural sample tracks (no copyright, no downloads) ---------- */
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

export async function makeSample(kind) {
  const sr = 44100;
  const dur = kind === 'groove' ? 12 : 16;
  const oc = new OfflineAudioContext(2, sr * dur, sr);
  const out = oc.createGain();
  out.gain.value = 0.55;
  const comp = oc.createDynamicsCompressor();
  out.connect(comp).connect(oc.destination);
  out.gain.setValueAtTime(0, 0);
  out.gain.linearRampToValueAtTime(0.55, 0.04);
  out.gain.setValueAtTime(0.55, dur - 0.08);
  out.gain.linearRampToValueAtTime(0, dur);

  const pan = (node, p) => {
    const sp = oc.createStereoPanner();
    sp.pan.value = p;
    node.connect(sp).connect(out);
  };
  const noiseBuf = oc.createBuffer(1, sr * 1, sr);
  const nd = noiseBuf.getChannelData(0);
  for (let i = 0; i < nd.length; i++) nd[i] = Math.random() * 2 - 1;

  if (kind === 'pad') {
    const chords = [[57, 60, 64, 67, 71], [53, 57, 60, 64, 67], [60, 64, 67, 71, 74], [55, 59, 62, 66, 69]];
    chords.forEach((ch, ci) => {
      const t0 = ci * 4;
      ch.forEach((m, ni) => {
        [-7, 7].forEach((det, di) => {
          const o = oc.createOscillator();
          o.type = 'sawtooth';
          o.frequency.value = mtof(m);
          o.detune.value = det;
          const f = oc.createBiquadFilter();
          f.type = 'lowpass';
          f.frequency.setValueAtTime(500, t0);
          f.frequency.linearRampToValueAtTime(1400, t0 + 2.2);
          f.frequency.linearRampToValueAtTime(600, t0 + 4.2);
          const g = oc.createGain();
          g.gain.setValueAtTime(0, t0);
          g.gain.linearRampToValueAtTime(0.07, t0 + 1.2);
          g.gain.setValueAtTime(0.07, t0 + 2.6);
          g.gain.linearRampToValueAtTime(0, t0 + 4.6);
          o.connect(f).connect(g);
          pan(g, (ni / 4 - 0.5) * 0.9 * (di ? 1 : -1));
          o.start(t0);
          o.stop(t0 + 4.7);
        });
      });
      const sub = oc.createOscillator();
      sub.frequency.value = mtof(ch[0] - 12);
      const sg = oc.createGain();
      sg.gain.setValueAtTime(0, t0);
      sg.gain.linearRampToValueAtTime(0.16, t0 + 0.9);
      sg.gain.linearRampToValueAtTime(0, t0 + 4.4);
      sub.connect(sg).connect(out);
      sub.start(t0);
      sub.stop(t0 + 4.5);
    });
  }

  if (kind === 'piano') {
    const prog = [[57, 60, 64, 67], [53, 57, 60, 64], [48, 52, 55, 59], [55, 59, 62, 65]];
    const step = 0.5;
    const pattern = [0, 1, 2, 3, 2, 1, 3, 2];
    for (let bar = 0; bar < 4; bar++) {
      for (let i = 0; i < 8; i++) {
        const t = bar * 4 + i * step;
        const m = prog[bar][pattern[i]] + 12;
        const note = (mm, vol, d) => {
          const o = oc.createOscillator();
          o.type = 'triangle';
          o.frequency.value = mtof(mm);
          const o2 = oc.createOscillator();
          o2.type = 'sine';
          o2.frequency.value = mtof(mm) * 2;
          const g = oc.createGain();
          g.gain.setValueAtTime(0, t);
          g.gain.linearRampToValueAtTime(vol, t + 0.008);
          g.gain.exponentialRampToValueAtTime(0.0008, t + d);
          const g2 = oc.createGain();
          g2.gain.value = 0.28;
          o.connect(g);
          o2.connect(g2).connect(g);
          pan(g, (pattern[i] - 1.5) * 0.18);
          o.start(t);
          o2.start(t);
          o.stop(t + d + 0.1);
          o2.stop(t + d + 0.1);
        };
        note(m, 0.3, 1.6);
        if (i === 0) note(prog[bar][0] - 12, 0.34, 3.2);
      }
    }
  }

  if (kind === 'groove') {
    const beat = 0.5; // 120 bpm
    const bassNotes = [33, 33, 36, 33, 38, 36, 33, 31];
    for (let b = 0; b < 24; b++) {
      const t = b * beat;
      if (b % 2 === 0) {
        const k = oc.createOscillator();
        const kg = oc.createGain();
        k.frequency.setValueAtTime(150, t);
        k.frequency.exponentialRampToValueAtTime(42, t + 0.12);
        kg.gain.setValueAtTime(0.95, t);
        kg.gain.exponentialRampToValueAtTime(0.001, t + 0.34);
        k.connect(kg).connect(out);
        k.start(t);
        k.stop(t + 0.4);
      }
      if (b % 2 === 1) {
        const s = oc.createBufferSource();
        s.buffer = noiseBuf;
        const f = oc.createBiquadFilter();
        f.type = 'bandpass';
        f.frequency.value = 1800;
        f.Q.value = 0.7;
        const g = oc.createGain();
        g.gain.setValueAtTime(0.5, t);
        g.gain.exponentialRampToValueAtTime(0.001, t + 0.2);
        s.connect(f).connect(g);
        pan(g, 0.1);
        s.start(t);
        s.stop(t + 0.25);
      }
      for (let h = 0; h < 2; h++) {
        const th = t + h * beat * 0.5;
        const s = oc.createBufferSource();
        s.buffer = noiseBuf;
        const f = oc.createBiquadFilter();
        f.type = 'highpass';
        f.frequency.value = 7500;
        const g = oc.createGain();
        g.gain.setValueAtTime(h ? 0.12 : 0.2, th);
        g.gain.exponentialRampToValueAtTime(0.001, th + 0.06);
        s.connect(f).connect(g);
        pan(g, -0.25);
        s.start(th);
        s.stop(th + 0.08);
      }
      const bn = bassNotes[b % 8];
      const o = oc.createOscillator();
      o.type = 'sawtooth';
      o.frequency.value = mtof(bn + 12);
      const f = oc.createBiquadFilter();
      f.type = 'lowpass';
      f.frequency.setValueAtTime(900, t);
      f.frequency.exponentialRampToValueAtTime(220, t + beat * 0.9);
      const g = oc.createGain();
      g.gain.setValueAtTime(0.22, t);
      g.gain.linearRampToValueAtTime(0, t + beat * 0.95);
      o.connect(f).connect(g).connect(out);
      o.start(t);
      o.stop(t + beat);
      if (b % 4 === 0) {
        // stab chord
        [57, 60, 64].forEach((m) => {
          const so = oc.createOscillator();
          so.type = 'square';
          so.frequency.value = mtof(m + 12);
          const sg = oc.createGain();
          sg.gain.setValueAtTime(0.045, t + beat);
          sg.gain.exponentialRampToValueAtTime(0.001, t + beat + 0.28);
          so.connect(sg);
          pan(sg, 0.3);
          so.start(t + beat);
          so.stop(t + beat + 0.32);
        });
      }
    }
  }
  return oc.startRendering();
}

/* ---------- impulse responses: the "echo" of a world ---------- */
function makeIR(ctx, decay, bright) {
  const sr = ctx.sampleRate;
  const len = Math.floor(sr * Math.min(7.5, decay * 1.15));
  const buf = ctx.createBuffer(2, len, sr);
  for (let ch = 0; ch < 2; ch++) {
    const d = buf.getChannelData(ch);
    let lp = 0;
    const k = 0.08 + bright * 0.85; // one-pole low-pass, darker worlds ring darker
    for (let i = 0; i < len; i++) {
      const t = i / sr;
      const n = Math.random() * 2 - 1;
      lp += (n - lp) * k;
      d[i] = lp * Math.exp((-6.9 * t) / decay) * (1 - Math.exp(-t * 90));
    }
  }
  return buf;
}

/* ---------- the engine ---------- */
export class Engine {
  constructor() {
    this.ready = false;
    this.soft = false;
    this.world = null;
    this.pitchCur = 0;
    this.pitchTarget = 0;
    this.active = 0;
    this.irCache = new Map();
    this.hasBuffer = false;
  }

  async init() {
    if (this.ready) return;
    await Tone.start();
    this.player = new Tone.Player({ loop: true });
    this.pitch = new Tone.PitchShift({ pitch: 0, windowSize: 0.09, delayTime: 0, feedback: 0 });
    this.lp = new Tone.Filter({ frequency: 20000, type: 'lowpass', rolloff: -12 });
    this.vol = new Tone.Gain(0.8);
    this.dry = new Tone.Gain(1);
    this.wet = new Tone.Gain(0.1);
    this.convs = [new Tone.Convolver(), new Tone.Convolver()];
    this.cg = [new Tone.Gain(1), new Tone.Gain(0)];
    this.master = new Tone.Gain(1);
    this.analyser = new Tone.Analyser({ type: 'fft', size: 256, smoothing: 0.82 });

    this.src = new Tone.Gain(1); // everything that should be pitch-shifted joins here: song, voice, mic
    this.voice = new Tone.Player({ loop: false });
    this.player.connect(this.src);
    this.voice.connect(this.src);
    this.src.chain(this.pitch, this.lp, this.vol);
    // notes are pure tones: they get the world's pitch by maths (no shifter), then its muffling and echo
    this.synth = new Tone.PolySynth({
      voice: Tone.FMSynth, maxPolyphony: 10, volume: -8,
      options: {
        harmonicity: 3.01, modulationIndex: 9,
        envelope: { attack: 0.004, decay: 1.1, sustain: 0, release: 1.6 },
        modulation: { type: 'sine' },
        modulationEnvelope: { attack: 0.002, decay: 0.5, sustain: 0, release: 0.8 }
      }
    });
    this.synth.connect(this.lp);
    this.vol.connect(this.dry);
    this.vol.connect(this.wet);
    this.dry.connect(this.master);
    this.wet.fan(this.convs[0], this.convs[1]);
    this.convs.forEach((c, i) => c.connect(this.cg[i]));
    this.cg.forEach((g) => g.connect(this.master));
    this.master.connect(this.analyser);
    this.master.toDestination();
    this.convs.forEach((c, i) => (c.buffer = new Tone.ToneAudioBuffer(this._ir(0.5 + i * 0.01, 0.5))));
    this.ready = true;
  }

  _ir(decay, bright) {
    decay = Math.round(decay * 4) / 4; // coarse steps so sliders reuse cached responses
    bright = Math.round(bright * 20) / 20;
    const key = decay.toFixed(2) + '|' + bright.toFixed(2);
    if (!this.irCache.has(key)) {
      if (this.irCache.size >= 20) this.irCache.delete(this.irCache.keys().next().value);
      this.irCache.set(key, makeIR(Tone.getContext().rawContext, decay, bright));
    }
    return this.irCache.get(key);
  }

  setBuffer(audioBuffer) {
    const wasPlaying = this.player.state === 'started';
    if (wasPlaying) this.player.stop();
    this.player.buffer = new Tone.ToneAudioBuffer(audioBuffer);
    this.hasBuffer = true;
    this.duration = audioBuffer.duration;
    if (wasPlaying) this.player.start();
  }

  async decode(arrayBuffer) {
    return Tone.getContext().rawContext.decodeAudioData(arrayBuffer);
  }

  setWorld(w, fast = false) {
    this.world = w;
    this._applyWorld(fast);
  }

  setSoft(on) {
    this.soft = on;
    if (this.world) this._applyWorld(false);
  }

  _applyWorld(fast) {
    const w = this.world;
    const t = fast ? 0.02 : 0.5;
    // Tone's granular shifter lands about 5% short on downward shifts and a hair long going up,
    // measured with a 440 Hz test tone, so nudge the target to land on the true value.
    const st = pitchOf(w) * (this.soft ? 0.6 : 1);
    this.pitchTarget = st < 0 ? st * 1.055 : st * 0.985;
    if (fast) this.pitchCur = this.pitchTarget;
    this.lp.frequency.rampTo(w.lp, t);
    this.vol.gain.rampTo(w.vol, t);
    this.wet.gain.rampTo(w.wet, t);
    this.dry.gain.rampTo(1 - w.wet * 0.45, t);
    const next = 1 - this.active;
    this.convs[next].buffer = new Tone.ToneAudioBuffer(this._ir(w.decay, w.bright));
    this.cg[next].gain.rampTo(1, t);
    this.cg[this.active].gain.rampTo(0, t);
    this.active = next;
  }

  // true semitone shift of the current world (what a listener there would hear)
  get st() {
    return this.world ? pitchOf(this.world) * (this.soft ? 0.6 : 1) : 0;
  }

  // play a note as it would sound on this world; f is the Earth frequency in Hz
  note(f, dur = 0.8, vel = 0.7) {
    if (!this.ready) return;
    const hz = Math.max(40, Math.min(9000, f * Math.pow(2, this.st / 12)));
    this.synth.triggerAttackRelease(hz, dur, undefined, vel);
  }

  // one-shot voice clip (a recording of the person) through the world's chain
  playVoice(audioBuffer) {
    if (!this.ready) return;
    if (this.voice.state === 'started') this.voice.stop();
    this.voice.buffer = new Tone.ToneAudioBuffer(audioBuffer);
    this.voice.start();
    this.voiceDur = audioBuffer.duration;
  }

  async micOn() {
    if (this.mic) return;
    const stream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }
    });
    const raw = Tone.getContext().rawContext;
    const node = raw.createMediaStreamSource(stream);
    const g = new Tone.Gain(1.4);
    const lim = new Tone.Limiter(-6); // a loud shout or a cough must not spike the pitch shifter
    Tone.connect(node, g);
    g.chain(lim, this.src);
    this.mic = { stream, node, g, lim };
  }

  micOff() {
    if (!this.mic) return;
    try { this.mic.node.disconnect(); } catch {}
    this.mic.g.dispose();
    this.mic.lim.dispose();
    this.mic.stream.getTracks().forEach((t) => t.stop());
    this.mic = null;
  }

  // record the person for up to maxS seconds; returns {stop(): Promise<AudioBuffer>}
  async record(maxS = 8) {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    const rec = new MediaRecorder(stream);
    const chunks = [];
    rec.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    const done = new Promise((res) => (rec.onstop = res));
    rec.start();
    const timer = setTimeout(() => rec.state === 'recording' && rec.stop(), maxS * 1000);
    return {
      stop: async () => {
        clearTimeout(timer);
        if (rec.state === 'recording') rec.stop();
        await done;
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, { type: rec.mimeType });
        return this.decode(await blob.arrayBuffer());
      },
      done: done.then(() => 0)
    };
  }

  // call every frame: glides the pitch so world swaps slide instead of jump
  tick(dt) {
    if (!this.ready) return;
    const k = 1 - Math.exp(-dt * 7);
    this.pitchCur += (this.pitchTarget - this.pitchCur) * k;
    if (Math.abs(this.pitchTarget - this.pitchCur) < 0.01) this.pitchCur = this.pitchTarget;
    if (Math.abs(this.pitch.pitch - this.pitchCur) > 0.005) this.pitch.pitch = this.pitchCur;
  }

  play() {
    if (!this.hasBuffer) return;
    if (this.player.state !== 'started') this.player.start();
    this.playing = true;
  }

  pause() {
    if (this.player.state === 'started') this.player.stop();
    this.playing = false;
  }

  // 0..1 spectrum bars and a loudness number
  spectrum(n) {
    const db = this.analyser.getValue();
    const bars = new Array(n);
    let sum = 0;
    for (let i = 0; i < n; i++) {
      const idx = Math.floor(1 + Math.pow(i / n, 1.7) * 120);
      const v = Math.max(0, Math.min(1, (db[idx] + 92) / 62));
      bars[i] = Number.isFinite(v) ? v : 0;
      sum += bars[i] * (1 - i / n * 0.5);
    }
    return { bars, level: Math.min(1, (sum / n) * 1.5) };
  }
}
