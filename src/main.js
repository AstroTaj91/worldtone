import './styles.css';
import { WORLDS, pitchLabel, orbBackground } from './worlds.js';
import { Engine, makeSample } from './audio.js';
import { createScene } from './scene.js';
import { GASES, T_MIN, T_MAX, V_MIN, V_MAX, DEFAULT_DESIGN, worldFrom, speedOf, pressureLabel, encodeDesign, decodeDesign } from './design.js';
import { NEARBY } from './nearby.js';
import { CATALOG, catalogWorld, KIND_LABEL, MEASURED, measuredWorld, solarX } from './planets.js';
import { RECORDINGS, RECORDINGS_NOTE, urlToBuffer } from './recordings.js';
import { TAGS, getKey, setKey, searchTracks, fetchAudio } from './catalog.js';
import * as Tone from 'tone';
import { recordClip, shareFile, download } from './share.js';
import { renderWorld } from './export.js';

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];
const app = $('#app');

const engine = new Engine();
// If WebGL is missing, keep everything else working and show a flat CSS planet instead.
function flatView() {
  const el = document.createElement('div');
  el.id = 'flat-planet';
  document.body.querySelector('#app').insertBefore(el, $('#glow'));
  let lvl = 0;
  const lay = { fy: 0.3, r: 0.8 };
  const apply = () => {
    el.style.top = lay.fy * 100 + '%';
    el.style.setProperty('--s', lay.r);
    el.style.transform = `translate(-50%,-50%) scale(${(lay.r * (1 + lvl * 0.06)).toFixed(3)})`;
  };
  return {
    start() {}, stop() {}, fit() {}, poke() {},
    setWorld(w) { el.style.background = orbBackground(w); },
    setLayout(fy, r) { lay.fy = fy; lay.r = r; apply(); },
    setLevel(l) { lvl = l; apply(); },
    debug() { return { flat: true }; }
  };
}
let view;
try {
  view = createScene($('#gl'));
} catch (e) {
  console.warn('WebGL unavailable, using flat planet', e);
  $('#gl').style.display = 'none';
  view = flatView();
}

// slot 7 is the world you design yourself
const CUSTOM = 7;
let design = { ...DEFAULT_DESIGN };
WORLDS.push(worldFrom(design));
// slots 8 and up: real planets around the nearest stars (see nearby.js)
NEARBY.forEach((w) => WORLDS.push(w));

const state = { screen: 'music', world: 0, title: '', loaded: false, playing: false, prev: 'music' };
const LIVE_SCREENS = ['voice', 'pad', 'design'];

let toastT = 0;
function toast(msg, ms = 2600) {
  const t = $('#toast');
  t.textContent = msg;
  t.classList.add('on');
  clearTimeout(toastT);
  toastT = setTimeout(() => t.classList.remove('on'), ms);
}

