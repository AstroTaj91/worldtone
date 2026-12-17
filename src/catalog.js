// Free songs from Jamendo (Creative Commons music). Free for non-commercial apps; needs a free client id.
// https://developer.jamendo.com . Each track keeps its own licence, so we always show artist and licence.
const API = 'https://api.jamendo.com/v3.0/tracks/';
const KEY_NAME = 'worldtone.jamendo';

export const TAGS = ['ambient', 'piano', 'electronic', 'acoustic', 'jazz', 'classical', 'rock', 'chillout'];

export function getKey() {
  try { return localStorage.getItem(KEY_NAME) || import.meta.env.VITE_JAMENDO_ID || ''; } catch { return import.meta.env.VITE_JAMENDO_ID || ''; }
}
export function setKey(k) {
  try { localStorage.setItem(KEY_NAME, k.trim()); } catch {}
}

const licenceOf = (url = '') => {
  const m = /licenses\/([a-z-]+)\//.exec(url);
  return m ? 'CC ' + m[1].toUpperCase() : 'Creative Commons';
};

// try the host directly, then the same-origin relay (api/relay.js on Vercel) when the browser is blocked
async function getJSON(url) {
  try {
    const r = await fetch(url);
    if (r.ok) return r.json();
  } catch {}
  const r2 = await fetch('/api/relay?u=' + encodeURIComponent(url));
  if (!r2.ok) throw new Error('blocked');
  return r2.json();
}
export async function fetchAudio(url) {
  try {
    const r = await fetch(url);
    if (r.ok) return r.arrayBuffer();
  } catch {}
  const r2 = await fetch('/api/relay?u=' + encodeURIComponent(url));
  if (!r2.ok) throw new Error('blocked');
  return r2.arrayBuffer();
}

export async function searchTracks({ tag = '', q = '', limit = 12 }) {
  const key = getKey();
  if (!key) throw new Error('nokey');
  const p = new URLSearchParams({
    client_id: key, format: 'json', limit: String(limit), audioformat: 'mp32',
    order: 'popularity_month', include: 'licenses', boost: 'popularity_month'
  });
  if (q) p.set('search', q);
  if (tag) p.set('tags', tag);
  const j = await getJSON(API + '?' + p.toString());
  if (j.headers && j.headers.status && j.headers.status !== 'success') throw new Error(j.headers.error_message || 'api');
  return (j.results || [])
    .filter((t) => t.audio)
    .map((t) => ({
      id: t.id, title: t.name, artist: t.artist_name, url: t.audio,
      licence: licenceOf(t.license_ccurl), page: t.shareurl || ''
    }));
}
