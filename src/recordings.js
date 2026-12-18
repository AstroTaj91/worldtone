// Real recordings from space missions. The clips are short mono excerpts, level-matched.
// Sources: public GitHub collections of NASA / ESA mission audio (see credit lines).
// NASA's own SoundCloud files were shared as CC BY-NC 3.0 when these collections copied them, so credit and non-commercial use are kept.

// Audio files are not part of the open source release (their licences are not ours to grant).
// To enable the space shelf, add your own clips named like these to src/audio/ (see src/audio/README.md).
const found = import.meta.glob('./audio/*.mp3', { eager: true, query: '?url', import: 'default' });
// The hosted app loads the clips from a separate audio host (they are kept out of this repository).
// Local files in src/audio/ take priority, so forks can supply their own.
const AUDIO_BASE = 'https://worldtone-audio.vercel.app/';
const clip = (name) => found['./audio/' + name + '.mp3'] || AUDIO_BASE + name + '.mp3';

// world: the index in WORLDS that fits the clip best (so tapping it also picks the planet)
const ALL = [
  { id: 'mars-wind',   title: 'Wind on Mars',        sub: 'Recorded on the surface',       world: 1, url: clip('mars-wind'),         credit: 'NASA' },
  { id: 'mars-laser',  title: 'Laser zaps on Mars',  sub: 'Rover microphone',              world: 1, url: clip('mars-laser'),        credit: 'NASA' },
  { id: 'titan',       title: 'Titan radar echoes',  sub: 'Huygens probe, last km down',   world: 2, url: clip('titan-echoes'),      credit: 'ESA/NASA/JPL/University of Arizona' },
  { id: 'jup-plasma',  title: 'Plasma at Jupiter',   sub: 'Radio and plasma waves',        world: 4, url: clip('jupiter-plasma'),    credit: 'NASA' },
  { id: 'jup-bolt',    title: 'Jupiter lightning',   sub: 'Voyager radio crackle',         world: 4, url: clip('jupiter-lightning'), credit: 'NASA/Voyager' },
  { id: 'ganymede',    title: 'Ganymede',            sub: 'Galileo radio emissions',       world: 4, url: clip('ganymede'),         credit: 'NASA' },
  { id: 'saturn',      title: 'Saturn radio',        sub: 'Cassini radio emissions',       world: 2, url: clip('saturn-radio'),      credit: 'NASA/Cassini' },
  { id: 'enceladus',   title: 'Enceladus hiss',      sub: 'Moon of Saturn',                world: 2, url: clip('enceladus'),        credit: 'NASA' },
  { id: 'whistlers',   title: 'Earth whistlers',     sub: 'Van Allen Probes, EMFISIS',     world: 0, url: clip('earth-whistlers'),   credit: 'NASA/University of Iowa' },
  { id: 'helium',      title: 'Whistling helium',    sub: 'Ultra-cold liquid helium',      world: 6, url: clip('earth-helium'),      credit: 'NASA' },
  { id: 'sun',         title: 'The Sun hums',        sub: 'SOHO data turned into sound',   world: 3, url: clip('sun-hum'),           credit: 'Stanford, ESA/NASA SOHO' }
];
export const RECORDINGS = ALL.filter((r) => r.url);
export const RECORDINGS_NOTE = 'Space recordings from NASA and ESA missions, shared for non-commercial use with credit.';

// data URLs are decoded by hand, so this works even where fetch() of data: is blocked
export function urlToBuffer(url) {
  if (url.startsWith('data:')) {
    const bin = atob(url.slice(url.indexOf(',') + 1));
    const u8 = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
    return Promise.resolve(u8.buffer);
  }
  return fetch(url).then((r) => r.arrayBuffer());
}