/* ---------- orbs ---------- */
function buildOrbs(host) {
  host.innerHTML = '';
  WORLDS.forEach((w, i) => {
    if (i > CUSTOM) return; // nearby worlds live in their own list
    const b = document.createElement('button');
    b.className = 'orb';
    b.type = 'button';
    b.setAttribute('aria-label', w.name);
    b.style.background = orbBackground(w);
    b.innerHTML = `<span>${w.name}</span>`;
    b.addEventListener('click', () => selectWorld(i));
    host.appendChild(b);
  });
}
['world', 'play', 'voice', 'pad'].forEach((n) => buildOrbs($('#orbs-' + n)));
function buildNearby() {
  const host = $('#nearby');
  const all = document.createElement('button');
  all.type = 'button';
  all.className = 'chip chrome';
  all.id = 'to-catalog';
  all.textContent = `Known exoplanets · ${CATALOG.length.toLocaleString()} ›`;
  all.addEventListener('click', () => { show('catalog'); renderCatalog(); });
  host.appendChild(all);
  NEARBY.forEach((w) => {
    const i = WORLDS.indexOf(w);
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'chip chrome near';
    b.dataset.i = i;
    b.style.setProperty('--g', w.g);
    b.innerHTML = `<i style="background:${orbBackground(w)}"></i><span><b>${w.name}</b><small>${w.host} · ${w.ly.toFixed(1)} ly</small></span>`;
    b.addEventListener('click', () => selectWorld(i));
    host.appendChild(b);
  });
}
buildNearby();
/* ---------- known exoplanets browser ---------- */
const cat = { q: '', sort: 'new', kind: '', shown: 60, pick: -1, tab: 'm' };
function renderCatalog(more) {
  if (!more) cat.shown = 60;
  let list = cat.tab === 'm' ? MEASURED : CATALOG;
  $('#c-kind').hidden = cat.tab === 'm';
  if (cat.kind && cat.tab !== 'm') list = list.filter((c) => c.kind === cat.kind);
  if (cat.q) list = list.filter((c) => c.q.includes(cat.q));
  list = [...list].sort(cat.sort === 'new' ? (a, b) => b.year - a.year || a.ly - b.ly : (a, b) => a.ly - b.ly);
  const host = $('#c-list');
  if (!more) host.scrollTop = 0;
  host.innerHTML = '';
  list.slice(0, cat.shown).forEach((c) => {
    const b = document.createElement('button');
    b.type = 'button';
    const mm = c.measured ? c : c.m;
    b.className = 'crow' + (mm ? ' meas' : '');
    const hue = Math.max(0, Math.min(1, (c.T - 80) / 900));
    b.innerHTML = `<i style="background:radial-gradient(circle at 35% 30%,hsl(${Math.round(220 - hue * 200)} 70% 75%),hsl(${Math.round(220 - hue * 200)} 60% 30%))"></i><span><b></b><small></small></span><em class="${mm ? 'gold' : ''}">${mm ? 'Measured' : KIND_LABEL[c.kind]}</em>`;
    b.querySelector('b').textContent = c.name;
    b.querySelector('small').textContent = `${c.host} · found ${c.year} · ${c.ly < 100 ? c.ly.toFixed(1) : Math.round(c.ly).toLocaleString()} ly` + (mm ? ` · ${solarX(mm.mh)}× solar metals` : '');
    b.addEventListener('click', () => pickCatalog(c));
    host.appendChild(b);
  });
  if (list.length > cat.shown) {
    const m = document.createElement('button');
    m.type = 'button';
    m.className = 'chip chrome cmore';
    m.textContent = 'Show more';
    m.addEventListener('click', () => { cat.shown += 120; renderCatalog(true); });
    host.appendChild(m);
  }
  $('#c-count').textContent = `${list.length.toLocaleString()} ${cat.tab === 'm' ? 'measured' : ''} worlds`.replace('  ', ' ');
}
function pickCatalog(c) {
  const mm = c.measured ? c : c.m;
  const w = mm ? measuredWorld(mm) : catalogWorld(c);
  if (cat.pick < 0) { cat.pick = WORLDS.length; WORLDS.push(w); } else WORLDS[cat.pick] = w;
  selectWorld(cat.pick);
  show('world');
}
let catT = 0;
$('#c-q').addEventListener('input', (e) => { clearTimeout(catT); catT = setTimeout(() => { cat.q = e.target.value.trim().toLowerCase(); renderCatalog(); }, 150); });
$('#c-sort').addEventListener('click', (e) => { const b = e.target.closest('[data-sort]'); if (!b) return; cat.sort = b.dataset.sort; $$('#c-sort .chip').forEach((x) => x.classList.toggle('on', x === b)); renderCatalog(); });
$('#c-kind').addEventListener('click', (e) => { const b = e.target.closest('[data-kind]'); if (!b) return; cat.kind = b.dataset.kind; $$('#c-kind .chip').forEach((x) => x.classList.toggle('on', x === b)); renderCatalog(); });
$('#c-back').addEventListener('click', () => show('world'));
$('#c-tab').addEventListener('click', (e) => { const b = e.target.closest('[data-tab]'); if (!b) return; cat.tab = b.dataset.tab; $$('#c-tab .chip').forEach((x) => x.classList.toggle('on', x === b)); renderCatalog(); });
$('#c-tab [data-tab=m]').textContent = `Measured · ${MEASURED.length}`;
$('#c-tab [data-tab=all]').textContent = `All known · ${CATALOG.length.toLocaleString()}`;
const ib = $('#infobox');
let ibFrom = null;
$$('[data-info]').forEach((b) => b.addEventListener('click', () => { ibFrom = b; ib.hidden = false; $('#ib-close').focus(); }));
const ibShut = () => { ib.hidden = true; ibFrom && ibFrom.focus(); };
$('#ib-close').addEventListener('click', ibShut);
ib.addEventListener('click', (e) => { if (e.target === ib) ibShut(); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && !ib.hidden) ibShut(); });

function refreshCustomOrb() {
  const w = WORLDS[CUSTOM];
  $$('.orbs').forEach((host) => {
    const o = host.children[CUSTOM];
    if (!o) return;
    o.style.background = orbBackground(w);
    o.setAttribute('aria-label', w.name);
    o.querySelector('span').textContent = w.name;
  });
}

/* ---------- bars ---------- */
const BARS = 24;
const barsEl = $('#bars');
for (let i = 0; i < BARS; i++) barsEl.appendChild(document.createElement('i'));
const barEls = [...barsEl.children];

