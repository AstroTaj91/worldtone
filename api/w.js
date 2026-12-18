// Share page for one world: /w/<id>. Chat apps read the preview tags from here, people are sent to the app.
const WORLDS = {
  earth: 'Earth', mars: 'Mars', titan: 'Titan', venus: 'Venus', jupiter: 'Jupiter', sarin: 'Sarin', vong: 'Vong',
  'proxima-b': 'Proxima b', 'barnard-b': 'Barnard b', 'epsilon-eridani-b': 'Epsilon Eridani b', 'gj-887-c': 'GJ 887 c',
  'ross-128-b': 'Ross 128 b', 'gliese-725-a-b': 'Gliese 725 A b', 'gj-15-a-b': 'GJ 15 A b', 'tau-ceti-f': 'Tau Ceti f',
  'epsilon-indi-a-b': 'Epsilon Indi A b', 'gj-1061-d': 'GJ 1061 d'
};
export default function handler(req, res) {
  const id = String(req.query.id || '').toLowerCase();
  const name = WORLDS[id];
  if (!name) { res.writeHead(302, { Location: '/' }); res.end(); return; }
  const host = 'https://worldtone.vercel.app';
  const title = `Hear music on ${name} · Worldtone`;
  const desc = `This is how a song sounds on ${name}. Pick your own song or voice and hear it on other worlds. Free, no sign up.`;
  const go = `/?w=${id}`;
  res.setHeader('content-type', 'text/html; charset=utf-8');
  res.setHeader('cache-control', 'public, max-age=3600');
  res.status(200).send(`<!doctype html><html lang="en"><head><meta charset="utf-8">
<title>${title}</title>
<meta name="description" content="${desc}">
<meta property="og:type" content="website"><meta property="og:site_name" content="Worldtone">
<meta property="og:title" content="${title}"><meta property="og:description" content="${desc}">
<meta property="og:image" content="${host}/og/${id}.png"><meta property="og:url" content="${host}/w/${id}">
<meta name="twitter:card" content="summary_large_image">
<meta http-equiv="refresh" content="0;url=${go}"></head>
<body style="background:#05070a;color:#eef3f8;font-family:system-ui;padding:2rem"><a style="color:#8ad8ff" href="${go}">Open Worldtone on ${name}</a>
<script>location.replace(${JSON.stringify(go)})</script></body></html>`);
}
