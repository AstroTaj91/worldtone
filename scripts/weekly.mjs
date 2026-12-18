// Weekly watcher: finds exoplanets with a NEW atmosphere measurement, queues them,
// and when the queue reaches batchSize writes DRAFT files only. Nothing is published here.
import fs from 'node:fs';
const Q = 'data/queue.json';
const q = JSON.parse(fs.readFileSync(Q, 'utf8'));
// NASA Exoplanet Archive TAP. Table name 'spectra' (atmospheric spectroscopy) is UNVERIFIED: check once, then edit TABLE.
const TABLE = process.env.SPECTRA_TABLE || 'spectra';
const url = 'https://exoplanetarchive.ipac.caltech.edu/TAP/sync?format=json&query=' +
  encodeURIComponent(`select distinct plntname from ${TABLE}`);
const res = await fetch(url);
if (!res.ok) { console.error('TAP failed', res.status); process.exit(1); }
const names = [...new Set((await res.json()).map(r => r.plntname))];
const fresh = names.filter(n => !q.seen.includes(n));
for (const n of fresh) { q.seen.push(n); q.queue.push({ name: n, added: new Date().toISOString().slice(0,10), composition: null }); }
fs.writeFileSync(Q, JSON.stringify(q, null, 1));
console.log(`new: ${fresh.length}, queue: ${q.queue.length}/${q.batchSize}`);
if (q.queue.length >= q.batchSize) {
  const batch = q.queue.slice(0, q.batchSize), n = q.batchesDone + 1;
  fs.mkdirSync('drafts', { recursive: true });
  const list = batch.map(b => `- ${b.name}`).join('\n');
  fs.writeFileSync(`drafts/batch-${n}-paper.md`, `# Batch ${n}: DRAFT (needs human review)\n\nPlanets:\n${list}\n\nTODO: take measured compositions from published retrievals (e.g. ExoComp), run a novelty search, mark each world measured vs assumed, disclose AI help.\n`);
  fs.writeFileSync(`drafts/batch-${n}-zenodo.json`, JSON.stringify({ metadata: { title: `Sound speed on exoplanets, batch ${n}`, upload_type: 'publication', publication_type: 'preprint', description: 'DRAFT', creators: [{ name: 'Sarin, Tajin' }] } }, null, 1));
  fs.writeFileSync(`drafts/batch-${n}-linkedin.txt`, `DRAFT, schedule by hand via your Chrome (no links in body, add AI-help note, not affiliated with NASA):\n\nWorldtone now sounds out ${batch.length} more worlds:\n${list}\n`);
  console.log('batch ready: drafts/ written');
}