/* ---------- rendering of the current world into the DOM ---------- */
function paintWorld() {
  const w = WORLDS[state.world];
  const p = pitchLabel(w);
  const soft = engine.soft ? 0.6 : 1;
  app.style.setProperty('--g', w.g);
  $('#w-name').textContent = w.name;
  $('#w-name').classList.toggle('sm', w.name.length > 11);
  $('#w-sub').textContent = w.nearby ? `orbits ${w.host} · ${w.ly.toFixed(1)} light-years away` : '';
  $('#w-note').textContent = !w.nearby ? '' : w.measured
    ? `Measured gas mix, upper atmosphere: ${solarX(w.mh)}× solar metals, C/O ${w.co}. Sound ${Math.round(w.cRaw).toLocaleString()} m/s${w.capped ? ', played capped at 2 octaves up' : ''}.`
    : `Assumed ${w.scenario.split(', ')[1].replace('assumed ', '')}, ${Math.round(w.T)} K. Modelled, not measured.`;
  $('#w-info').hidden = !w.nearby;
  $$('#nearby .near').forEach((b) => b.classList.toggle('on', Number(b.dataset.i) === state.world));
  $('#p-world').textContent = w.name;
  const st = (p.val === '0' ? '0' : p.val.replace(/[\d.]+/, (n) => (parseFloat(n) * soft).toFixed(1)));
  $('#m-pitch-v').textContent = st + ' st';
  $('#p-chip').textContent = (p.chip.startsWith('↑') ? '↑ ' : p.chip.startsWith('↓') ? '↓ ' : '') + (p.val === '0' ? 'Normal' : st.replace(/^[+−]/, '') + ' st');
  const pb = $('#m-pitch');
  const half = Math.max(-47, Math.min(47, parseFloat(st.replace('−', '-')) * 2.4));
  pb.style.left = (half >= 0 ? 50 : 50 + half) + '%';
  pb.style.width = Math.abs(half) + '%';
  $('#m-weight').style.width = w.weight + '%';
  $('#m-weight-v').textContent = w.weight < 25 ? 'Thin' : w.weight < 60 ? 'Normal' : w.weight < 85 ? 'Heavy' : 'Crushing';
  $('#m-echo').style.width = w.echo + '%';
  $('#m-echo-v').textContent = w.echo < 25 ? 'Dry' : w.echo < 60 ? 'Some' : w.echo < 85 ? 'Long' : 'Endless';
  $$('.orbs').forEach((host) => [...host.children].forEach((o, i) => o.classList.toggle('on', i === state.world)));
}

function layoutFor(screen) {
  switch (screen) {
    case 'music': return [0.27, 0.78];
    case 'shelf': return [0.17, 0.5];
    case 'catalog': return [0.15, 0.42];
    case 'design': return [0.2, 0.58];
    case 'voice': return [0.27, 0.78];
    case 'pad': return [0.4, 1.22];
    case 'world': return [0.36, 1.0];
    default: return [0.345, 1.0];
  }
}

function show(screen) {
  if (state.screen === 'voice' && screen !== 'voice') stopVoiceBits();
  state.prev = state.screen;
  state.screen = screen;
  app.dataset.screen = screen;
  $$('.screen').forEach((s) => s.classList.toggle('on', s.id === 's-' + screen));
  const [fy, r] = layoutFor(screen);
  view.setLayout(fy, r);
}

function selectWorld(i, quiet) {
  const n = WORLDS.length;
  state.world = ((i % n) + n) % n;
  const w = WORLDS[state.world];
  view.setWorld(w);
  paintWorld();
  if (engine.ready && !quiet) engine.setWorld(w);
  if (state.screen === 'voice' && lastVoice && !quiet) {
    clearTimeout(replayT);
    replayT = setTimeout(() => engine.playVoice(lastVoice), 450);
  }
}
let replayT = 0;
let lastVoice = null;

/* ---------- loading a song ---------- */
const say = (t) => { $('#load-msg').textContent = t; $('#shelf-msg').textContent = t; };
async function useBuffer(buf, title) {
  await engine.init();
  engine.setBuffer(buf);
  engine.setWorld(WORLDS[state.world], true);
  state.title = title;
  state.loaded = true;
  $('#p-track').textContent = title;
  say('');
  show('world');
  paintWorld();
}

async function loadFile(file) {
  if (!file) return;
  say('Reading…');
  try {
    await engine.init();
    const ab = await file.arrayBuffer();
    const buf = await engine.decode(ab);
    await useBuffer(buf, file.name.replace(/\.[^.]+$/, ''));
  } catch (e) {
    console.error(e);
    say("Couldn't read that file. Try an mp3, wav, m4a or ogg.");
  }
}

async function loadSample(kind) {
  say('Making a track…');
  try {
    await engine.init();
    const buf = await makeSample(kind);
    const title = { pad: 'Ambient pad', piano: 'Piano loop', groove: 'Drum groove' }[kind];
    await useBuffer(buf, title);
  } catch (e) {
    console.error(e);
    say('Something went wrong making that track.');
  }
}

$('#drop').addEventListener('click', () => $('#file').click());
$('#file').addEventListener('change', (e) => loadFile(e.target.files[0]));

// drag and drop anywhere on the page
let dragDepth = 0;
window.addEventListener('dragenter', (e) => {
  e.preventDefault();
  dragDepth++;
  app.classList.add('drag');
});
window.addEventListener('dragleave', () => {
  dragDepth = Math.max(0, dragDepth - 1);
  if (!dragDepth) app.classList.remove('drag');
});
window.addEventListener('dragover', (e) => e.preventDefault());
window.addEventListener('drop', (e) => {
  e.preventDefault();
  dragDepth = 0;
  app.classList.remove('drag');
  const f = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
  if (f) loadFile(f);
});


