// Try the cover on this PC before it goes live: the page from this folder, Paul's own data and song from the
// live hub (read only: nothing is written there). Play only looks like playing, there is no sound.
//   node scripts/record-preview.mjs   then open the address with ?c=<code>
import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const HUB = 'https://paul-hub.paul-o-a04.workers.dev';
const API = Number(process.env.API_PORT || 8144), PAGE = Number(process.env.PORT || 8145);
let on = 0;
const MS = 251000;
createServer(async (req, res) => {
  const head = { 'Access-Control-Allow-Origin': `http://localhost:${PAGE}`, 'Access-Control-Allow-Headers': 'Content-Type', 'Cache-Control': 'no-store', 'Content-Type': 'application/json' };
  const send = (d, status = 200) => { res.writeHead(status, head); res.end(JSON.stringify(d)); };
  if (req.method === 'OPTIONS') { res.writeHead(204, head).end(); return; }
  const p = new URL(req.url, 'http://x').pathname.split('/').filter(Boolean);
  if (p[1] === 'song') {
    const date = new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Amsterdam' });
    const left = on ? Math.max(0, MS - (Date.now() - on)) : 0;
    if (p[3] === 'play') { on = Date.now(); return send({ ok: true }); }
    if (p[3] === 'pause') { on = 0; return send({ ok: true }); }
    if (p[3] === 'now') return send({ playing: left > 0, left });
    if (p[3] === 'end') { if (left > 2500) return send({ ended: false, left }); on = 0; return send({ ended: true }); }
    const real = await fetch(HUB + req.url, { signal: AbortSignal.timeout(11000) }).then((r) => (r.ok ? r.json() : null)).catch(() => null);
    if (real && real.song) return send(real);
    return send({ date, song: { uri: 'spotify:track:0000000000000000000001', title: 'Lovely Day', artist: 'Bill Withers', cover: null, url: 'https://open.spotify.com/search/Lovely%20Day%20Bill%20Withers', ms: MS } });
  }
  if (req.method !== 'GET') return send({ error: 'preview: nothing is saved' }, 503);
  try {
    const r = await fetch(HUB + req.url, { signal: AbortSignal.timeout(11000) });
    res.writeHead(r.status, head); res.end(await r.text());
  } catch (e) { send({ error: 'hub' }, 502); }
}).listen(API, '127.0.0.1');
spawn(process.execPath, [fileURLToPath(new URL('./serve.mjs', import.meta.url))], { env: { ...process.env, PORT: String(PAGE) }, stdio: 'ignore' });
console.log(`http://localhost:${PAGE}/morning/?api=http://localhost:${API}`);
