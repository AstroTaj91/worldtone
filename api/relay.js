// Optional Vercel relay for Jamendo, used only when a browser blocks a direct request (CORS).
// It forwards GET requests to *.jamendo.com and nothing else.
export default async function handler(req, res) {
  try {
    const u = new URL(String(req.query.u || ''));
    const ok = u.protocol === 'https:' && (u.hostname === 'jamendo.com' || u.hostname.endsWith('.jamendo.com'));
    if (!ok) { res.status(400).send('host not allowed'); return; }
    const r = await fetch(u.toString(), { headers: { 'user-agent': 'worldtone-relay' } });
    res.status(r.status);
    const type = r.headers.get('content-type');
    if (type) res.setHeader('content-type', type);
    res.setHeader('cache-control', 'public, max-age=3600');
    res.send(Buffer.from(await r.arrayBuffer()));
  } catch (e) {
    res.status(502).send('relay error');
  }
}