/* ================= shelf: samples, space recordings, free songs ================= */
let tab = 'samples';
const SAMPLES = [
  { k: 'pad', t: 'Ambient pad', s: 'Slow and glowing, made on the spot' },
  { k: 'piano', t: 'Piano loop', s: 'Soft keys, four chords' },
  { k: 'groove', t: 'Drum groove', s: 'Kick, snare and bass at 120 bpm' }
];
const listEl = $('#shelf-list');
function item(title, sub, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'item chrome';
  b.innerHTML = '<b></b><small></small>';
  b.firstChild.textContent = title;
  b.lastChild.textContent = sub;
  b.addEventListener('click', async () => {
    if (b.classList.contains('busy')) return;
    b.classList.add('busy');
    try { await onClick(); } finally { b.classList.remove('busy'); }
  });
  return b;
}
function openShelf(t) {
  tab = t;
  $$('#shelf-tabs [data-tab]').forEach((b) => b.classList.toggle('on', b.dataset.tab === t));
  $('#songs-ui').hidden = t !== 'songs';
  listEl.innerHTML = '';
  say('');
  if (t === 'samples') {
    SAMPLES.forEach((x) => listEl.appendChild(item(x.t, x.s, () => loadSample(x.k))));
  } else if (t === 'space') {
    RECORDINGS.forEach((r) =>
      listEl.appendChild(
        item(r.title, `${r.sub} · ${r.credit}`, async () => {
          say('Opening…');
          try {
            await engine.init();
            const buf = await engine.decode(await urlToBuffer(r.url));
            selectWorld(r.world, true);
            await useBuffer(buf, r.title + ' · ' + r.credit);
          } catch (e) {
            console.error(e);
            say("Couldn't open that clip.");
          }
        })
      )
    );
    const f = document.createElement('p');
    f.className = 'foot';
    f.textContent = RECORDINGS_NOTE;
    listEl.appendChild(f);
  } else {
    $('#key-row').hidden = !!getKey();
    if (!getKey()) {
      say('Free songs come from Jamendo. Paste a free client id to switch them on.');
    } else if (!listEl.children.length) {
      runSongSearch({ tag: 'ambient' });
    }
  }
  show('shelf');
}
const tagsEl = $('#tags');
let songTag = 'ambient';
TAGS.forEach((t) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'chip chrome';
  b.textContent = t;
  b.addEventListener('click', () => { songTag = t; $('#song-q').value = ''; runSongSearch({ tag: t }); });
  tagsEl.appendChild(b);
});
async function runSongSearch({ tag = '', q = '' }) {
  if (!getKey()) { say('Paste a free Jamendo client id first.'); return; }
  $$('#tags .chip').forEach((b) => b.classList.toggle('on', !q && b.textContent === tag));
  listEl.innerHTML = '';
  say('Looking…');
  try {
    const tracks = await searchTracks({ tag, q });
    say(tracks.length ? '' : 'Nothing found. Try another word.');
    tracks.forEach((t) =>
      listEl.appendChild(
        item(t.title, `${t.artist} · ${t.licence}`, async () => {
          say('Fetching the track…');
          try {
            await engine.init();
            const buf = await engine.decode(await fetchAudio(t.url));
            await useBuffer(buf, `${t.title} · ${t.artist} (${t.licence})`);
          } catch (e) {
            console.error(e);
            say("This browser can't fetch that track here. On the deployed site it goes through the built-in relay.");
          }
        })
      )
    );
    const f = document.createElement('p');
    f.className = 'foot';
    f.textContent = 'Music from Jamendo. Each track is Creative Commons: keep the artist credit. Non-commercial use.';
    if (tracks.length) listEl.appendChild(f);
  } catch (e) {
    console.error(e);
    say(e.message === 'nokey' ? 'Paste a free Jamendo client id first.' : "Couldn't reach Jamendo from here. Check the client id, or try the deployed site.");
  }
}
$('#song-go').addEventListener('click', () => runSongSearch({ q: $('#song-q').value.trim(), tag: $('#song-q').value.trim() ? '' : songTag }));
$('#song-q').addEventListener('keydown', (e) => e.key === 'Enter' && $('#song-go').click());
$('#key-save').addEventListener('click', () => {
  const k = $('#song-key').value.trim();
  if (!k) return;
  setKey(k);
  $('#key-row').hidden = true;
  runSongSearch({ tag: songTag });
});
$$('[data-shelf]').forEach((b) => b.addEventListener('click', () => openShelf(b.dataset.shelf)));
$$('#shelf-tabs [data-tab]').forEach((b) => b.addEventListener('click', () => openShelf(b.dataset.tab)));
$('#shelf-back').addEventListener('click', () => show('music'));

