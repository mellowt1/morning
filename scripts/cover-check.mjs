// The cover with a made-up hub: the song, the news lines, the first thing, More and back, playing and
// stopping, a new day, no song, offline. Every value is made up; the real hub is never called.
//   PORT=8143 npm run serve, then: APP=http://localhost:8143/morning/ npm run cover-check
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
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
  now: '2026-12-22T07:00:00Z', todos: { items: [{ text: 'Water the plants' }] },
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
const browser = await chromium.launch();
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
  t.see = () => page.evaluate(() => { const v = (id) => { const e = document.getElementById(id); return e && e.getClientRects().length ? e.innerText.trim() : null; }; return { cover: !document.getElementById('cover').hidden, app: !document.getElementById('app').hidden, title: v('cvTitle'), artist: v('cvArtist'), news: [...document.querySelectorAll('#cvNew li')].map((x) => x.innerText.trim()), first: v('cvFirst'), quote: v('cvQuote'), who: v('cvWho'), date: v('cvDate'), stale: v('cvStale'), say: v('cvSay'), connect: v('cvConnect'), state: document.getElementById('cover').dataset.play, label: document.getElementById('cvPlay').getAttribute('aria-label'), wide: document.documentElement.scrollWidth > innerWidth, tall: document.documentElement.scrollHeight > innerHeight }; });
  t.shot = (name) => page.screenshot({ path: fileURLToPath(new URL(name + '.png', OUT)) });
  return t;
}
{
  const t = await open(); let v = await t.see();
  check(v.cover && !v.app, 'Morning opens on the cover');
  check(v.title === 'Lovely Day' && v.artist === 'Bill Withers' && v.date === 'Tuesday 22 December', 'the song, the artist and the date');
  check(JSON.stringify(v.news) === JSON.stringify(['Arsenal beat Fictional Rovers 2–0', 'A letter from the bank']), 'two new things, no task, nothing old: ' + v.news.join(' | '));
  const quote = v.quote; check(!!v.quote && !!v.who, 'a quote and who said it: ' + v.quote);
  check(v.first === 'Dentist, 10:30', 'the first appointment, not the daily routine: ' + v.first);
  check(!v.wide && !v.tall, 'fits 1440 x 900 without scrolling');
  await t.shot('cover-pc');
  await t.page.click('#cvPlay'); await t.page.waitForTimeout(150); await t.page.clock.runFor(1200); await t.page.waitForTimeout(100); v = await t.see();
  check(v.state === 'on' && v.label === 'Pause Lovely Day', 'Play: the record turns once the hub says it plays');
  check(t.calls.includes('play:{"kind":"computer"}'), 'Play asks for this PC');
  await t.shot('cover-pc-playing');
  t.end = { ended: false, left: 20000 };
  await t.page.clock.runFor(58500); await t.page.waitForTimeout(100);
  check((await t.see()).state === 'on' && t.calls.at(-1) === 'end', 'near the end it asks; with time left it waits');
  t.end = { ended: true }; await t.page.clock.runFor(18500); await t.page.waitForTimeout(100);
  check((await t.see()).state === 'off', 'after the song it stops');
  await t.page.click('#cvPlay'); await t.page.waitForTimeout(150); await t.page.clock.runFor(1200); await t.page.waitForTimeout(100);
  await t.page.click('#cvPlay'); await t.page.waitForTimeout(100);
  check((await t.see()).state === 'off' && t.calls.at(-1) === 'pause', 'Pause pauses Spotify');
  await t.page.click('#cvMore'); await t.page.waitForTimeout(200); v = await t.see();
  check(!v.cover && v.app, 'More opens the rest of Morning');
  await t.shot('cover-more');
  await t.page.goBack(); await t.page.waitForTimeout(200); check((await t.see()).cover, 'Back returns to the cover');
  await t.page.click('#cvMore'); await t.page.click('#cvBack'); await t.page.waitForTimeout(200); check((await t.see()).cover, 'Cover returns to the cover');
  check(!t.errors.length, 'no script errors ' + t.errors.join());
  const store = await t.ctx.storageState(); await t.ctx.close();
  const same = await open({ store }); check((await same.see()).news.length === 2, 'the same lines all day'); await same.ctx.close();
  const next = await open({ store, at: '2026-12-23T08:00:00+01:00', s: { date: '2026-12-23', song: song({ title: 'Another One' }) } }); v = await next.see();
  check(v.title === 'Another One' && v.news.join() === 'Nick checked in' && v.quote && v.quote !== quote, 'the next day: a new song and quote, no line twice, no headline, no vacancy: ' + v.news.join(' | ')); await next.ctx.close();
}
{
  const t = await open({ play: { ok: false, why: 'premium' } });
  await t.page.click('#cvPlay'); await t.page.waitForTimeout(200); const v = await t.see();
  check(v.state === 'off' && /Premium/.test(v.say), 'a refused play says why'); await t.ctx.close();
}
{
  const t = await open({ hash: '#more' });
  await t.page.clock.setFixedTime(new Date('2026-12-23T08:00:00+01:00'));
  await t.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await t.page.waitForTimeout(300);
  check((await t.see()).cover, 'left open overnight on the rest: the new day opens on the cover'); await t.ctx.close();
}
{
  const t = await open({ s: { date: '2026-12-22', song: null, why: 'connect again' }, d: data({ arsenal: { error: 'x' }, intake: { error: 'x' }, events: null, news: { error: 'x' }, calendar: { events: [] } }) }); const v = await t.see();
  check(!v.title && /Connect Spotify/.test(v.connect) && !v.news.length && !v.first && !!v.quote, 'no song, no news, no appointment: just the quote');
  check(!t.errors.length, 'no script errors ' + t.errors.join()); await t.shot('cover-quiet'); await t.ctx.close();
}
{
  const t = await open({ hub: false }); const v = await t.see();
  check(v.cover && !v.title && !!v.stale && !t.errors.length, 'no hub: the plain sleeve, and it says so: ' + v.stale); await t.ctx.close();
}
for (const [name, view] of [['cover-laptop', { width: 1280, height: 720 }], ['cover-phone', { width: 390, height: 844 }], ['cover-tablet', { width: 900, height: 700 }]]) {
  const t = await open({ view, at: LONGEST + 'T08:00:00+01:00', s: { date: LONGEST, song: song({ title: 'The Longest Possible Name for a Song About Mornings - 2012 Remaster', artist: 'Somebody With a Long Name, Another' }) }, d: data({ calendar: { events: [{ title: 'Dentist', start: LONGEST + 'T10:30:00+01:00', end: LONGEST + 'T11:00:00+01:00' }] }, arsenal: { last: { opponent: 'Fictional Rovers', us: 2, them: 0, result: 'Won', kickoff: LONGEST + 'T02:00:00Z' } }, intake: { recent: [{ id: 'r9', at: LONGEST + 'T03:00:00Z', summary: 'A letter from the bank' }] } }) }); const v = await t.see();
  check(!v.wide && v.title === 'The Longest Possible Name for a Song About Mornings', name + ': no sideways scroll, a tidy title');
  if (name === 'cover-laptop') check(!v.tall, 'fits 1280 x 720 without scrolling');
  await t.shot(name); await t.ctx.close();
}
await browser.close();
console.log(`${n - fails} of ${n} passed`);
process.exit(fails ? 1 : 0);
