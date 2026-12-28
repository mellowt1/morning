// The cover with a made-up hub: the song, yesterday's win, what is coming up, the quote, More and back,
// playing and stopping, a reload while it plays, a new day, no song, offline, the colours of every sleeve.
// Every value is made up; the real hub is never called.
//   PORT=8143 npm run serve, then: APP=http://localhost:8143/morning/ npm run cover-check
import { chromium, webkit } from 'playwright';
import { mkdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const CODE = 'abcdefgh23456789';
const BASE = process.env.APP || 'http://localhost:8080/morning/';
const OUT = new URL('../verify-shots/', import.meta.url);
mkdirSync(OUT, { recursive: true });
let n = 0, fails = 0;
const check = (ok, what) => { n++; if (!ok) fails++; console.log((ok ? 'ok: ' : 'FAIL: ') + what); };
const URI = 'spotify:track:0000000000000000000001';
const song = (over = {}) => ({ uri: URI, title: 'Lovely Day', artist: 'Bill Withers', cover: null, url: 'https://open.spotify.com/track/0000000000000000000001', ms: 200000, ...over });
const data = (over = {}) => ({
  now: '2026-12-22T07:00:00Z', todos: { items: [{ text: 'Water the plants' }], yesterday: { count: 5, items: [] } },
  dinner: { away: [{ date: '2026-12-24', title: 'Cafe Made Up - dinner', start: '19:30' }] },
  calendar: { events: [
    { title: 'Take vitamins', start: '2026-12-22T09:00:00+01:00', end: '2026-12-22T09:00:00+01:00' }, { title: 'Take vitamins', start: '2026-12-23T09:00:00+01:00', end: '2026-12-23T09:00:00+01:00' },
    { title: 'Dentist', start: '2026-12-22T10:30:00+01:00', end: '2026-12-22T11:00:00+01:00' }] },
  fixed: { events: [], countdowns: [] },
  arsenal: { next: null, last: { opponent: 'Fictional Rovers', us: 2, them: 0, result: 'Won', pens: null, kickoff: '2026-12-21T20:00:00Z' } },
  intake: { recent: [{ id: 'r1', at: '2026-12-21T15:00:00Z', kind: 'letter', summary: 'A letter from the bank' }, { id: 'r0', at: '2026-12-10T15:00:00Z', summary: 'An old letter' }] },
  events: { events: [{ id: 'e0', source: 'todo', kind: 'task', text: 'A task was done', at: '2026-12-22T05:00:00Z' }, { id: 'e2', source: 'defence-digest', kind: 'note', text: 'Vacancy: a job', at: '2026-12-22T05:30:00Z' }, { id: 'e1', source: 'feeling', kind: 'checkin', text: 'Nick checked in', at: '2026-12-22T05:00:00Z' }] },
  news: { items: [{ title: 'Een kop van de NOS', link: 'https://nos.nl/a' }] }, links: { links: [] }, ...over,
});
// The day with the longest quote, for the tightest fit.
globalThis.self = globalThis;
await import('../app/quotes.js');
const Q = globalThis.MorningQuotes, longest = Q.reduce((m, q, i) => (q[0].length > Q[m][0].length ? i : m), 0);
let dayN = Math.floor(Date.parse('2027-01-01') / 864e5); while (dayN % Q.length !== longest) dayN++;
const LONGEST = new Date(dayN * 864e5).toISOString().slice(0, 10);
check(new Set(Q.map((q) => q[0])).size === Q.length && Q.every((q) => q.length === 2 && q[0] && q[1]), Q.length + ' quotes, each once, each with a name');
const browser = await (process.env.ENGINE === 'webkit' ? webkit : chromium).launch(); // ENGINE=webkit: the iPhone's
async function open({ d = data(), s = { date: '2026-12-22', song: song() }, play = { ok: true }, at = '2026-12-22T08:00:00+01:00', hash = '', view = { width: 1440, height: 900 }, store, hub = true, motion = 'no-preference' } = {}) {
  const ctx = await browser.newContext({ viewport: view, storageState: store, reducedMotion: motion });
  const page = await ctx.newPage();
  const t = { page, ctx, calls: [], errors: [], playing: false, left: 60000, end: { ended: true }, song: s };
  page.on('pageerror', (e) => t.errors.push(e.message));
  await page.clock.install({ time: new Date(at) });
  await page.route('**/localhost:8787/**', async (r) => {
    const p = new URL(r.request().url()).pathname;
    const reply = (json, status = 200) => r.fulfill({ json, status, headers: { 'Access-Control-Allow-Origin': '*' } });
    if (!hub) return r.abort();
    if (p === '/api/morning/' + CODE) return reply(d);
    if (p.startsWith('/api/song/')) {
      const act = p.split('/')[4] || '';
      t.calls.push(act + (act === 'play' ? ':' + r.request().postData() : ''));
      if (act === 'play') { if (play.ok) t.playing = true; return reply(play); }
      if (act === 'pause') { t.playing = false; return reply({ ok: true }); }
      if (act === 'now') return reply({ playing: t.playing, left: t.playing ? t.left : 0 });
      if (act === 'end') return reply(t.end);
      return t.song ? reply(t.song) : reply({ error: 'x' }, 500);
    }
    return reply({ error: 'none' }, 404);
  });
  await page.route('**/site.**espn.com/**', (r) => r.abort());
  await page.goto(BASE + '?c=' + CODE + hash);
  await page.waitForTimeout(500);
  t.see = () => page.evaluate(() => {
    const v = (id) => { const e = document.getElementById(id); return e && e.getClientRects().length ? e.innerText.trim() : null; };
    const r = (id) => document.getElementById(id).getBoundingClientRect();
    return { cover: !document.getElementById('cover').hidden, app: !document.getElementById('app').hidden, hi: v('cvHi'), date: v('cvDate'), title: v('cvTitle'), artist: v('cvArtist'),
      word: v('cvPlayWord'), label: document.getElementById('cvPlay').getAttribute('aria-label'), state: document.getElementById('cover').dataset.play,
      quote: v('cvQuote'), who: v('cvWho'), lines: [...document.querySelectorAll('.cv-fact')].map((e) => e.getAttribute('aria-label')), rings: [...document.querySelectorAll('.cv-ring')].map((e) => e.textContent.trim() || 'tick'), go: [...document.querySelectorAll('#cvLines a')].map((a) => a.getAttribute('href')).join(),
      connect: v('cvConnect'), say: v('cvSay'), stale: v('cvStale'), at: v('cvNow'), left: v('cvLeft'), moves: getComputedStyle(document.querySelector('.orb')).animationPlayState + ' ' + getComputedStyle(document.querySelector('.orb')).animationName,
      playH: r('cvPlay').height, playSeen: r('cvPlay').bottom <= innerHeight, wide: document.documentElement.scrollWidth > innerWidth, tall: document.documentElement.scrollHeight > innerHeight + 1 };
  });
  t.shot = (name) => page.screenshot({ animations: 'disabled', path: fileURLToPath(new URL(name + '.png', OUT)) });
  return t;
}

// The words, without a page.
{
  await import('../app/cover.js');
  const C = globalThis.MorningCover;
  const h = { ok: (x) => !!x && !x.error, ymd: (d) => new Date(d).toLocaleDateString('sv-SE', { timeZone: 'Europe/Amsterdam' }), hm: (d) => new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'Europe/Amsterdam' }),
    addDays: (d, k) => new Date(Date.parse(d) + k * 864e5).toISOString().slice(0, 10), dayWord: (d, today) => (d === today ? 'today' : 'on another day') };
  const now = new Date('2026-12-22T08:00:00+01:00');
  check(C.winOf({ lift: { last: { date: '2026-12-21', volume: 8200 } }, todos: { yesterday: { count: 5 } } }, null, now, h).text === 'You lifted 8,200 kg yesterday', 'the win: a workout first');
  check(C.winOf({ todos: { yesterday: { count: 1 } } }, null, now, h).text === 'You finished one thing yesterday', 'the win: one thing');
  check(C.winOf({ lift: { error: 'x' }, todos: { error: 'x' } }, null, now, h) === null, 'the win: nothing known, nothing said');
  const match = (kickoff) => ({ next: { opponent: 'Fictional Rovers', home: true, kickoff } });
  check(C.aheadOf({}, match('2026-12-22T07:00:00+01:00'), now, h).text === 'Arsenal are playing now', 'ahead: during the match');
  check(C.aheadOf({}, match('2026-12-30T20:00:00+01:00'), now, h) === null, 'ahead: more than a week away says nothing');
  check(C.shortTitle('Lovely Day - 2012 Remaster') === 'Lovely Day' && C.shortTitle('Go (feat. Somebody)') === 'Go' && C.shortTitle('Live - Forever') === 'Live - Forever', 'a tidy title, only the additions go');
  const px = (r, g, b2) => Uint8ClampedArray.from(Array.from({ length: 64 }, () => [r, g, b2, 255]).flat());
  check(Math.abs(C.hueOf(px(255, 0, 0)) - 29) < 3 && Math.abs(C.hueOf(px(0, 0, 255)) - 264) < 3 && C.hueOf(px(90, 90, 90)) === 260, 'the hue of a red, a blue and a grey sleeve');
}
const browserPart = async (fn) => { try { await fn(); } catch (e) { check(false, String(e.message).split('\n')[0]); } };
// Every sleeve colour: the words read at 4.5:1 on the ground, the button's too.
await browserPart(async () => {
  const page = await browser.newPage();
  const low = await page.evaluate(([src]) => {
    (0, eval)(src);
    const c = document.createElement('canvas').getContext('2d', { willReadFrequently: true });
    const rgb = (v) => { c.fillStyle = v; c.fillRect(0, 0, 1, 1); return [...c.getImageData(0, 0, 1, 1).data].slice(0, 3); };
    const L = (v) => { const [r, g, b] = rgb(v).map((x) => { x /= 255; return x <= 0.03928 ? x / 12.92 : ((x + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };
    const ratio = (a, b) => (Math.max(L(a), L(b)) + 0.05) / (Math.min(L(a), L(b)) + 0.05);
    const out = {};
    for (let hue = 0; hue < 360; hue += 3) {
      const p = MorningCover.palette(hue);
      const all = { ground: ratio(p.ink, p.ground), button: ratio(p.paper, p.ink), bar: ratio('#FFFFFF', p.dark), tint: ratio('#15161A', p.tint) };
      for (const k in all) if (!out[k] || all[k] < out[k][0]) out[k] = [Math.round(all[k] * 10) / 10, hue];
    }
    return out;
  }, [['quotes', 'cover'].map((f) => readFileSync(new URL(`../app/${f}.js`, import.meta.url), 'utf8')).join('\n')]);
  check(Object.values(low).every(([x]) => x >= 4.5), 'every sleeve colour reads at 4.5:1 (lowest and its hue): ' + JSON.stringify(low));
  await page.close();
});
await browserPart(async () => {
  const t = await open(); let v = await t.see();
  check(v.cover && !v.app, 'Morning opens on the cover');
  check(v.title === 'Lovely Day' && v.artist === 'Bill Withers' && /^Good morning/.test(v.hi) && v.date === 'Tuesday 22 December', 'the song, the artist, the greeting and the date');
  check(v.lines.join(' | ') === 'You finished five things yesterday | Dinner at Cafe Made Up on Thursday, 19:30' && v.go === '#more/home', 'yesterday\'s win and what is coming up, no task, no news: ' + v.lines.join(' | '));
  check(v.rings.join() === '5,Thu', 'a figure and a day in the rings: ' + v.rings);
  const quote = v.quote; check(!!v.quote && !!v.who, 'a quote and who said it: ' + v.quote);
  check(!v.wide && !v.tall && v.playH >= 44 && v.word === 'Start the day' && v.label === 'Start the day: play Lovely Day', 'fits 1440 x 900 without scrolling, one big button');
  check(/^paused/.test(v.moves), 'nothing moves until the song plays: ' + v.moves);
  await t.shot('cover-pc');
  await t.page.click('#cvPlay'); await t.page.waitForTimeout(150); await t.page.clock.runFor(1200); await t.page.waitForTimeout(100); v = await t.see();
  check(v.state === 'on' && v.label === 'Pause Lovely Day' && v.word === 'Pause' && /^running/.test(v.moves), 'Start the day: the colour moves once the hub says it plays');
  check(v.at === '2:20' && v.left === '-1:00', 'the bar says how far the song is: ' + v.at + ' ' + v.left);
  check(t.calls.includes('play:{"kind":"computer"}'), 'Play asks for this PC');
  await t.shot('cover-pc-playing');
  t.end = { ended: false, left: 20000 };
  await t.page.clock.runFor(58500); await t.page.waitForTimeout(100);
  check((await t.see()).state === 'on' && t.calls.at(-1) === 'end', 'near the end it asks; with time left it waits');
  t.end = { ended: true }; await t.page.clock.runFor(18500); await t.page.waitForTimeout(100);
  check((await t.see()).state === 'off', 'after the song it stops');
  await t.page.click('#cvPlay'); await t.page.waitForTimeout(150); await t.page.clock.runFor(1200); await t.page.waitForTimeout(100);
  await t.page.reload(); await t.page.waitForTimeout(500);
  check((await t.see()).state === 'on', 'a reload finds the song still playing');
  await t.page.click('#cvMore'); await t.page.waitForTimeout(200); v = await t.see();
  check(!v.cover && v.app, 'More opens the rest of Morning');
  const mp = await t.page.evaluate(() => ({ shown: document.querySelector('.mp').getClientRects().length > 0, title: document.querySelector('.mp .js-title').textContent, label: document.querySelector('.mp .js-play').getAttribute('aria-label') }));
  check(mp.shown && mp.title === 'Lovely Day' && mp.label === 'Pause Lovely Day', 'the same song along the bottom, playing on');
  await t.page.click('.mp .js-play'); await t.page.waitForTimeout(100);
  check((await t.see()).state === 'off' && t.calls.at(-1) === 'pause', 'Pause there pauses Spotify');
  await t.page.goBack(); await t.page.waitForTimeout(200); check((await t.see()).cover, 'Back returns to the cover');
  check(!t.errors.length, 'no script errors ' + t.errors.join());
  const store = await t.ctx.storageState(); await t.ctx.close();
  const next = await open({ store, at: '2026-12-23T18:30:00+01:00', s: { date: '2026-12-23', song: song({ title: 'Another One' }) } }); v = await next.see();
  check(v.title === 'Another One' && v.quote && v.quote !== quote && /^Good evening/.test(v.hi) && v.lines[1] === 'Dinner at Cafe Made Up tomorrow, 19:30', 'the next day: a new song and quote, good evening, tomorrow: ' + v.lines.join(' | ')); await next.ctx.close();
});
await browserPart(async () => {
  const t = await open({ play: { ok: false, why: 'premium' } });
  await t.page.click('#cvPlay'); await t.page.waitForTimeout(200); const v = await t.see();
  check(v.state === 'off' && /Premium/.test(v.say), 'a refused play says why'); await t.ctx.close();
  const f = await open({ s: { date: '2026-12-22', song: song({ fresh: true }) } });
  check((await f.see()).artist === 'Bill Withers · New to you', 'a song he does not have yet says so'); await f.ctx.close();
});
await browserPart(async () => {
  const t = await open({ hash: '#more' });
  await t.page.clock.setFixedTime(new Date('2026-12-23T08:00:00+01:00'));
  await t.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await t.page.waitForTimeout(300);
  check((await t.see()).cover, 'left open overnight on the rest: the new day opens on the cover'); await t.ctx.close();
});
await browserPart(async () => {
  const t = await open({ motion: 'reduce' });
  await t.page.click('#cvPlay'); await t.page.waitForTimeout(150); await t.page.clock.runFor(1200); await t.page.waitForTimeout(100); const v = await t.see();
  check(v.state === 'on' && !/^running (?!none)/.test(v.moves), 'Reduce Motion: it plays, nothing moves: ' + v.moves); await t.ctx.close();
});
await browserPart(async () => {
  const t = await open({ s: { date: '2026-12-22', song: null, why: 'connect again' }, d: data({ arsenal: { error: 'x' }, todos: { error: 'x' }, dinner: null, calendar: { events: [] } }) }); const v = await t.see();
  check(!v.title && /Connect Spotify/.test(v.connect) && !v.lines.length && !!v.quote, 'no song and nothing to say: just the quote');
  check(!t.errors.length, 'no script errors ' + t.errors.join()); await t.shot('cover-quiet'); await t.ctx.close();
});
await browserPart(async () => {
  const t = await open({ hub: false }); const v = await t.see();
  check(v.cover && !v.title && !!v.stale && !t.errors.length, 'no hub: the quote, and it says so: ' + v.stale); await t.ctx.close();
});
for (const [name, view] of [['cover-laptop', { width: 1280, height: 720 }], ['cover-phone', { width: 390, height: 844 }], ['cover-tablet', { width: 900, height: 700 }], ['cover-16plus', { width: 430, height: 873 }], ['cover-16plus-safari', { width: 430, height: 745 }]]) {
  const t = await open({ view, at: LONGEST + 'T08:00:00+01:00', s: { date: LONGEST, song: song({ title: 'The Longest Possible Name for a Song About Mornings - 2012 Remaster', artist: 'Somebody With a Long Name, Another' }) }, d: data({ calendar: { events: [{ title: 'Dentist', start: LONGEST + 'T10:30:00+01:00', end: LONGEST + 'T11:00:00+01:00' }] }, arsenal: { last: { opponent: 'Fictional Rovers', us: 2, them: 0, result: 'Won', kickoff: LONGEST + 'T02:00:00Z' } }, intake: { recent: [{ id: 'r9', at: LONGEST + 'T03:00:00Z', summary: 'A letter from the bank' }] } }) }); const v = await t.see();
  check(!v.wide && v.title === 'The Longest Possible Name for a Song About Mornings', name + ': no sideways scroll, a tidy title');
  if (name !== 'cover-tablet') check(!v.tall, name + ': fits without scrolling');
  check(v.playSeen && v.playH >= 44, name + ': the button is on the screen');
  await t.shot(name); await t.ctx.close();
}
await browser.close();
console.log(`${n - fails} of ${n} passed`);
process.exit(fails ? 1 : 0);