/* ================= design your own planet ================= */
const gasesEl = $('#d-gases');
GASES.forEach((g) => {
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'chip chrome';
  b.dataset.gas = g.id;
  b.textContent = g.label;
  b.addEventListener('click', () => { design.gas = g.id; applyDesign(); });
  gasesEl.appendChild(b);
});
const dT = $('#d-T'), dP = $('#d-P');
dT.min = T_MIN; dT.max = T_MAX; dP.min = V_MIN; dP.max = V_MAX;
dT.addEventListener('input', () => { design.T = Number(dT.value); applyDesign(); });
dP.addEventListener('input', () => { design.v = Number(dP.value); applyDesign(); });

let designApplyT = 0;
function applyDesign() {
  const w = worldFrom(design);
  WORLDS[CUSTOM] = w;
  refreshCustomOrb();
  if (state.world !== CUSTOM) { state.world = CUSTOM; }
  view.setWorld(w);
  paintWorld();
  paintDesign(w);
  // sound follows the sliders, a little throttled
  clearTimeout(designApplyT);
  designApplyT = setTimeout(() => engine.ready && engine.setWorld(WORLDS[CUSTOM]), 90);
  try { history.replaceState(null, '', encodeDesign(w)); } catch {}
}
function paintDesign(w = WORLDS[CUSTOM]) {
  $('#d-name').textContent = w.name;
  $$('#d-gases .chip').forEach((b) => b.classList.toggle('on', b.dataset.gas === design.gas));
  dT.value = design.T; dP.value = design.v;
  $('#d-T-v').textContent = `${w.T} K · ${Math.round(w.T - 273)}°C`;
  $('#d-P-v').textContent = pressureLabel(w.v);
  const st = (12 * Math.log2(w.c / 340)) * (engine.soft ? 0.6 : 1);
  $('#d-c').textContent = Math.round(w.c) + ' m/s';
  $('#d-st').textContent = (st >= 0 ? '↑ ' : '↓ ') + Math.abs(st).toFixed(1) + ' st';
  $('#d-note').textContent = w.capped ? `Sound would travel ${Math.round(w.cRaw)} m/s here; the shift is capped at two octaves.` : '';
  app.style.setProperty('--g', w.g);
}
$('#to-design').addEventListener('click', async () => {
  await engine.init();
  state.world = CUSTOM;
  view.setWorld(WORLDS[CUSTOM]);
  engine.setWorld(WORLDS[CUSTOM], true);
  paintWorld();
  paintDesign();
  engine.play();
  setPlaying(true);
  show('design');
});
$('#d-back').addEventListener('click', () => {
  engine.pause();
  setPlaying(false);
  show('world');
});
$('#d-hear').addEventListener('click', () => {
  engine.setWorld(WORLDS[CUSTOM], true);
  engine.play();
  setPlaying(true);
  show('play');
});
$('#d-share').addEventListener('click', async () => {
  const w = WORLDS[CUSTOM];
  const url = location.href.split('#')[0] + encodeDesign(w);
  try {
    if (navigator.share) {
      await navigator.share({ title: 'Worldtone', text: `Hear music on ${w.name}`, url });
      return;
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return;
  }
  try {
    await navigator.clipboard.writeText(url);
    toast('Link copied. Anyone who opens it lands on ' + w.name);
  } catch {
    $('#d-note').textContent = url;
    toast('Copy the link from the line above');
  }
});

/* ================= your voice ================= */
let voiceRec = null;
const vmsg = (t) => ($('#v-msg').textContent = t);
function stopVoiceBits() {
  if (engine.ready) engine.micOff();
  $('#live').classList.remove('on');
  $('#live').textContent = 'Live mic';
  if (voiceRec) { voiceRec.stop().catch(() => {}); voiceRec = null; }
  $('#mic').classList.remove('hot');
  if ('speechSynthesis' in window) speechSynthesis.cancel();
}
async function openVoice() {
  await engine.init();
  engine.pause();
  setPlaying(false);
  engine.setWorld(WORLDS[state.world], true);
  vmsg('Tap, say something, tap again');
  show('voice');
}
async function finishVoice() {
  if (!voiceRec) return;
  const r = voiceRec;
  voiceRec = null;
  $('#mic').classList.remove('hot');
  try {
    const buf = await r.stop();
    lastVoice = buf;
    engine.playVoice(buf);
    vmsg('That is you on ' + WORLDS[state.world].name + '. Pick another world to hear it again.');
  } catch (e) {
    console.error(e);
    vmsg("Couldn't read that recording. Try again.");
  }
}
$('#mic').addEventListener('click', async () => {
  if (voiceRec) return finishVoice();
  try {
    await engine.init();
    voiceRec = await engine.record(8);
    $('#mic').classList.add('hot');
    vmsg('Listening… tap to stop');
    voiceRec.done.then(finishVoice);
  } catch (e) {
    console.error(e);
    voiceRec = null;
    vmsg('The microphone is blocked here. Open the app in its own tab and allow it.');
  }
});
$('#live').addEventListener('click', async () => {
  const b = $('#live');
  if (engine.mic) {
    engine.micOff();
    b.classList.remove('on');
    b.textContent = 'Live mic';
    vmsg('Live mic off');
    return;
  }
  try {
    await engine.init();
    await engine.micOn();
    b.classList.add('on');
    b.textContent = 'Mic live';
    vmsg('Live. Headphones on, or it will whistle.');
  } catch (e) {
    console.error(e);
    vmsg('The microphone is blocked here. Open the app in its own tab and allow it.');
  }
});
function sayIt() {
  const text = $('#say').value.trim();
  if (!text) return;
  if (!('speechSynthesis' in window)) { vmsg('This browser has no built-in voice.'); return; }
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  const st = engine.st;
  u.pitch = Math.max(0.1, Math.min(2, Math.pow(2, st / 12)));
  u.rate = Math.max(0.6, Math.min(1.5, Math.pow(2, st / 24)));
  speechSynthesis.speak(u);
  vmsg('Typed words only get the pitch and speed. Record yourself for the full echo and muffling.');
}
$('#say-go').addEventListener('click', sayIt);
$('#say').addEventListener('keydown', (e) => e.key === 'Enter' && sayIt());
$('#go-voice').addEventListener('click', openVoice);
$('#voice-back').addEventListener('click', () => show('music'));

/* ================= play the planet ================= */
const SCALE = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22, 24]; // A minor pentatonic over two octaves
const BASE = 220;
const hzOf = (i) => BASE * Math.pow(2, SCALE[i] / 12);
function ripple(x, y) {
  const r = document.createElement('i');
  r.className = 'ripple';
  r.style.left = x + 'px';
  r.style.top = y + 'px';
  app.appendChild(r);
  setTimeout(() => r.remove(), 800);
}
function hit(i, x, y) {
  engine.note(hzOf(i), 0.7 + (1 - y / window.innerHeight) * 0.9, 0.55 + 0.35 * (1 - Math.abs(0.5 - x / window.innerWidth)));
  view.poke(0.55);
  ripple(x, y);
}
const idxAt = (x) => Math.min(SCALE.length - 1, Math.max(0, Math.floor((x / window.innerWidth) * SCALE.length)));
let padDown = false, padLast = -1, padT = 0;
const isPlanetTarget = (t) => t && (t.id === 'gl' || t.id === 'flat-planet' || t.id === 'app' || t.id === 'glow');
app.addEventListener('pointerdown', (e) => {
  if (state.screen !== 'pad' || !isPlanetTarget(e.target)) return;
  padDown = true;
  padLast = idxAt(e.clientX);
  padT = performance.now();
  hit(padLast, e.clientX, e.clientY);
});
app.addEventListener('pointermove', (e) => {
  if (!padDown || state.screen !== 'pad') return;
  const i = idxAt(e.clientX), now = performance.now();
  if (i !== padLast && now - padT > 70) {
    padLast = i;
    padT = now;
    hit(i, e.clientX, e.clientY);
  }
});
['pointerup', 'pointercancel', 'pointerleave'].forEach((n) => app.addEventListener(n, () => (padDown = false)));
const KEYS = 'asdfghjkl;\''.split('');
window.addEventListener('keydown', (e) => {
  if (state.screen !== 'pad' || e.repeat || e.metaKey || e.ctrlKey) return;
  const i = KEYS.indexOf(e.key.toLowerCase());
  if (i >= 0) hit(i, window.innerWidth * (i + 0.5) / KEYS.length, window.innerHeight * 0.3);
});
async function openPad() {
  await engine.init();
  engine.pause();
  setPlaying(false);
  engine.setWorld(WORLDS[state.world], true);
  show('pad');
}
$('#go-pad').addEventListener('click', openPad);
$('#pad-back').addEventListener('click', () => show('music'));

