/* Morning Screen. Read only, vanilla, no build step.
 *
 * One request to the paul-hub Worker (GET /api/morning/:code) brings every block.
 * The last good answer is kept in localStorage, so the page opens without signal and
 * says "As of 07:52". It refreshes when it becomes visible again and every ten minutes
 * while open. All times are shown in The Hague's time, whatever the device says.
 *
 * Layout (the kit, approved 2026-12-06): the date as a small line, The Hague's time as the big
 * number, one line about the day (bins, a birthday, the gym), the apps; the Oracle's question of
 * the week while it is open (one line); then Start with (the loudest thing), the rest of Today,
 * Coming up, the day's facts, and the rest (Time to decide, Projects, Read for you, Lately, Parked,
 * Arsenal...) in the PC's tray, or as cards on the phone. (Desk moved into To-do, 2026-10-19.)
 *
 * Motion (the kit): the clock's changed digits roll on the minute, the day's first open fades
 * in once, panels glide in and out, a tap presses in, and rows that are new since the page was
 * last hidden get a steel tick. Nothing overshoots and nothing loops.
 */
(() => {
  'use strict';

  const TZ = 'Europe/Amsterdam';
  const ZONES = { here: TZ, miami: 'America/New_York', ecuador: 'America/Guayaquil' };
  const REFRESH = 10 * 60 * 1000;
  const CODE_RE = /^[a-z0-9]{16}$/;

  const $ = (id) => document.getElementById(id);
  const params = new URLSearchParams(location.search);
  const isLocal = /^(localhost|127\.0\.0\.1)$/.test(location.hostname);
  const apiParam = params.get('api') || '';
  const API = (/^(https:\/\/|http:\/\/(localhost|127\.0\.0\.1)(:\d+)?)/.test(apiParam)
    ? apiParam
    : isLocal ? 'http://localhost:8787' : 'https://paul-hub.paul-o-a04.workers.dev').replace(/\/+$/, '');

  /* ---------- Switched off (2026-12-06: hidden from the page, the data kept) ----------
   * Features Paul no longer uses on Morning. Nothing is deleted: the hub keeps their data and routes,
   * the code below stays, and the side pages are still there. Only the ways in are hidden: CSS rules on
   * [data-off~="name"] in app.css, and an early return where the script would show or fetch one.
   * To bring one back, take its name out of this list.
   *   lessons     What Claude learned (Keep or Drop), on Sunday's Week view
   *   soundtrack  Play under the dial, the Music chip in the tray, "Music for this?" while a timer runs
   *   dread       the timer strip in Start with (How much do you dread it?), Do it now in Time to decide,
   *               Biggest lies this week on Sundays
   *   energy      the dial (Wired, Normal, Drained), the pick in Start with, Energy this week on Sundays
   *   network     the Network link in the apps row (network/ stays)
   *   skills      the Skills link in the apps row (skills/ stays)
   *   restless    the Restless link in the apps row (restless/ stays), the Restless? card, Spare energy
   *               this week on Sundays */
  const OFF = new Set(['lessons', 'soundtrack', 'dread', 'energy', 'network', 'skills', 'restless']);
  // A local check can switch one back on for itself: ?on=energy,dread (localhost only, never the live page).
  if (isLocal) for (const k of (params.get('on') || '').split(',')) OFF.delete(k.trim());
  const off = (name) => OFF.has(name);
  document.documentElement.dataset.off = [...OFF].join(' ');

  /* ---------- The icons (Kit v2): one source, kit-icons/icons.svg ----------
   * The lines in KIT are written by `npm run icons-check -- --fix` from the kit's own file and checked
   * against it by `npm run icons-check`: never edit them by hand, and draw no glyph of our own.
   * kit(name, size) is one of them at the kit's stroke, 1.75 on its 24 grid, in the text's colour. */
  const KIT = {
    // kit:begin generated from kit-icons/icons.svg
      'fork': '<path d="M5.35 5.4v4.275a2.375 2.375 0 0 0 4.75 0V5.4M7.725 12.05v9.025M7.725 5.4v3.8M17.7 5.4c-2.375 1.425-3.325 4.275-3.325 8.55H17.7M17.7 5.4v15.675"/>',
      'bins': '<path d="M4.5 6h15M10 6V3.5h4V6M6.5 6l1 10.5h9l1-10.5"/><circle cx="9" cy="19" r="1.3"/><circle cx="15" cy="19" r="1.3"/>',
      'cleaning': '<path d="M13.425 2.95l-2.375 8.55M6.775 11.5h9.5l1.425 8.075H5.35zM9.625 15.3v4.275M13.425 15.3v4.275M18.175 3.425l.475 1.425 1.425 .475-1.425 .475-.475 1.425-.475-1.425-1.425-.475 1.425-.475zM5.825 4.85l.38 1.045 1.045 .38-1.045 .38-.38 1.045-.38-1.045-1.045-.38 1.045-.38z"/>',
      'birthday': '<path d="M4.5 18h15v-6h-15zM7 12v-3M12 12v-3M17 12v-3M7 6.3c.8-.7 .8-1.6 0-2.4-.8 .8-.8 1.7 0 2.4zM12 6.3c.8-.7 .8-1.6 0-2.4-.8 .8-.8 1.7 0 2.4zM17 6.3c.8-.7 .8-1.6 0-2.4-.8 .8-.8 1.7 0 2.4z"/>',
      'hourglass': '<path d="M7 3.5h10M7 20.5h10M8 3.5c0 5 8 4.5 8 8.5s-8 3.5-8 8.5M16 3.5c0 5-8 4.5-8 8.5s8 3.5 8 8.5"/>',
      'redo': '<path d="M5 12.5a7.5 7.5 0 1 0 2.6-5.7M5 4.5v4h4"/>',
      'star': '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1.1 5.9L12 16.9l-5.3 2.8 1.1-5.9-4.3-4.1 5.9-.8z"/>',
      'chev-right': '<path d="M9 5.5L15.5 12l-6.5 6.5"/>',
      'close': '<path d="M6.5 6.5l11 11M17.5 6.5l-11 11"/>',
      'check': '<path d="M5 11.5l4.5 4.5L19 6.5"/>',
      'plus': '<path d="M12 5v14M5 12h14"/>',
      'play': '<path d="M8.5 5.5v13l10.5-6.5z" fill="currentColor"/>',
      'pause': '<rect x="6" y="5" width="4" height="14" rx="1.25" fill="currentColor" stroke="none"/><rect x="14" y="5" width="4" height="14" rx="1.25" fill="currentColor" stroke="none"/>',
      'battery': '<rect x="2.5" y="7.5" width="16.5" height="9" rx="2.5"/><path d="M21.5 10.5v3"/>',
    // kit:end
  };
  const SVG_KIT = 'viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"';
  const kit = (name, size, cls = '') => `<svg${cls ? ` class="${cls}"` : ''} width="${size}" height="${size}" ${SVG_KIT}>${KIT[name]}</svg>`;
  // A glyph in index.html is a placeholder, <i data-kit="name" data-size="14">, drawn from KIT here.
  for (const el of document.querySelectorAll('i[data-kit]')) el.outerHTML = kit(el.dataset.kit, +el.dataset.size || 24, el.className);

  /* ---------- Storage (every access guarded; private mode can throw) ---------- */
  const store = {
    get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* full or blocked */ } },
  };

  /* ---------- The hub: no request waits for ever ----------
   * A hub that never answers ends like no connection does: every request gives up after HUB_WAIT.
   * The timer runs on while the body is read; ending a request that is already over does nothing. */
  const HUB_WAIT = 12000;
  function hubFetch(url, opts) {
    const stop = new AbortController();
    setTimeout(() => stop.abort(), HUB_WAIT);
    return fetch(url, Object.assign({}, opts, { signal: stop.signal }));
  }

  /* ---------- The code in the link: the same link and code as the to-do app ---------- */
  let code = (params.get('c') || '').trim().toLowerCase();
  if (CODE_RE.test(code)) {
    store.set('morning.code', code);
  } else {
    // The to-do app lives on the same site and remembers the same code.
    code = store.get('morning.code') || store.get('todo.code') || '';
    if (CODE_RE.test(code)) {
      params.set('c', code);
      history.replaceState(null, '', location.pathname + '?' + params.toString());
    }
  }
  if (!CODE_RE.test(code)) {
    $('nocode').hidden = false;
    return;
  }
  // The cover opens first (cover.js); #more is the rest of Morning. Made below, once its helpers are there.
  let cover = null;
  const hubCode = code; // Views (below) has a code() of its own

  /* Views: which screens and sheets get opened, counted on this phone per day and sent to paul-hub
   * in one small beacon when the app is hidden (POST /api/views/:code, text/plain, no preflight).
   * Names only, never content. Nothing is sent without a code, so other people's phones send nothing.
   * Counts wait in localStorage until a beacon is queued; at most 60 names a day, 8 days kept.
   *
   *   Views.view('sheet:edit')   count one opening
   *   Views.flush()              send what is waiting now (called on hide)
   *
   * ADAPT per app: APP, the storage KEY's prefix, hub() (the hub base URL the app already uses),
   * code() (the code the app already has, or '' when it has none), who() ('' except Kitchen). */
  const Views = (() => {
    const APP = 'morning';                     // todo | morning | lift | kitchen | feeling | door
    const KEY = APP + '.views';                // apps on one origin share localStorage: keep the app in the key
    const hub = () => API;
    const code = () => hubCode;                // the app's own code; '' = send nothing
    const who = () => '';
    const MAX_NAMES = 60, KEEP_DAYS = 8;
    const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
    const load = () => { try { const v = JSON.parse(localStorage.getItem(KEY)); return v && typeof v === 'object' ? v : {}; } catch { return {}; } };
    const save = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch {} };
    function view(name) {
      if (!/^[a-z0-9][a-z0-9:._-]{0,39}$/.test(name)) return;
      const all = load(), d = today(), day = all[d] || (all[d] = {});
      if (!(name in day) && Object.keys(day).length >= MAX_NAMES) return;
      day[name] = Math.min((day[name] || 0) + 1, 2000);
      const keep = Object.keys(all).sort().slice(-KEEP_DAYS);
      save(Object.fromEntries(keep.map((k) => [k, all[k]])));
    }
    function flush() {
      const c = code(), days = load();
      if (!c || !Object.keys(days).length || !navigator.sendBeacon) return;
      const body = JSON.stringify(who() ? { app: APP, who: who(), days } : { app: APP, days });
      try { if (navigator.sendBeacon(`${hub()}/api/views/${encodeURIComponent(c)}`, new Blob([body], { type: 'text/plain' }))) save({}); } catch {}
    }
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'hidden') flush(); else view('open');
    });
    view('open');
    return { view, flush };
  })();

  /* What Morning counts (2026-12-07, for the apps review: does anything here get tapped?):
   *   open           the page opened or came back on screen (Views itself)
   *   panel:<id>     a tray pill opened its panel on the PC (setPanel): decide, projects, waiting,
   *                  intake (Read for you), spend, feed (Lately), parked, arsenal
   *   card:<k>       a fact card tapped, by its kind (bins, plan-week, dinner…; a rota under a name of
   *                  its own is "other"), below
   *   week, today    the Week and Today switch on Sundays (the Week view comes up by itself: that is "open")
   *   sheet:ledger   the Archived ledger (ledgerOpen)
   *   link:<app>     a link to another app or one of Morning's side pages, below: the apps row by the
   *                  app's name, the rest by where the link goes (todo, lift, hiscores, oracle, network…)
   * Taps another handler has taken (preventDefault) are not counted: this listens last, on window. */
  const LINK_APP = /to-?do|runway|feeling|morning|hiscores|door|kitchen|lift|defence|german|arsenal|\bday\b/i;
  const SIDE = /^(todo|lift|kitchen|runway|feeling|door|hiscores|network|skills|restless|constellation|oracle)$/;
  function linkApp(a) {
    if (a.classList.contains('app-link')) { const m = LINK_APP.exec(a.title); return m ? m[0].toLowerCase().replace('-', '') : 'other'; }
    let u;
    try { u = new URL(a.getAttribute('href'), location.href); } catch (e) { return ''; }
    if (u.origin !== location.origin && u.hostname !== 'mellowt1.github.io') return '';
    const [first, second] = u.pathname.split('/').filter(Boolean);
    const app = first === 'morning' ? second : first;
    return SIDE.test(app || '') ? app : '';
  }
  addEventListener('click', (e) => {
    if (e.defaultPrevented || !(e.target instanceof Element)) return;
    const t = e.target.closest('.tile[data-k], a[href]');
    if (!t) return;
    if (t.classList.contains('tile')) { Views.view('card:' + (FACT_ICON[t.dataset.k] ? t.dataset.k : 'other')); return; }
    const app = linkApp(t);
    if (app) Views.view('link:' + app);
  });

  const KEY = 'morning.last.' + code;
  let last = store.get(KEY); // { at, data }
  let failed = ''; // why the last read failed: 'net' (no connection), 'slow' (no answer in time), 'hub' (the hub answered with an error)
  let arsenalDirect = null; // the Arsenal block fetched by the browser, when the Worker's failed

  /* ---------- Time in The Hague ---------- */
  const fmtCache = {};
  const fmt = (tz, opts) => {
    const k = tz + JSON.stringify(opts);
    return fmtCache[k] || (fmtCache[k] = new Intl.DateTimeFormat('en-GB', Object.assign({ timeZone: tz }, opts)));
  };
  const hm = (ms, tz = TZ) => fmt(tz, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(ms);
  const ymd = (ms, tz = TZ) => {
    const p = {};
    for (const x of fmt(tz, { year: 'numeric', month: '2-digit', day: '2-digit' }).formatToParts(ms)) p[x.type] = x.value;
    return `${p.year}-${p.month}-${p.day}`;
  };
  const addDays = (date, n) => new Date(Date.parse(date + 'T12:00:00Z') + n * 86400000).toISOString().slice(0, 10);
  const daysFrom = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 86400000);
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const weekday = (date) => new Date(date + 'T12:00:00Z').getUTCDay();
  const dotDate = (date) => `${date.slice(8, 10)}.${date.slice(5, 7)}`; // '24.09'
  const shortDate = (date) => `${SHORT[weekday(date)]} ${+date.slice(8, 10)} ${MONTHS[+date.slice(5, 7) - 1].slice(0, 3)}`;
  const timeOf = (iso) => hm(Date.parse(iso));
  const dateOf = (iso) => ymd(Date.parse(iso));

  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ok = (b) => b && typeof b === 'object' && !b.error;
  const retryRow = (what = failed === 'hub' ? 'The hub has a problem.' : "Can't reach the hub.") =>
    `<div class="retry"><span>${esc(what)}</span><button type="button" class="pbtn pbtn-done" data-retry>Retry</button></div>`;
  const row = (left, side, cls = '') => `<li class="row${cls ? ' ' + cls : ''}"><span>${left}</span>${side ? `<span class="side">${side}</span>` : ''}</li>`;

  /* ---------- The sun (app/sun.js works it out on the device) ---------- */
  const MIN = 60000;
  const Sun = self.MorningSun;

  /* The UTC offset of The Hague at ms, and the ms of midnight there on a 'YYYY-MM-DD'. */
  const offsetAt = (ms) => {
    const p = {};
    for (const x of fmt(TZ, { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit', hourCycle: 'h23' }).formatToParts(ms)) p[x.type] = x.value;
    return Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - Math.floor(ms / 1000) * 1000;
  };
  const midnight = (date) => { const g = Date.parse(date + 'T00:00:00Z'); return g - offsetAt(g - offsetAt(g)); };

  /* Where the sun is today: its rise and set (the line under the clock says "Sunrise in 14 min"). */
  function sunNow(ms) {
    if (!Sun) return null;
    const a = Sun.alt(ms);
    const day = Sun.day(midnight(ymd(ms)));
    const up = a > Sun.HORIZON;
    return { day, up, twi: !up && a > -6 };
  }

  /* ---------- Header: date, clocks ---------- */
  let shownDay = '';
  let shownClock = '';

  /* The head (the kit, 2026-12-06): "Sunday 6 December" as a small line, The Hague's time as the
   * big number. The sun's full stop and its glow went with the big date. */
  function renderHead(now, roll) {
    const today = ymd(now);
    const date = document.querySelector('.js-date');
    if (shownDay !== today) {
      shownDay = today;
      date.textContent = `${DAYS[weekday(today)]} ${+today.slice(8, 10)} ${MONTHS[+today.slice(5, 7) - 1]}`;
    }
    for (const el of document.querySelectorAll('[data-clock]')) {
      if (el.dataset.clock === 'here') continue;
      // The far clocks name the day when theirs is not ours: "Sun 19:00" at 01:00 on a Monday here.
      const d = ymd(now, ZONES[el.dataset.clock]);
      el.textContent = (d !== today ? SHORT[weekday(d)] + ' ' : '') + hm(now, ZONES[el.dataset.clock]);
    }
    const here = document.querySelector('[data-clock="here"]');
    const c = hm(now);
    if (c !== shownClock) {
      if (roll && shownClock) rollClock(here, shownClock, c);
      else here.textContent = c;
      shownClock = c;
    }
  }

  /* Only the digits that changed roll (the kit's move, 300 ms); the rest of the time stays still. */
  function rollClock(el, old, neu) {
    if (old.length !== neu.length) { el.textContent = neu; return; }
    el.innerHTML = [...neu].map((ch, i) => (ch === old[i] ? ch
      : `<span class="roll"><span class="r-old" aria-hidden="true">${old[i]}</span><span class="r-new">${ch}</span></span>`)).join('');
    // The spans stay a little past the 300 ms roll (it holds its last frame), then plain text again.
    setTimeout(() => { if (shownClock === neu) el.textContent = neu; }, 520);
  }

  /* One light theme since 2026-10-19 (the daylight strip board). sun.js sets it before the first paint. */
  function applyTheme() {
    document.documentElement.dataset.theme = 'light';
  }

  /* ---------- Since you last looked ----------
   * When the page is hidden (and every 30 minutes on a screen that stays open), the keys of
   * what it showed are kept on this device. Rows whose key was not there get a green tick
   * until the page is next hidden. The first ever open marks nothing, and more than six new
   * rows marks nothing either: that is a new day, not news. Never sent anywhere. */
  const SEEN_KEY = 'morning.seen.' + code;
  const SEEN_EVERY = 30 * MIN;
  let seen = store.get(SEEN_KEY); // { at, keys: [] }
  let fresh = new Set();
  const freshAt = new Map(); // key -> when it was first shown as new

  const todoKey = (text) => 't:' + text;
  const projKey = (x) => 'p:' + x.name + '|' + x.status + '|' + (x.status === 'live' ? '' : x.next || '');

  /* Every row that can be marked, with the date events fall on (for the window check). */
  function keysOf(data, now) {
    const out = [];
    if (ok(data.todos)) for (const i of data.todos.items.slice(1)) out.push({ key: todoKey(i.text) });
    for (const d of calendarDays(data, now)) for (const e of d.list) out.push({ key: e.key, date: d.date });
    if (ok(data.projects) && Array.isArray(data.projects.projects)) {
      for (const x of data.projects.projects) if (x.status !== 'parked') out.push({ key: projKey(x) });
    }
    return out;
  }

  function findFresh(data, now) {
    fresh = new Set();
    if (!data || !seen || !Array.isArray(seen.keys)) return;
    const had = new Set(seen.keys);
    // The calendar covers seven days; an event only counts as new if the last look covered its day too.
    const edge = addDays(ymd(seen.at), 6);
    const found = keysOf(data, now).filter((k) => !had.has(k.key) && !(k.date && k.date > edge)).map((k) => k.key);
    if (found.length > 6) return;
    for (const k of found) { fresh.add(k); if (!freshAt.has(k)) freshAt.set(k, Date.now()); }
  }

  function saveSeen() {
    const data = last && last.data;
    if (!data || $('app').hidden) return; // the cover was up: these rows were not looked at
    seen = { at: Date.now(), keys: keysOf(data, new Date()).map((k) => k.key) };
    store.set(SEEN_KEY, seen);
    fresh = new Set();
    freshAt.clear();
  }

  const isNew = (key) => (fresh.has(key) ? ' is-new' : '');

  /* ---------- The energy dial (approved 2026-10-21) ----------
   * Wired, Normal or Drained, held by the hub (paul-hub src/energy.js) and shared with To-do and Day.
   * Tapping the level that is on clears it. With a level on, Start with holds the hub's pick of the
   * tasks that fit it, with Not this one (skips it for this level) and Surprise me. The skip list
   * lives in memory and starts over when the level changes, from any app. The level is read on
   * return to the page and every minute while it shows; the last answer is kept on this device. */
  const EKEY = 'morning.energy.' + code;
  const LEVELS = [['wired', 'Wired', 12.5], ['normal', 'Normal', 7.25], ['drained', 'Drained', 2.5]];
  const LEVEL_NAME = { wired: 'Wired', normal: 'Normal', drained: 'Drained' };
  const LEVEL_FILL = { wired: 12.5, normal: 7.25, drained: 2.5 };
  const ENERGY_EVERY = 60 * 1000;
  let energy = store.get(EKEY); // { at, data: { level, setAt, until, source, pick } }
  let eSkip = []; // task ids turned down for eSkipLevel
  let eSkipLevel = null; // null until the first answer, so a reload starts a fresh round
  let eBusy = false; // a tap's request is out: a second tap sends nothing
  let eSeq = 0; // a poll that left before a tap's request is thrown away
  let answers = 0; // the hub's energy and dread answers this visit, counted, so the soundtrack knows which came last
  let eAnswer = 0;

  /* A battery: the kit's outline (its 24 grid cut to the band the battery fills), and the level inside it
   * as a data mark: a full bar for Wired, a sliver for Drained. */
  const battery = (fill) => `<svg class="batt" width="20" height="10" ${SVG_KIT.replace('0 0 24 24', '0 6 24 12')}>${KIT.battery}` +
    (fill ? `<g data-art><rect x="4.5" y="9.5" width="${fill}" height="5" rx="1" fill="currentColor" stroke="none"/></g>` : '') + '</svg>';

  /* The level now, or null once its time is up (the hub holds a level for a few hours). */
  function energyLevel(now = Date.now()) {
    const d = energy && energy.data;
    if (!d || !LEVEL_NAME[d.level]) return null;
    const until = Date.parse(d.until);
    return Number.isFinite(until) && until <= now ? null : d.level;
  }

  const dialHTML = (lv) => `<div class="dial" role="group" aria-label="Energy">${LEVELS.map(([k, word, fill]) =>
    `<button type="button" class="dial-btn" data-energy="${k}" aria-pressed="${lv === k}">${battery(fill)}<span>${word}</span></button>`).join('')}</div>`;

  /* Take an answer from the hub. A poll keeps the round in hand (the skips, a surprise) while the
   * level and the number of tasks that fit stay the same. */
  function applyEnergy(d, poll = false) {
    if (!d || typeof d !== 'object' || d.error || !('level' in d)) return;
    const held = energy && energy.data;
    if (d.level !== eSkipLevel) {
      eSkip = [];
      eSkipLevel = d.level;
    } else if (poll && held && held.level === d.level && held.pick && d.pick && held.pick.count === d.pick.count) {
      d = Object.assign({}, d, { pick: held.pick });
    }
    energy = { at: Date.now(), data: d };
    eAnswer = ++answers;
    store.set(EKEY, energy);
  }

  async function energyGet() {
    // Only the dial, the soundtrack and Restless? show the level: with all three off, nothing asks for it.
    if (off('energy') && off('soundtrack') && off('restless')) return;
    if (eBusy || document.hidden) return;
    const seq = ++eSeq;
    try {
      const r = await hubFetch(API +'/api/energy/' + code + '?pick=1', { cache: 'no-store' });
      if (!r.ok) return;
      const d = await r.json();
      if (seq !== eSeq || eBusy) return;
      applyEnergy(d, true);
      render();
    } catch (e) { /* the hub is away: keep what is on screen */ }
  }

  /* One request at a time; a double tap sends once. */
  async function energySend(path, body) {
    if (eBusy) return;
    eBusy = true;
    eSeq++;
    render();
    try {
      const r = await hubFetch(API +'/api/energy/' + code + path, {
        method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ source: 'morning' }, body)),
      });
      if (r.ok) applyEnergy(await r.json());
    } catch (e) { /* nothing changes on screen */ }
    eBusy = false;
    render();
    // A new level while a timer runs: read the timer again, so "Music for this?" follows the level
    // (the soundtrack, below). Not a poll: once, after the tap.
    if (!path && dreadRunning()) dreadGet();
  }

  document.addEventListener('click', (e) => {
    const dial = e.target.closest('button[data-energy]');
    const act = e.target.closest('button[data-pick]');
    if (!dial && !act) return;
    e.preventDefault();
    if (eBusy) return;
    if (dial) {
      const k = dial.dataset.energy;
      energySend('', { level: energyLevel() === k ? null : k });
      return;
    }
    const pick = energy && energy.data && energy.data.pick;
    const current = pick && pick.task ? pick.task.id : null;
    if (act.dataset.pick === 'skip' && current) {
      eSkip = [...eSkip, current];
      energySend('/pick', { mode: 'next', skip: eSkip, current, skipped: current });
    } else if (act.dataset.pick === 'surprise') {
      energySend('/pick', { mode: 'surprise', skip: eSkip, current });
    } else if (act.dataset.pick === 'again') {
      eSkip = [];
      energySend('/pick', { mode: 'next', skip: [], current: null });
    }
  });

  /* The pick's line under its name: Today or Soon, then its date the way Morning writes dates, and its time. */
  function pickMeta(task, now) {
    const parts = [task.section === 'soon' ? 'Soon' : 'Today'];
    const when = [];
    if (task.due && /^\d{4}-\d{2}-\d{2}$/.test(task.due) && !(task.section !== 'soon' && task.due === ymd(now))) when.push(+task.due.slice(8, 10) + ' ' + SHORT_MONTHS[+task.due.slice(5, 7) - 1]);
    if (task.time && /^\d{2}:\d{2}$/.test(task.time)) when.push(task.time);
    if (when.length) parts.push(when.join(' '));
    return parts.join(' · ');
  }

  /* With a level on and tasks that fit it: { level, pick }. Otherwise null, and Start with is as before. */
  function energyPick() {
    if (off('energy')) return null; // switched off: Start with is the first Today task, whatever the level
    const lv = energyLevel();
    const pick = lv && energy.data.pick;
    return pick && pick.count > 0 ? { level: lv, pick } : null;
  }

  /* ---------- The Dread meter (approved 2026-10-22) ----------
   * One timer at a time, held by the hub (paul-hub src/dread.js) and shared with To-do and Day.
   * Start on the pick starts it; while it runs, Start with holds that task (from whichever app
   * started it) with "Running since", How much do you dread it? (1 to 5, changeable), Skip (hides
   * the question on this screen) and Stop. Morning never sends done: ticking off happens in To-do,
   * and the hub settles the timer then. Read with the energy level, every minute and on return;
   * the last answer is kept on this device. Task names never go to the console. */
  const DKEY = 'morning.dread.' + code;
  const DREAD_HOURS = 4; // the hub stops a forgotten timer after this
  const SCALE = [1, 2, 3, 4, 5];
  const RUN_FROM = { todo: 'To-do', day: 'Day' };
  let dread = store.get(DKEY); // { at, running }
  let dSkipped = ''; // task|startedAt whose question was skipped on this screen
  let dBusy = false; // a tap's request is out: a second tap sends nothing
  let dSeq = 0; // a poll that left before a tap's request is thrown away
  let dAnswer = 0; // see `answers` above

  /* The timer that runs, or null (also once the hub would have stopped it). */
  function dreadRunning(now = Date.now()) {
    if (off('dread')) return null; // switched off: a timer from To-do or Day does not take Start with
    const r = dread && dread.running;
    if (!r || typeof r !== 'object' || typeof r.task !== 'string') return null;
    const at = Date.parse(r.startedAt);
    return Number.isFinite(at) && now - at < DREAD_HOURS * 3600000 ? r : null;
  }

  function applyDread(d) {
    if (!d || typeof d !== 'object' || d.error || !('running' in d)) return;
    // `offer` is the soundtrack's "Music for this?" (below), null without a timer or once answered.
    dread = { at: Date.now(), running: d.running && typeof d.running === 'object' ? d.running : null, offer: d.offer && typeof d.offer === 'object' ? d.offer : null };
    dAnswer = ++answers;
    store.set(DKEY, dread);
  }

  async function dreadGet() {
    if (off('dread')) return;
    if (dBusy || document.hidden) return;
    const seq = ++dSeq;
    try {
      const r = await hubFetch(API +'/api/dread/' + code, { cache: 'no-store' });
      if (!r.ok) return;
      const d = await r.json();
      if (seq !== dSeq || dBusy) return;
      applyDread(d);
      render();
      // The hub just settled a timer (ticked off elsewhere): the pick may have moved on too.
      if (d.stopped && d.stopped.done) energyGet();
    } catch (e) { /* the hub is away: keep what is on screen */ }
  }

  /* One request at a time; a double tap sends once. `then` puts the focus back after the strip changed. */
  async function dreadSend(path, body, then) {
    if (dBusy) return;
    dBusy = true;
    dSeq++;
    let again = false;
    try {
      const r = await hubFetch(API +'/api/dread/' + code + path, {
        method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ source: 'morning' }, body)),
      });
      if (r.ok) applyDread(await r.json());
      else again = r.status === 409; // that timer is no longer running: ask what is
    } catch (e) { /* nothing changes on screen */ }
    dBusy = false;
    render();
    if (then) then();
    if (again) dreadGet();
  }

  /* The line under the running task: when it started, and where when that was not Morning. */
  const runLine = (run) => {
    const at = Date.parse(run.startedAt);
    return `Running since ${hm(at)}` + (RUN_FROM[run.source] ? `, started in ${RUN_FROM[run.source]}` : '');
  };
  const runKey = (run) => run.task + '|' + run.startedAt;

  /* The question, five square numbers (the chosen one checked), Skip, and Stop on the right. */
  function dreadHTML(run) {
    const ask = dSkipped !== runKey(run);
    const chips = SCALE.map((n) => `<button type="button" class="dread-chip" role="radio" data-rate="${n}" aria-checked="${run.dread === n}"` +
      `${n === 1 ? ' aria-label="1, not at all"' : n === 5 ? ' aria-label="5, a lot"' : ''}>${n}</button>`).join('');
    return (ask ? '<span class="dread-q" id="dreadQ">How much do you dread it?</span>' : '') +
      `<div class="dread-row">${ask ? `<div class="dread-chips" role="radiogroup" aria-labelledby="dreadQ">${chips}</div>` +
        '<button type="button" class="dread-quiet" data-dread="skip">Skip</button>' : ''}` +
      '<button type="button" class="dread-quiet dread-stop" data-dread="stop" aria-label="Stop the timer">Stop</button></div>';
  }

  /* Focus the first of the selectors that is on the page. */
  const focusIn = (...sels) => { for (const s of sels) { const el = document.querySelector(s); if (el) { el.focus(); return; } } };

  document.addEventListener('click', (e) => {
    const b = e.target.closest('#start button[data-dread], #start button[data-rate]');
    if (!b) return;
    e.preventDefault();
    if (dBusy) return;
    const run = dreadRunning();
    if (b.dataset.rate) {
      const n = Number(b.dataset.rate);
      if (run) dreadSend('/rate', { task: run.task, dread: n }, () => focusIn(`#startDread [data-rate="${n}"]`));
      return;
    }
    const act = b.dataset.dread;
    if (act === 'start') {
      const p = energy && energy.data && energy.data.pick;
      if (!p || !p.task || !p.task.id) return;
      dSkipped = ''; // a new timer asks again
      dreadSend('/start', { task: p.task.id }, () => focusIn('#startDread [data-rate]'));
    } else if (act === 'skip' && run) {
      dSkipped = runKey(run);
      render();
      focusIn('#startDread [data-dread="stop"]');
    } else if (act === 'stop') {
      dreadSend('/stop', {}, () => (dreadRunning() ? focusIn('#startDread [data-dread="stop"]') : focusIn('#startActs [data-dread="start"]', '#startLink')));
    }
  });

  /* Left and right (or up and down) walk the five numbers; Enter or Space picks one. */
  document.addEventListener('keydown', (e) => {
    const chip = e.target.closest && e.target.closest('#startDread .dread-chip');
    const step = { ArrowLeft: -1, ArrowUp: -1, ArrowRight: 1, ArrowDown: 1 }[e.key];
    if (!chip || !step) return;
    e.preventDefault();
    const all = [...document.querySelectorAll('#startDread .dread-chip')];
    all[(all.indexOf(chip) + step + all.length) % all.length].focus();
  });

  /* ---------- The Energy soundtrack (approved 2026-10-24) ----------
   * The hub (paul-hub src/soundtrack.js) puts `play` on every energy answer: the level's first Spotify
   * playlist, or null. Under the dial, Play opens it in the Spotify app (a spotify: link, so on the PC
   * the desktop app opens: Paul's choice). Every Dread meter answer carries `offer` while a timer runs:
   * "Music for this?" at the foot of Start with, with Not now. Both come from answers Morning reads
   * anyway, so nothing polls for them. Playlists are set up in To-do only; Morning sends played and
   * notnow, and on Play also asks the hub to start the playlist through Spotify's Web API (paul-hub
   * src/spotify.js, approved 2026-10-24). Nothing plays without a tap. Playlist names never go to the console. */
  const SPOTIFY = /^spotify:playlist:[A-Za-z0-9]{22}$/;
  const sGone = new Set(); // timers (their startedAt) whose offer was answered on this screen: hidden at once

  /* A play or an offer from an answer, checked: a level, a name and a playlist link, or null. */
  function cleanPlay(p) {
    if (!p || typeof p !== 'object' || !LEVEL_NAME[p.level] || typeof p.uri !== 'string' || !SPOTIFY.test(p.uri)) return null;
    const title = typeof p.title === 'string' ? p.title.replace(/\s+/g, ' ').trim().slice(0, 60) : '';
    return title ? { level: p.level, title, uri: p.uri } : null;
  }

  /* Play for the level on the dial, or null (no level, its time is up, or no playlist for it). */
  function playNow() {
    if (off('soundtrack')) return null;
    const lv = energyLevel();
    const p = lv && cleanPlay(energy.data.play);
    return p && p.level === lv ? p : null;
  }

  /* "Music for this?" for the timer that runs, or null. Whether it stands comes from the Dread meter's
   * answer; which playlist from whichever answer came last, so after a level change (the dial here, or
   * To-do) it is the new level's playlist, and nothing when that level has none. */
  function offerNow(run) {
    if (off('soundtrack')) return null;
    const o = run && dread && dread.offer && dread.offer.startedAt === run.startedAt ? cleanPlay(dread.offer) : null;
    if (!o || sGone.has(run.startedAt)) return null;
    const p = eAnswer > dAnswer ? playNow() : o;
    return p ? Object.assign({}, p, { startedAt: run.startedAt }) : null;
  }

  /* The green disc with the kit's play in it, white (a size above the old triangle's, so it stands as tall). */
  const disc = (size) => `<span class="play-disc" aria-hidden="true">${kit('play', size)}</span>`;
  const playHTML = (p) => (p ? `<a class="play" href="${esc(p.uri)}" data-play="dial" data-level="${p.level}" title="${esc(p.title)}" aria-label="Play ${esc(p.title)} in the Spotify app">` +
    `${disc(12)}<span class="play-text"><span class="play-title">${esc(p.title)}</span><span class="play-sub">Spotify app</span></span></a>` : '');
  const offerHTML = (o) => `<a class="music-go" href="${esc(o.uri)}" data-play="offer" data-level="${o.level}" data-started="${esc(o.startedAt)}">` +
    `${disc(13)}<span class="music-text">Music for this? <b>${esc(o.title)}</b><span class="sr">, plays in the Spotify app</span></span></a>` +
    `<button type="button" class="dread-quiet music-not" data-music="notnow" data-started="${esc(o.startedAt)}">Not now</button>`;

  /* One small POST to the hub that never holds the link up, and whose answer nobody waits for.
   * keepalive, so it still goes while the Spotify app takes over; sent as plain text, so there is no
   * preflight for a keepalive request to wait on (the hub reads the body as JSON whatever the type). */
  function hubPost(path, body) {
    try {
      hubFetch(API +path, {
        method: 'POST', cache: 'no-store', keepalive: true, headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body),
      }).catch(() => {});
    } catch (e) { /* never in the way of the link */ }
  }
  const soundSend = (path, body) => hubPost('/api/soundtrack/' + code + '/' + path, Object.assign({ source: 'morning' }, body));

  /* Which Spotify the hub should start the music on (paul-hub src/spotify.js): the phone's on an
   * iPhone, iPad, iPod or Android (an iPad that calls itself a Mac gives itself away by its touch
   * screen), the computer's everywhere else. */
  function deviceKind() {
    const ua = navigator.userAgent || '';
    return /iPhone|iPad|iPod|Android/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) ? 'phone' : 'computer';
  }

  document.addEventListener('click', (e) => {
    const a = e.target.closest && e.target.closest('a[data-play]');
    if (a) {
      // The link opens Spotify by itself: no preventDefault here, ever. At the same tap the hub is
      // asked to really start the playlist on this kind of device (it waits for the app to come up).
      const level = LEVEL_NAME[a.dataset.level] ? a.dataset.level : null;
      if (!level) return;
      const uri = a.getAttribute('href');
      if (SPOTIFY.test(uri)) hubPost('/api/spotify/' + code + '/play', { uri, kind: deviceKind() });
      const offer = offerNow(dreadRunning());
      if (a.dataset.play === 'offer') soundSend('played', { level, startedAt: a.dataset.started, from: 'offer' });
      else soundSend('played', { level, from: 'dial' });
      // The music is on: the hub drops the offer after any Play, and so does this screen, once the link has gone.
      if (offer) {
        sGone.add(offer.startedAt);
        setTimeout(() => { render(); if (a.dataset.play === 'offer') focusIn('#startDread [data-dread="stop"]'); }, 0);
      }
      return;
    }
    const b = e.target.closest && e.target.closest('#start button[data-music="notnow"]');
    if (!b) return;
    e.preventDefault();
    const at = b.dataset.started;
    if (!at || sGone.has(at)) return;
    sGone.add(at);
    soundSend('notnow', { startedAt: at });
    render();
    focusIn('#startDread [data-dread="stop"]');
  });

  /* ---------- Restless? (approved 2026-10-24, wave 2 Phase 4) ----------
   * Paul's list of things to do with spare energy, held by the hub (paul-hub src/restless.js). The card
   * shows only while the energy level is wired. Before Go: how long he has, from today's next timed
   * event (30 min, 1 h, until that event, or All evening; with nothing else on today, All evening).
   * Go picks one that fits. Another turns it down for this round (the round's ids go along, so nothing
   * comes twice), Not for me hides it until tomorrow, Done logs it; those two go back to Go with a short
   * line, and the round starts over. Add one is a small form where only What is needed. The whole list,
   * with Edit and Delete, is restless/. Read when the card appears; item names never go to the console. */
  const R_KIND = { move: 'Move', build: 'Build', outside: 'Outside', social: 'Social', learn: 'Learn', home: 'Home' };
  const R_ID = /^[a-z0-9]{12}$/;
  let rOn = false; // the card is showing (the level is wired)
  let rItem = null; // the one picked, or null before Go
  let rShown = []; // ids shown this round, sent with Another
  let rFit = 0; // how many fitted when it was picked
  let rDark = false; // the hub left outside things out: it is dark in The Hague
  let rChip = null; // the time chosen: '30', '60', 'until' or 'all' (null: the default)
  let rMins = null; // the minutes that went with the pick
  let rLabel = ''; // and its words, for "Picked from 6 that fit 1 h 40"
  let rMsg = ''; // the short line: done, not for me, nothing fits, the hub away
  let rTotal = null; // how many are on the list (null: not known yet)
  let rBusy = false; // a request is out: a second tap sends nothing
  let rfBusy = false;

  /* 45 -> "45 min", 100 -> "1 h 40", 120 -> "2 h". */
  const spanText = (m) => (m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ' ' + String(m % 60).padStart(2, '0') : ''}`);

  /* An item from the hub, checked: its id and words, or null. */
  function restItem(it) {
    if (!it || typeof it !== 'object' || typeof it.id !== 'string' || !R_ID.test(it.id) || typeof it.text !== 'string' || !it.text.trim()) return null;
    return { id: it.id, text: it.text.trim(), kind: R_KIND[it.kind] ? it.kind : null, mins: Number.isFinite(it.mins) ? it.mins : null,
      place: it.place === 'inside' || it.place === 'outside' ? it.place : null, costs: typeof it.costs === 'boolean' ? it.costs : null };
  }
  /* "Move · 45 min · outside · free": what is known, nothing for what is not. */
  const restMeta = (it) => [R_KIND[it.kind], it.mins ? (it.mins >= 120 ? '2 h+' : spanText(it.mins)) : '', it.place || '',
    it.costs === true ? 'costs money' : it.costs === false ? 'free' : ''].filter(Boolean).join(' · ');

  /* Today's next timed event: { mins until it, at, title }, or null when nothing else is on today. */
  function restFree(data, now) {
    if (!data) return null;
    const t = now.valueOf();
    const today = ymd(now);
    const list = (calendarDays(data, now).find((d) => d.date === today) || { list: [] }).list;
    const nx = list.find((e) => !e.allDay && e.s > t);
    return nx ? { mins: Math.max(1, Math.floor((nx.s - t) / MIN)), at: hm(nx.s), title: nx.title } : null;
  }

  /* The time chips, the gap to the next event among them when there is one. */
  function restChips(free) {
    const out = [{ k: '30', label: '30 min', mins: 30, words: '30 min' }, { k: '60', label: '1 h', mins: 60, words: '1 h' }];
    if (free) out.push({ k: 'until', label: 'until ' + free.at, mins: free.mins, words: spanText(free.mins) });
    out.push({ k: 'all', label: 'All evening', mins: null, words: 'all evening' });
    return out;
  }

  function restReset(msg = '') {
    rItem = null;
    rShown = [];
    rFit = 0;
    rMsg = msg;
  }

  async function restPost(path, body) {
    const r = await hubFetch(API +'/api/restless/' + code + '/' + path, {
      method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ source: 'morning' }, body)),
    });
    let out = null;
    try { out = await r.json(); } catch (e) { /* none */ }
    return { ok: r.ok, out };
  }

  /* How many are on the list, so an empty list says so before Go. */
  async function restCount() {
    try {
      const r = await hubFetch(API +'/api/restless/' + code, { cache: 'no-store' });
      if (!r.ok) return;
      const d = await r.json();
      rTotal = d && d.counts && Number.isFinite(d.counts.total) ? d.counts.total : Array.isArray(d.items) ? d.items.length : rTotal;
      render();
    } catch (e) { /* the hub is away: Go still tries */ }
  }

  async function restPick(another) {
    if (rBusy) return;
    if (!another) {
      const c = restChips(restFree(last && last.data, new Date())).find((x) => x.k === rChip) || { mins: null, words: 'all evening' };
      rMins = c.mins;
      rLabel = c.words;
      rShown = [];
    }
    const turned = another && rItem ? rItem.id : null;
    rBusy = true;
    rMsg = '';
    render();
    let focus = null;
    try {
      const { ok, out } = await restPost('pick', turned ? { mins: rMins, skip: rShown, another: turned } : { mins: rMins, skip: [] });
      if (ok && out && 'item' in out) {
        const it = restItem(out.item);
        rDark = !!out.dark;
        if (it) {
          rItem = it;
          rFit = Number(out.fit) || 1;
          rShown.push(it.id);
          rTotal = Math.max(rTotal || 0, 1);
          focus = another ? '#restPicked [data-rest="another"]' : '#restPicked [data-rest="done"]';
        } else if (another) {
          restReset('That’s all that fits. Try more time.');
          focus = '#restGoBtn';
        } else {
          rMsg = `Nothing fits ${rLabel}. Try more time.`;
          rBusy = false;
          await restCount();
          if (rTotal === 0) rMsg = '';
          focus = rTotal === 0 ? '#restAdd' : '#restGoBtn';
        }
      } else rMsg = 'Couldn’t pick one. Try again.';
    } catch (e) { rMsg = 'Can’t reach the hub. Try again.'; }
    rBusy = false;
    render();
    if (focus) focusIn(focus);
  }

  /* Done or Not for me: a short line, then back to Go and a new round. */
  async function restMark(kind) {
    const it = rItem;
    if (!it || rBusy) return;
    rBusy = true;
    rMsg = '';
    render();
    let back = false;
    try {
      const { ok } = await restPost(kind, { id: it.id });
      if (ok) { restReset(kind === 'done' ? `Done: ${it.text}.` : `Not for me today: ${it.text}.`); back = true; }
      else rMsg = 'Not saved. Try again.';
    } catch (e) { rMsg = 'Can’t reach the hub. Nothing changed, try again.'; }
    rBusy = false;
    render();
    if (back) focusIn('#restGoBtn');
  }

  function renderRestless(data, now) {
    const box = $('restless');
    if (off('restless')) { box.hidden = true; return; }
    const on = energyLevel() === 'wired';
    if (on !== rOn) {
      rOn = on;
      restReset();
      if (on) restCount();
    }
    box.hidden = !on;
    if (!on) return;
    $('restList').href = 'restless/?c=' + encodeURIComponent(code);
    const free = restFree(data, now);
    const line = free ? `You have ${spanText(free.mins)} until ${cap(free.title)}` : 'Nothing else on today';
    if ($('restFree').textContent !== line) $('restFree').textContent = line;
    const chips = restChips(free);
    if (!chips.some((c) => c.k === rChip)) rChip = free ? 'until' : 'all';
    const had = $('restChips').contains(document.activeElement) ? document.activeElement.dataset.chip : null;
    if (setHTML($('restChips'), chips.map((c) => `<button type="button" class="rest-chip" data-chip="${c.k}" aria-pressed="${c.k === rChip}">${esc(c.label)}</button>`).join('')) && had) {
      focusIn(`#restChips [data-chip="${had}"]`);
    }
    const adding = !$('restForm').hidden;
    const empty = rTotal === 0 && !rItem;
    $('restGo').hidden = !!rItem || empty || adding;
    $('restPicked').hidden = !rItem || adding;
    $('restEmpty').hidden = !empty || adding;
    $('restMsg').hidden = !rMsg;
    if ($('restMsg').textContent !== rMsg) $('restMsg').textContent = rMsg;
    let fit = '';
    if (rItem) {
      const strip = $('restStrip');
      const name = cap(rItem.text);
      if (strip.firstChild.textContent !== name) strip.firstChild.textContent = name;
      strip.lastChild.textContent = restMeta(rItem);
      strip.lastChild.hidden = !strip.lastChild.textContent;
      fit = (rFit === 1 ? `The only one that fits ${rLabel}` : `Picked from ${rFit} that fit ${rLabel}`) + (rDark ? ', nothing outside after dark' : '');
    }
    if ($('restFit').textContent !== fit) $('restFit').textContent = fit;
    box.querySelector('.rest-foot').hidden = adding;
    for (const b of box.querySelectorAll('#restGo button, #restPicked button')) b.disabled = rBusy;
  }

  $('restless').addEventListener('click', (e) => {
    const chip = e.target.closest('[data-chip]');
    if (chip) {
      rChip = chip.dataset.chip;
      render();
      return;
    }
    const fb = e.target.closest('#restForm [data-rf] button');
    if (fb) {
      const on = fb.getAttribute('aria-pressed') !== 'true';
      for (const x of fb.parentElement.querySelectorAll('button')) x.setAttribute('aria-pressed', String(x === fb && on));
      return;
    }
    if (e.target.closest('#restAdd')) { restForm(true); return; }
    const b = e.target.closest('[data-rest]');
    if (!b || b.disabled) return;
    const act = b.dataset.rest;
    if (act === 'go') restPick(false);
    else if (act === 'another') restPick(true);
    else if (act === 'done' || act === 'notforme') restMark(act);
    else if (act === 'cancel') restForm(false);
  });

  /* Add one: open (the focus on What) or close (the draft and the chips cleared, the focus back on Add one). */
  function restForm(on) {
    const form = $('restForm');
    form.hidden = !on;
    $('restAdd').setAttribute('aria-expanded', String(on));
    if (!on) {
      form.reset();
      for (const x of form.querySelectorAll('[data-rf] button')) x.setAttribute('aria-pressed', 'false');
      rfError('');
    }
    render();
    if (on) $('rfText').focus();
    else focusIn('#restAdd');
  }
  function rfError(words) {
    $('rfErr').textContent = words;
    $('rfErr').hidden = !words;
    if (words) $('rfText').setAttribute('aria-invalid', 'true'); else $('rfText').removeAttribute('aria-invalid');
  }
  $('restForm').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); restForm(false); } });
  $('rfText').addEventListener('input', () => { if ($('rfText').value.trim()) rfError(''); });
  $('restForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (rfBusy) return;
    const text = $('rfText').value.replace(/\s+/g, ' ').trim();
    if (!text) { rfError('What is it? A few words are enough.'); $('rfText').focus(); return; }
    const body = { text };
    for (const seg of $('restForm').querySelectorAll('[data-rf]')) {
      const b = seg.querySelector('[aria-pressed="true"]');
      if (!b) continue;
      const v = b.dataset.v;
      body[seg.dataset.rf] = seg.dataset.rf === 'mins' ? Number(v) : seg.dataset.rf === 'costs' ? v === 'true' : v;
    }
    rfBusy = true;
    $('rfSend').disabled = true;
    rfError('');
    let added = false;
    try {
      const { ok, out } = await restPost('add', body);
      if (ok && out && out.item) added = true;
      else rfError(out && typeof out.error === 'string' && out.error ? `Not added: ${out.error}` : 'Not added. Try again.');
    } catch (err) {
      rfError('Can’t reach the hub. Nothing was added, try again.');
    }
    rfBusy = false;
    $('rfSend').disabled = false;
    if (!added) return;
    rTotal = (rTotal || 0) + 1;
    rMsg = `Added: ${text}.`;
    restForm(false);
  });

  /* ---------- Time to decide (Archive, approved 2026-10-22: Direction D, plain) ----------
   * The hub (paul-hub src/archive.js) lists the tasks passed on 5 or more times, most first. The card
   * shows the first one only, with "Passed on N times": Do it now (the Dread meter's Start, then the
   * running strip as today), Hand it off (a Waiting on item with handoff: true; Morning cannot tick a
   * task, so the task stays in To-do and this screen stops asking about it), Archive (an optional note
   * of up to 80 characters; the task leaves the list) and Later (hidden until the next skip). Read with
   * the energy level, every minute and on return; the last answer is kept on this device.
   * "Archived (N)" opens the ledger, where Restore puts a task back in Soon. Task names and notes
   * never go to the console. */
  const AKEY = 'morning.archive.' + code;
  const HKEY = 'morning.handed.' + code;
  const NOTE_MAX = 80;
  let arch = store.get(AKEY); // { at, data: { due, archived, limit } }
  let handed = store.get(HKEY) || {}; // task id -> when it was handed off on this device
  const aGone = new Set(); // later or archived here: off the card until the hub agrees
  let aBusy = false; // a request is out: the buttons send nothing
  let aSeq = 0; // a poll that left before a tap's request is thrown away
  let aMode = ''; // '' | 'archive' | 'hand': the panel that is open
  let aTask = ''; // the task the open panel (and its draft) belongs to
  let aNames = null; // the last names used in Waiting on, from the hub, once per page
  const dh = { channel: 'email', days: 7 }; // Paul's defaults (2026-10-21)

  function applyArchive(d) {
    if (!d || typeof d !== 'object' || d.error || !Array.isArray(d.due)) return;
    const due = d.due.filter((x) => x && typeof x.task === 'string' && typeof x.name === 'string' && x.name);
    arch = { at: Date.now(), data: { due, archived: Math.max(0, Number(d.archived) || 0), limit: Number(d.limit) || 5 } };
    store.set(AKEY, arch);
    // Once the hub stops listing a task (ticked in To-do, archived, a Later it took), forget it here.
    const ids = new Set(due.map((x) => x.task));
    for (const id of [...aGone]) if (!ids.has(id)) aGone.delete(id);
    let changed = false;
    for (const id of Object.keys(handed)) if (!ids.has(id) || Date.now() - handed[id] > 30 * 864e5) { delete handed[id]; changed = true; }
    if (changed) store.set(HKEY, handed);
  }

  /* The tasks to decide on, the hub's order; not one acted on here, nor the one a timer runs on. */
  function decideList(now = Date.now()) {
    const d = arch && arch.data;
    if (!d) return [];
    const run = dreadRunning(now);
    return d.due.filter((x) => !aGone.has(x.task) && !handed[x.task] && !(run && run.task === x.task));
  }
  const archivedCount = () => (arch && arch.data ? arch.data.archived : 0);

  async function archiveGet() {
    if (aBusy || document.hidden) return;
    const seq = ++aSeq;
    try {
      const r = await hubFetch(API +'/api/archive/' + code, { cache: 'no-store' });
      if (!r.ok) return;
      const d = await r.json();
      if (seq !== aSeq || aBusy) return;
      applyArchive(d);
      render();
    } catch (e) { /* the hub is away: keep what is on screen */ }
  }

  /* A 404 means the task is already gone (or no longer archived): what was asked for has happened. */
  async function archivePost(path, body) {
    const r = await hubFetch(API +'/api/archive/' + code + '/' + path, {
      method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ source: 'morning' }, body)),
    });
    if (!r.ok && r.status !== 404) throw new Error('status ' + r.status);
    try { return await r.json(); } catch (e) { return {}; }
  }

  let aToastT = 0;
  function decideToast(words) {
    const el = $('decideToast');
    clearTimeout(aToastT);
    el.firstChild.textContent = words;
    el.hidden = false;
    aToastT = setTimeout(() => { el.hidden = true; render(); }, 6000);
  }
  function decideError(words) {
    $('decideErr').textContent = words;
    $('decideErr').hidden = !words;
  }
  function dhError(words) {
    $('dhErr').textContent = words;
    $('dhErr').hidden = !words;
  }

  /* Open a panel in place of the buttons, or close it (`back` puts the focus on the button that opened it). */
  function decidePanel(mode, task, back = true) {
    const was = aMode;
    if (mode && task !== aTask) {
      // A new task: the drafts start over.
      $('decideArch').reset();
      $('decideHand').reset();
      dh.channel = 'email';
      dh.days = 7;
      dhSync();
      dhError('');
    }
    aMode = mode;
    if (mode) { aTask = task; clearTimeout(aToastT); $('decideToast').hidden = true; } // the last toast is old news
    $('decideArch').hidden = mode !== 'archive';
    $('decideHand').hidden = mode !== 'hand';
    $('decideActs').hidden = !!mode;
    for (const b of $('decideActs').querySelectorAll('[aria-expanded]')) b.setAttribute('aria-expanded', String(b.dataset.decide === mode));
    if (mode === 'archive') $('daNote').focus();
    else if (mode === 'hand') { dhNamesShow(); $('dhWho').focus(); }
    else if (back && was) focusIn(`#decideActs [data-decide="${was === 'hand' ? 'hand' : 'archive'}"]`);
  }

  function dhSync() {
    for (const seg of $('decideHand').querySelectorAll('[data-dh]')) {
      for (const b of seg.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.v === String(dh[seg.dataset.dh])));
    }
    const who = $('dhWho').value.trim().toLowerCase();
    for (const b of $('dhNames').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.name.toLowerCase() === who));
  }

  /* Chips of the last names used: the hub's list once per page, or the names on Morning's Waiting on card. */
  function dhNamesShow() {
    const own = waitItems((waitOf(last && last.data) || {}).items).map((x) => x.who);
    const names = [...new Set([...(aNames || []), ...own].map((n) => String(n).trim()).filter(Boolean))].slice(0, 6);
    setHTML($('dhNames'), names.map((n) => `<button type="button" class="dh-name" data-name="${esc(n)}" aria-pressed="false">${esc(n)}</button>`).join(''));
    $('dhNames').hidden = !names.length;
    dhSync();
    if (aNames) return;
    aNames = [];
    hubFetch(API +'/api/waiting/' + code, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : null)).then((d) => {
      if (!d || !Array.isArray(d.names)) return;
      aNames = d.names.filter((n) => typeof n === 'string');
      if (aMode === 'hand') dhNamesShow();
    }).catch(() => {});
  }

  function renderDecide(data, now) {
    const box = $('decide');
    const list = decideList(now.valueOf());
    let x = list[0] || null;
    // An open panel stays with its task while that task is still to decide on.
    if (aMode) {
      const held = list.find((t) => t.task === aTask);
      if (held) x = held;
      else decidePanel('', '', false);
    }
    box.hidden = !x && $('decideToast').hidden;
    $('decideBody').hidden = !x;
    const n = archivedCount();
    $('archLink').hidden = !n;
    $('archLink').textContent = `Archived (${n})`;
    if (!x) { $('decidePassed').textContent = ''; return; }
    box.dataset.task = x.task;
    const passed = `Passed on ${x.skips} times`;
    if ($('decidePassed').textContent !== passed) $('decidePassed').textContent = passed;
    const name = cap(x.name);
    const strip = $('decideStrip');
    if (strip.firstChild.textContent !== name) strip.firstChild.textContent = name;
    const meta = [SECTION_NAME[x.section] || cap(String(x.section || 'Soon'))];
    // Today's tasks come with Morning's data: a date on the task shows too.
    const t = data && ok(data.todos) ? data.todos.items.find((i) => taskName(i.text).name === name) : null;
    if (t && taskName(t.text).due) meta.push(taskName(t.text).due);
    strip.lastChild.textContent = meta.join(' · ');
    for (const b of box.querySelectorAll('button[data-decide], #daSend, #dhSend')) b.disabled = aBusy;
  }

  /* Later, Archive and Hand it off take the task off this card at once; a failure brings it back. */
  async function decideAct(kind) {
    const task = aTask || $('decide').dataset.task;
    const x = decideList().find((t) => t.task === task);
    if (!x || aBusy) return;
    aBusy = true;
    aSeq++;
    decideError('');
    render();
    let okay = false;
    let words = '';
    try {
      if (kind === 'later') {
        await archivePost('later', { task });
        aGone.add(task);
        words = 'Later. It comes back after the next skip.';
      } else if (kind === 'archive') {
        const note = $('daNote').value.replace(/\s+/g, ' ').trim().slice(0, NOTE_MAX);
        await archivePost('archive', note ? { task, note } : { task });
        aGone.add(task);
        if (arch && arch.data) { arch.data.archived++; store.set(AKEY, arch); }
        words = 'Archived. Restore it from Archived if you need it back.';
      } else {
        words = await handOff(x);
        if (!words) { aBusy = false; render(); return; } // the form says what went wrong
      }
      okay = true;
    } catch (e) {
      decideError('Couldn’t save that. Try again.');
    }
    aBusy = false;
    if (okay) {
      decidePanel('', '', false);
      decideToast(words);
    }
    render();
    if (okay) {
      // Do it now is the Dread meter's: with that switched off, Hand it off comes first.
      focusIn(`#decideBody:not([hidden]) [data-decide="${off('dread') ? 'hand' : 'now'}"]`, '#startLink');
      if (kind !== 'later') load(); // the list (and Waiting on) changed
      archiveGet();
    }
  }

  /* Hand it off: a Waiting on item for the task, marked handoff. Returns the toast's words, or '' when
   * the form shows an error instead. */
  async function handOff(x) {
    const who = $('dhWho').value.trim();
    if (!who) {
      $('dhWho').setAttribute('aria-invalid', 'true');
      dhError('Who is needed.');
      $('dhWho').focus();
      return '';
    }
    $('dhWho').removeAttribute('aria-invalid');
    dhError('');
    const body = { who, what: x.name, channel: dh.channel, chaseDays: dh.days, sourceItem: x.task, handoff: true, source: 'morning' };
    let r;
    try {
      r = await hubFetch(API +'/api/waiting/' + code, {
        method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
    } catch (e) {
      dhError('Can’t reach the hub. Nothing was handed off, try again.');
      return '';
    }
    let out = null;
    try { out = await r.json(); } catch (e) { /* not JSON */ }
    if (r.status === 409) { dhError('This task is already in Waiting on.'); return ''; }
    if (!r.ok || !out || !out.item) {
      dhError(out && typeof out.error === 'string' && out.error ? `Not handed off: ${out.error}` : 'Not handed off. Try again.');
      return '';
    }
    waitInsert(out.item);
    handed[x.task] = Date.now();
    store.set(HKEY, handed);
    return `Handed off to ${who}. It is ticked off and in Waiting on.`;
  }

  $('decide').addEventListener('click', (e) => {
    const chip = e.target.closest('#dhNames button[data-name]');
    if (chip) { $('dhWho').value = chip.dataset.name; $('dhWho').removeAttribute('aria-invalid'); dhError(''); dhSync(); return; }
    const seg = e.target.closest('[data-dh] button');
    if (seg) {
      const k = seg.closest('[data-dh]').dataset.dh;
      dh[k] = k === 'days' ? Number(seg.dataset.v) : seg.dataset.v;
      dhSync();
      return;
    }
    const b = e.target.closest('button[data-decide]');
    if (!b || aBusy) return;
    const act = b.dataset.decide;
    const task = $('decide').dataset.task;
    if (act === 'back') { decidePanel(''); return; }
    if (act === 'archive' || act === 'hand') { decidePanel(act, task); return; }
    if (act === 'later') { aTask = task; decideAct('later'); return; }
    if (act === 'now' && task && !off('dread')) {
      // Do it now: the Dread meter's Start; the strip above then holds the task, running.
      dSkipped = '';
      decideError('');
      dreadSend('/start', { task }, () => (dreadRunning() ? focusIn('#startDread [data-rate]', '#startLink') : decideError('Couldn’t start it. Try again.')));
    }
  });
  $('dhWho').addEventListener('input', () => { if ($('dhWho').value.trim()) { $('dhWho').removeAttribute('aria-invalid'); dhError(''); } dhSync(); });
  $('decideArch').addEventListener('submit', (e) => { e.preventDefault(); decideAct('archive'); });
  $('decideHand').addEventListener('submit', (e) => { e.preventDefault(); decideAct('hand'); });
  for (const f of ['decideArch', 'decideHand']) {
    $(f).addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); decidePanel(''); } });
  }

  /* ---------- Archived: the ledger (a dialog) ---------- */
  let ledger = null; // { items } once read, 'error' when the hub did not answer
  const ledgerBusy = new Set();
  let lgToastT = 0;
  const lgDate = (ms) => (Number.isFinite(ms) ? dm(ymd(ms)) : '–');

  function renderLedger() {
    const box = $('ledgerBody');
    if (ledger === null) { setHTML(box, emptyRow('Loading…')); return; }
    if (ledger === 'error') { setHTML(box, retryRow('Can’t reach the hub.').replace('data-retry', 'data-ledger-retry')); return; }
    const items = ledger.items;
    if (!items.length) { setHTML(box, emptyRow('Nothing archived.')); return; }
    const rows = items.map((x) => {
      const name = esc(cap(x.name || 'A task'));
      const busy = ledgerBusy.has(x.task) ? ' disabled' : '';
      return `<tbody class="lg-item"><tr class="lg-row"><th scope="row" class="lg-name">${name}</th>` +
        `<td class="lg-added" data-k="Added">${esc(lgDate(x.added))}</td><td class="lg-off" data-k="Off">${esc(lgDate(Date.parse(x.archived)))}</td>` +
        `<td class="lg-skips" data-k="Skips">${esc(Number(x.skips) || 0)}</td>` +
        `<td class="lg-act"><button type="button" class="pbtn pbtn-done" data-restore="${esc(x.task)}" aria-label="Restore: ${name}"${busy}>Restore</button></td></tr>` +
        (x.note ? `<tr class="lg-note"><td colspan="5">${esc(x.note)}</td></tr>` : '') + '</tbody>';
    }).join('');
    setHTML(box, `<table class="lg"><thead><tr><th scope="col">Task</th><th scope="col">Added</th><th scope="col">Off</th><th scope="col">Skips</th>` +
      `<th scope="col"><span class="sr">Restore</span></th></tr></thead>${rows}</table>`);
  }

  async function ledgerGet() {
    try {
      const r = await hubFetch(API +'/api/archive/' + code + '/list', { cache: 'no-store' });
      if (!r.ok) throw new Error('status ' + r.status);
      const d = await r.json();
      ledger = { items: (Array.isArray(d.items) ? d.items : []).filter((x) => x && typeof x.task === 'string') };
    } catch (e) {
      ledger = 'error';
    }
    renderLedger();
  }

  function ledgerOpen() {
    const dlg = $('ledger');
    Views.view('sheet:ledger');
    ledger = null;
    $('ledgerToast').hidden = true;
    renderLedger();
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
    ledgerGet();
  }

  document.addEventListener('click', (e) => {
    const open = e.target.closest('[data-ledger]');
    if (open) { e.preventDefault(); ledgerOpen(); }
  });
  $('ledger').addEventListener('click', async (e) => {
    if (e.target.closest('[data-ledger-close]')) { $('ledger').close(); return; }
    if (e.target.closest('[data-ledger-retry]')) { ledger = null; renderLedger(); ledgerGet(); return; }
    const b = e.target.closest('button[data-restore]');
    if (!b || ledgerBusy.has(b.dataset.restore)) return;
    const task = b.dataset.restore;
    ledgerBusy.add(task);
    renderLedger();
    let words;
    try {
      await archivePost('restore', { task });
      if (ledger && ledger.items) ledger.items = ledger.items.filter((x) => x.task !== task);
      if (arch && arch.data) { arch.data.archived = Math.max(0, arch.data.archived - 1); store.set(AKEY, arch); }
      words = 'Back in Soon.';
    } catch (err) {
      words = 'Couldn’t restore that. Try again.';
    }
    ledgerBusy.delete(task);
    renderLedger();
    const t = $('ledgerToast');
    clearTimeout(lgToastT);
    t.firstChild.textContent = words;
    t.hidden = false;
    lgToastT = setTimeout(() => { t.hidden = true; }, 6000);
    focusIn('#ledgerBody [data-restore]', '#ledger [data-ledger-close]');
    render();
    if (words === 'Back in Soon.') { load(); archiveGet(); }
  });
  // The opener may have been rebuilt meanwhile: after the dialog's own focus return, find it again.
  $('ledger').addEventListener('close', () => setTimeout(() => focusIn('#decide:not([hidden]) #archLink:not([hidden])', '#todayList [data-ledger]', '#startLink'), 0));

  /* ---------- The Oracle question (Phase 6, approved 2026-10-22) ----------
   * Once a week, on Sunday morning, the hub (paul-hub src/oracle.js) asks Paul one question about his
   * week. On Sundays it sits on top of the Week view (data.week.oracle) with the answer box; after
   * Save answer it shows "You said" with Change, after Not this week "Put aside.". On the other days,
   * and on Sunday's Today, one line under the header while the newest question is still open
   * (GET /api/oracle/:code, read on opening, every minute and on return), with Answer opening the same
   * box in place. Both write through POST /api/oracle/:code/(answer | aside). The card and the line
   * share one draft. No question, or a failed read, shows nothing. The question and the answer never
   * go to the console. */
  const ANSWER_MAX = 1000;
  let oracle = null; // { current } from the last good read
  let oBusy = false; // a request is out: the buttons send nothing
  let oSeq = 0; // a read that left before a tap's request is thrown away
  let orEditing = false; // the Sunday card's box is open again over an answer (Change)
  let olOpenFor = ''; // the week whose box is open on the line
  let olDoneT = 0;
  let oDraft = { week: '', text: '' };

  const oracleOk = (x) => !!x && typeof x === 'object' && typeof x.week === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x.week) &&
    typeof x.question === 'string' && !!x.question.trim();
  const setText = (el, t) => { if (el.textContent !== t) el.textContent = t; };
  const pastHref = () => 'oracle/?c=' + encodeURIComponent(code);

  function applyOracle(d) {
    if (!d || typeof d !== 'object' || d.error || !('current' in d)) return;
    oracle = { current: oracleOk(d.current) && d.current.state === 'open' ? d.current : null };
  }

  async function oracleGet() {
    if (oBusy || document.hidden) return;
    const seq = ++oSeq;
    try {
      const r = await hubFetch(API +'/api/oracle/' + code, { cache: 'no-store' });
      if (!r.ok) return;
      const d = await r.json();
      if (seq !== oSeq || oBusy) return;
      applyOracle(d);
      render();
    } catch (e) { /* the hub is away: keep what is on screen */ }
  }

  /* The hub's row after a save, into the line and the Sunday card. */
  function oracleSaved(row) {
    if (oracle && oracle.current && oracle.current.week === row.week) oracle.current = row.state === 'open' ? row : null;
    const w = weekOf(last && last.data);
    if (w && w.oracle && w.oracle.week === row.week) {
      w.oracle = row;
      store.set(KEY, last);
    }
    if (oDraft.week === row.week) oDraft = { week: '', text: '' };
    for (const id of ['orText', 'olText']) if ($(id).dataset.week === row.week) { $(id).value = ''; delete $(id).dataset.week; }
  }

  /* A box takes the draft of its week (a new week starts empty); `text` replaces it (Change). */
  function boxFor(ta, week, text) {
    if (text !== undefined) {
      ta.value = text;
      ta.dataset.week = week;
      oDraft = { week, text };
    } else if (ta.dataset.week !== week) {
      ta.value = oDraft.week === week ? oDraft.text : '';
      ta.dataset.week = week;
    }
  }
  for (const id of ['orText', 'olText']) {
    $(id).addEventListener('input', (e) => {
      const ta = e.target;
      oDraft = { week: ta.dataset.week || '', text: ta.value };
      const other = $(id === 'orText' ? 'olText' : 'orText');
      if (other.dataset.week === oDraft.week) other.value = ta.value;
      if (ta.value.trim()) { ta.removeAttribute('aria-invalid'); oError(id === 'orText' ? 'orErr' : 'olErr', ''); }
    });
  }
  function oError(id, words) {
    setText($(id), words);
    $(id).hidden = !words;
  }

  /* One request at a time. Returns { row } or { status } (0: the hub did not answer). */
  async function oracleSend(kind, week, answer) {
    const body = kind === 'answer' ? { week, answer, source: 'morning' } : { week, source: 'morning' };
    try {
      const r = await hubFetch(API +'/api/oracle/' + code + '/' + kind, {
        method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      let out = null;
      try { out = await r.json(); } catch (e) { /* not JSON */ }
      return r.ok && out && oracleOk(out.week) ? { row: out.week } : { status: r.status };
    } catch (e) {
      return { status: 0 };
    }
  }

  /* Save answer or Not this week, from the Sunday card ('card') or the line ('line'). */
  async function oracleAct(where, kind) {
    if (oBusy) return;
    const card = where === 'card';
    const o = card ? (weekOf(last && last.data) || {}).oracle : oracle && oracle.current;
    if (!oracleOk(o)) return;
    const ta = $(card ? 'orText' : 'olText');
    const errId = card ? 'orErr' : 'olErr';
    let answer = '';
    if (kind === 'answer') {
      answer = ta.value.replace(/\r\n?/g, '\n').trim().slice(0, ANSWER_MAX);
      if (!answer) {
        ta.setAttribute('aria-invalid', 'true');
        oError(errId, o.state === 'open' ? 'Write a sentence first, or choose Not this week.' : 'Write a sentence first.');
        ta.focus();
        return;
      }
    }
    ta.removeAttribute('aria-invalid');
    oError(errId, '');
    oBusy = true;
    oSeq++;
    render();
    const got = await oracleSend(kind, o.week, answer);
    oBusy = false;
    if (got.row) {
      oracleSaved(got.row);
      if (card) {
        orEditing = false;
        render();
        focusIn(kind === 'answer' ? '#orSaid:not([hidden])' : '#orAside:not([hidden])', '#orPast');
      } else {
        olOpenFor = '';
        olDone(kind === 'answer' ? 'Saved. Your answer is in' : 'Put aside for this week. It stays in');
        render();
        focusIn('#olDone a');
      }
      return;
    }
    oError(errId, got.status === 409 ? 'This one is already answered.'
      : got.status === 0 ? 'Can’t reach the hub. Nothing was saved, try again.' : 'Couldn’t save that. Try again.');
    render();
    focusIn(kind === 'answer' ? '#' + ta.id : card ? '#orAsideBtn' : '#olForm [data-ol="aside"]');
    if (got.status === 409) { load(); oracleGet(); }
  }

  /* After a save on the line: one short line with the way to Past weeks, then the line goes. */
  function olDone(words) {
    const el = $('olDone');
    clearTimeout(olDoneT);
    setHTML(el, `${esc(words)} <a href="${esc(pastHref())}">Past weeks</a>.`);
    el.hidden = false;
    olDoneT = setTimeout(() => {
      const had = $('olLine').contains(document.activeElement);
      el.hidden = true;
      render();
      if (had) focusIn('#startLink');
    }, 6000);
  }

  function olOpen() {
    const c = oracle && oracle.current;
    if (!c || oBusy) return;
    olOpenFor = c.week;
    boxFor($('olText'), c.week);
    oError('olErr', '');
    render();
    $('olText').focus();
  }
  function olClose(back = true) {
    if (!olOpenFor) return;
    olOpenFor = '';
    $('olText').removeAttribute('aria-invalid');
    oError('olErr', '');
    render();
    if (back) focusIn('#olOpen');
  }
  function orChange(on) {
    const o = (weekOf(last && last.data) || {}).oracle;
    if (!oracleOk(o) || oBusy) return;
    orEditing = on;
    $('orText').removeAttribute('aria-invalid');
    oError('orErr', '');
    if (on) boxFor($('orText'), o.week, o.answer || '');
    render();
    if (on) $('orText').focus();
    else focusIn('#orChange');
  }

  /* Sundays: the card on top of the Week view, from this week's row. */
  function renderOracleCard(w) {
    const o = w && oracleOk(w.oracle) ? w.oracle : null;
    const card = $('orCard');
    card.hidden = !o;
    if (!o) { orEditing = false; return; }
    if (card.dataset.week !== o.week) { card.dataset.week = o.week; orEditing = false; }
    const answered = o.state === 'answered' && typeof o.answer === 'string' && !!o.answer;
    if (!answered) orEditing = false;
    const box = o.state === 'open' || orEditing;
    setText($('orH'), `One question about ${o.label || 'this week'}`);
    setText($('orQ'), o.question);
    $('orPast').href = pastHref();
    setText($('orSaidText'), answered ? o.answer : '');
    $('orSaid').hidden = !answered || orEditing;
    $('orAside').hidden = o.state !== 'aside';
    $('orForm').hidden = !box;
    if (box && !orEditing) boxFor($('orText'), o.week);
    $('orAsideBtn').hidden = o.state !== 'open';
    $('orCancel').hidden = !orEditing;
    $('orChange').setAttribute('aria-expanded', String(orEditing));
    for (const b of $('orForm').querySelectorAll('button')) b.disabled = oBusy;
  }

  /* Every other view: one line under the header while the newest question is open. */
  function renderOracleLine(weekOn) {
    const c = oracle && oracle.current;
    const done = !$('olDone').hidden;
    if (olOpenFor && (!c || c.week !== olOpenFor || weekOn)) {
      // Answered somewhere else, a new week, or the Week view took over: the box closes, the draft stays.
      olOpenFor = '';
      oError('olErr', '');
    }
    $('olLine').hidden = weekOn || (!c && !done);
    if ($('olLine').hidden) return;
    const open = !!c && olOpenFor === c.week;
    $('olLine').classList.toggle('is-open', open);
    $('olLine').querySelector('.ol-row').hidden = !c;
    $('olForm').hidden = !open;
    $('olOpen').hidden = open;
    $('olOpen').setAttribute('aria-expanded', String(open));
    $('olPast').href = pastHref();
    if (c) setText($('olQ'), c.question);
    if (c) $('olQ').title = c.question;
    for (const b of $('olForm').querySelectorAll('button')) b.disabled = oBusy;
  }

  $('orForm').addEventListener('submit', (e) => { e.preventDefault(); oracleAct('card', 'answer'); });
  $('olForm').addEventListener('submit', (e) => { e.preventDefault(); oracleAct('line', 'answer'); });
  $('orCard').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || oBusy) return;
    if (b.id === 'orChange') orChange(true);
    else if (b.dataset.or === 'cancel') orChange(false);
    else if (b.dataset.or === 'aside') oracleAct('card', 'aside');
  });
  $('olLine').addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b || oBusy) return;
    if (b.id === 'olOpen') olOpen();
    else if (b.dataset.ol === 'cancel') olClose();
    else if (b.dataset.ol === 'aside') oracleAct('line', 'aside');
  });
  // Escape closes a box that was opened (the line's, or Change); Ctrl or Cmd + Enter saves.
  for (const [form, where] of [['orForm', 'card'], ['olForm', 'line']]) {
    $(form).addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && (e.ctrlKey || e.metaKey) && e.target.tagName === 'TEXTAREA') { e.preventDefault(); oracleAct(where, 'answer'); return; }
      if (e.key !== 'Escape') return;
      if (where === 'line') { e.preventDefault(); olClose(); } else if (orEditing) { e.preventDefault(); orChange(false); }
    });
  }

  /* ---------- 01 Start with: tapping it opens the to-do app ---------- */
  function renderStart(t, now) {
    const box = $('start');
    const link = $('startLink');
    const ep = energyPick();
    const first = ok(t) && t.items.length ? taskName(t.items[0].text).name : '';
    link.href = '../todo/?c=' + encodeURIComponent(code);
    // The dial lives in Start with on every width (the PC's header read-outs went with the Focus layout).
    // On the PC, Play sits in the tray instead.
    setKeep($('startDial'), off('energy') ? '' : dialHTML(energyLevel()) + (WIDE.matches ? '' : playHTML(playNow())));
    const note = box.querySelector('.start-note');
    const meta = box.querySelector('.start-meta');
    const text = box.querySelector('.start-text');
    const run = dreadRunning(now.valueOf());
    let name = first, metaText = '', noteText = '', acts = '';
    if (run) {
      // A timer runs (from here, To-do or Day): the strip holds that task until it stops.
      const p = ep && ep.pick.task;
      name = run.name ? taskName(run.name).name : p && p.id === run.task ? taskName(p.name).name : 'A task from To-do';
      metaText = runLine(run);
    } else if (ep) {
      const p = ep.pick;
      const word = LEVEL_NAME[ep.level];
      if (p.task) {
        name = taskName(p.task.name).name;
        metaText = pickMeta(p.task, now);
        noteText = `${word} · ${p.position} of ${p.count} that fit`;
        acts = (p.task.id ? `<button type="button" class="pbtn pbtn-today" data-dread="start">Start</button>` : '') +
          `<button type="button" class="pbtn pbtn-done" data-pick="skip">Not this one</button>` +
          (p.left > 1 ? `<button type="button" class="pbtn pbtn-done" data-pick="surprise">Surprise me</button>` : '');
      } else {
        name = `That was every task that fits ${ep.level}.`;
        noteText = word;
        acts = `<button type="button" class="pbtn pbtn-done" data-pick="again">Start again</button>`;
      }
    }
    box.hidden = !name;
    box.classList.toggle('is-pick', !!ep && !run);
    box.classList.toggle('is-out', !!ep && !run && !ep.pick.task);
    box.classList.toggle('is-running', !!run);
    // Kit v2: Start with is set huge; a long task steps down a size so it stays within three lines.
    box.classList.toggle('is-long', name.length > 44);
    meta.classList.toggle('start-run', !!run);
    // The strip is rebuilt when a rating changes: the focus stays on the number (or Stop).
    const dbox = $('startDread');
    const had = dbox.contains(document.activeElement) ? document.activeElement : null;
    const sel = had && (had.dataset.rate ? `[data-rate="${had.dataset.rate}"]` : '[data-dread="stop"]');
    if (setHTML(dbox, run ? dreadHTML(run) : '') && sel) { const el = dbox.querySelector(sel); if (el) el.focus(); }
    dbox.hidden = !run;
    // "Music for this?" while the timer runs and the hub offers it.
    const offer = offerNow(run);
    setKeep($('startMusic'), offer ? offerHTML(offer) : '');
    $('startMusic').hidden = !offer;
    link.setAttribute('aria-label', name ? 'Start with: ' + cap(name) + (metaText ? ', ' + metaText : '') + '. Opens the to-do app.' : '');
    if (text.textContent !== cap(name)) text.textContent = cap(name);
    meta.textContent = metaText;
    meta.hidden = !metaText;
    note.textContent = noteText;
    note.hidden = !noteText;
    box.querySelector('.start-go').hidden = !!noteText;
    $('startActs').hidden = !acts;
    setHTML($('startActs'), acts);
  }

  /* ---------- 02 Today: the rest of Today, then the day's small facts ---------- */

  /* Next bin collection: { when, what }. A collection this morning is old news by midday. */
  function binLine(bins, now) {
    if (!ok(bins) || !Array.isArray(bins.collections)) return null;
    const today = ymd(now);
    const hour = +hm(now).slice(0, 2);
    const next = bins.collections.find((c) => c.date > today || (c.date === today && hour < 12));
    if (!next || !next.types.length) return null;
    const names = next.types.length > 1 ? next.types.slice(0, -1).join(', ') + ' and ' + next.types[next.types.length - 1] : next.types[0];
    const diff = daysFrom(today, next.date);
    if (diff === 0) return { when: 'Today', what: names + ' out', soon: true };
    if (diff === 1) return { when: hour >= 17 ? 'Tonight' : 'Tomorrow', what: names + ' out', soon: true };
    return { when: diff < 7 ? SHORT[weekday(next.date)] : shortDate(next.date), what: names };
  }

  /* To-dos are shown as typed, except for a capital first letter. */
  const cap = (s) => String(s).replace(/^\s*\p{Ll}/u, (c) => c.toUpperCase());
  /* The name only, as To-do shows it: no [intake] mark, no "Apply:", the date apart ("1 Nov"). */
  const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  function taskName(text) {
    let t = String(text).replace(/\s*\[intake\]$/, '');
    const m = t.match(/\s*·\s*(\d{4})-(\d{2})-(\d{2})$/);
    if (m) t = t.slice(0, m.index);
    t = t.replace(/^Apply:\s*/i, '');
    return { name: cap(t), due: m ? +m[3] + ' ' + SHORT_MONTHS[+m[2] - 1] : null, dueOn: m ? `${m[1]}-${m[2]}-${m[3]}` : null, letter: /\[intake\]$/.test(String(text)) };
  }

  /* One fact tile: a small label, the value, and an optional line under it. Each is one line;
   * the whole text is on hover when a line is cut. */
  const plain = (html) => String(html).replace(/<[^>]*>/g, '').replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
  // Each kind of fact has its own icon and colour on the PC (data-k); the phone keeps the plain tiles.
  // The glyphs are the kit's (KIT, at the top); a kind without one gets a small ring drawn in CSS.
  const FACT_ICON = {
    dinner: '<img src="icons/apps/kitchen.png" alt="" width="22" height="22">',
    dough: '<img src="icons/apps/kitchen.png" alt="" width="22" height="22">',
    'plan-week': '<img src="icons/apps/kitchen.png" alt="" width="22" height="22">',
    'eating-out': kit('fork', 20),
    bins: kit('bins', 20),
    cleaning: kit('cleaning', 20),
    birthday: kit('birthday', 20),
    countdown: kit('hourglass', 20),
    'chases-due': kit('redo', 20),
    yesterday: kit('star', 20),
  };
  const factKey = (label) => String(label).toLowerCase().trim().replace(/\s+/g, '-');
  // With an href the whole card is a link (a small chevron in its label row says so); k names the kind
  // when the label is not its name.
  const tile = (label, value, sub = '', title = '', { k = factKey(label), href = '' } = {}) => {
    const tag = href ? 'a' : 'div';
    return `<${tag} class="tile" data-k="${esc(k)}"${href ? ` href="${esc(href)}" rel="noreferrer"` : ''} title="${esc(title || [plain(value), plain(sub)].filter(Boolean).join(' · '))}">` +
      `<span class="tile-ico${FACT_ICON[k] ? '' : ' tile-dot'}" aria-hidden="true">${FACT_ICON[k] || ''}</span><span class="tile-label">${esc(label)}</span>` +
      (href ? `<span class="tile-go" aria-hidden="true">${kit('chev-right', 20)}</span>` : '') +
      `<span class="tile-value">${value}</span>${sub ? `<span class="tile-sub">${sub}</span>` : ''}</${tag}>`;
  };

  const subHead = (label, count) =>
    `<div class="sub-head"><span>${esc(label)}</span>${count !== undefined ? `<span class="sub-count">${esc(count)}</span>` : ''}</div>`;

  /* Rebuild a block only when its HTML changed, so hover and open folds survive the 15 s tick. */
  function setHTML(el, html) {
    if (el.dataset.html === html) return false;
    el.dataset.html = html;
    el.innerHTML = html;
    return true;
  }

  /* setHTML for a box the minute's render may rebuild under the keyboard (the dial with Play, the
   * offer): the focus goes back to the same dial button, Play link or Not now. */
  function setKeep(el, html) {
    const had = el.contains(document.activeElement) ? document.activeElement : null;
    const d = had ? had.dataset : {};
    const sel = d.energy ? `[data-energy="${d.energy}"]` : d.play ? `[data-play="${d.play}"]` : d.music ? `[data-music="${d.music}"]` : '';
    if (setHTML(el, html) && sel) { const n = el.querySelector(sel); if (n) n.focus(); }
  }

  /* The kitchen's tile. The Worker reads the kitchen with its own code; this page never sees it. */
  function dinnerTile(k, out) {
    if (!ok(k) || ((!k.tonight || out) && !k.mixToday)) return '';
    const mix = k.mixToday ? '<span class="accent-text">Mix the dough today</span>' : '';
    if (!k.tonight || out) {
      const on = k.pizzaOn && /^\d{4}-\d{2}-\d{2}$/.test(k.pizzaOn) ? DAYS[weekday(k.pizzaOn)] : '';
      return tile('Dough', mix, on ? 'For ' + esc(on) : '');
    }
    return tile('Dinner', esc(k.tonight.title), mix);
  }

  /* Sunday, with next week's dinners not planned yet: the hub sends kitchen.planWeek while fewer than
   * 4 of the 7 are on the plan, and drops it at 4. The card opens Kitchen on that week's Week view:
   * the Kitchen link from the apps row (it carries the code, so it lives in the Worker's LINKS
   * secret, never here) with #week=<week>&p=<whose plan> on the end. No Kitchen link: a plain card. */
  function planWeekTile(k, l) {
    const p = ok(k) && k.planWeek;
    if (!p || typeof p !== 'object' || !/^\d{4}-W\d{2}$/.test(String(p.week))) return '';
    const app = l && ok(l) && Array.isArray(l.links) ? l.links.find((x) => /kitchen/i.test(String(x.name)) && /^https:\/\//.test(String(x.url))) : null;
    let href = '';
    if (app) {
      try {
        const u = new URL(app.url);
        u.hash = 'week=' + p.week + (/^[a-z]{1,20}$/.test(String(p.who || '')) ? '&p=' + p.who : '');
        href = u.href;
      } catch (e) { href = ''; }
    }
    return tile(String(p.label || 'Next week'), esc(p.value || 'Plan dinners'), esc(p.sub || ''), href ? 'Plan next week in Kitchen' : '', { k: 'plan-week', href });
  }

  /* Out for dinner: the hub's dinner.away from Day, with the event's title (Kitchen shows only
   * "Paul out"). On both widths: the band already shows the event itself, this says what it means. */
  const nextAway = (d, now) => (ok(d) && Array.isArray(d.away) ? d.away.filter((x) => x.date >= ymd(now)).sort((a, b) => (a.date < b.date ? -1 : 1))[0] : null) || null;
  function awayTiles(d, now) {
    // Only the next night out: the band and Day show the rest.
    const x = nextAway(d, now);
    if (!x) return '';
    const days = daysFrom(ymd(now), x.date);
    // The place only ("Harbour Cafe - Table 4" → "Harbour Cafe"), the day and time under it.
    const at = x.start ? ' ' + esc(x.start) : '';
    const when = days === 0 ? `<span class="soon-text">Tonight</span>${at}` : (days === 1 ? 'Tomorrow' : days < 7 ? SHORT[weekday(x.date)] : shortDate(x.date)) + at;
    const place = cap(String(x.title || 'Out').split(/\s+[-–—:]\s+/)[0].trim());
    return tile('Eating out', esc(place), when, [cap(x.title || ''), plain(when)].filter(Boolean).join(' · '));
  }

  /* Chases due (Waiting on): how many, and whose (the hub sends up to three names, oldest first).
   * On both widths: the band has no place for it. Hidden when nothing is due. */
  function chaseTile(wt) {
    if (!ok(wt) || !(wt.due > 0)) return '';
    const names = (Array.isArray(wt.dueWho) ? wt.dueWho : []).map((n) => cap(String(n)));
    const extra = wt.due - names.length;
    return tile('Chases due', esc(wt.due), esc(names.join(', ')) + (extra > 0 ? ` +${esc(extra)}` : ''));
  }

  function birthdayTiles(b, now, skip = () => false) {
    if (!ok(b) || !Array.isArray(b.birthdays)) return '';
    const today = ymd(now);
    return b.birthdays.map((x) => {
      const days = daysFrom(today, x.date);
      if (days < 0 || days > 14 || skip(x.date)) return '';
      const who = esc(x.name) + (x.age ? ' turns ' + esc(x.age) : '');
      const when = days === 0 ? '<span class="soon-text">Today</span>' : days === 1 ? 'Tomorrow' : 'In ' + days + ' days';
      return tile('Birthday', who, when);
    }).join('');
  }

  function countdownTiles(f, now, skip = () => false) {
    const cds = ok(f) && Array.isArray(f.countdowns) ? f.countdowns : [];
    const today = ymd(now);
    return cds.map((c) => {
      const days = daysFrom(today, c.date);
      if (days < 0 || skip(c.date)) return '';
      return tile('Countdown', esc(cap(c.what)), days === 0 ? '<span class="soon-text">Today</span>' : days + (days === 1 ? ' day' : ' days'));
    }).join('');
  }

  /* Whose turn it is (the cleaning): who, and when. The next turn's name on hover. */
  function rotaTiles(r, now, skip = () => false) {
    if (!ok(r) || !Array.isArray(r.rotas)) return '';
    const today = ymd(now);
    return r.rotas.map((x) => {
      if (skip(x.date)) return '';
      const days = daysFrom(today, x.date);
      const weekend = weekday(x.date) === 6;
      const when = days <= 0 ? `<span class="soon-text">${weekend ? 'This weekend' : 'Now'}</span>`
        : days < 7 ? (weekend ? 'This weekend' : DAYS[weekday(x.date)]) : shortDate(x.date);
      return tile(cap(x.what), esc(cap(x.who)), when, x.then ? 'Then: ' + cap(x.then) : '');
    }).join('');
  }

  /* Yesterday's wins: the count, and one filled circle per win (the same circles as
   * today's open to-dos, filled in); the names on hover. */
  function winsTile(y) {
    if (!y || !(y.count > 0)) return '';
    const names = (y.items || []).map(cap);
    const shown = Math.min(y.count, 8);
    const dots = `<span class="wins" aria-hidden="true">${'<i></i>'.repeat(shown)}${y.count > shown ? `<b>+${esc(y.count - shown)}</b>` : ''}</span>`;
    return tile('Yesterday', `${esc(y.count)} done`, dots, names.join('\n'));
  }

  /* Today's events that have not ended: the one on now or next today gets a green dot. */
  function agendaRows(data, now) {
    const today = ymd(now);
    const day = calendarDays(data, now).find((d) => d.date === today);
    if (!day) return '';
    const t = now.valueOf();
    const nextUp = day.list.find((e) => !e.allDay && e.s > t);
    return day.list.map((e) => {
      const on = !e.allDay && e.s <= t;
      const next = e === nextUp;
      let side = '';
      if (on && e.en > e.s) side = `<span class="soon-text">until ${esc(timeOf(e.end))}</span>`;
      else if (on) side = '<span class="soon-text">Now</span>';
      else if (next && e.s - t <= 60 * MIN) side = `<span class="near-text">in ${Math.max(1, Math.ceil((e.s - t) / MIN))} min</span>`;
      return `<li class="row evt${isNew(e.key)}"><span class="dotc"><span class="nd${next ? ' next' : on ? ' on' : ''}"></span></span>` +
        `<span class="evt-main"><span class="evt-time">${esc(e.allDay ? 'All day' : e.time)}</span> ${esc(e.title)}` +
        `${e.location ? `<span class="place">, ${esc(e.location)}</span>` : ''}</span>${side ? `<span class="side">${side}</span>` : ''}</li>`;
    }).join('');
  }

  /* 02 Today: what is left to do. The day's facts are their own row (#facts): under both columns
   * on the PC, after Coming up on the phone (the kit, 2026-12-06). */
  function renderToday(data, now) {
    $('todoLink').href = '../todo/?c=' + encodeURIComponent(code);
    const t = data && data.todos;
    const wide = WIDE.matches;
    const inBand = () => false;
    let tiles = '';
    if (data) {
      tiles += chaseTile(data.waiting);
      const away = nextAway(data.dinner, now);
      tiles += dinnerTile(data.kitchen, !!away && away.date === ymd(now));
      tiles += planWeekTile(data.kitchen, data.links);
      tiles += awayTiles(data.dinner, now);
      const bin = binLine(data.bins, now);
      if (bin) tiles += tile('Bins', bin.soon ? `<span class="soon-text">${esc(bin.when)}</span>` : esc(bin.when), esc(bin.what));
      tiles += birthdayTiles(data.birthdays, now, inBand);
      tiles += countdownTiles(data.fixed, now, inBand);
      tiles += rotaTiles(data.rotas, now, inBand);
      // Yesterday's wins only on the phone: the PC counts today beside the heading.
      if (!wide) tiles += winsTile(ok(t) ? t.yesterday : null);
    }
    const facts = tiles ? `<div class="tiles">${tiles}</div>` : '';
    let html = '';
    // The PC: "Then today · 4 of 6 left" (what is open today, of open and done); the phone has its own count.
    const done = ok(t) && t.doneToday && Number.isFinite(t.doneToday.count) ? t.doneToday.count : null;
    const count = wide && ok(t) ? ` · ${t.items.length}${done !== null ? ` of ${t.items.length + done}` : ''} left` : '';
    if ($('todayCount').textContent !== count) $('todayCount').textContent = count;
    const head = wide ? 'Then today' : 'Today';
    if ($('todayH').textContent !== head) $('todayH').textContent = head;
    const agenda = data && !wide ? agendaRows(data, now) : '';
    if (agenda) html += subHead('On today') + `<ul class="rows">${agenda}</ul>`;
    if (!t) html += failed ? retryRow() : `<ul class="rows">${row('Loading…', '', 'empty')}</ul>`;
    else if (!ok(t)) html += `<ul class="rows">${row("To-dos can't load right now.", '', 'empty')}</ul>`;
    else {
      // Start with holds the first task, or with a level on the pick, or a running timer's task:
      // then Today lists the rest, the first included.
      const ep = energyPick();
      const run = dreadRunning(now.valueOf());
      let rest = t.items.slice(1);
      if (run || ep) {
        rest = t.items.slice();
        const held = run ? run.name : ep.pick.task && ep.pick.task.name;
        const pickName = held ? taskName(held).name : null;
        const i = pickName ? rest.findIndex((x) => taskName(x.text).name === pickName) : -1;
        if (i >= 0) rest.splice(i, 1);
      }
      const shown = rest.slice(0, TODO_SHOWN);
      // The PC has "4 left, 9 done" beside the heading, so the count and the ticks are the phone's.
      if (!wide) html += todoProgress(t);
      html += `<ul class="rows">${rest.length
        ? shown.map((i) => todoRow(i.text, now, i.skill)).join('')
        : row(t.items.length ? 'Nothing else on the list.' : 'Nothing for today.', '', 'empty')}</ul>`;
      if (rest.length > shown.length) html += `<a class="more-link" href="../todo/?c=${encodeURIComponent(code)}">+${rest.length - shown.length} more</a>`;
      // "This week" in To-do (2026-10-21): one line, how many flagged tasks are still open.
      const left = t.week && Number.isInteger(t.week.left) ? t.week.left : 0;
      if (left) html += `<a class="more-link week-left" href="../todo/?c=${encodeURIComponent(code)}">This week: ${left} left</a>`;
      // What was ticked off today stays in sight, struck through, so the card moves through the day.
      // Phone only: on the PC the count beside the heading says it.
      const won = !wide && t.doneToday && Array.isArray(t.doneToday.items) ? t.doneToday.items.slice(0, 3) : [];
      if (won.length) html += `<ul class="rows rows-done">${won.map((x) => `<li class="row task task-done"><span class="tick" aria-hidden="true">${kit('check', 14)}</span><span>${esc(taskName(x).name)}</span></li>`).join('')}</ul>`;
      // The ledger's way in when Time to decide is not showing (the card has its own).
      const n = archivedCount();
      if (n && $('decide').hidden) html += `<button type="button" class="more-link arch-more" data-ledger>Archived (${n})</button>`;
    }
    $('facts').hidden = !facts;
    setHTML($('facts'), facts);
    setHTML($('todayList'), html);
  }

  const TODO_SHOWN = 3;

  /* The day's progress: how many are left (the big number) and one tick per thing on today's
   * list, the done ones filled (at most 24 ticks; past that each tick stands for more than one). */
  function todoProgress(t) {
    const left = t.items.length;
    const done = t.doneToday && Number.isFinite(t.doneToday.count) ? t.doneToday.count : null;
    if (done === null) return '';
    const total = left + done;
    const cells = Math.max(1, Math.min(total, 24));
    const on = total ? Math.round((done / total) * cells) : 0;
    return `<div class="tprog"><div class="tprog-top"><span class="tprog-big">${left}</span><span class="tprog-label">left today</span>` +
      `<span class="tprog-done">${done} done</span></div><div class="tticks" role="img" aria-label="${done} of ${total} done today" style="--n:${cells}">` +
      `${'<i class="on"></i>'.repeat(on)}${'<i></i>'.repeat(cells - on)}</div></div>`;
  }
  /* One open task: a strip with the name, and on the right its date (warm from two days before) or a letter mark. */
  /* The bullet (PC): the skill the task trains (To-do's Tidy picks it) as a green silhouette, else a dot. */
  const SKILL_ID = /^[a-z]{3,20}$/;
  const skillBullet = (skill) => (skill && SKILL_ID.test(skill)
    ? `<span class="tskill" title="${esc(cap(skill))}" style="--sk:url('hiscores/assets/${skill}.png')"></span>`
    : '<span class="tskill tskill-none" aria-hidden="true"></span>');
  function todoRow(text, now, skill) {
    const n = taskName(text);
    const close = n.dueOn && daysFrom(ymd(now), n.dueOn) <= 2;
    const meta = (n.letter ? '<span class="tmeta tmeta-letter">Letter</span>' : '') +
      (n.due ? `<span class="tmeta${close ? ' tmeta-near' : ''}">${esc(n.due)}</span>` : '');
    return `<li class="row task${isNew(todoKey(text))}">${skillBullet(skill)}<span class="task-name">${esc(n.name)}</span>${meta}</li>`;
  }

  /* ---------- 03 Projects: kept up to date from Claude Code; only Parked has buttons ---------- */
  const STATUS = { active: 'Building', next: 'Next', live: 'Live', parked: 'Parked' };
  // A project with an app of its own shows that app's icon (copies in icons/apps; Arsenal uses the crest).
  const APP_ICONS = [
    [/to-?do/i, 'icons/apps/todo.png'], [/runway/i, 'icons/apps/runway.png'], [/feeling/i, 'icons/apps/feeling.png'],
    [/morning/i, 'icons/apps/morning.png'], [/hiscores/i, 'icons/apps/hiscores.png'], [/door/i, 'icons/apps/door.png'],
    [/kitchen/i, 'icons/apps/kitchen.png'], [/lift/i, 'icons/apps/lift.png'], [/defence/i, 'icons/apps/defence.png'],
    [/german/i, 'icons/apps/german.ico'], [/arsenal/i, 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png'],
  ];
  const appIcon = (name, cls) => {
    const hit = APP_ICONS.find(([re]) => re.test(name || ''));
    return hit ? `<img class="${cls}" src="${hit[1]}" alt="" width="18" height="18" onerror="this.remove()">` : '';
  };
  const noIcon = '<span class="chip-ico chip-ico-none"><span class="chip-dot"></span></span>';
  // Short names for the Live grid so every tile fits one line.
  const CHIP_NAMES = [[/^simple to-?do$/i, 'To-do'], [/runway/i, 'Runway'], [/^morning/i, 'Morning'], [/^german/i, 'German'],
    [/^arsenal ticket/i, 'Ticket watch'], [/^heartbeat/i, 'Heartbeat']];
  const chipName = (name) => (CHIP_NAMES.find(([re]) => re.test(name)) || [, name])[1];

  function renderProjects(p, now, repos, links) {
    const box = $('projects');
    if (!p) { box.hidden = true; return; }
    box.hidden = false;
    const list = $('projList');
    if (!ok(p)) {
      list.innerHTML = `<div class="row empty"><span>Projects can't load right now.</span></div>`;
      $('projUpdated').textContent = '';
      return;
    }
    const openParked = list.querySelector('details[open]') !== null;
    const at = Date.parse(p.updated);
    $('projUpdated').textContent = Number.isFinite(at) ? 'Updated ' + (ymd(at) === ymd(now) ? 'today' : shortDate(ymd(at))) : '';
    const projects = (Array.isArray(p.projects) ? p.projects : []).filter((x) => !offMorning(x.name));
    const of = (s) => projects.filter((x) => x.status === s);
    // Names only; what is next for a project is on hover (Paul picks it up with Claude anyway).
    const hint = (x) => (x.next ? ` title="${esc(x.next)}"` : '');
    const rows = (list) => `<div class="rows">${list.map((x) => `<div class="proj${isNew(projKey(x))}"${hint(x)}><span class="proj-name">${appIcon(x.name, 'app-ico')}${esc(x.name)}</span></div>`).join('')}</div>`;
    // A project that has just become Your turn pops its pill once, in its first second on screen.
    const pops = (x) => fresh.has(projKey(x)) && Date.now() - (freshAt.get(projKey(x)) || 0) < 1500;

    // Your turn first, then one group per status: Building, Up next, Live (chips), Parked (folded).
    let html = of('waiting').map((x) => `<div class="proj proj-turn${isNew(projKey(x))}"${hint(x)}>
        <div class="proj-top"><span class="proj-name">${appIcon(x.name, 'app-ico')}${esc(x.name)}</span><span class="pill${pops(x) ? ' pop' : ''}">Your turn</span></div></div>`).join('');
    if (of('active').length) html += subHead('Building', of('active').length) + rows(of('active'));
    if (of('next').length) html += subHead('Up next', of('next').length) + rows(of('next'));
    // Live projects are no longer listed (2026-11-04, the declutter): they change rarely and
    // need nothing from Paul. One quiet count, the names on hover.
    const live = of('live');
    if (live.length) html += `<p class="repo-line live-line" title="${esc(live.map((x) => chipName(x.name)).join(', '))}">${live.length} live</p>`;
    // Work that only lives on the PC (the daily run scans the repos). Hidden when everything is pushed.
    const unpushed = repos && ok(repos) && Array.isArray(repos.repos) ? repos.repos : [];
    if (unpushed.length) {
      // One quiet line of names; the reason sits in each name's tooltip.
      html += subHead('Not pushed', unpushed.length) + `<p class="repo-line">${unpushed.map((r) =>
        `<span${r.why ? ` title="${esc(r.why)}"` : ''}>${esc(r.name)}</span>`).join(' · ')}</p>`;
    }
    if (setHTML(list, html || `<div class="row empty"><span>No projects listed.</span></div>`) && openParked) {
      const d = list.querySelector('details'); if (d) d.open = true;
    }
  }

  /* ---------- Read for you: what the paper-clip in the to-do app read lately ---------- */
  const READ_KIND = { letter: 'letter', bill: 'bill', contract: 'contract', 'credit-report': 'credit report', job: 'job posting', note: 'note', other: 'document' };
  const whoLabel = (w) => (!w || w === 'me' || w === 'other' ? '' : w.charAt(0).toUpperCase() + w.slice(1));
  /* ---------- Claude this month (paul-hub src/spend.js, 2026-11-08) ----------
   * What the hub's Claude calls cost so far this month, dearest feature first, in dollars as the
   * Console bills them. The note: the pace once a few days are in, and last month. */
  const usd = (v) => '$' + (v >= 10 ? String(Math.round(v)) : v.toFixed(2));
  function renderSpend(b) {
    const box = $('spend');
    if (!b || !ok(b) || typeof b.usd !== 'number' || !Array.isArray(b.features)) { box.hidden = true; return; }
    box.hidden = false;
    const note = [b.pace != null && b.pace > b.usd ? `on pace for ${usd(b.pace)}` : '', b.last && b.last.usd ? `last month ${usd(b.last.usd)}` : ''].filter(Boolean).join(' · ');
    if ($('spendNote').textContent !== note) $('spendNote').textContent = note;
    const top = b.features.slice(0, 5);
    const rest = b.features.slice(5).reduce((s, f) => s + (Number(f.usd) || 0), 0);
    const row = (label, v, sub) => `<div class="read-row"><span class="read-text">${esc(label)}${sub ? ` <span class="spend-sub">${esc(sub)}</span>` : ''}</span><span class="read-when">${esc(usd(v))}</span></div>`;
    setHTML($('spendList'), `<div class="read-row spend-total"><span class="read-text">This month</span><span class="read-when">${esc(usd(b.usd))}</span></div>` +
      top.map((f) => row(f.label, Number(f.usd) || 0, `${f.calls}×`)).join('') + (rest > 0 ? row('Other', rest) : ''));
  }

  function renderIntake(b, m, now) {
    const box = $('intake');
    const mails = mailRows(m);
    const triage = m && ok(m) ? Math.max(0, Number(m.triage) || 0) : 0;
    const hasMail = mails.length > 0 || triage > 0 || !$('mailToast').hidden;
    if (!b && !hasMail) { box.hidden = true; return; }
    box.hidden = false;
    const list = $('intakeList');
    setHTML($('mailList'), mailHTML(mails.slice(0, MAIL_SHOWN), now));
    $('mailList').hidden = !mails.length;
    const sort = triage ? `${triage} mail${triage === 1 ? '' : 's'} to sort in Day` : '';
    if ($('mailSort').textContent !== sort) $('mailSort').textContent = sort;
    $('mailSort').hidden = !sort;
    // The count line: letters read in the last 7 days plus the mails forwarded in them.
    const weekAgo = now - 7 * 864e5;
    const mailWeek = mails.filter((x) => Date.parse(x.at) >= weekAgo).length;
    if (!b || !ok(b)) {
      setHTML(list, b ? `<div class="row empty"><span>Read items can't load right now.</span></div>` : '');
      $('intakeNote').textContent = mailWeek ? `${mailWeek} this week` : '';
      return;
    }
    const week = (Number(b.week) || 0) + mailWeek;
    $('intakeNote').textContent = week ? `${week} this week` : '';
    const when = (iso) => { const t = Date.parse(iso); return Number.isFinite(t) ? (ymd(t) === ymd(now) ? 'today' : shortDate(ymd(t))) : ''; };
    const line = (r) => [whoLabel(r.who), READ_KIND[r.kind] || 'document', when(r.at), r.tasks ? `${r.tasks} task${r.tasks === 1 ? '' : 's'}` : 'nothing to do'].filter(Boolean).join(' · ');
    // One line per letter: what kind, the gist (cut to one line, all of it on hover), when.
    // What still needs Paul comes first, on a tinted row; at most 3 lines.
    const one = (r, needs) => `<div class="read-row${needs ? ' read-needs' : ''}" title="${esc(r.summary + ' · ' + line(r))}">` +
      `<span class="read-kind">${esc(cap(READ_KIND[r.kind] || 'document'))}</span><span class="read-text">${esc(r.summary)}</span>` +
      `<span class="read-when">${esc(needs && r.tasks ? `${r.tasks} task${r.tasks === 1 ? '' : 's'}` : when(r.at))}</span></div>`;
    const needs = Array.isArray(b.needs) ? b.needs : [];
    const needIds = new Set(needs.map((r) => r.id));
    const rest = (Array.isArray(b.recent) ? b.recent : []).filter((r) => !needIds.has(r.id));
    const shown = [...needs.map((r) => one(r, true)), ...rest.map((r) => one(r, false))].slice(0, 3);
    let html = shown.length ? `<div class="rows read-rows">${shown.join('')}</div>` : '';
    setHTML(list, html || (mails.length ? '' : `<div class="row empty"><span>Nothing read yet.</span></div>`));
  }

  /* ---------- Mail to read later (Email in, approved 2026-10-22) ----------
   * Mail Paul forwards with "later:" (paul-hub src/mail.js) sits above the letters, newest first:
   * the subject on one line, "From <sender> · forwarded <when>" under it, Done and Drop. Tapping the
   * subject opens the 200 character excerpt and closes it again. A button takes the row off at once
   * and POSTs /api/mail/:code/:id; if that fails the row comes back with a short toast. A 404 means
   * the line was closed elsewhere, so the row stays off. */
  const MAIL_SHOWN = 5;
  const mailHiding = new Set(); // ids taken off on this screen while the Worker answers
  const mailOpen = new Set(); // ids whose excerpt is showing
  const mailRows = (m) => (m && ok(m) && Array.isArray(m.later) ? m.later : [])
    .filter((x) => x && CODE_RE.test(x.id) && x.subject && !mailHiding.has(x.id));
  function mailHTML(rows, now) {
    if (!rows.length) return '';
    const today = ymd(now), yesterday = ymd(now - 864e5);
    const fwd = (iso) => {
      const t = Date.parse(iso);
      if (!Number.isFinite(t)) return '';
      const d = ymd(t);
      return 'forwarded ' + (d === today ? hm(t) : d === yesterday ? 'yesterday' : shortDate(d));
    };
    return `<div class="rows read-rows mail-rows">${rows.map((x) => {
      const open = mailOpen.has(x.id) && x.excerpt;
      const meta = [x.sender ? 'From ' + x.sender : '', fwd(x.at)].filter(Boolean).join(' · ');
      const subj = x.excerpt
        ? `<button type="button" class="mail-subj" data-mail-open="${esc(x.id)}" aria-expanded="${open ? 'true' : 'false'}">${esc(x.subject)}</button>`
        : `<span class="mail-subj">${esc(x.subject)}</span>`;
      return `<div class="read-row mail-row">` +
        `<span class="read-kind">Mail</span>` +
        `<span class="mail-main">${subj}${meta ? `<span class="mail-meta">${esc(cap(meta))}</span>` : ''}` +
        `${open ? `<span class="mail-excerpt">${esc(x.excerpt)}</span>` : ''}</span>` +
        `<span class="mail-btns">` +
        `<button type="button" class="pbtn pbtn-done" data-mail="done" data-id="${esc(x.id)}" aria-label="Done: ${esc(x.subject)}">Done</button>` +
        `<button type="button" class="pbtn pbtn-done" data-mail="drop" data-id="${esc(x.id)}" aria-label="Drop: ${esc(x.subject)}">Drop</button>` +
        `</span></div>`;
    }).join('')}</div>`;
  }

  let mailToastT = 0;
  function mailToast(words) {
    const el = $('mailToast');
    clearTimeout(mailToastT);
    el.firstChild.textContent = words;
    el.hidden = false;
    mailToastT = setTimeout(() => { el.hidden = true; render(); }, 6000);
  }

  /* Take the line out of the copy on this device, so a refresh before the next GET keeps it off. */
  function mailForget(id) {
    const m = last && last.data && last.data.mail;
    if (!m || !Array.isArray(m.later)) return;
    m.later = m.later.filter((x) => x && x.id !== id);
    store.set(KEY, last);
  }

  async function mailPost(id, action) {
    const r = await hubFetch(API +'/api/mail/' + code + '/' + id, {
      method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }),
    });
    if (!r.ok && r.status !== 404) throw new Error('status ' + r.status);
  }

  $('mailList').addEventListener('click', async (e) => {
    const t = e.target.closest('button[data-mail-open]');
    if (t) {
      const id = t.dataset.mailOpen;
      if (mailOpen.has(id)) mailOpen.delete(id); else mailOpen.add(id);
      render();
      const again = $('mailList').querySelector(`button[data-mail-open="${id}"]`);
      if (again) again.focus();
      return;
    }
    const b = e.target.closest('button[data-mail]');
    if (!b || mailHiding.has(b.dataset.id)) return;
    const id = b.dataset.id;
    mailHiding.add(id);
    render();
    try {
      await mailPost(id, b.dataset.mail);
      mailForget(id);
      mailOpen.delete(id);
    } catch (err) {
      mailToast('Couldn’t save that. Try again.');
    }
    mailHiding.delete(id);
    render();
  });

  /* ---------- Lately: the hub's feed, one line per thing that happened in the other apps ----------
   * Newest first, a few lines, each cut to one line. The app and the full text are on hover. */
  const SOURCE_NAME = { feeling: 'Feeling', runway: 'Runway', 'arsenal-watch': 'Arsenal watch', pc: 'PC', kitchen: 'Kitchen', todo: 'To-do', intake: 'Intake', odysseus: 'Odysseus', 'defence-digest': 'Defence digest' };
  const sourceName = (s) => SOURCE_NAME[s] || String(s || '').replace(/-/g, ' ').replace(/^./, (c) => c.toUpperCase());
  // Feed sources that are part of another app show that app's icon.
  const SOURCE_ICON = { intake: 'todo', 'arsenal-watch': 'arsenal', 'defence-digest': 'defence' };
  const FEED_SHOWN = 4;
  // Already on the page: a night out is the Eating out tile and the band; Projects says "Updated today";
  // a workout is the Gym card.
  const onPage = (e) => e.kind === 'dinner' || /^projects list refreshed/i.test(e.text) || e.source === 'lift';
  function renderFeed(b, now) {
    const box = $('feed');
    if (!b) { box.hidden = true; return; }
    box.hidden = false;
    const list = $('feedList');
    if (!ok(b)) {
      setHTML(list, `<div class="row empty"><span>The feed can't load right now.</span></div>`);
      $('feedNote').textContent = '';
      return;
    }
    const all = (Array.isArray(b.events) ? b.events : [])
      .filter((e) => e && e.text && Number.isFinite(Date.parse(e.at)) && !OFF_SOURCES.has(e.source) && !onPage(e));
    const today = ymd(now), yesterday = ymd(now - 864e5);
    const todayCount = all.filter((e) => ymd(Date.parse(e.at)) === today).length;
    $('feedNote').textContent = todayCount ? `${todayCount} today` : '';
    const when = (t) => { const d = ymd(t); return d === today ? hm(t) : d === yesterday ? 'Yesterday' : SHORT[weekday(d)]; };
    const row = (e) => { const t = Date.parse(e.at); return `<div class="feed-row" title="${esc(sourceName(e.source) + ' · ' + e.text)}">${appIcon(SOURCE_ICON[e.source] || e.source, 'chip-ico') || noIcon}<span class="feed-text">${esc(e.text)}</span><span class="feed-when">${esc(when(t))}</span></div>`; };
    const html = all.length ? `<div class="rows">${all.slice(0, FEED_SHOWN).map(row).join('')}</div>` : '';
    setHTML(list, html || `<div class="row empty"><span>Nothing happened yet.</span></div>`);
  }

  const offMorning = (name) => /^plan de regreso$/i.test(String(name || '').trim());
  const OFF_SOURCES = new Set(['plan-regreso']);

  /* ---------- Apps: one-tap links from the Worker's LINKS secret (they carry codes) ---------- */
  function renderApps(l) {
    const links = l && ok(l) && Array.isArray(l.links) ? l.links.filter((x) => /^https:\/\//.test(x.url) && !offMorning(x.name)) : [];
    // The side pages sit at the end of the row, so no card head has to carry them.
    const c = encodeURIComponent(code);
    $('waitNet').href = 'network/?c=' + c;
    $('waitSkills').href = 'skills/?c=' + c;
    $('waitRest').href = 'restless/?c=' + c;
    $('feedSky').href = 'constellation/?c=' + c;
    setHTML($('appLinks'), links.map((x) => `<a class="app-link" href="${esc(x.url)}" rel="noreferrer" title="${esc(x.name)}">${appIcon(x.name, 'chip-ico') || noIcon}<span class="chip-name">${esc(x.name)}</span></a>`).join(''));
  }

  /* ---------- Parked: its own card under Projects, stares back until something is done ----------
   * Oldest first. Calm for a week, then an amber age, then red from two weeks. Do today puts
   * it on the to-do list's Today; Done and Drop take it off. Every button takes it off Parked
   * (POST /api/morning/:code/parked) with a few seconds of Undo. Hidden when nothing is parked. */
  const AMBER_DAYS = 7;
  const RED_DAYS = 14;
  const hiding = new Set(); // ids taken off on this screen while the Worker answers
  const inflight = new Map(); // id -> that button's request, so Undo waits for it
  const ageLevel = (d) => (d >= RED_DAYS ? 'red' : d >= AMBER_DAYS ? 'amber' : 'calm');
  const ageText = (d) => (d <= 0 ? 'Today' : d === 1 ? '1 day' : d + ' days');

  function parkedOf(p, now) {
    const today = ymd(now);
    const out = [];
    for (const x of Array.isArray(p.projects) ? p.projects : []) if (x.status === 'parked') out.push({ id: x.id, from: x.name, text: x.next || 'Parked', since: x.since });
    for (const x of Array.isArray(p.parked) ? p.parked : []) out.push({ id: x.id, from: x.from || 'Other', text: x.text, since: x.since });
    for (const x of out) x.age = x.since ? Math.max(0, daysFrom(x.since, today)) : null;
    return out.filter((x) => !hiding.has(x.id)).sort((a, b) => (b.age ?? -1) - (a.age ?? -1));
  }

  function renderParked(p, now) {
    const items = p && ok(p) ? parkedOf(p, now) : [];
    $('parked').hidden = !items.length && $('parkToast').hidden;
    const oldest = items.length ? items[0].age : null;
    setHTML($('parkHead'), `<span class="num">Parked <span class="sub-count">${items.length}</span></span>` +
      (oldest !== null ? `<span class="park-oldest lv-${ageLevel(oldest)}">Oldest ${esc(ageText(oldest).toLowerCase())}</span>` : ''));
    setHTML($('parkList'), items.length ? parkedHTML(items) : `<div class="row empty"><span>Nothing parked.</span></div>`);
  }

  function parkedHTML(items) {
    const rows = items.map((x) => {
      const lv = x.age === null ? 'calm' : ageLevel(x.age);
      const btns = x.id ? `<div class="park-btns">
          <button type="button" class="pbtn pbtn-today" data-act="today" data-id="${esc(x.id)}" aria-label="Do today: ${esc(x.text)}">Do today</button>
          <button type="button" class="pbtn pbtn-done" data-act="done" data-id="${esc(x.id)}" aria-label="Done: ${esc(x.text)}">Done</button>
          <button type="button" class="pbtn pbtn-drop" data-act="drop" data-id="${esc(x.id)}" aria-label="Drop: ${esc(x.text)}">Drop</button>
        </div>` : '';
      return `<div class="park lv-${lv}">
        <span class="fold-from park-from">${appIcon(x.from, 'park-ico')}${esc(x.from)}</span>
        ${x.age !== null ? `<span class="park-age">${esc(ageText(x.age))}</span>` : ''}
        <span class="park-what">${esc(x.text)}</span>${btns}</div>`;
    }).join('');
    return `<div class="parks">${rows}</div>`;
  }

  const TOAST_WORDS = { today: 'On today’s to-do list', done: 'Marked done', drop: 'Dropped' };
  let toastT = 0;
  let toastId = '';
  function toast(words, id) {
    const el = $('parkToast');
    clearTimeout(toastT);
    toastId = id || '';
    el.firstChild.textContent = words;
    el.lastChild.hidden = !id;
    el.hidden = false;
    toastT = setTimeout(() => { el.hidden = true; toastId = ''; render(); }, 6000);
  }

  async function parkedPost(id, action) {
    const r = await hubFetch(API +'/api/morning/' + code + '/parked', {
      method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, action }),
    });
    if (!r.ok) throw new Error('status ' + r.status);
    const out = await r.json();
    if (last && last.data && out.projects) { last.data.projects = out.projects; store.set(KEY, last); }
  }

  $('parkList').addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-act]');
    if (!b || hiding.has(b.dataset.id)) return;
    const { id, act } = b.dataset;
    hiding.add(id);
    render();
    toast(TOAST_WORDS[act], id);
    const req = parkedPost(id, act);
    inflight.set(id, req);
    try {
      await req;
    } catch (err) {
      toast('Couldn’t save that. Try again.');
    }
    inflight.delete(id);
    hiding.delete(id);
    render();
  });

  $('parkToast').lastChild.addEventListener('click', async () => {
    const id = toastId;
    if (!id) return;
    $('parkToast').hidden = true;
    toastId = '';
    try {
      await (inflight.get(id) || Promise.resolve()).catch(() => {});
      await parkedPost(id, 'undo');
    } catch (err) {
      toast('Couldn’t undo that. Try again.');
    }
    render();
  });

  /* ---------- Waiting on (approved 2026-10-21) ----------
   * What Paul sent and is waiting to hear back about, from the hub's `waiting` block (paul-hub
   * src/waiting.js): oldest first, "Chase due" in amber once the chase day has come. No buttons on
   * the rows: answering and snoozing happen in To-do and on Sunday. Add opens a form that POSTs
   * /api/waiting/:code; the answer's item goes straight in, then the page asks the hub again.
   * The form is plain DOM that render() never touches, so a draft survives refreshes and failures. */
  const CHANNEL_NAME = { email: 'Email', phone: 'Phone', letter: 'Letter', 'in-person': 'In person' };
  const WAIT_SHOWN = 3;
  const waitOf = (data) => (data && ok(data.waiting) && Array.isArray(data.waiting.items) ? data.waiting : null);
  const waitItems = (list) => (Array.isArray(list) ? list : []).filter((x) => x && x.id && x.who && x.what);
  /* "<b>Defensie</b> about the application · for Nick" */
  const waitWhat = (x) => `<b>${esc(x.who)}</b> about ${esc(x.what)}${x.forWhom ? `<span class="wait-for"> · for ${esc(x.forWhom)}</span>` : ''}`;
  const isDate = (s) => /^\d{4}-\d{2}-\d{2}$/.test(s || '');

  function renderWaiting(wt, now) {
    const box = $('waiting');
    box.hidden = !wt;
    if (!wt) return;
    const items = waitItems(wt.items);
    const open = Math.max(Number(wt.open) || 0, items.length);
    const count = open ? `${open} open` : '';
    if ($('waitCount').textContent !== count) $('waitCount').textContent = count;
    const today = ymd(now);
    const shown = items.slice(0, WAIT_SHOWN);
    const rows = shown.map((x) => {
      const side = x.chaseDue ? '<span class="tmeta tmeta-near">Chase due</span>'
        : isDate(x.since) ? `<span class="tmeta">since ${esc(x.since === today ? 'today' : dm(x.since))}</span>` : '';
      // One line each; the whole of it on hover.
      return `<li class="row task wait-row${x.chaseDue ? ' due' : ''}" title="${esc(`${x.who} about ${x.what}`)}"><span class="task-name">${waitWhat(x)}</span>${side}</li>`;
    }).join('');
    let html = rows ? `<ul class="rows wait-rows">${rows}</ul>` : '';
    if (open > shown.length) html += `<a class="more-link" href="../todo/?c=${encodeURIComponent(code)}">+${open - shown.length} more</a>`;
    setHTML($('waitList'), html);
  }

  const wf = { channel: 'email', days: 7 };
  let wfBusy = false;

  function wfSync() {
    for (const seg of $('waitForm').querySelectorAll('[data-wf]')) {
      for (const b of seg.querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.v === String(wf[seg.dataset.wf])));
    }
  }
  function wfError(words) {
    $('wfErr').textContent = words;
    $('wfErr').hidden = !words;
  }
  function wfOpen(on) {
    $('waitForm').hidden = !on;
    $('waitAdd').hidden = on;
    $('waitAdd').setAttribute('aria-expanded', String(on));
    if (on) $('wfWho').focus();
    else { wfError(''); $('waitAdd').focus(); }
  }

  /* Put the hub's new item into the copy on this device, oldest first, so it shows at once. */
  function waitInsert(item) {
    const wt = waitOf(last && last.data);
    if (!wt || !item || !item.id || wt.items.some((x) => x.id === item.id)) return;
    wt.items.push(item);
    wt.items.sort((a, b) => (a.since < b.since ? -1 : a.since > b.since ? 1 : 0));
    wt.open = (Number(wt.open) || 0) + 1;
    if (item.chaseDue) {
      wt.due = (Number(wt.due) || 0) + 1;
      wt.dueWho = wt.items.filter((x) => x.chaseDue).slice(0, 3).map((x) => x.who);
    }
    store.set(KEY, last);
  }

  $('waitAdd').addEventListener('click', () => wfOpen(true));
  $('wfCancel').addEventListener('click', () => wfOpen(false)); // the draft stays for next time
  $('waitForm').addEventListener('keydown', (e) => { if (e.key === 'Escape') { e.preventDefault(); wfOpen(false); } });
  $('waitForm').addEventListener('click', (e) => {
    const b = e.target.closest('[data-wf] button');
    if (!b) return;
    const k = b.closest('[data-wf]').dataset.wf;
    wf[k] = k === 'days' ? Number(b.dataset.v) : b.dataset.v;
    wfSync();
  });
  for (const id of ['wfWho', 'wfWhat']) {
    $(id).addEventListener('input', () => {
      if (!$(id).value.trim()) return;
      $(id).removeAttribute('aria-invalid');
      if (!$('waitForm').querySelector('[aria-invalid="true"]')) wfError(''); // what was missing is there now
    });
  }

  $('waitForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    if (wfBusy) return; // a second tap or Enter while the first is out sends nothing
    const who = $('wfWho').value.trim();
    const what = $('wfWhat').value.trim();
    const forWhom = $('wfFor').value.trim();
    const missing = [];
    if (!who) missing.push($('wfWho'));
    if (!what) missing.push($('wfWhat'));
    for (const el of [$('wfWho'), $('wfWhat')]) {
      if (missing.includes(el)) el.setAttribute('aria-invalid', 'true'); else el.removeAttribute('aria-invalid');
    }
    if (missing.length) {
      wfError(missing.length === 2 ? 'Who and About are needed.' : !who ? 'Who is needed.' : 'About is needed.');
      missing[0].focus();
      return;
    }
    const body = { who, what, channel: wf.channel, chaseDays: wf.days, source: 'morning' };
    if (forWhom) body.forWhom = forWhom;
    const send = $('wfSend');
    wfBusy = true;
    send.disabled = true;
    send.textContent = 'Adding…';
    wfError('');
    let item = null;
    try {
      const r = await hubFetch(API +'/api/waiting/' + code, {
        method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
      });
      let out = null;
      try { out = await r.json(); } catch (err) { /* not JSON */ }
      if (r.ok && out && out.item) item = out.item;
      else wfError(out && typeof out.error === 'string' && out.error ? `Not added: ${out.error}` : 'Not added. Try again.');
    } catch (err) {
      wfError('Can’t reach the hub. Nothing was added, try again.');
    }
    wfBusy = false;
    send.disabled = false;
    send.textContent = 'Add';
    if (!item) return; // what was typed stays
    waitInsert(item);
    $('waitForm').reset();
    wf.channel = 'email';
    wf.days = 7;
    wfSync();
    wfOpen(false);
    render();
    load();
  });

  /* ---------- Sundays: the Week view (the Sunday reset) ----------
   * The Worker sends `week` on Sundays only. The page then opens on it; the switch under the
   * sentence goes to the usual Today and back. Four cards, each with a short line when empty and
   * the first five rows of a long list. Gone quiet's buttons write through
   * POST /api/morning/:code/week: Do this week (to the top of Soon), New date (back in Today on a
   * Monday ahead) and Delete (asked once). The first two have Undo, like Parked. */
  let view = 'week';
  const WK_SHOWN = 5;
  const wkOpen = {}; // section -> showing all
  const wkAsk = {}; // task id -> 'delete' | 'date', the inline question under a row
  const wkHiding = new Set();
  const wkInflight = new Map();
  const LATER = [['later1', 'Next week', 1], ['later2', 'In 2 weeks', 2], ['later4', 'In a month', 4]];
  const SECTION_NAME = { today: 'Today', soon: 'Soon', someday: 'Someday', build: 'Build', fun: 'Fun', others: 'Others' }; // To-do's lanes too (2026-10-21)
  const weekOf = (data) => (data && ok(data.week) && data.week.done ? data.week : null);
  const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;
  const dm = (date) => `${+date.slice(8, 10)} ${MONTHS[+date.slice(5, 7) - 1].slice(0, 3)}`;
  const span = (a, b) => (a.slice(5, 7) === b.slice(5, 7) ? `${+a.slice(8, 10)} to ${dm(b)}` : `${dm(a)} to ${dm(b)}`);
  /* The Monday a New date brings a task back: 1, 2 or 4 weeks after the coming Monday. The Worker
   * works out the same date; this one is only for the toast. */
  const backOn = (today, weeks) => addDays(today, ((8 - weekday(today)) % 7 || 7) + 7 * weeks);
  const moreBtn = (key, n) => (n > WK_SHOWN ? `<button type="button" class="wk-more" data-more="${key}">${wkOpen[key] ? 'Show fewer' : 'Show all ' + n}</button>` : '');
  const emptyRow = (words) => `<div class="row empty"><span>${esc(words)}</span></div>`;

  function renderWeekView(data, now) {
    const w = weekOf(data);
    const on = !!w && view === 'week';
    $('viewSwitch').hidden = !w;
    $('weekView').hidden = !on;
    document.querySelector('.cols').hidden = on;
    $('weekBand').hidden = on;
    for (const b of $('viewSwitch').querySelectorAll('button')) b.setAttribute('aria-pressed', String(b.dataset.view === (on ? 'week' : 'today')));
    if (!w) return null;
    $('wkLabel').textContent = `Week ${w.week} · ${span(w.from, w.to)}`;
    if (!on) return null;

    // Next week's dinners, while there are fewer than 4 (the card from Today's facts row)
    const pw = planWeekTile(data.kitchen, data.links);
    $('wkFacts').hidden = !pw;
    setHTML($('wkFacts'), pw ? `<div class="tiles">${pw}</div>` : '');

    // The Oracle: this week's question, on top
    renderOracleCard(w);

    // Your week: Claude's three sentences, once written on Sunday morning
    $('wkParaCard').hidden = !w.paragraph;
    if ($('wkPara').textContent !== (w.paragraph || '')) $('wkPara').textContent = w.paragraph || '';

    // The mirror: one finding from Paul's own days, the experiment for this week, last week's result
    const m = w.mirror && typeof w.mirror === 'object' ? w.mirror : null;
    $('wkMirrorCard').hidden = !m;
    if (m) {
      const put = (id, t) => { if ($(id).textContent !== t) $(id).textContent = t; };
      put('wkMirrorNote', m.days ? plural(m.days, 'day', 'days') : '');
      put('wkMirror', m.finding ? m.finding.text : `No clear pattern yet in ${plural(m.moodDays || 0, 'day', 'days')} of faces. The mirror keeps watching.`);
      put('wkMirrorNums', m.finding ? m.finding.numbers : '');
      $('wkMirrorNums').hidden = !m.finding;
      put('wkMirrorTryText', m.experiment ? m.experiment.text : '');
      $('wkMirrorTry').hidden = !m.experiment;
      put('wkMirrorLastText', m.last ? m.last.text : '');
      $('wkMirrorLast').hidden = !m.last;
    }

    renderEnergyWeek(w.energy);
    renderRestWeek(w.restless && typeof w.restless === 'object' ? w.restless : null);
    renderDreadWeek(w.dread && typeof w.dread === 'object' ? w.dread : null);
    renderArchWeek(w.archive && typeof w.archive === 'object' ? w.archive : null);
    renderWaitWeek(w.waiting && typeof w.waiting === 'object' ? w.waiting : null, now);
    renderLessons(w);

    // 01 Done this week, grouped by section, newest first in each
    const done = [];
    for (const g of w.done.groups || []) for (const x of g.items) done.push({ section: g.section, ...x });
    const shownDone = wkOpen.done ? done : done.slice(0, WK_SHOWN);
    let html = '';
    let lastSection = '';
    for (const x of shownDone) {
      if (x.section !== lastSection) { html += `<div class="sub-head">${esc(SECTION_NAME[x.section] || x.section)}</div>`; lastSection = x.section; }
      html += `<div class="row done-row"><span>${kit('check', 20, 'done-tick')}${esc(x.text)}</span><span class="side">${esc(x.day)}</span></div>`;
    }
    $('wkDoneNote').textContent = w.done.count ? plural(w.done.count, 'thing', 'things') : '';
    setHTML($('wkDone'), done.length ? `<div class="wk-list">${html}</div>${moreBtn('done', done.length)}` : emptyRow('Nothing ticked off this week. Next week is a fresh one.'));

    // 02 Gone quiet, oldest first, with the three buttons
    const quiet = (w.quiet || []).filter((q) => !wkHiding.has(q.id));
    const shownQuiet = wkOpen.quiet ? quiet : quiet.slice(0, WK_SHOWN);
    const today = ymd(now);
    const rows = shownQuiet.map((q) => {
      const ask = wkAsk[q.id];
      const label = esc(q.text);
      let btns = `<div class="park-btns">
          <button type="button" class="pbtn pbtn-today" data-wk="soon" data-id="${esc(q.id)}" aria-label="Do this week: ${label}">Do this week</button>
          <button type="button" class="pbtn pbtn-done" data-wk="date" data-id="${esc(q.id)}" aria-label="New date: ${label}">New date</button>
          <button type="button" class="pbtn pbtn-drop" data-wk="delete" data-id="${esc(q.id)}" aria-label="Delete: ${label}">Delete</button>
        </div>`;
      if (ask === 'delete') {
        btns = `<div class="wk-ask" role="group" aria-label="Delete ${label}?"><span>Delete for good?</span>
          <button type="button" class="pbtn pbtn-red" data-wk="delete-yes" data-id="${esc(q.id)}">Delete</button>
          <button type="button" class="pbtn pbtn-drop" data-wk="cancel" data-id="${esc(q.id)}">Keep</button></div>`;
      } else if (ask === 'date') {
        btns = `<div class="wk-ask" role="group" aria-label="New date for ${label}"><span>Back in Today on</span>
          ${LATER.map(([act, words, n]) => `<button type="button" class="pbtn pbtn-done" data-wk="${act}" data-id="${esc(q.id)}" title="${esc(shortDate(backOn(today, n)))}">${words}</button>`).join('')}
          <button type="button" class="pbtn pbtn-drop" data-wk="cancel" data-id="${esc(q.id)}">Cancel</button></div>`;
      }
      return `<div class="park lv-${q.days >= 21 ? 'red' : 'amber'}">
        <span class="fold-from park-from">${esc(SECTION_NAME[q.section] || q.section)}</span>
        <span class="park-age">${esc(q.days + ' days')}</span>
        <span class="park-what">${label}</span>${btns}</div>`;
    }).join('');
    // 02 Still this week: the tasks flagged "this week" in To-do that are still open (2026-10-21).
    // Keep holds the flag for next week; Unflag takes it off (with Undo). Nothing clears by itself.
    const flagged = (w.thisWeek || []).filter((q) => !wkHiding.has(q.id));
    const shownFlag = wkOpen.flag ? flagged : flagged.slice(0, WK_SHOWN);
    const flagRows = shownFlag.map((q) => {
      const label = esc(taskName(q.text).name);
      return `<div class="park lv-flag">
        <span class="fold-from park-from">${esc(SECTION_NAME[q.section] || q.section)}</span>
        <span class="park-what">${label}</span>
        <div class="park-btns">
          <button type="button" class="pbtn pbtn-today" data-wk="keep" data-id="${esc(q.id)}" aria-label="Keep for next week: ${label}">Keep for next week</button>
          <button type="button" class="pbtn pbtn-drop" data-wk="unflag" data-id="${esc(q.id)}" aria-label="Unflag: ${label}">Unflag</button>
        </div></div>`;
    }).join('');
    $('wkFlagNote').textContent = flagged.length ? plural(flagged.length, 'left', 'left') : '';
    setHTML($('wkFlag'), flagged.length ? `<div class="parks">${flagRows}</div>${moreBtn('flag', flagged.length)}` : emptyRow('Nothing flagged is left. Flag tasks for the week in To-do.'));

    $('wkQuietNote').textContent = quiet.length ? 'untouched 14+ days' : '';
    setHTML($('wkQuiet'), quiet.length ? `<div class="parks">${rows}</div>${moreBtn('quiet', quiet.length)}` : emptyRow('Nothing has gone quiet. Every open task moved in the last two weeks.'));

    // 03 New vacancies, from the defence digest, with links
    const vac = w.vacancies || [];
    const shownVac = wkOpen.vac ? vac : vac.slice(0, WK_SHOWN);
    const STATE = { open: 'Open', done: 'Done', deleted: 'Deleted' };
    $('wkVacNote').textContent = vac.length ? 'from Defence digest' : '';
    setHTML($('wkVac'), vac.length
      ? `<div class="rows">${shownVac.map((v) => `<div class="row wk-vac"><span>${v.link ? `<a href="${esc(v.link)}" target="_blank" rel="noopener">${esc(v.text)}</a>` : esc(v.text)}</span>` +
        `<span class="wk-state ${esc(v.state)}">${esc(STATE[v.state] || v.state)}</span></div>`).join('')}</div>${moreBtn('vac', vac.length)}`
      : emptyRow('No new vacancies this week.'));

    // 04 Next week, from Day: titles and times only
    const nx = w.next || { events: [] };
    const evs = nx.events || [];
    const shownEv = wkOpen.next ? evs : evs.slice(0, WK_SHOWN);
    $('wkNextNote').textContent = nx.from ? span(nx.from, nx.to) : '';
    setHTML($('wkNext'), evs.length
      ? `<div class="rows">${shownEv.map((e, i) => `<div class="ev${i && shownEv[i - 1].date === e.date ? ' same' : ''}">
          <span class="ev-day">${i && shownEv[i - 1].date === e.date ? '' : esc(e.day)}</span>
          <span class="ev-title">${esc(cleanTitle(e.title))}</span><span class="ev-time">${esc(e.time)}</span></div>`).join('')}</div>${moreBtn('next', evs.length)}`
      : emptyRow('Nothing in Day for next week yet.'));
    let calNote = '';
    if (nx.stale && nx.sent) {
      const sent = Date.parse(nx.sent);
      calNote = `Calendar as of ${(ymd(sent) === today ? '' : SHORT[weekday(ymd(sent))] + ' ') + hm(sent)}. Day has not sent an update since.`;
    }
    $('wkCalNote').textContent = calNote;
    return w;
  }

  /* Energy this week (paul-hub src/energy.js, energyWeek): Mon to Sun across, morning, afternoon and
   * evening down; each cell the level for most of that part of the day. Under it one line of facts.
   * Hidden when nothing was set. */
  const PART_NAME = { morning: 'Morning', afternoon: 'Afternoon', evening: 'Evening' };
  function renderEnergyWeek(e) {
    if (off('energy')) { $('wkEnergyCard').hidden = true; return; }
    const days = e && Array.isArray(e.days) ? e.days.filter((d) => d && /^\d{4}-\d{2}-\d{2}$/.test(d.date) && Array.isArray(d.parts)).slice(0, 7) : [];
    const parts = e && Array.isArray(e.parts) && e.parts.length ? e.parts : ['morning', 'afternoon', 'evening'];
    const anySet = days.some((d) => d.parts.some((p) => LEVEL_NAME[p]));
    const on = !!e && days.length > 0 && (e.sets > 0 || anySet);
    $('wkEnergyCard').hidden = !on;
    if (!on) return;
    let html = '<span class="en-corner"></span>' + days.map((d) => `<span class="en-day">${SHORT[weekday(d.date)]}</span>`).join('');
    parts.forEach((part, i) => {
      const label = PART_NAME[part] || cap(part);
      html += `<span class="en-part">${esc(label)}</span>`;
      for (const d of days) {
        const lv = LEVEL_NAME[d.parts[i]] ? d.parts[i] : null;
        const word = lv ? LEVEL_NAME[lv] : 'Not set';
        html += `<span class="en-cell en-${lv || 'none'}" title="${esc(`${DAYS[weekday(d.date)]} ${label.toLowerCase()}: ${word}`)}">` +
          `${lv ? battery(LEVEL_FILL[lv]) : ''}<span class="en-word">${word}</span></span>`;
      }
    });
    setHTML($('wkEnergy'), `<div class="en-table" style="--days:${days.length}">${html}</div>`);
    const facts = [];
    if (e.sets > 0) facts.push(e.sets === 1 ? 'Set once' : `Set ${e.sets} times`);
    const most = e.most && typeof e.most === 'object' ? e.most : {};
    for (const lv of ['drained', 'wired', 'normal']) {
      if (most[lv] && PART_NAME[most[lv]]) facts.push(`${LEVEL_NAME[lv]} most: ${most[lv]}s`);
    }
    setHTML($('wkEnergyFacts'), facts.map((f) => `<span>${esc(f)}</span>`).join(''));
  }

  /* Spare energy this week (paul-hub src/restless.js, restlessWeek): how often the dial said wired, what
   * Paul did with it (the item, its kind, the day and part of the day) and how many he passed on, then
   * a small bar per kind. Hidden when he was never wired and did nothing from the list. */
  const partOf = (ms) => { const h = +hm(ms).slice(0, 2); return h < 5 ? 'night' : h < 12 ? 'morning' : h < 18 ? 'afternoon' : 'evening'; };
  function renderRestWeek(r) {
    if (off('restless')) { $('wkRestCard').hidden = true; return; }
    const wired = r ? Math.max(0, Number(r.wired) || 0) : 0;
    const done = r && Array.isArray(r.done) ? r.done.filter((x) => x && typeof x.text === 'string' && Number.isFinite(Date.parse(x.at))) : [];
    const skipped = r ? Math.max(0, Number(r.skipped) || 0) : 0;
    $('wkRestCard').hidden = !r || (!wired && !done.length);
    if ($('wkRestCard').hidden) return;
    const line = (wired === 0 ? 'Not wired this week.' : wired === 1 ? 'Wired once.' : `Wired ${wired} times.`) +
      ` You did ${plural(done.length, 'thing', 'things')} with it and passed on ${skipped || 'none'}.`;
    if ($('wkRestLine').textContent !== line) $('wkRestLine').textContent = line;
    setHTML($('wkRestDone'), done.length
      ? `<ul class="rw-list">${done.map((x) => {
        const at = Date.parse(x.at);
        const when = [R_KIND[x.kind], `${SHORT[weekday(ymd(at))]} ${partOf(at)}`].filter(Boolean).join(' · ');
        return `<li class="rw"><span class="rw-name">${esc(cap(x.text))}</span><span class="rw-when">${esc(when)}</span></li>`;
      }).join('')}</ul>`
      : emptyRow('Nothing from the list this week.'));
    const by = r.byKind && typeof r.byKind === 'object' ? r.byKind : {};
    const n = (k) => Math.max(0, Number(by[k]) || 0);
    const top = Math.max(1, ...Object.keys(R_KIND).map(n));
    setHTML($('wkRestKinds'), Object.entries(R_KIND).map(([k, word]) =>
      `<div class="rk"><span class="rk-k">${word}</span><span class="rk-bar" aria-hidden="true"><i style="width:${Math.round((n(k) / top) * 100)}%"></i></span><span class="rk-n">${n(k)}</span></div>`).join(''));
  }

  /* Biggest lies this week (paul-hub src/dread.js, dreadWeek): tasks dreaded 4 or 5 and done in 15
   * minutes or less, worst first; then the average dread per energy level, and one line on how many
   * were started and skipped. Hidden when nothing was started or skipped. */
  function renderDreadWeek(d) {
    if (off('dread')) { $('wkDreadCard').hidden = true; return; }
    const started = d ? Number(d.started) || 0 : 0;
    const skipped = d ? Number(d.skipped) || 0 : 0;
    $('wkDreadCard').hidden = !d || (!started && !skipped);
    if ($('wkDreadCard').hidden) return;
    const lies = (Array.isArray(d.lies) ? d.lies : []).filter((x) => x && SCALE.includes(x.dread) && Number.isFinite(x.mins));
    setHTML($('wkLies'), lies.length
      ? `<ul class="dr-lies">${lies.map((x) => `<li class="dr-lie"><span class="dr-name">${esc(cap(x.name || 'A task'))}</span>` +
        `<span class="dr-dread">dreaded ${x.dread}</span><span class="dr-took">took ${Math.round(x.mins)} min</span></li>`).join('')}</ul>`
      : emptyRow('No lies this week.'));
    const by = d.byLevel && typeof d.byLevel === 'object' ? d.byLevel : {};
    setHTML($('wkDreadLevels'), LEVELS.map(([k, word]) => {
      const v = Number.isFinite(by[k]) ? by[k].toFixed(1) : null;
      return `<div class="dr-tile"><span class="dr-k">${word}</span>` +
        (v ? `<span class="dr-v">${v}</span>` : '<span class="dr-v dr-none"><span aria-hidden="true">–</span><span class="sr">no ratings</span></span>') + '</div>';
    }).join(''));
    const foot = `From ${plural(started, 'started task', 'started tasks')}. Skipped this week: ${skipped} (Not this one, snoozes, moved out of Today).`;
    if ($('wkDreadFoot').textContent !== foot) $('wkDreadFoot').textContent = foot;
  }

  /* Let go this week (paul-hub src/archive.js, archiveWeek): what was archived (name, how often it was
   * passed on, the note) and handed off (to whom, when to check back), and how many came back. An empty
   * section is left out; the card is hidden when the block is null or all three are empty. */
  function renderArchWeek(a) {
    const archived = a && Array.isArray(a.archived) ? a.archived.filter((x) => x && x.name) : [];
    const handedOff = a && Array.isArray(a.handedOff) ? a.handedOff.filter((x) => x && x.name && x.who) : [];
    const restored = a ? Math.max(0, Number(a.restored) || 0) : 0;
    $('wkArchCard').hidden = !a || (!archived.length && !handedOff.length && !restored);
    if ($('wkArchCard').hidden) return;
    const row = (name, mid, end, quiet) => `<li class="lw"><span class="lw-name">${esc(cap(name))}</span>` +
      `<span class="lw-mid">${esc(mid)}</span><span class="lw-end${quiet ? ' lw-quiet' : ''}">${esc(end)}</span></li>`;
    let html = '';
    if (archived.length) {
      html += '<span class="dr-h" role="heading" aria-level="3">Archived</span><ul class="lw-list">' +
        archived.map((x) => row(x.name, `passed on ${Number(x.skips) || 0}`, x.note || 'no note', !x.note)).join('') + '</ul>';
    }
    if (handedOff.length) {
      html += '<span class="dr-h" role="heading" aria-level="3">Handed off</span><ul class="lw-list">' +
        handedOff.map((x) => row(x.name, 'to ' + x.who, isDate(x.nextChase) ? 'check back ' + shortDate(x.nextChase) : 'closed', !isDate(x.nextChase))).join('') + '</ul>';
    }
    setHTML($('wkArch'), html);
    const foot = `Brought back this week: ${restored}.`;
    if ($('wkArchFoot').textContent !== foot) $('wkArchFoot').textContent = foot;
  }

  /* Waiting on (Sundays): every open item, oldest first, with Answered and Snooze
   * (POST /api/waiting/:code/:id). Answered takes the row off (the hub ticks its chase task off);
   * a snoozed row stays, still open, with its next chase date and the amber edge gone. Neither has
   * an Undo: the hub has no undo for them. Footer: resolved and chased this week. */
  const SNOOZE = [[3, '3 days'], [7, '1 week'], [14, '2 weeks']];
  const waitHiding = new Set(); // answered on this screen while the hub answers
  const waitBusy = new Set(); // a request is out for this id: its buttons send nothing
  const waitAsk = {}; // id -> true while the snooze choices show
  const waitSnoozed = {}; // id -> the next chase date, for rows snoozed on this screen
  const chasedWord = (n) => (n === 1 ? 'chased once' : n === 2 ? 'chased twice' : `chased ${n} times`);

  function renderWaitWeek(wv, now) {
    const card = $('wkWaitCard');
    const items = wv ? waitItems(wv.items).filter((x) => !waitHiding.has(x.id)) : [];
    const resolved = wv ? Number(wv.resolved) || 0 : 0;
    const chased = wv ? Number(wv.chased) || 0 : 0;
    card.hidden = !wv || (!items.length && !resolved && !chased && !(card.contains($('wkToast')) && !$('wkToast').hidden));
    if (card.hidden) return;
    const today = ymd(now);
    const note = items.length ? `${items.length} open` : '';
    if ($('wkWaitNote').textContent !== note) $('wkWaitNote').textContent = note;
    const shownW = wkOpen.wait ? items : items.slice(0, WK_SHOWN);
    const rows = shownW.map((x) => {
      const id = esc(x.id);
      const label = esc(`${x.who} about ${x.what}`);
      const busy = waitBusy.has(x.id) ? ' disabled' : '';
      const how = [CHANNEL_NAME[x.channel] || cap(String(x.channel || ''))];
      if (x.chases > 0) how.push(chasedWord(x.chases));
      if (waitSnoozed[x.id] && !x.chaseDue && isDate(x.nextChase)) how.push('next chase ' + dm(x.nextChase));
      const d = isDate(x.since) ? Math.max(0, daysFrom(x.since, today)) : null;
      const days = d === null ? '' : d === 0 ? 'today' : d === 1 ? '1 day' : d + ' days';
      const btns = waitAsk[x.id]
        ? `<div class="wk-ask ww-ask" role="group" aria-label="Snooze ${label}"><span>Chase again in</span>
          ${SNOOZE.map(([n, words]) => `<button type="button" class="pbtn pbtn-done" data-ww="s${n}" data-id="${id}" title="${esc(shortDate(addDays(today, n)))}"${busy}>${words}</button>`).join('')}
          <button type="button" class="pbtn pbtn-drop" data-ww="cancel" data-id="${id}">Cancel</button></div>`
        : `<div class="park-btns ww-btns">
          <button type="button" class="pbtn pbtn-done" data-ww="resolve" data-id="${id}" aria-label="Answered: ${label}"${busy}>Answered</button>
          <button type="button" class="pbtn pbtn-done" data-ww="snooze" data-id="${id}" aria-label="Snooze: ${label}"${busy}>Snooze</button></div>`;
      return `<div class="ww${x.chaseDue ? ' due' : ''}${waitAsk[x.id] ? ' asking' : ''}">
        <span class="ww-what">${waitWhat(x)}</span><span class="ww-how">${esc(how.join(' · '))}</span>
        <span class="ww-days">${esc(days)}</span>${btns}</div>`;
    }).join('');
    setHTML($('wkWait'), items.length ? `<div class="wws">${rows}</div>${moreBtn('wait', items.length)}` : emptyRow('Nothing open. Nobody owes you an answer.'));
    const foot = `Resolved this week ${resolved} · Chased this week ${chased}`;
    if ($('wkWaitFoot').textContent !== foot) $('wkWaitFoot').textContent = foot;
  }

  /* The hub's answer for one item into the copy on this device: the Sunday list and Morning's block. */
  function waitApply(item, action) {
    const d = last && last.data;
    if (!d || !item || !item.id) return;
    const gone = item.state !== 'open';
    const swap = (list) => (gone ? list.filter((x) => x.id !== item.id) : list.map((x) => (x.id === item.id ? item : x)));
    const w = d.week && d.week.waiting;
    const m = waitOf(d);
    const before = [...(w && Array.isArray(w.items) ? w.items : []), ...(m ? m.items : [])].find((x) => x.id === item.id);
    if (w && Array.isArray(w.items)) {
      w.items = swap(w.items);
      if (gone && action === 'resolve') w.resolved = (Number(w.resolved) || 0) + 1;
    }
    if (m) {
      m.items = swap(m.items);
      if (gone) m.open = Math.max(0, (Number(m.open) || 0) - 1);
      const was = !!(before && before.chaseDue);
      const is = !gone && !!item.chaseDue;
      m.due = Math.max(0, (Number(m.due) || 0) + (is ? 1 : 0) - (was ? 1 : 0));
      m.dueWho = m.items.filter((x) => x.chaseDue).slice(0, 3).map((x) => x.who);
    }
    store.set(KEY, last);
  }

  async function waitPost(id, action, days) {
    const body = { action, source: 'morning' };
    if (days) body.days = days;
    const r = await hubFetch(API +'/api/waiting/' + code + '/' + id, {
      method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body),
    });
    if (!r.ok) throw new Error('status ' + r.status);
    const out = await r.json();
    if (!out || !out.item) throw new Error('no item');
    waitApply(out.item, action);
    return out.item;
  }

  $('wkWait').addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-ww]');
    if (!b) return;
    const { id, ww } = b.dataset;
    const card = $('wkWaitCard');
    if (ww === 'snooze') { waitAsk[id] = true; render(); return; }
    if (ww === 'cancel') { delete waitAsk[id]; render(); return; }
    if (waitBusy.has(id) || waitHiding.has(id)) return;
    const days = ww === 'resolve' ? 0 : Number(ww.slice(1));
    if (ww !== 'resolve' && !SNOOZE.some(([n]) => n === days)) return;
    delete waitAsk[id];
    waitBusy.add(id);
    if (ww === 'resolve') waitHiding.add(id);
    render();
    wkToast(ww === 'resolve' ? 'Marked answered.' : `Snoozed. Next chase ${shortDate(addDays(ymd(new Date()), days))}.`, '', card);
    try {
      const item = await waitPost(id, ww === 'resolve' ? 'resolve' : 'snooze', days);
      if (ww !== 'resolve') waitSnoozed[id] = item.nextChase;
    } catch (err) {
      wkToast('Couldn’t save that. Try again.', '', card);
    }
    waitBusy.delete(id);
    waitHiding.delete(id);
    render();
  });

  /* What Claude learned (paul-hub src/lessons.js): each Sunday Claude reads how Paul corrected Claude
   * in To-do (Tidy, answers, letters) and Lift that week and proposes a few short rules. Keep puts a rule into their prompts from the
   * next call on; Drop throws it away. Kept rules sit under a fold, each with its own Drop. Both
   * buttons have Undo, which puts the rule back to wait. POST /api/morning/:code/lesson. */
  const LS_APP = { desk: 'Claude answers', tidy: 'Tidy', intake: 'Letters', lift: 'Lift' };
  const lsHiding = new Set();
  const lsInflight = new Map();
  function renderLessons(w) {
    if (off('lessons')) { $('wkLessonsCard').hidden = true; return; }
    const ls = w.lessons && typeof w.lessons === 'object' ? w.lessons : null;
    const proposed = ls ? (ls.proposed || []).filter((x) => !lsHiding.has(x.id)) : [];
    const kept = ls ? (ls.kept || []).filter((x) => !lsHiding.has(x.id)) : [];
    $('wkLessonsCard').hidden = !ls || (!proposed.length && !kept.length && $('lsToast').hidden);
    if (!ls) return;
    $('wkLessonsNote').textContent = proposed.length ? plural(proposed.length, 'rule to check', 'rules to check') : kept.length ? plural(kept.length, 'rule kept', 'rules kept') : '';
    const row = (x, isKept) => `<div class="park lv-calm">
        <span class="fold-from park-from">${esc(LS_APP[x.app] || x.app)}</span>
        <span class="park-what">${esc(x.text)}</span>
        ${x.why ? `<span class="lesson-why">${esc(x.why)}</span>` : ''}
        <div class="park-btns">${isKept ? '' : `<button type="button" class="pbtn pbtn-today" data-ls="keep" data-id="${esc(x.id)}" aria-label="Keep: ${esc(x.text)}">Keep</button>`}
          <button type="button" class="pbtn pbtn-drop" data-ls="drop" data-id="${esc(x.id)}" aria-label="Drop: ${esc(x.text)}">Drop</button></div></div>`;
    let html = proposed.length ? `<div class="parks">${proposed.map((x) => row(x, false)).join('')}</div>` : '';
    if (kept.length) {
      html += `<button type="button" class="wk-more" data-more="lessons">${wkOpen.lessons ? 'Hide kept rules' : 'Kept rules (' + kept.length + ')'}</button>`;
      if (wkOpen.lessons) html += `<div class="parks">${kept.map((x) => row(x, true)).join('')}</div>`;
    }
    setHTML($('wkLessons'), html);
  }

  let lsToastT = 0;
  let lsToastId = '';
  function lsToast(words, id) {
    const el = $('lsToast');
    clearTimeout(lsToastT);
    lsToastId = id || '';
    el.firstChild.textContent = words;
    el.lastChild.hidden = !id;
    el.hidden = false;
    lsToastT = setTimeout(() => { el.hidden = true; lsToastId = ''; render(); }, 6000);
  }

  async function lessonPost(id, action) {
    const r = await hubFetch(API +'/api/morning/' + code + '/lesson', {
      method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, action }),
    });
    if (!r.ok) throw new Error('status ' + r.status);
    const out = await r.json();
    if (last && last.data && last.data.week && out.lessons) { last.data.week.lessons = out.lessons; store.set(KEY, last); }
  }

  $('wkLessons').addEventListener('click', async (e) => {
    const b = e.target.closest('button[data-ls]');
    if (!b || lsHiding.has(b.dataset.id)) return;
    e.stopPropagation();
    const { id, ls } = b.dataset;
    const w = last && last.data && last.data.week;
    const x = w && w.lessons && [...(w.lessons.proposed || []), ...(w.lessons.kept || [])].find((l) => l.id === id);
    lsHiding.add(id);
    lsToast(ls === 'keep' ? `Kept. ${(x && LS_APP[x.app]) || 'Claude'} follows it from now on.` : 'Dropped.', id);
    render();
    const req = lessonPost(id, ls);
    lsInflight.set(id, req);
    try {
      await req;
    } catch (err) {
      lsToast('Couldn’t save that. Try again.');
    }
    lsInflight.delete(id);
    lsHiding.delete(id);
    render();
  });

  $('lsToast').lastChild.addEventListener('click', async () => {
    const id = lsToastId;
    if (!id) return;
    $('lsToast').hidden = true;
    lsToastId = '';
    lsHiding.add(id);
    try {
      await (lsInflight.get(id) || Promise.resolve()).catch(() => {});
      await lessonPost(id, 'undo');
    } catch (err) {
      lsToast('Couldn’t undo that. Try again.');
    }
    lsHiding.delete(id);
    render();
  });

  function weekSentence(w) {
    const quiet = (w.quiet || []).filter((q) => !wkHiding.has(q.id)).length;
    const flagged = (w.thisWeek || []).filter((q) => !wkHiding.has(q.id)).length;
    if (!w.done.count && !quiet && !flagged) return 'A quiet week. Nothing to clear up.';
    const parts = [];
    parts.push(w.done.count ? `${w.done.count} done this week.` : 'Nothing ticked off this week.');
    if (quiet) parts.push(quiet === 1 ? '1 thing has gone quiet.' : `${quiet} things have gone quiet.`);
    if (flagged) parts.push(flagged === 1 ? '1 flagged task is still open.' : `${flagged} flagged tasks are still open.`);
    return parts.join(' ');
  }

  let wkToastT = 0;
  let wkToastId = '';
  function wkToast(words, id, card) {
    const el = $('wkToast');
    if (card && el.parentElement !== card) card.append(el); // the toast sits in the card that was used
    clearTimeout(wkToastT);
    wkToastId = id || '';
    el.firstChild.textContent = words;
    el.lastChild.hidden = !id;
    el.hidden = false;
    wkToastT = setTimeout(() => { el.hidden = true; wkToastId = ''; }, 6000);
  }

  async function weekPost(id, action) {
    const r = await hubFetch(API +'/api/morning/' + code + '/week', {
      method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ id, action }),
    });
    if (!r.ok) throw new Error('status ' + r.status);
    const out = await r.json();
    if (last && last.data && out.week) { last.data.week = out.week; store.set(KEY, last); }
    return out;
  }

  $('viewSwitch').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-view]');
    if (!b || b.dataset.view === view) return;
    view = b.dataset.view;
    Views.view(view);
    render();
    scrollTo(0, 0);
  });

  $('weekView').addEventListener('click', async (e) => {
    const more = e.target.closest('button[data-more]');
    if (more) { wkOpen[more.dataset.more] = !wkOpen[more.dataset.more]; render(); return; }
    const b = e.target.closest('button[data-wk]');
    if (!b) return;
    const { id, wk } = b.dataset;
    const card = b.closest('.card'); // before render() replaces the button
    if (wk === 'delete' || wk === 'date') { wkAsk[id] = wk; render(); return; }
    if (wk === 'cancel') { delete wkAsk[id]; render(); return; }
    if (wkHiding.has(id)) return;
    const action = wk === 'delete-yes' ? 'delete' : wk;
    const later = LATER.find((x) => x[0] === action);
    delete wkAsk[id];
    wkHiding.add(id);
    render();
    const words = action === 'delete' ? 'Deleted.' : action === 'keep' ? 'Kept for next week.' : action === 'unflag' ? 'Off this week.'
      : later ? `Back in Today on ${shortDate(backOn(ymd(new Date()), later[2]))}.` : 'Moved to the top of Soon.';
    wkToast(words, action === 'delete' || action === 'keep' ? '' : id, card);
    const req = weekPost(id, action);
    wkInflight.set(id, req);
    try {
      await req;
    } catch (err) {
      wkToast('Couldn’t save that. Try again.');
    }
    wkInflight.delete(id);
    wkHiding.delete(id);
    render();
  });

  $('wkToast').lastChild.addEventListener('click', async () => {
    const id = wkToastId;
    if (!id) return;
    $('wkToast').hidden = true;
    wkToastId = '';
    wkHiding.add(id); // stays off until the Worker has put it back
    try {
      await (wkInflight.get(id) || Promise.resolve()).catch(() => {});
      await weekPost(id, 'undo');
    } catch (err) {
      wkToast('Couldn’t undo that. Try again.');
    }
    wkHiding.delete(id);
    render();
  });

  /* ---------- 04 Coming up: Odysseus plus the fixed events, one row per event ---------- */

  /* "Harbour Cafe - Table 4" reads "Harbour Cafe: Table 4". Only a dash with a space on
   * both sides, so "Jan-Willem" stays. The same rule the Worker applies to NOS titles. */
  const cleanTitle = (s) => cap(String(s).replace(/\s+[-–—]\s+/g, ': ').trim());
  /* The place is dropped when the title already says it. */
  const cleanPlace = (title, place) => (place && !title.toLowerCase().includes(String(place).toLowerCase()) ? place : '');

  function calendarDays(data, now) {
    const today = ymd(now);
    const lastDay = addDays(today, 6);
    const days = new Map();
    for (let i = 0; i < 7; i++) days.set(addDays(today, i), []);
    const add = (date, item) => { if (days.has(date)) days.get(date).push(item); };
    const events = [];
    if (ok(data.calendar)) for (const e of data.calendar.events || []) events.push([e, false]);
    if (ok(data.fixed)) for (const e of data.fixed.events || []) events.push([e, true]);
    for (const [e, fixed] of events) {
      const title = cleanTitle(e.title || 'Untitled');
      const location = cleanPlace(title, e.location);
      if (e.allDay) {
        // End is exclusive: an event on the 29th ends on the 30th. Show it on every day it covers.
        const end = e.end > e.start ? e.end : addDays(e.start, 1);
        for (let d = e.start < today ? today : e.start; d < end && d <= lastDay; d = addDays(d, 1)) {
          add(d, { sort: '', time: 'all day', title, location, allDay: true, key: 'e:' + title + '|' + e.start });
        }
      } else {
        const s = Date.parse(e.start);
        const en = Date.parse(e.end);
        if (!(en > now.valueOf() || (en === s && s >= now.valueOf()))) continue;
        const d = dateOf(e.start) < today ? today : dateOf(e.start);
        // An event without an end is sent with end equal to start: show the start only.
        const until = fixed && en > s ? '–' + timeOf(e.end) : '';
        add(d, { sort: s < now ? '00:00' : timeOf(e.start), time: timeOf(e.start) + until, title, location, s, en, end: e.end, key: 'e:' + title + '|' + e.start });
      }
    }
    return [...days.entries()]
      .filter(([, list]) => list.length)
      .map(([date, list]) => ({ date, label: date === today ? 'Today' : SHORT[weekday(date)], list: list.sort((a, b) => (a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : 0)) }));
  }

  /* The PC's Coming up (the kit, 2026-12-06): a rail from now. Today's events that have not ended
   * first (the one on now says until when, the next one how long until it), then the next six
   * days, one event per line with its day and time. At most RAIL_MAX lines, so the page fits. */
  const RAIL_MAX = 6;
  const soonIn = (ms) => { const m = inMin(ms); return m < 60 ? `in ${m} min` : `in ${Math.round(m / 60)} h`; };
  function railHTML(data, now) {
    const t = now.valueOf();
    const today = ymd(now);
    const days = calendarDays(data, now);
    const todays = (days.find((d) => d.date === today) || { list: [] }).list;
    const nextUp = todays.find((e) => !e.allDay && e.s > t);
    const rows = [];
    for (const d of days) {
      for (const e of d.list) {
        const isToday = d.date === today;
        const on = isToday && !e.allDay && e.s <= t;
        let time = e.allDay ? 'all day' : hm(e.s);
        let side = '';
        if (isToday) {
          if (e.allDay) time = 'Today';
          else if (on) { time = 'Now'; if (e.en > e.s) side = `<span class="cu-side">until ${esc(timeOf(e.end))}</span>`; }
          else if (e === nextUp) side = `<span class="cu-side${e.s - t <= 10 * MIN ? ' near-text' : ''}">${esc(soonIn(e.s - t))}</span>`;
        } else {
          time = SHORT[weekday(d.date)] + (e.allDay ? '' : ' ' + hm(e.s));
        }
        const crest = /arsenal/i.test(e.title) ? `<img class="crest" src="${CREST}" alt="" width="18" height="18" onerror="this.remove()">` : '';
        const hint = [e.title, e.location].filter(Boolean).join(', ');
        rows.push(`<div class="cu${isToday ? ' cu-today' : ''}${isNew(e.key)}" title="${esc(hint)}"><span class="cu-time">${esc(time)}</span>` +
          `<span class="cu-title">${crest}${esc(e.title)}</span>${side}</div>`);
      }
    }
    const more = rows.length - RAIL_MAX;
    const list = rows.length ? rows.slice(0, more > 0 ? RAIL_MAX : rows.length).join('') : '<div class="cu cu-empty">Nothing in the next six days.</div>';
    return `<div class="rail"><div class="rail-now" aria-hidden="true">now</div>${list}</div>${more > 0 ? `<p class="cu-more">+${more} more this week</p>` : ''}`;
  }

  function renderCalendar(data, now) {
    const box = $('days');
    const note = $('calNote');
    if (!data) { setHTML(box, failed ? retryRow() : '<div class="row empty"><span>Loading…</span></div>'); note.textContent = ''; return; }
    const today = ymd(now);
    const tomorrow = addDays(today, 1);
    // The PC: the rail from now. The phone: today's events live in 02 Today, so this card starts tomorrow.
    const days = calendarDays(data, now).filter((d) => d.date !== today);
    if (WIDE.matches) setHTML(box, railHTML(data, now));
    else setHTML(box, days.length
      ? days.map((d) => d.list.map((e, i) => `<div class="ev${i ? ' same' : ''}${isNew(e.key)}">
          <span class="ev-day">${i ? '' : esc(d.date === tomorrow ? 'Tomorrow' : d.label)}</span>
          <span class="ev-title">${esc(e.title)}${e.location ? `<span class="place">, ${esc(e.location)}</span>` : ''}</span>
          <span class="ev-time">${esc(e.time)}</span></div>`).join('')).join('')
      : '<div class="row empty"><span>Nothing in the next six days.</span></div>');
    const c = data.calendar;
    if (!ok(c)) {
      note.textContent = "Odysseus calendar can't load right now.";
    } else if (!c.sent) {
      note.textContent = 'Waiting for the first calendar from Odysseus.';
    } else if (c.stale) {
      const sent = Date.parse(c.sent);
      const when = (ymd(sent) === ymd(now) ? '' : SHORT[weekday(ymd(sent))] + ' ') + hm(sent);
      note.textContent = `Calendar as of ${when}. Odysseus has not sent an update since.`;
    } else {
      note.textContent = '';
    }
    $('bandNote').textContent = note.textContent; // the PC's week band says the same
  }

  /* ---------- PC only: the week band, seven day columns across the bottom ----------
   * Today first. Each day holds its all-day events, then its dated facts (bins, birthdays,
   * countdowns), then its timed events and Arsenal's match in time order. An empty day shows
   * only its date. Today's column carries the live parts: the next event's ring, "in 42 min". */
  const WIDE = self.matchMedia ? matchMedia('(min-width: 1100px)') : { matches: false };
  const BAND_MAX = 5;
  const CREST = 'https://a.espncdn.com/i/teamlogos/soccer/500/359.png';

  function renderBand(data, now, arsenal) {
    const box = $('bandDays');
    if (!WIDE.matches) return; // hidden below 1100 px; nothing to keep up to date
    if (!data) { setHTML(box, ''); $('weekBand').hidden = true; return; }
    const today = ymd(now);
    const t = now.valueOf();
    const hour = +hm(now).slice(0, 2);
    const events = new Map(calendarDays(data, now).map((d) => [d.date, d.list]));
    const nextUp = (events.get(today) || []).find((e) => !e.allDay && e.s > t);
    const item = (cls, time, title, place = '', key = '') =>
      `<li class="bi${cls ? ' ' + cls : ''}${key ? isNew(key) : ''}"><span class="bi-time">${time}</span>` +
      `<span class="bi-title">${title}</span>${place ? `<span class="bi-place">${esc(place)}</span>` : ''}</li>`;

    const cols = [];
    for (let i = 0; i < 7; i++) {
      const date = addDays(today, i);
      const list = events.get(date) || [];
      const items = [];
      for (const e of list.filter((x) => x.allDay)) items.push({ sort: '', html: item('', 'All day', esc(e.title), e.location, e.key) });
      // Dated facts. A collection this morning is old news by midday, as in binLine().
      const bins = ok(data.bins) && Array.isArray(data.bins.collections) ? data.bins.collections : [];
      for (const c of bins) {
        if (c.date !== date || !c.types.length || (date === today && hour >= 12)) continue;
        const names = c.types.length > 1 ? c.types.slice(0, -1).join(', ') + ' and ' + c.types[c.types.length - 1] : c.types[0];
        items.push({ sort: ' ', html: item('bi-fact', 'Bins', esc(names) + ' out') });
      }
      const bdays = ok(data.birthdays) && Array.isArray(data.birthdays.birthdays) ? data.birthdays.birthdays : [];
      for (const x of bdays) if (x.date === date) items.push({ sort: ' ', html: item('bi-bday', 'Birthday', esc(x.name) + (x.age ? ' turns ' + esc(x.age) : '')) });
      const cds = ok(data.fixed) && Array.isArray(data.fixed.countdowns) ? data.fixed.countdowns : [];
      for (const c of cds) if (c.date === date) items.push({ sort: ' ', html: item('bi-fact', 'Countdown', esc(cap(c.what))) });
      const rotas = ok(data.rotas) && Array.isArray(data.rotas.rotas) ? data.rotas.rotas : [];
      for (const r of rotas) if (r.date <= date && date <= r.end) items.push({ sort: ' ', html: item('bi-fact', esc(cap(r.what)), esc(cap(r.who))) });
      // Arsenal's next match, when it falls on this day. A calendar event for the same match
      // (the Arsenal ECAL) takes the crest instead, so the match shows once.
      const n = ok(arsenal) && arsenal.next;
      const k = n ? Date.parse(n.kickoff) : NaN;
      let matchShown = !(n && ymd(k) === date);
      const crest = `<img class="bi-crest" src="${CREST}" alt="" width="16" height="16" onerror="this.remove()">`;
      // Timed events; in today's column the next one gets its dot and ring.
      for (const e of list.filter((x) => !x.allDay)) {
        let time = esc(e.time);
        if (!matchShown && /arsenal/i.test(e.title) && Math.abs(e.s - k) < 30 * MIN) { time = crest + time; matchShown = true; }
        if (date === today) {
          const on = e.s <= t;
          const next = e === nextUp;
          let side = '';
          if (on && e.en > e.s) side = `until ${timeOf(e.end)}`;
          else if (next && e.s - t <= 60 * MIN) side = `in ${Math.max(1, Math.ceil((e.s - t) / MIN))} min`;
          time = `<span class="nd${next ? ' next' : on ? ' on' : ''}"></span>${time}${side ? ` <span class="${on ? 'soon-text' : 'near-text'}">${esc(side)}</span>` : ''}`;
        }
        items.push({ sort: e.sort, html: item('', time, esc(e.title), e.location, e.key) });
      }
      // Otherwise the match on its own, with the crest. Red only while it is on.
      if (!matchShown) {
        const live = n.live || (k <= t && t - k < 150 * MIN);
        const time = crest + (live ? '<span class="bi-live">Live now</span>' : esc(hm(k)));
        items.push({ sort: live ? '00:00' : hm(k), html: item('bi-arsenal', time, esc(n.home ? `Arsenal v ${n.opponent}` : `${n.opponent} v Arsenal`), n.competition) });
      }
      items.sort((a, b) => (a.sort < b.sort ? -1 : a.sort > b.sort ? 1 : 0));
      const shown = items.length > BAND_MAX ? items.slice(0, BAND_MAX - 1) : items;
      const more = items.length - shown.length;
      cols.push(`<div class="bd${i === 0 ? ' today' : ''}"><div class="bd-head"><span class="bd-wd">${i === 0 ? 'Today' : SHORT[weekday(date)]}</span>` +
        `<span class="bd-num">${+date.slice(8, 10)}</span></div><ul class="bd-items">${shown.map((x) => x.html).join('')}` +
        `${more ? `<li class="bi bi-more">+${more} more</li>` : ''}</ul></div>`);
    }
    setHTML(box, cols.join(''));
  }

  /* ---------- Arsenal ---------- */
  function renderArsenal(a, now) {
    const body = $('arsenalBody');
    if (!a) { setHTML(body, failed ? retryRow("Can't reach the hub.") : '<span class="fx-error">Loading…</span>'); return; }
    if (!ok(a)) { body.innerHTML = `<span class="fx-error">Arsenal can't load right now</span>`; return; }
    const n = a.next;
    const l = a.last;
    let main = '';
    let when = '';
    let live = false;
    if (n) {
      const k = Date.parse(n.kickoff);
      const kd = ymd(k);
      const inWeek = kd <= addDays(ymd(now), 6);
      live = n.live || (k <= now && now - k < 150 * 60000);
      when = live ? 'Live now' : (kd === ymd(now) ? 'Today' : inWeek ? SHORT[weekday(kd)] : shortDate(kd)) + ' ' + hm(k);
      main = `<span class="fx-next">${esc(n.home ? `Arsenal v ${n.opponent}` : `${n.opponent} v Arsenal`)}</span>`;
    } else {
      main = '<span class="fx-next">Arsenal</span>';
    }
    if (l) {
      const result = l.result + (l.pens !== null && l.pens !== undefined ? ' on penalties' : '');
      main += `<span class="fx-sub">Last: ${esc(result)} ${esc(l.us)} to ${esc(l.them)} ${l.home ? 'v' : 'at'} ${esc(l.opponent)}</span>`;
    } else if (!n) {
      main += '<span class="fx-sub">No next match listed yet.</span>';
    }
    setHTML(body, `<div class="fx-main">${main}</div>${when ? `<span class="fx-when${live ? ' live' : ''}">${esc(when)}</span>` : ''}`);
  }

  /* ---------- The day in one sentence, under the date ----------
   * What is on now or next today, or "Nothing more today." and what comes next; plus
   * "Sunrise in 14 min." within 40 minutes of sunrise and "Sunset in 20 min." within 45 of sunset. */
  const shortTitle = (s) => s.split(' at ')[0];
  const inMin = (ms) => Math.max(1, Math.ceil(ms / MIN));

  function daySentence(data, now) {
    const t = now.valueOf();
    const today = ymd(now);
    const parts = [];
    if (data) {
      const days = calendarDays(data, now);
      const todayList = (days.find((d) => d.date === today) || { list: [] }).list;
      const timed = todayList.filter((e) => !e.allDay);
      const cur = timed.find((e) => e.s <= t && e.en > t);
      const nxt = timed.find((e) => e.s > t);
      if (cur) parts.push(`${cur.title} until ${timeOf(cur.end)}.`);
      else if (nxt) parts.push(nxt.s - t <= 60 * MIN ? `${nxt.title} in ${inMin(nxt.s - t)} min.` : `${nxt.title} at ${hm(nxt.s)}.`);
      else if (todayList.length) parts.push(`${shortTitle(todayList[0].title)} today.`);
      else {
        parts.push('Nothing more today.');
        const later = days.find((d) => d.date > today);
        if (later) {
          const e = later.list[0];
          const when = later.date === addDays(today, 1) ? 'tomorrow' : 'on ' + DAYS[weekday(later.date)];
          parts.push(`${shortTitle(e.title)} ${when}${e.allDay ? '' : ' at ' + hm(e.s)}.`);
        }
      }
    }
    const sun = sunLine(t);
    if (sun) parts.push(sun + '.');
    return parts.join(' ');
  }

  /* "Sunrise in 14 min" within 40 minutes of sunrise, "Sunset in 20 min" within 45 of sunset. */
  function sunLine(t) {
    const s = sunNow(t);
    if (!s) return '';
    const toRise = s.day.rise - t;
    const toSet = s.day.set - t;
    if (toRise > 0 && toRise <= 40 * MIN) return `Sunrise in ${inMin(toRise)} min`;
    if (toSet > 0 && toSet <= 45 * MIN) return `Sunset in ${inMin(toSet)} min`;
    return '';
  }

  /* ---------- The line under the clock (the kit, 2026-12-06) ----------
   * The day's facts in a few words: "Bins tonight · Sam turns 40 on Friday · Lift today: Shoulders".
   * The next event is Coming up's first row now, so it is said here only on a day with no facts. */
  function summaryLine(data, now) {
    const parts = [];
    const today = ymd(now);
    if (data) {
      const bin = binLine(data.bins, now);
      if (bin && bin.soon) parts.push(`Bins ${bin.when.toLowerCase()}`);
      const away = nextAway(data.dinner, now);
      if (away && away.date === today && !(away.start && hm(now) >= away.start)) parts.push(`Out for dinner${away.start ? ' at ' + away.start : ' tonight'}`);
      const bdays = ok(data.birthdays) && Array.isArray(data.birthdays.birthdays) ? data.birthdays.birthdays : [];
      const bd = bdays.map((x) => ({ x, d: daysFrom(today, x.date) })).filter((o) => o.d >= 0 && o.d <= 6).sort((a, b) => a.d - b.d)[0];
      if (bd) {
        const when = bd.d === 0 ? 'today' : bd.d === 1 ? 'tomorrow' : 'on ' + DAYS[weekday(bd.x.date)];
        parts.push(bd.x.age ? `${cap(bd.x.name)} turns ${bd.x.age} ${when}` : `${cap(bd.x.name)}'s birthday ${when}`);
      }
      const l = data.lift;
      if (ok(l) && l.doneToday && l.doneToday.name) parts.push(`${cap(l.doneToday.name)} done`);
      else if (ok(l) && l.next && l.next.name && (l.today || l.nextDay === today)) parts.push(`Lift today: ${l.next.name}`);
    }
    if (!parts.length) return daySentence(data, now);
    const sun = sunLine(now.valueOf());
    if (sun) parts.push(sun);
    return parts.join(' · ');
  }

  /* ---------- The read-outs: three tiles in the header (PC) ----------
   * Next (what is on now, or the next thing and how long until it), Left today (with what is
   * done), Tonight (a night out or an evening event, else Arsenal's next match this week).
   * Rebuilt on the minute tick, so "in 29 min" counts down. Tonight never repeats Next. */
  const placeOf = (title) => cap(String(title || 'Out').split(/\s+[-–—:]\s+/)[0].trim());
  const dur = (ms) => { const m = inMin(ms); return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}`; };
  const readout = (k, v, s, near = false) =>
    `<div class="ro${near ? ' ro-near' : ''}"><span class="ro-k">${esc(k)}</span><b class="ro-v">${esc(v)}</b><span class="ro-s">${esc(s)}</span></div>`;

  function renderReadouts(data, now, arsenal) {
    const box = $('readouts');
    if (!data) { box.hidden = true; return; }
    const t = now.valueOf();
    const today = ymd(now);
    const tiles = [];
    // Next
    const days = calendarDays(data, now);
    const timed = ((days.find((d) => d.date === today) || { list: [] }).list).filter((e) => !e.allDay);
    const cur = timed.find((e) => e.s <= t && e.en > t);
    const nxt = timed.find((e) => e.s > t);
    let nextAt = '';
    if (cur) tiles.push(readout('Now, until', timeOf(cur.end), cur.title));
    else if (nxt) {
      nextAt = hm(nxt.s);
      const left = nxt.s - t;
      tiles.push(left <= 90 * MIN ? readout('Next, in', dur(left), `${nextAt} ${nxt.title}`, left <= 10 * MIN) : readout('Next at', nextAt, nxt.title));
    } else {
      const later = days.find((d) => d.date > today);
      if (later) {
        const e = later.list[0];
        tiles.push(readout('Next', later.date === addDays(today, 1) ? 'Tomorrow' : DAYS[weekday(later.date)], `${e.allDay ? 'All day' : hm(e.s)} ${shortTitle(e.title)}`));
      }
    }
    // Left today
    const td = data.todos;
    if (ok(td)) {
      const done = td.doneToday && Number.isFinite(td.doneToday.count) ? td.doneToday.count : null;
      tiles.push(readout('Left today', String(td.items.length), !td.items.length ? 'All clear' : done !== null ? `${done} done so far` : 'on the list'));
    }
    // Tonight, else Arsenal
    const away = nextAway(data.dinner, now);
    const evening = timed.find((e) => e.s > t && +hm(e.s).slice(0, 2) >= 17 && hm(e.s) !== nextAt);
    const n = ok(arsenal) && arsenal.next;
    const k = n ? Date.parse(n.kickoff) : NaN;
    const awayOn = away && away.date === today && !(away.start && hm(now) >= away.start) && (away.start || '') !== nextAt;
    if (awayOn) tiles.push(readout('Tonight', away.start || 'Out', placeOf(away.title)));
    else if (evening) tiles.push(readout('Tonight', hm(evening.s), evening.title));
    // The match already shown as Next (the calendar has it too) is not said twice.
    else if (n && ymd(k) <= addDays(today, 6) && !(ymd(k) === today && hm(k) === nextAt)) {
      const live = n.live || (k <= t && t - k < 150 * MIN);
      const kd = ymd(k);
      tiles.push(readout('Arsenal', live ? 'Live' : kd === today ? hm(k) : kd === addDays(today, 1) ? 'Tomorrow' : DAYS[weekday(kd)],
        `${live || kd === today ? '' : hm(k) + ' '}${n.home ? `Arsenal v ${n.opponent}` : `${n.opponent} v Arsenal`}`));
    }
    // Energy: the dial, and Play under it while the level has a playlist (the phone has both in Start with instead)
    if (!off('energy')) tiles.push(`<div class="ro ro-energy"><span class="ro-k">Energy</span>${dialHTML(energyLevel())}${playHTML(playNow())}</div>`);
    box.hidden = !tiles.length;
    box.style.setProperty('--ro', tiles.length - 1);
    setKeep(box, tiles.join(''));
  }

  function renderSay(data, now) {
    const el = document.querySelector('.js-say');
    const s = summaryLine(data, now);
    if (el.textContent !== s) el.textContent = s;
  }

  /* ---------- Footer ---------- */
  const WHY = {
    net: { mark: 'Offline', first: 'No connection yet. Try again when you have signal.', copy: 'No connection' },
    slow: { mark: 'No answer', first: 'The hub did not answer. Try again in a minute.', copy: 'The hub did not answer' },
    hub: { mark: 'Hub error', first: 'The hub has a problem. Try again in a minute.', copy: 'The hub has a problem' },
  };
  function renderAsOf(now) {
    const el = $('asOf');
    const st = $('stale');
    // No connection, no answer in time, or an answer that is an error: three different things to act on.
    const why = WHY[failed] || WHY.net;
    if (!last) {
      el.textContent = failed ? why.first : 'Loading';
      st.textContent = why.mark;
      st.hidden = !failed;
      return;
    }
    const at = last.at;
    const when = (ymd(at) === ymd(now) ? '' : SHORT[weekday(ymd(at))] + ' ') + hm(at);
    el.textContent = failed ? `As of ${when}. ${why.copy}, showing the last copy.` : `As of ${when}`;
    st.textContent = `${why.mark} · as of ${when}`;
    st.hidden = !failed;
  }

  /* `roll` is set only by the minute tick: then the clock's changed digits roll and the sun
   * glides. Every other render (opening, returning, new data) sets them without motion. */
  let lastRender = 0;
  function render(roll = false) {
    const now = new Date();
    const data = last && last.data;
    roll = roll && now - lastRender < 90000;
    lastRender = now.valueOf();
    applyTheme();
    renderHead(now, roll);
    const week = renderWeekView(data, now);
    renderOracleLine(!!week);
    if (week) {
      const el = document.querySelector('.js-say');
      const s = weekSentence(week);
      if (el.textContent !== s) el.textContent = s;
    } else {
      renderSay(data, now);
    }
    findFresh(data, now);
    if (data && !seen) saveSeen(); // the first ever open: remember it, mark nothing
    renderStart(data && data.todos, now);
    renderRestless(data, now);
    renderDecide(data, now);
    renderToday(data, now);
    renderApps(data && data.links);
    renderProjects(data && data.projects, now, data && data.repos, data && data.links);
    renderIntake(data && data.intake, data && data.mail, now);
    renderSpend(data && data.spend);
    renderFeed(data && data.events, now);
    renderParked(data && data.projects, now);
    renderWaiting(waitOf(data), now);
    renderCalendar(data, now);
    const a = data && data.arsenal;
    const arsenal = a && !ok(a) && arsenalDirect ? arsenalDirect : a;
    renderBand(data, now, arsenal);
    renderReadouts(data, now, arsenal);
    renderArsenal(arsenal, now);
    renderLift(data && data.lift, now);
    renderHiscores(data && data.hiscores);
    renderTray(data);
    renderAsOf(now);
    if (cover) cover.render(data, arsenal, now, failed ? $('stale').textContent : '');
  }

  /* ---------- The PC (1100 px and up): the tray and its panels ----------
   * Focus (2026-11-04) put everything that is not about now along the bottom; the kit (2026-12-06)
   * keeps every chip and dresses it: what needs Paul is a steel outline pill, the rest plain words
   * with the figure in bold. */

  /* The tray: one chip per card that is not about now, a count or a word each. A chip opens its
   * card as a panel above the row, one at a time; the chip again, the panel's ×, Escape or a click
   * outside closes it. Gym and Hiscores are links to their own pages. Under 1100 px the cards stay in the page. */
  let openPanel = '';
  function renderTray(data) {
    const nav = $('tray');
    if (!WIDE.matches || !data) { nav.hidden = true; setPanel(''); return; }
    const chips = [];
    const shown = (id) => !$(id).hidden;
    const panel = (id, inner, cls = '') => chips.push(`<button type="button" class="tchip${cls}" data-panel="${id}" aria-expanded="${openPanel === id}" aria-controls="${id}">${inner}</button>`);
    const link = (href, inner) => chips.push(`<a class="tchip" href="${esc(href)}">${inner}</a>`);
    const num = (n) => `<b>${esc(n)}</b>`;
    // The nudges first: they are about now, but not the one thing.
    if (shown('decide')) panel('decide', 'Time to decide', ' on');
    if (shown('restless')) panel('restless', 'Restless?', ' on');
    const pl = playNow();
    if (pl) chips.push(`<a class="tchip" href="${esc(pl.uri)}" data-play="dial" data-level="${pl.level}" title="${esc(pl.title)}" aria-label="Play ${esc(pl.title)} in the Spotify app">${disc(12)}Music</a>`);
    if (shown('projects')) {
      const p = data.projects;
      const turn = ok(p) && Array.isArray(p.projects) ? p.projects.filter((x) => x.status === 'waiting' && !offMorning(x.name)) : [];
      panel('projects', turn.length ? `${esc(turn[0].name)}${turn.length > 1 ? ` +${turn.length - 1}` : ''} <span class="pill">Your turn</span>` : 'Projects', turn.length ? ' on' : '');
    }
    const wt = waitOf(data);
    if (shown('waiting') && wt) {
      const open = Math.max(Number(wt.open) || 0, waitItems(wt.items).length);
      panel('waiting', `Waiting on ${num(open)}${wt.due > 0 ? ` <span class="near-text">${esc(wt.due)} to chase</span>` : ''}`);
    }
    if (shown('intake')) panel('intake', `Read for you ${num($('intake').querySelectorAll('.read-row').length)}`);
    if (shown('spend') && data.spend) panel('spend', `Claude ${num(usd(data.spend.usd))}`);
    const l = data.lift;
    if (shown('lift') && ok(l)) {
      const what = l.doneToday ? (l.next ? `Next: ${l.next.name}` : `${l.doneToday.name} done`) : l.next.name;
      link($('lift').getAttribute('href'), `<img class="chip-ico" src="icons/apps/lift.png" alt="">${esc(what)}`);
    }
    if (shown('hiscores')) link($('hiscores').getAttribute('href'), `<img class="chip-ico" src="icons/apps/hiscores.png" alt="">${esc($('hsNote').textContent.replace(/ waiting$/, ''))}`);
    const feedNote = $('feedNote').textContent;
    if (shown('feed')) panel('feed', `Lately${feedNote ? ' ' + num(feedNote) : ''}`);
    if (shown('parked')) panel('parked', `Parked ${num($('parkList').querySelectorAll('.park').length)}`);
    // Arsenal: the crest and the next match's day and time (Coming up has the match only when the calendar does).
    const when = $('arsenalBody').querySelector('.fx-when');
    panel('arsenal', `<img class="chip-ico" src="${CREST}" alt="" onerror="this.remove()">Arsenal${when ? ' ' + (when.classList.contains('live') ? `<b class="due-text">${esc(when.textContent)}</b>` : num(when.textContent)) : ''}`);
    nav.hidden = false;
    setKeep(nav, chips.join(''));
    // Panels open just above the row, however many lines it takes.
    $('app').style.setProperty('--tray-h', nav.offsetHeight + 'px');
    // A panel whose card went away closes.
    if (openPanel && !shown(openPanel)) setPanel('');
  }

  /* The panels (the kit's sheet): a title row with a round × (a 44 px tap), Escape closes; they glide
   * in over 450 ms and leave in 200 ms (a fade only under reduced motion). While one leaves it keeps
   * data-closing, so it stays drawn for its exit; it takes no clicks then. */
  const PANELS = ['decide', 'restless', 'projects', 'waiting', 'intake', 'spend', 'feed', 'parked', 'arsenal'];
  const X_ICON = kit('close', 20); // the kit's close, drawn as wide as the old 14 px cross
  for (const id of PANELS) {
    const card = $(id);
    if (!card) continue;
    // Arsenal's card has no head of its own: the panel gets one.
    if (id === 'arsenal') card.insertAdjacentHTML('afterbegin', '<div class="card-head panel-head"><span class="num" role="heading" aria-level="2">Arsenal</span></div>');
    card.insertAdjacentHTML('afterbegin', `<button type="button" class="panel-x" data-panel-close aria-label="Close">${X_ICON}</button>`);
  }
  let closingT = 0;
  function setPanel(id) {
    const was = openPanel;
    openPanel = id;
    const app = $('app');
    if (id) app.dataset.open = id; else delete app.dataset.open;
    if (id && id !== was) Views.view('panel:' + id);
    // The one that was open leaves over the exit time (none to show when it is the same one again).
    clearTimeout(closingT);
    if (was && was !== id && WIDE.matches) {
      app.dataset.closing = was;
      closingT = setTimeout(() => { delete app.dataset.closing; }, 200);
    } else delete app.dataset.closing;
    for (const b of $('tray').querySelectorAll('[data-panel]')) b.setAttribute('aria-expanded', String(b.dataset.panel === id));
  }
  function closePanel() {
    const id = openPanel;
    setPanel('');
    const b = $('tray').querySelector(`[data-panel="${id}"]`);
    if (b) b.focus();
  }
  document.addEventListener('click', (e) => {
    const chip = e.target.closest('#tray [data-panel]');
    if (chip) { setPanel(openPanel === chip.dataset.panel ? '' : chip.dataset.panel); return; }
    if (openPanel && e.target.closest('[data-panel-close]')) { closePanel(); return; }
    // composedPath: a click inside the panel may rebuild (and detach) what was clicked.
    if (openPanel && !e.composedPath().some((n) => n.id === openPanel)) setPanel('');
  });
  document.addEventListener('keydown', (e) => {
    // Escape inside a form (Add one, Add in Waiting on) closes the form first, not the panel.
    if (e.key !== 'Escape' || !openPanel || e.defaultPrevented || (e.target.closest && e.target.closest('form'))) return;
    closePanel();
  });

  /* ---------- Gym: the routine due next in Lift's rotation, or today's workout once done ----------
   * Lift sends paul-hub its plan and workouts (src/lift.js); the card opens Lift. */
  const LIFT_DAY = new Intl.DateTimeFormat('en-GB', { weekday: 'short' });
  const ymdLocal = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  function renderLift(l, now) {
    const card = $('lift');
    card.hidden = !ok(l) || (!l.next && !l.doneToday);
    if (card.hidden) return;
    const w = l.week || {};
    const week = w.planned ? `${w.done} of ${w.planned} this week` : w.done ? `${w.done} this week` : '';
    if ($('liftNote').textContent !== week) $('liftNote').textContent = week;
    let main, sub, when;
    if (l.doneToday) {
      const d = l.doneToday;
      main = `${esc(d.name)} done`;
      sub = [d.volume ? `${d.volume.toLocaleString('en-GB')} kg` : '', d.prs ? `${d.prs} PR${d.prs === 1 ? '' : 's'}` : ''].filter(Boolean).join(' · ');
      when = l.next ? `Next: ${esc(l.next.name)}` : '';
    } else {
      const items = l.next.items || [];
      const up = items.filter((it) => it.up).length;
      main = esc(l.next.name);
      sub = [`${items.length} exercise${items.length === 1 ? '' : 's'}`, up ? `<span class="lift-up">${up} going up</span>` : ''].filter(Boolean).join(' · ');
      const today = new Date(now);
      const tomorrow = new Date(now + 24 * 36e5);
      when = !l.nextDay ? '' : l.nextDay === ymdLocal(today) ? 'Today' : l.nextDay === ymdLocal(tomorrow) ? 'Tomorrow' : LIFT_DAY.format(new Date(l.nextDay + 'T12:00:00'));
    }
    setHTML($('liftBody'), `<div class="fx-main"><span class="fx-next">${main}</span>${sub ? `<span class="fx-sub">${sub}</span>` : ''}</div>${when ? `<span class="fx-when">${when}</span>` : ''}`);
  }

  /* ---------- Hiscores: a small OSRS skills tab; the full page is hiscores/ ----------
   * Level ups are celebrated there, with sound; here a skill above what that page last showed
   * (hiscores.seen.<code>, written by the page) only says "Level up waiting". */
  function renderHiscores(h) {
    const card = $('hiscores');
    card.hidden = !ok(h) || !Array.isArray(h.skills);
    if (card.hidden) return;
    card.href = 'hiscores/?c=' + code;
    const seen = store.get('hiscores.seen.' + code) || {};
    const up = h.skills.filter((s) => s.level > (Number(seen[s.id]) || 1));
    const today = h.skills.reduce((n, s) => n + (s.today || 0), 0);
    const note = up.length === 1 ? `Level up waiting: ${up[0].name}` : up.length ? `${up.length} level-ups waiting` : today ? `+${today.toLocaleString('en-GB')} XP today` : `Total ${h.total}`;
    if ($('hsNote').textContent !== note) $('hsNote').textContent = note;
    $('hsNote').classList.toggle('hs-up', up.length > 0);
    let html = '';
    for (const s of h.skills) html += `<span class="hs-slot${up.includes(s) ? ' up' : ''}" title="${esc(s.name)}: ${s.xp.toLocaleString('en-GB')} XP"><img src="hiscores/assets/${esc(s.id)}.png" alt="${esc(s.name)}" style="max-height:22px"><b>${s.level}</b></span>`;
    html += `<span class="hs-slot hs-total"><small>Total</small><b>${h.total}</b></span>`;
    setHTML($('hsGrid'), html);
  }
  // Crossing 1100 px moves this week's facts between Today and the band.
  if (WIDE.addEventListener) WIDE.addEventListener('change', () => render());


  document.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-retry]');
    if (!b) return;
    b.disabled = true;
    b.textContent = 'Trying…';
    load();
  });
  /* ---------- Loading ---------- */
  let loading = false;
  async function load() {
    if (loading) return;
    loading = true;
    try {
      const r = await hubFetch(API +'/api/morning/' + code, { cache: 'no-store' });
      if (r.status === 404 || r.status === 400) {
        // The code is not known to the Worker: say so, show nothing else.
        $('app').hidden = true;
        cover.hide();
        $('nocode').hidden = false;
        return;
      }
      if (!r.ok) throw new Error('status ' + r.status);
      const data = await r.json();
      last = { at: Date.now(), data };
      store.set(KEY, last);
      failed = '';
    } catch (e) {
      // Given up after HUB_WAIT, never got through (the browser's own TypeError), or the hub said no or sent something unreadable.
      failed = e && e.name === 'AbortError' ? 'slow' : e instanceof TypeError ? 'net' : 'hub';
    } finally {
      loading = false;
    }
    render();
    // A Retry that failed again is ready for the next tap (its block did not change, so it was not rebuilt).
    if (failed) for (const b of document.querySelectorAll('button[data-retry]')) { b.disabled = false; b.textContent = 'Retry'; }
    directArsenal();
  }

  /* ESPN refuses the Worker's requests but answers browsers, so when the Worker's
   * Arsenal block is an error the page asks ESPN itself (app/arsenal.js). */
  function directArsenal() {
    const a = last && last.data && last.data.arsenal;
    if (!a || ok(a) || !self.MorningArsenal) return;
    self.MorningArsenal.load().then((b) => { arsenalDirect = b; render(); }).catch(() => {});
  }

  /* ---------- First light: the day's first open, once per device per day ----------
   * The head, then the line and the cards fade in (opacity only, the kit's 450 ms), then everything holds. */
  const ENTERED = 'morning.enteredOn';
  const calm = () => !!(self.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches);

  function firstLight() {
    const today = ymd(new Date());
    if (store.get(ENTERED) === today) return;
    store.set(ENTERED, today);
    if (calm()) return;
    const root = document.documentElement;
    root.classList.add('first');
    setTimeout(() => root.classList.remove('first'), 1200);
  }

  /* ---------- The minute ----------
   * The tick lands just after each minute turns, so the clock is never late. */
  let tickT = 0;
  let visibleSince = Date.now();
  function tick() {
    clearTimeout(tickT);
    if (!document.hidden) {
      // A screen left open all day refreshes its "last looked" every 30 minutes.
      if (seen && Date.now() - Math.max(seen.at, visibleSince) > SEEN_EVERY) saveSeen();
      render(true);
    }
    tickT = setTimeout(tick, 60000 - (Date.now() % 60000) + 30);
  }

  cover = self.MorningCover.make({
    $, API, code, store, hubFetch, kit, esc, setHTML, ok, ymd, addDays, calendarDays, deviceKind, render,
    dateLine: (d) => `${DAYS[weekday(d)]} ${+d.slice(8, 10)} ${MONTHS[+d.slice(5, 7) - 1]}`,
    open: (uri) => { location.href = uri; }, // the Spotify app, on this device
  });
  firstLight();
  render();
  load();
  energyGet();
  dreadGet();
  archiveGet();
  oracleGet();
  tick();

  // Data every ten minutes and on return. Hiding the page is "the last look".
  setInterval(() => { if (!document.hidden) load(); }, REFRESH);
  // The energy level, the dread timer, Time to decide and the Oracle's question every minute and on
  // return (Paul's choice), so a tap in To-do or Day shows here.
  setInterval(() => { if (!document.hidden) { energyGet(); dreadGet(); archiveGet(); oracleGet(); } }, ENERGY_EVERY);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { saveSeen(); return; }
    visibleSince = Date.now();
    cover.back();
    firstLight();
    render();
    load();
    energyGet();
    dreadGet();
    archiveGet();
    oracleGet();
    tick();
  });
  addEventListener('pagehide', saveSeen);
  addEventListener('online', load);

  if ('serviceWorker' in navigator && (!isLocal || params.get('sw') === '1')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
    /* A new version. The worker that holds it takes this tab over (controllerchange); the page
     * then reloads itself, once, and only while nobody is looking and nothing is open or typed.
     * A tab on screen waits until it is hidden. A tab that stays open asks for a newer worker
     * when it comes back to the screen and every ten minutes, so it does not wait for a reload. */
    const RELOADED = 'morning.reloadedAt';
    const typed = 'input:not([type="checkbox"]):not([type="radio"]):not([type="hidden"]):not([type="button"]):not([type="submit"]), textarea';
    const onScreen = (el) => el.getClientRects().length > 0;
    // The Sunday question's box is always open; it counts once something is typed in it.
    const inUse = () => !!document.querySelector('dialog[open]') || !!$('app').dataset.open
      || [...document.querySelectorAll('form')].some((f) => f.id !== 'orForm' && onScreen(f))
      || [...document.querySelectorAll(typed)].some((el) => el.value.trim())
      || [...document.querySelectorAll('.park-toast')].some(onScreen);
    let hadWorker = !!navigator.serviceWorker.controller;
    let reloadDue = false;
    const reloadIfQuiet = () => {
      if (!reloadDue || !document.hidden || inUse()) return;
      let at = 0;
      try { at = Number(sessionStorage.getItem(RELOADED)) || 0; } catch (e) { /* blocked */ }
      if (Date.now() - at < MIN) return; // never twice in a row
      reloadDue = false;
      try { sessionStorage.setItem(RELOADED, String(Date.now())); } catch (e) { /* blocked */ }
      location.reload();
    };
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      // The first worker this tab ever got is not a new version.
      if (hadWorker) { reloadDue = true; reloadIfQuiet(); }
      hadWorker = true;
    });
    const newer = () => navigator.serviceWorker.getRegistration().then((reg) => reg && reg.update()).catch(() => {});
    document.addEventListener('visibilitychange', () => { if (document.hidden) reloadIfQuiet(); else newer(); });
    setInterval(newer, REFRESH);
    // On the first visit the page is not yet controlled, so the service worker never saw
    // the Google Fonts requests. Hand it the URLs the page actually loaded to keep offline.
    Promise.all([navigator.serviceWorker.ready, document.fonts ? document.fonts.ready : null]).then(([reg]) => {
      const urls = performance.getEntriesByType('resource').map((e) => e.name)
        .filter((u) => /^https:\/\/fonts\.(googleapis|gstatic)\.com\//.test(u));
      const sw = reg.active || navigator.serviceWorker.controller;
      if (sw && urls.length) sw.postMessage({ type: 'cache-fonts', urls });
    }).catch(() => {});
  }
})();
