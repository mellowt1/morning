// Morning Screen offline cache: the app shell only. The data is kept by the page itself
// (localStorage), so this never caches the Worker's answer.
// The Pages workflow replaces CACHE with the commit on every publish. The value here is only used locally.
//
// One version is one set. Every file in FILES is fetched once, when this worker installs, and
// never replaced after that, so what this worker holds is the set of one publish. A page gets
// either that whole set or, when a newer publish is out, everything from the network: never an
// old index.html with a new app.js. (Before 2026-11-25 each file was refreshed in the
// background into the same cache, one by one, and a reload could pair files of two versions.)
// scripts/sw-check.mjs serves two versions locally and holds this to it.
const CACHE = 'morning-dev';
const FILES = [
  './',
  './index.html',
  './app.css',
  './app.js',
  './cover.css',
  './cover.js',
  './more.css',
  './more.js',
  './quotes.js',
  './wake.js',
  './arsenal.js',
  './fonts/instrument-sans.woff2',
  './pics/hero.jpg',
  './pics/match.jpg',
  './pics/clean.jpg',
  './manifest.webmanifest',
  './icons/icon-180.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-512-maskable.png',
  './icons/apps/todo.png',
  './icons/apps/day.png',
  './icons/apps/runway.png',
  './icons/apps/feeling.png',
  './icons/apps/morning.png',
  './icons/apps/hiscores.png',
  './icons/apps/door.png',
  './icons/apps/kitchen.png',
  './icons/apps/lift.png',
  './icons/apps/defence.png',
  './icons/apps/german.ico',
  // The side pages, so each of them is one set too and opens without signal.
  './constellation/', './constellation/constellation.css', './constellation/constellation.js',
  './hiscores/', './hiscores/hiscores.css', './hiscores/hiscores.js',
  './network/', './network/network.css', './network/network.js',
  './oracle/', './oracle/oracle.css', './oracle/oracle.js',
  './restless/', './restless/restless.css', './restless/restless.js',
  './skills/', './skills/skills.css', './skills/skills.js',
];
const FONTS = /^https:\/\/fonts\.(googleapis|gstatic)\.com$/;

// The day's quote for the notification, the same one as on the cover.
importScripts('./quotes.js?' + CACHE);