/* ================= clip: record the planet and share it ================= */
let clipBlob = null, clipName = '', clipAbort = null;
// Journey: one song travels Earth > Mars > Titan > Venus > Jupiter > Sarin, 5 seconds each, recorded as one clip
const JOURNEY = [0, 1, 2, 3, 4, 5];
const JOURNEY_STEP = 5;
let journey = null;
function clipInfo() {
  const w = WORLDS[state.world];
  const st = engine.st;
  return {
    name: w.name, a: w.a, b: w.b, g: w.g,
    shift: Math.abs(st) < 0.05 ? 'same pitch as Earth' : (st > 0 ? '↑ ' : '↓ ') + Math.abs(st).toFixed(1) + ' semitones',
    host: w.nearby ? `orbits ${w.host} · ${w.ly.toFixed(1)} ly · assumed atmosphere` : '',
    credit: state.screen === 'play' ? (state.title || '').split(' · ').slice(1).join(' · ') : '',
    line: journey ? `stop ${journey.k + 1} of ${JOURNEY.length} on the journey` : state.screen === 'pad' ? 'played live on the planet' : state.screen === 'voice' ? 'a voice from another world' : (state.title || 'Music').split(' · ')[0].slice(0, 38)
  };
}
async function startClip(opts = {}) {
  if (clipAbort) { clipAbort.abort(); return; }
  await engine.init();
  const isJourney = !!opts.journey;
  const seconds = isJourney ? JOURNEY.length * JOURNEY_STEP : 10;
  if (state.screen === 'play' && !state.playing) { engine.play(); setPlaying(true); }
  const home = state.world;
  const timers = [];
  if (isJourney) {
    journey = { k: 0 };
    JOURNEY.forEach((w, k) => timers.push(setTimeout(() => { journey.k = k; selectWorld(w); }, k * JOURNEY_STEP * 1000)));
    selectWorld(JOURNEY[0]);
  }
  toast(isJourney ? 'Recording the journey, 30 seconds. Keep this screen open.' : 'Recording 10 seconds. Keep this screen open.', 3200);
  clipAbort = new AbortController();
  const btns = $$('[data-rec],[data-journey]');
  btns.forEach((b) => { b.dataset.t = b.dataset.t || b.textContent; b.classList.add('live'); });
  const label = (n) => btns.forEach((b) => (b.textContent = `■ ${Math.ceil(n)}s`));
  label(seconds);
  try {
    const out = await recordClip({ engine, view, info: clipInfo, seconds, onTick: label, signal: clipAbort.signal });
    if (!out || !out.blob.size) { toast('Clip cancelled'); return; }
    openOverlay({ blob: out.blob, kind: 'video', name: `Worldtone ${isJourney ? 'Journey' : WORLDS[state.world].name}.${out.ext}`.replace(/[^\p{L}\p{N} ._-]/gu, '') });
  } catch (e) {
    console.error(e);
    toast("This browser can't record clips");
  } finally {
    timers.forEach(clearTimeout);
    if (isJourney) { journey = null; selectWorld(home); }
    clipAbort = null;
    btns.forEach((b) => { b.classList.remove('live'); b.textContent = b.dataset.t; });
  }
}

