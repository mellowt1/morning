// The service worker with two versions of the page served locally: a publish must show on the next
// reload as one consistent set (never an old index.html with a new app.js), an open tab must pick
// it up by itself while hidden and never over something typed or open, and a start without any
// network must still give the last copy ("Offline · as of hh:mm"). Brings its own page server and
// its own made-up hub, so nothing else has to run and the real hub is never called.
//   npm run sw-check          (SRC=<another app folder> checks that copy instead of app/;
//                              BROWSER=webkit runs it in Playwright's WebKit instead of Chromium)
import { chromium, webkit } from 'playwright';
import { createServer } from 'node:http';
import { cpSync, mkdtempSync, readFileSync, writeFileSync, rmSync, existsSync, readdirSync, statSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, extname, normalize, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const CODE = 'abcdefgh23456789'; // made up
const SRC = process.env.SRC || fileURLToPath(new URL('../app/', import.meta.url));
const OUT = new URL('../verify-shots/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const shot = (n) => fileURLToPath(new URL(n + '.png', OUT));

let passes = 0, fails = 0;
const check = (ok, what) => { if (ok) { passes++; console.log('ok:', what); } else { fails++; console.error('FAIL:', what); } };

/* ---------- The service worker's list covers the page ---------- */
{
  const sw = readFileSync(join(SRC, 'sw.js'), 'utf8');
  const listed = [...(/const FILES = \[([\s\S]*?)\];/.exec(sw) || ['', ''])[1].matchAll(/'\.\/([^']*)'/g)].map((m) => m[1]);
  const walk = (dir) => readdirSync(dir).flatMap((n) => { const p = join(dir, n); return statSync(p).isDirectory() ? walk(p) : [relative(SRC, p).replace(/\\/g, '/')]; });
  const shell = walk(SRC).filter((f) => /\.(html|js|css)$/.test(f) && f !== 'sw.js');
  const missing = shell.filter((f) => !listed.includes(f) && !listed.includes(f.replace(/index.html$/, '')));
  const gone = listed.filter((f) => f && !f.endsWith('/') && !existsSync(join(SRC, f)));
  check(missing.length === 0, 'every page, script and stylesheet in app/ is in the service worker\'s list' + (missing.length ? ': missing ' + missing.join(', ') : ''));
  check(gone.length === 0, 'every file in the list exists' + (gone.length ? ': not there ' + gone.join(', ') : ''));
}

/* ---------- Two versions of the page, stamped so each file says which one it is ---------- */
const TMP = mkdtempSync(join(tmpdir(), 'morning-sw-'));
function build(ver, { sameHtml = false } = {}) {
  const dir = join(TMP, ver);
  cpSync(SRC, dir, { recursive: true, filter: (p) => !/[\\/]hiscores[\\/]assets[\\/].*\.(mp3|png)$/.test(p) || /icon-180|stats\.png/.test(p) });
  const edit = (f, fn) => writeFileSync(join(dir, f), fn(readFileSync(join(dir, f), 'utf8')));
  edit('sw.js', (s) => { if (!/^const CACHE = 'morning-[^']*';/m.test(s)) throw new Error('sw.js has no CACHE line to stamp'); return s.replace(/^const CACHE = 'morning-[^']*';/m, `const CACHE = 'morning-${ver}';`); });
  const html = sameHtml ? 'v1' : ver;
  edit('index.html', (s) => s.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta name="ver" content="${html}">`));
  edit('app.js', (s) => `self.__appVer = '${ver}';\n` + s);
  edit('app.css', (s) => `:root { --ver: ${ver}; }\n` + s);
  edit('oracle/index.html', (s) => s.replace('<meta charset="utf-8">', `<meta charset="utf-8">\n<meta name="ver" content="${html}">`));
  edit('oracle/oracle.js', (s) => `self.__appVer = '${ver}';\n` + s);
  return dir;
}
const DIRS = { v1: build('v1'), v2: build('v2'), v3: build('v3', { sameHtml: true }), v4: build('v4', { sameHtml: true }) };
// v3 and v4 differ from each other in their scripts and styles only (the same index.html).

const TYPES = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.ico': 'image/x-icon', '.ttf': 'font/ttf' };
// The page server, answering like GitHub Pages does (max-age=600, an ETag, 304 when it matches).
const site = { ver: 'v1', down: false, hang: null, slow: {}, log: [] };
const pageServer = createServer((req, res) => {
  if (site.down) { req.socket.destroy(); return; }
  const u = new URL(req.url, 'http://x');
  let path = decodeURIComponent(u.pathname);
  if (!path.startsWith('/morning/')) { res.writeHead(404).end('not found'); return; }
  path = path.slice('/morning'.length);
  if (path.endsWith('/')) path += 'index.html';
  if (site.hang && site.hang.test(path)) return; // never answered
  const root = DIRS[site.ver];
  const file = normalize(join(root, path));
  if (!file.startsWith(normalize(root))) { res.writeHead(403).end(); return; }
  site.log.push(site.ver + ' ' + path);
  let body;
  try { body = readFileSync(file); } catch { res.writeHead(404).end('not found'); return; }
  const etag = `"${site.ver}-${body.length}"`;
  const head = { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'max-age=600', ETag: etag };
  const send = () => { if (req.headers['if-none-match'] === etag) res.writeHead(304, head).end(); else res.writeHead(200, head).end(body); };
  const wait = site.slow[path] || 0;
  if (wait) setTimeout(send, wait); else send();
});
// The hub: one made-up answer, or nothing at all.
const hub = { down: false };
const CORS = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': '*', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS' };
const hubServer = createServer((req, res) => {
  if (hub.down) { req.socket.destroy(); return; }
  if (req.method === 'OPTIONS') { res.writeHead(204, CORS).end(); return; }
  const path = new URL(req.url, 'http://x').pathname;
  const json = (o, status = 200) => res.writeHead(status, { ...CORS, 'Content-Type': 'application/json' }).end(JSON.stringify(o));
  if (path === '/api/morning/' + CODE) return json({
    now: new Date().toISOString(), todos: { items: [{ text: 'Water the plants' }], updated: new Date().toISOString(), yesterday: { count: 0, items: [] } },
    calendar: { events: [], sent: new Date().toISOString(), stale: false }, fixed: { events: [], countdowns: [] }, weather: null, arsenal: null, bins: null,
    birthdays: { birthdays: [] }, news: { items: [] }, kitchen: null, projects: null, week: null,
    waiting: { open: 0, due: 0, dueWho: [], items: [] },
  });
  if (path === '/api/oracle/' + CODE + '/list') return json({ weeks: [] });
  return json({ error: 'not mocked' }, 503);
});
const listen = (s) => new Promise((ok) => s.listen(0, '127.0.0.1', () => ok(s.address().port)));
const PORT = await listen(pageServer);
const HUB = await listen(hubServer);
const BASE = `http://localhost:${PORT}/morning/`;
const Q = `?c=${CODE}&sw=1&api=http://localhost:${HUB}`;

const browser = await (process.env.BROWSER === 'webkit' ? webkit : chromium).launch();
const probe = (page) => page.evaluate(() => ({
  html: (document.querySelector('meta[name="ver"]') || {}).content || '?',
  js: self.__appVer || '?',
  css: getComputedStyle(document.documentElement).getPropertyValue('--ver').trim() || '?',
}));
const set = (p) => `${p.html}/${p.js}/${p.css}`;
const one = (p, v) => p.html === v && p.js === v && p.css === v;
const mixed = (p) => !(p.html === p.js && p.js === p.css);
const worker = (page) => page.evaluate(async () => (await caches.keys()).filter((k) => k.startsWith('morning-')).sort().join(','));
const hide = (page, h) => page.evaluate((h) => {
  Object.defineProperty(document, 'hidden', { value: h, configurable: true });
  Object.defineProperty(document, 'visibilityState', { value: h ? 'hidden' : 'visible', configurable: true });
  document.dispatchEvent(new Event('visibilitychange'));
}, h);
async function fresh(ver, viewport = { width: 1440, height: 900 }) {
  Object.assign(site, { ver, down: false, hang: null, slow: {} });
  hub.down = false;
  const ctx = await browser.newContext({ viewport });
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await ctx.route('**/site.**espn.com/**', (r) => r.abort());
  await page.goto(BASE + Q + '#more');
  await page.evaluate(() => navigator.serviceWorker.ready);
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await page.waitForFunction(() => /^As of/.test(document.getElementById('asOf').textContent));
  await page.waitForFunction((v) => caches.has('morning-' + v), ver);
  return { ctx, page, errors };
}
const settle = (page, ms = 600) => page.waitForTimeout(ms);
// Until the worker of that version is the only one left (it installed, took over and dropped the cache before it).
async function takeover(page, ver) {
  for (let i = 0; i < 60; i++) {
    if (await worker(page).catch(() => '') === 'morning-' + ver) return;
    await page.waitForTimeout(250);
  }
}
const loaded = async (page) => { await page.waitForLoadState('load'); await page.waitForFunction(() => !!self.__appVer && !!document.getElementById('asOf').textContent); };

try {
  /* ---------- 1. A publish shows on the next reload, as one set ---------- */
  {
    const { ctx, page, errors } = await fresh('v1');
    let p = await probe(page);
    check(one(p, 'v1'), 'first visit: version 1, one set: ' + set(p));
    site.ver = 'v2';
    await page.reload();
    await loaded(page);
    p = await probe(page);
    check(!mixed(p), 'the reload after a publish is one set, not a mix: ' + set(p));
    check(one(p, 'v2'), 'the reload after a publish already shows the new version: ' + set(p));
    await takeover(page, 'v2');
    await settle(page);
    check(await worker(page) === 'morning-v2', 'the new worker took over and dropped the old cache: ' + await worker(page));
    await page.reload();
    await loaded(page);
    p = await probe(page);
    check(one(p, 'v2'), 'and the reload after that: ' + set(p));
    check(errors.length === 0, 'publish: no page errors ' + errors.join('; '));
    await ctx.close();
  }

  /* ---------- 2. Two quick reloads on a slow line never pair an old page with a new script ---------- */
  {
    const { ctx, page } = await fresh('v1');
    site.ver = 'v2';
    site.slow = { '/app.js': 2500 }; // the big file arrives late, so the new worker is still installing
    await page.reload();
    await loaded(page);
    const a = await probe(page);
    await page.waitForTimeout(700);
    await page.reload();
    await loaded(page);
    const b = await probe(page);
    check(!mixed(a) && !mixed(b), `slow line, two reloads in the publish window: each is one set: ${set(a)} then ${set(b)}`);
    site.slow = {};
    await ctx.close();
  }

  /* ---------- 3. A publish that changes scripts and styles only (the same index.html) ---------- */
  {
    const { ctx, page } = await fresh('v3');
    site.ver = 'v4';
    await page.reload();
    await loaded(page);
    const a = await probe(page);
    check(a.js === a.css, 'scripts-only publish: the reload is one set: ' + set(a));
    await takeover(page, 'v4');
    await settle(page);
    await page.reload();
    await loaded(page);
    const b = await probe(page);
    check(b.js === 'v4' && b.css === 'v4', 'scripts-only publish: the next reload has the new set: ' + set(b));
    await ctx.close();
  }

  /* ---------- 4. An open tab picks the new version up by itself, only while hidden, never over typing ---------- */
  {
    const { ctx, page, errors } = await fresh('v1');
    await page.evaluate(() => { self.__stay = 1; });
    site.ver = 'v2';
    // Coming back to the tab is one of the moments the page asks for a newer worker.
    await hide(page, true);
    await hide(page, false);
    await takeover(page, 'v2');
    check(await worker(page) === 'morning-v2', 'open tab: coming back to it finds the new worker: ' + await worker(page));
    await settle(page, 1200);
    check(await page.evaluate(() => self.__stay === 1), 'open tab, on screen: no reload under the reader\'s eyes');
    // Something typed: hiding the tab must not reload over it.
    await page.click('#tray [data-panel="waiting"]');
    await page.click('#waitAdd');
    await page.fill('#wfWho', 'The council');
    await hide(page, true);
    await settle(page, 1200);
    check(await page.evaluate(() => self.__stay === 1 && document.getElementById('wfWho').value === 'The council'), 'open tab, hidden with a form open and typed in: no reload, the draft stays');
    await hide(page, false);
    await page.fill('#wfWho', '');
    await hide(page, true);
    await settle(page, 1200);
    check(await page.evaluate(() => self.__stay === 1), 'open tab, hidden with the form still open (empty): no reload');
    await hide(page, false);
    await page.click('#wfCancel');
    await hide(page, true);
    await settle(page, 1200);
    check(await page.evaluate(() => self.__stay === 1 && document.getElementById('app').dataset.open === 'waiting'), 'open tab, hidden with a tray panel open: no reload, the panel stays');
    await hide(page, false);
    await page.keyboard.press('Escape');
    check(await page.evaluate(() => !document.getElementById('app').dataset.open), 'open tab: the panel is closed again');
    await page.screenshot({ path: shot('sw-open-tab-before') });
    // Nothing open, hidden: now it reloads, once.
    const nav = page.waitForEvent('load', { timeout: 15000 }).catch(() => null);
    await hide(page, true);
    await nav;
    await loaded(page);
    const p = await probe(page);
    check(one(p, 'v2') && await page.evaluate(() => self.__stay !== 1), 'open tab, hidden with nothing open: it reloaded itself into the new version: ' + set(p));
    await page.evaluate(() => { self.__stay = 2; });
    await hide(page, true);
    await settle(page, 1500);
    await hide(page, false);
    await hide(page, true);
    await settle(page, 1500);
    check(await page.evaluate(() => self.__stay === 2), 'open tab: one reload, not a second');
    await page.screenshot({ path: shot('sw-open-tab-after') });
    check(errors.length === 0, 'open tab: no page errors ' + errors.join('; '));
    await ctx.close();
  }

  /* ---------- 5. No network at all: the last copy, as before ---------- */
  for (const [name, viewport] of [['pc', { width: 1440, height: 900 }], ['phone', { width: 390, height: 844 }]]) {
    const { ctx, page, errors } = await fresh('v1', viewport);
    site.down = true;
    hub.down = true;
    const t = Date.now();
    await page.goto(BASE + Q + '&start=2#more');
    await loaded(page);
    await page.waitForFunction(() => !document.getElementById('stale').hidden, null, { timeout: 20000 }).catch(() => {});
    const ms = Date.now() - t;
    const p = await probe(page);
    const s = await page.evaluate(() => ({ stale: document.getElementById('stale').hidden ? '' : document.getElementById('stale').textContent, asOf: document.getElementById('asOf').textContent, task: document.getElementById('start').hidden ? '' : document.querySelector('.start-text').textContent }));
    check(one(p, 'v1'), `offline start (${name}): the kept copy, one set: ${set(p)}`);
    check(/^Offline · as of \d\d:\d\d$/.test(s.stale) && /^As of \d\d:\d\d\. No connection, showing the last copy\.$/.test(s.asOf) && s.task === 'Water the plants', `offline start (${name}): "${s.stale}", "${s.asOf}", the last answer shows`);
    check(ms < 4000, `offline start (${name}): up in ${ms} ms`);
    await page.screenshot({ path: shot('sw-offline-' + name) });
    // A side page offline.
    const o = await page.goto(BASE + 'oracle/' + Q)
      .then(() => page.waitForFunction(() => !!self.__appVer, null, { timeout: 8000 }))
      .then(() => page.evaluate(() => ({ html: document.querySelector('meta[name="ver"]').content, js: self.__appVer, title: document.title })))
      .catch(() => ({ html: '', js: '', title: 'did not open' }));
    check(o.html === 'v1' && o.js === 'v1' && o.title === 'Past weeks', `offline (${name}): Past weeks opens from the kept copy: ${JSON.stringify(o)}`);
    check(errors.length === 0, `offline start (${name}): no page errors ` + errors.join('; '));
    await ctx.close();
  }

  /* ---------- 6. Published, then no network before the new worker came: still the old set, whole ---------- */
  {
    const { ctx, page } = await fresh('v1');
    site.ver = 'v2';
    site.down = true;
    hub.down = true;
    await page.goto(BASE + Q + '&start=2#more');
    await loaded(page);
    const p = await probe(page);
    check(one(p, 'v1'), 'offline in the publish window: the old set, whole: ' + set(p));
    await ctx.close();
  }

  /* ---------- 7. A page server that never answers does not hold the start up for long ---------- */
  {
    const { ctx, page } = await fresh('v1');
    site.hang = /./;
    const t = Date.now();
    await page.goto(BASE + Q + '&start=2#more', { timeout: 20000 }).catch(() => {});
    const up = await page.waitForFunction(() => !!self.__appVer, null, { timeout: 15000 }).then(() => true).catch(() => false);
    const ms = Date.now() - t;
    const p = up ? await probe(page) : { html: '?', js: '?', css: '?' };
    check(up && one(p, 'v1') && ms < 6000, `the page server hangs: the kept copy shows after ${ms} ms: ${set(p)}`);
    site.hang = null;
    await ctx.close();
  }
} finally {
  await browser.close();
  pageServer.closeAllConnections?.();
  hubServer.closeAllConnections?.();
  pageServer.close();
  hubServer.close();
  try { rmSync(TMP, { recursive: true, force: true }); } catch (e) { /* the system clears its temp folder */ }
}
console.log(`${passes} of ${passes + fails} service worker checks pass`);
if (fails) process.exit(1);
console.log('all service worker checks pass');