self.addEventListener('install', (e) => {
  // Every file is fetched with the cache name as a query so neither the browser nor the GitHub Pages
  // CDN can hand back a copy from the previous version. One file missing fails the whole install
  // (addAll), and the worker before this one stays: a set is whole or it is not used.
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(FILES.map((f) => new Request(f + '?' + CACHE, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('morning-') && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// The page sends the Google Fonts URLs it loaded before this worker controlled it
// (the first visit), so the date keeps its typeface offline from the start.
// The browser does not list font files in resource timing, so the stylesheet is read here
// and the files it names for Latin text are cached too.
const LATIN = /\/\*\s*(latin|latin-ext)\s*\*\/\s*@font-face\s*\{[^}]*?url\((https:\/\/fonts\.gstatic\.com\/[^)\s]+)\)/g;
const ANY_FONT = /url\((https:\/\/fonts\.gstatic\.com\/[^)\s]+)\)/g;

async function keep(c, u) {
  const hit = await c.match(u, { ignoreVary: true });
  if (hit) return hit;
  const res = await fetch(u);
  if (!res.ok) return null;
  await c.put(u, res.clone());
  return res;
}

async function cacheFonts(urls) {
  const c = await caches.open(CACHE);
  const files = new Set();
  for (const u of urls) {
    try {
      const res = await keep(c, u);
      if (!res || !u.startsWith('https://fonts.googleapis.com/')) continue;
      const css = await res.text();
      const latin = [...css.matchAll(LATIN)].map((m) => m[2]);
      for (const f of latin.length ? latin : [...css.matchAll(ANY_FONT)].map((m) => m[1])) files.add(f);
    } catch (e) { /* offline or refused: try again next visit */ }
  }
  await Promise.all([...files].slice(0, 30).map((f) => keep(c, f).catch(() => null)));
}

self.addEventListener('message', (e) => {
  const d = e.data;
  if (!d || d.type !== 'cache-fonts' || !Array.isArray(d.urls)) return;
  const urls = d.urls.filter((u) => typeof u === 'string' && /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(u)).slice(0, 10);
  e.waitUntil(cacheFonts(urls));
});

/* ---------- One set per page ---------- */
const NAV_WAIT = 3000;   // a page that does not come from the network in this time comes from the kept set
const FILE_WAIT = 12000; // a file of a newer version that does not come at all is an error, not an old copy
// Which set each open page was given: 'kept' (this worker's files) or 'net' (a newer publish:
// all of its files come from the network). Lost when the browser stops the worker; a page it
// does not know gets the kept set.
const sets = new Map();
function remember(id, set) {
  if (!id) return;
  sets.delete(id);
  sets.set(id, set);
  if (sets.size > 40) sets.delete(sets.keys().next().value);
}
const kept = (req) => caches.open(CACHE).then((c) => c.match(req, { ignoreSearch: true }));
const within = (promise, ms) => Promise.race([promise, new Promise((ok) => setTimeout(ok, ms, null))]);

// A visit to a page: the network first. The same page as the kept one: the kept set. Another
// page (a newer publish, this worker is about to be replaced): that page, and for it every file
// from the network. No network, a slow one or a server in trouble: the kept set.
async function visit(e, key) {
  const mine = await kept(key);
  if (!mine) return fetch(e.request); // not a page of this set
  let res = null;
  try { res = await within(fetch(e.request), NAV_WAIT); } catch (err) { res = null; }
  if (res && res.type === 'opaqueredirect') return res;
  if (res && res.ok && e.resultingClientId) {
    let same = false;
    try { same = (await res.clone().text()) === (await mine.clone().text()); } catch (err) { same = false; }
    if (!same) { remember(e.resultingClientId, 'net'); return res; }
  }
  // Without a client id the files could not be tied to this page: the kept set, whole.
  remember(e.resultingClientId, 'kept');
  return mine;
}

// A file of a page: from the same set as the page.
async function file(e) {
  if (sets.get(e.clientId) === 'net') {
    const res = await within(fetch(e.request.url, { cache: 'no-cache' }).catch(() => null), FILE_WAIT);
    return res || Response.error();
  }
  const mine = await kept(e.request);
  if (mine) return mine;
  const res = await fetch(e.request);
  // Pictures, sounds and typefaces a page asks for later (the Hiscores icons) are kept on first use.
  if (res && res.status === 200 && !/\.(html|js|css)$/.test(new URL(e.request.url).pathname)) {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
  }
  return res;
}

self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET') return;
  const own = url.origin === self.location.origin;
  if (!own && !FONTS.test(url.origin)) return;
  if (own) {
    // A visit to Morning itself is kept as './'; another page under it (hiscores/, oracle/, constellation/, network/, skills/, restless/) under its own
    // path, so opening one of those never puts that page in Morning's place.
    if (e.request.mode === 'navigate') e.respondWith(visit(e, url.pathname.replace(/\/index\.html$/, '/')));
    else e.respondWith(file(e));
    return;
  }
  // The two Google Fonts: cache first, refreshed in the background (they are not part of a version).
  e.respondWith(
    caches.match(e.request, { ignoreVary: true }).then((hit) => {
      const fetching = fetch(e.request).then((res) => {
        if (res && (res.ok || res.type === 'opaque')) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      }).catch(() => hit);
      return hit || fetching;
    })
  );
});

/* ---------- The notification at 7:30 (paul-hub src/wake.js) ---------- */
// The push says which song it is; the quote is the day's own, from quotes.js. Whatever comes in, something
// is shown: a browser stops sending to a page that stays silent.
self.addEventListener('push', (e) => {
  let d = {};
  try { d = e.data.json() || {}; } catch (err) { /* the quote alone */ }
  const date = /^\d{4}-\d{2}-\d{2}$/.test(d.date) ? d.date : new Date().toLocaleDateString('sv-SE', { timeZone: 'Europe/Amsterdam' });
  const [quote] = self.MorningLines.quoteOf(self.MorningQuotes, date);
  const song = d.song && d.song.title ? `\n${self.MorningLines.shortTitle(d.song.title)}, ${d.song.artist}` : '';
  e.waitUntil(self.registration.showNotification('Start the day', { body: `“${quote}”${song}`, icon: './icons/icon-192.png?v=2', tag: 'wake' }));
});

// A tap opens the cover, where Start the day is.
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  e.waitUntil((async () => {
    const open = (await self.clients.matchAll({ type: 'window', includeUncontrolled: true })).find((c) => c.url.split(/[?#]/)[0].replace(/index\.html$/, '') === self.registration.scope);
    if (!open) return self.clients.openWindow(self.registration.scope);
    open.postMessage({ type: 'cover' });
    return open.focus();
  })());
});