// the card that appears after a clip or an audio file is made
function openOverlay({ blob, kind, name, credit }) {
  clipBlob = blob;
  clipName = name;
  const v = $('#clip-video'), a = $('#clip-audio');
  [v, a].forEach((m) => { if (m.src) URL.revokeObjectURL(m.src); m.pause(); });
  const url = URL.createObjectURL(blob);
  v.hidden = kind !== 'video';
  a.hidden = kind !== 'audio';
  const m = kind === 'video' ? v : a;
  m.src = url;
  $('#clip-hint').textContent = kind === 'video'
    ? 'Tap Share video, pick Instagram or Facebook, then Story. Or send it on WhatsApp.'
    : 'Save it, then set it as a ringtone or alarm, or use it as sound in a video.' + (credit ? ` Music credit: ${credit}.` : '');
  $('#clip-share').textContent = kind === 'video' ? 'Share video' : 'Share audio';
  $('#clip').hidden = false;
  m.play().catch(() => {});
}

async function exportAudio() {
  const w = WORLDS[state.world];
  let buffer, kind, seconds;
  if (state.screen === 'voice' && lastVoice) {
    buffer = lastVoice; kind = 'voice'; seconds = lastVoice.duration + Math.min(4, w.decay);
  } else if (engine.hasBuffer && state.screen !== 'voice') {
    buffer = engine.player.buffer.get(); kind = 'song'; seconds = Math.min(30, engine.duration || 30);
  } else {
    toast(state.screen === 'voice' ? 'Record your voice first, then tap Audio' : 'Pick a song first');
    return;
  }
  const btns = $$('[data-audio]');
  btns.forEach((b) => { b.dataset.t = b.dataset.t || b.textContent; b.textContent = 'Making…'; b.disabled = true; });
  try {
    await engine.init();
    const out = await renderWorld({ buffer, world: w, soft: engine.soft, kind, seconds });
    const credit = kind === 'song' ? (state.title || '').split(' · ').slice(1).join(' · ') : '';
    openOverlay({ blob: out.blob, kind: 'audio', credit, name: `Worldtone ${w.name}.${out.ext}`.replace(/[^\p{L}\p{N} ._-]/gu, '') });
  } catch (e) {
    console.error(e);
    toast("Couldn't make the audio file here");
  } finally {
    btns.forEach((b) => { b.textContent = b.dataset.t; b.disabled = false; });
  }
}
$$('[data-rec]').forEach((b) => b.addEventListener('click', () => startClip()));
$$('[data-journey]').forEach((b) => b.addEventListener('click', () => startClip({ journey: true })));
$$('[data-audio]').forEach((b) => b.addEventListener('click', exportAudio));
$('#clip-close').addEventListener('click', () => { $('#clip').hidden = true; $('#clip-video').pause(); $('#clip-audio').pause(); });
// A link to the world you are on. Worlds you designed travel inside the link; the others use a short
// /w/<id> address whose page carries a preview picture (see api/w.js).
function worldLink(i = state.world) {
  const w = WORLDS[i];
  const base = location.origin + location.pathname;
  if (i === CUSTOM) return base + encodeDesign(w);
  const local = /^(localhost|127\.|\[::1\])/.test(location.hostname);
  return local ? `${base}?w=${w.id}` : `${location.origin}/w/${w.id}`;
}
$('#clip-wa').addEventListener('click', () => {
  const w = WORLDS[state.world];
  const text = `This is how music sounds on ${w.name} 🪐 Try it, free: ${worldLink()}`;
  window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
});
$('#clip-link').addEventListener('click', async () => {
  const url = worldLink();
  try { await navigator.clipboard.writeText(url); toast('Link copied'); } catch { toast(url, 6000); }
});
$('#clip-save').addEventListener('click', () => clipBlob && download(clipBlob, clipName));
$('#clip-share').addEventListener('click', async () => {
  if (!clipBlob) return;
  try {
    const r = await shareFile(clipBlob, clipName, `This is how music sounds on ${WORLDS[state.world].name}. Try it: ${worldLink()}`);
    if (r === 'nofiles') { download(clipBlob, clipName); toast('Saved. Sharing files is not supported here.'); }
  } catch (e) {
    if (!e || e.name !== 'AbortError') { download(clipBlob, clipName); toast('Saved instead'); }
  }
});

/* ---------- navigation ---------- */
$$('[data-step]').forEach((b) => b.addEventListener('click', () => selectWorld(state.world + Number(b.dataset.step))));
$('#back-music').addEventListener('click', () => {
  engine.pause();
  setPlaying(false);
  show('music');
});
$('#back-world').addEventListener('click', () => show('world'));
$('#hear').addEventListener('click', async () => {
  await engine.init();
  engine.setWorld(WORLDS[state.world], true);
  engine.play();
  setPlaying(true);
  show('play');
});

function setPlaying(on) {
  state.playing = on;
  $('#ico-pause').style.display = on ? '' : 'none';
  $('#ico-play').style.display = on ? 'none' : '';
}
$('#toggle').addEventListener('click', () => {
  if (state.playing) engine.pause();
  else engine.play();
  setPlaying(!state.playing);
});
$('#soft').addEventListener('click', () => {
  engine.setSoft(!engine.soft);
  $('#soft').textContent = engine.soft ? 'Soft' : 'Real';
  paintWorld();
});

window.addEventListener('keydown', (e) => {
  if (state.screen === 'music') return;
  if (e.key === 'ArrowRight') selectWorld(state.world + 1);
  else if (e.key === 'ArrowLeft') selectWorld(state.world - 1);
  else if (e.key === ' ' && state.screen === 'play') {
    e.preventDefault();
    $('#toggle').click();
  }
});

/* ---------- main loop: audio → planet + bars ---------- */
let lastT = performance.now();
function tick(now) {
  const dt = Math.max(0, Math.min(0.05, (now - lastT) / 1000));
  lastT = now;
  engine.tick(dt);
  if (engine.ready && (state.playing || state.screen === 'voice' || state.screen === 'pad')) {
    const { bars, level } = engine.spectrum(BARS);
    view.setLevel(level);
    for (let i = 0; i < BARS; i++) barEls[i].style.height = 3 + bars[i] * 51 + 'px';
  } else {
    view.setLevel(0);
    for (let i = 0; i < BARS; i++) barEls[i].style.height = '3px';
  }
  requestAnimationFrame(tick);
}

/* ---------- phones: wake the audio back up, and never leave the mic open in the background ---------- */
async function wakeAudio() {
  if (!engine.ready) return;
  const c = Tone.getContext().rawContext;
  if (c.state !== 'running') { try { await c.resume(); } catch {} }
}
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    if (engine.mic) {
      engine.micOff();
      $('#live').classList.remove('on');
      $('#live').textContent = 'Live mic';
    }
  } else wakeAudio();
});
window.addEventListener('pageshow', wakeAudio);
window.addEventListener('pointerdown', wakeAudio, { passive: true });

/* ---------- boot ---------- */
const shared = decodeDesign(location.hash);
if (shared) {
  design = shared;
  WORLDS[CUSTOM] = worldFrom(design);
  refreshCustomOrb();
  state.world = CUSTOM;
  paintDesign();
  say(`A shared world is ready: ${WORLDS[CUSTOM].name}. Pick a sound to hear it.`);
}
else {
  const wid = new URLSearchParams(location.search).get('w');
  const wi = WORLDS.findIndex((x, i) => i !== CUSTOM && x.id === wid);
  if (wi >= 0) {
    state.world = wi;
    say(`A friend sent you ${WORLDS[wi].name}. Pick a sound to hear it there.`);
  }
}
view.setWorld(WORLDS[state.world], true);
show('music');
paintWorld();
view.start();
requestAnimationFrame(tick);

// small hook so the test harness can drive and measure the app
