// Behind More with a made-up hub: the day in one line, the cards, every page of its own, Back, the links, the apps,
// a hub that fails in parts, a quiet day, Sunday. Every value is made up; the real hub is never called.
//   PORT=8143 npm run serve, then: APP=http://localhost:8143/morning/ npm run more-check
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const CODE = 'abcdefgh23456789';
const BASE = process.env.APP || 'http://localhost:8080/morning/';
const OUT = new URL('../verify-shots/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const file = (n) => fileURLToPath(new URL(n + '.png', OUT));
let n = 0, fails = 0;
const check = (ok, what) => { n++; if (!ok) fails++; console.log((ok ? 'ok: ' : 'FAIL: ') + what); };
const same = (got, want, what) => check(got === want, `${what}: ${got}${got === want ? '' : '  (wanted: ' + want + ')'}`);

/* ---------- The words, without a page ---------- */
globalThis.self = globalThis;
await import('../app/quotes.js');
await import('../app/cover.js');
await import('../app/more.js');
const M = globalThis.MorningMore;
const T = '2026-12-16'; // a Wednesday
const at = (d, t) => `${d}T${t}:00+01:00`;
const ymd = (d, z = 'Europe/Amsterdam') => new Date(d).toLocaleDateString('sv-SE', { timeZone: z });
const hm = (d, z = 'Europe/Amsterdam') => new Date(d).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: z });
const h = { ok: (x) => !!x && !x.error, ymd, hm, addDays: (d, k) => new Date(Date.parse(d) + k * 864e5).toISOString().slice(0, 10), chipName: (x) => x, offMorning: () => false };
const ev = (title, d, a, b, location = '') => ({ title, time: a, s: new Date(at(d, a)), en: new Date(at(d, b || a)), allDay: false, location });
const say = (over = {}, list = [], clock = '08:00', rest = []) => M.headline({ data: { todos: { items: [] }, ...over }, days: [...(list.length ? [{ date: T, list }] : []), ...rest], today: T, now: new Date(at(T, clock)), h });
same(M.dayWord(T, T), 'today', 'today'); same(M.dayWord(T, T, '20:00'), 'tonight', 'tonight');
same(M.dayWord('2026-12-17', T), 'tomorrow', 'tomorrow'); same(M.dayWord('2026-12-19', T), 'on Saturday', 'this week'); same(M.dayWord('2027-01-14', T), 'on 14 Jan', 'later');
same(JSON.stringify(M.task('call the bank · 2026-12-16 14:00 [intake]')), JSON.stringify({ name: 'Call the bank', date: T, time: '14:00', gym: false }), 'a to-do without its marks');
same(say({}, [ev('Dentist', T, '10:30'), ev('Dinner', T, '19:00')]), 'Dentist at 10:30, then Dinner at 19:00', 'two things');
same(say({ todos: { items: [{ text: 'Gym: Legs' }] } }, [ev('Dentist', T, '10:30')]), 'Dentist at 10:30, then the gym', 'one thing and the gym');
same(say({}, [ev('Work', T, '07:30', '17:00')], '09:00'), 'Work until 17:00', 'busy with it now');
same(say({}, [ev('Vitamins', T, '09:00')], '08:00', [{ date: '2026-12-17', list: [ev('Vitamins', '2026-12-17', '09:00')] }]), 'Nothing fixed today. Vitamins tomorrow', 'a daily routine is not the headline');
same(say({ todos: { items: [{ text: 'Buy a lamp' }] } }), 'Start with Buy a lamp', 'only a to-do');
same(say(), 'The day is yours', 'nothing at all');

/* ---------- The page ---------- */
const answer = (over = {}) => ({
  now: at(T, '08:00'), todos: { items: [{ text: 'Email the landlord' }, { text: 'Gym: Legs' }, { text: 'Call the dentist · 2026-12-16 14:00' }], updated: at(T, '07:59'), yesterday: { count: 2, items: [] }, doneToday: { count: 1, items: [] } },
  calendar: { events: [
    { title: 'Quiz night', start: at(T, '20:00'), end: at(T, '22:00'), allDay: false, location: 'Cafe Made Up' },
    { title: 'Lunch', start: at('2026-12-17', '13:00'), end: at('2026-12-17', '14:00'), allDay: false, location: '' }], sent: at(T, '07:00'), stale: false },
  fixed: { events: [], countdowns: [{ what: 'the trip', date: '2026-12-28' }] },
  arsenal: { next: { opponent: 'Fulham', home: false, competition: 'Premier League', kickoff: at('2026-12-19', '16:00') }, last: { opponent: 'Made Up Town', home: true, us: 2, them: 0, result: 'Won', kickoff: at('2026-12-15', '20:00') } },
  bins: { collections: [{ date: '2026-12-17', types: ['GFT', 'Restafval'] }] }, rotas: { rotas: [{ what: 'Cleaning', date: '2026-12-19', end: '2026-12-20', who: 'Alex', then: 'Sam' }] }, birthdays: { birthdays: [{ name: 'Sam', date: '2026-12-21', age: 40 }] },
  waiting: { items: [{ id: 'aa00aa00aa00', who: 'Alex', what: 'Alex: the key', since: '2026-12-01', chaseDue: true }, { id: 'aa00aa00aa01', who: 'The bank', what: 'a new card', since: '2026-12-10' }] },
  hiscores: { total: 112, skills: [{ id: 'magic', name: 'Magic', level: 10, xp: 1000, next: 1300 }, { id: 'slayer', name: 'Slayer', level: 5, xp: 400, next: 450 }] },
  projects: { updated: at(T, '07:00'), projects: [{ name: 'Garden planner', status: 'waiting', next: 'Pick a colour' }, { name: 'Photo archive', status: 'active', next: 'Sort 2019' }], parked: [{ text: 'Tidy the downloads', from: '' }] },
  repos: { updated: at(T, '07:00'), repos: [] }, intake: { week: 0, needs: [], recent: [] }, news: { items: [] },
  links: { links: [{ name: 'To-do', url: 'https://example.com/todo/' }, { name: 'Kitchen', url: 'https://example.com/kitchen/' }, { name: 'Oddity', url: 'https://example.com/odd/' }, { name: 'Runway', url: 'http://not-safe.example.com/' }] }, ...over,
});
const PC = { width: 1440, height: 900 }, PHONE = { width: 390, height: 844 };
const browser = await chromium.launch();
async function open({ d = answer(), hash = '#more', view = PC, when = at(T, '08:00'), week = null } = {}) {
  const ctx = await browser.newContext({ viewport: view, hasTouch: view.width < 700 });
  const page = await ctx.newPage(), errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.setFixedTime(new Date(when));
  const H = { 'Access-Control-Allow-Origin': '*' };
  await page.route('**/api/**', (r) => r.fulfill({ status: 503, json: { error: 'mocked' }, headers: H }));
  await page.route('**/api/morning/**', (r) => (d ? r.fulfill({ json: d, headers: H }) : r.fulfill({ status: 500, json: {}, headers: H })));
  await page.route('**/api/song/**', (r) => r.fulfill({ json: { date: when.slice(0, 10), song: { uri: 'spotify:track:0000000000000000000001', title: 'Lovely Day', artist: 'Somebody', cover: null, url: 'https://open.spotify.com/track/1', ms: 200000 } }, headers: H }));
  if (week) await page.route('**/api/week/**', (r) => r.fulfill({ json: week, headers: H }));
  await page.route('**/site.**espn.com/**', (r) => r.abort());
  await page.goto(BASE + '?c=' + CODE + hash);
  await page.waitForTimeout(700);
  const see = () => page.evaluate(() => {
    const vis = (e) => !!e && e.getClientRects().length > 0, t = (id) => { const e = document.getElementById(id); return vis(e) ? e.innerText.replace(/\s+/g, ' ').trim() : ''; };
    const small = [...document.querySelectorAll('#app a, #app button')].filter(vis).filter((e) => e.getBoundingClientRect().height < 24).map((e) => e.textContent.trim());
    return { hash: location.hash, front: vis(document.getElementById('front')), line: t('heroLine'), date: t('heroDate'), acts: [...document.querySelectorAll('#heroActs a, #heroActs button')].map((a) => a.textContent.trim()),
      cards: [...document.querySelectorAll('.fc')].map((a) => a.querySelector('.fc-t').textContent), subs: [...document.querySelectorAll('.fc')].map((a) => (a.querySelector('.fc-s') || {}).textContent || ''), ids: [...document.querySelectorAll('.fc')].map((a) => a.getAttribute('href').slice(6)),
      story: vis(document.getElementById('story')), h: t('stH'), rows: [...document.querySelectorAll('#stRows li')].map((x) => x.innerText.replace(/\s+/g, ' ').trim()), links: [...document.querySelectorAll('#stLinks a, #stLinks button')].map((a) => a.textContent.trim()), credit: t('stCredit'),
      apps: [...document.querySelectorAll('#appLinks a')].map((a) => a.title), pics: [...document.querySelectorAll('#app img')].filter(vis).every((i) => i.complete && i.naturalWidth > 0), focus: document.activeElement.id,
      wide: document.documentElement.scrollWidth > innerWidth, tall: document.documentElement.scrollHeight > innerHeight + 1, small };
  });
  return { ctx, page, errors, see };
}
const part = async (name, fn) => { try { await fn(); } catch (e) { check(false, name + ': ' + String(e.message).split('\n')[0]); } };

await Promise.all([
  part('front pc', async () => {
    const t = await open(); let v = await t.see();
    same(v.line, 'Call the dentist at 14:00, then Quiz night at 20:00', 'the day in one line');
    same(v.ids.join(), 'todo,arsenal,waiting,home,skills,projects', 'six cards');
    same(v.cards.join(' | '), 'Email the landlord first, then two more | Fulham away on Saturday | Time to chase Alex | GFT and General waste tomorrow, cleaning on Saturday | Slayer is 50 XP from level 6 | Garden planner waits for you', 'each card says one thing');
    same(v.subs.join(' | '), '1 done today | 16:00, Premier League | About the key, 15 days | Cleaning: Alex | Total level 112 | 1 parked', 'and one line under it');
    same(v.apps.join(), 'To-do,Kitchen,Lift', 'the apps the hub names and Lift, no odd one, no unsafe link');
    check(!v.wide && !v.tall && v.pics && !v.small.length, 'pc: fits without scrolling, every picture loads, nothing too small to click ' + v.small);
    await t.page.screenshot({ path: file('more-pc') });
    // Every card opens its page, Back returns.
    const heads = [];
    for (const id of v.ids) {
      await t.page.click(`.fc[href="#more/${id}"]`); await t.page.waitForTimeout(150); const s = await t.see();
      heads.push(s.h); if (!s.story || s.front || s.wide || !s.pics || s.focus !== 'stH') check(false, id + ' opens well: ' + JSON.stringify(s));
      if (id === 'arsenal') same(s.credit, 'Photo: Craven Cottage by Richard West, CC BY-SA 2.0', 'the photo names its maker');
      if (id === 'arsenal') same(s.rows.join(' / '), 'Sat 19 Dec, 16:00 Fulham – Arsenal Premier League / Yesterday Arsenal 2–0 Made Up Town Won', 'the matches');
      if (id === 'todo') { same(s.rows.join(' / '), '14:00 Call the dentist / 20:00 Quiz night until 22:00, Cafe Made Up / Gym Legs / Any time Email the landlord / Tomorrow, 13:00 Lunch', 'the day and the next days'); same(s.links.join(), 'Open To-do', 'the way to To-do'); }
      if (id === 'waiting') same(s.rows.join(' / '), 'Since 1 Dec Alex The key. Time to chase. / Since 10 Dec The bank A new card', 'who and what, to chase first');
      if (id === 'home') same(s.rows.length, 4, 'at home: bins, cleaning, birthday, the trip');
      if (id === 'projects') same(s.links.join(), 'Read for you,Hiscores,Constellation', 'the quieter pages');
      await t.page.click('#stBack'); await t.page.waitForTimeout(150); if (!(await t.see()).front) check(false, id + ': Back returns to the front');
    }
    same(heads.join(' | '), 'Three left today | Fulham away on Saturday | Two answers to come | GFT and General waste tomorrow | Slayer is 50 XP from level 6 | One project waits for you', 'the head of every page');
    check(!t.errors.length, 'pc: no script errors ' + t.errors.join()); await t.ctx.close();
  }),
  part('deep link', async () => {
    const t = await open({ hash: '#more/waiting' }); let v = await t.see();
    check(v.story && v.h === 'Two answers to come', 'a page opens by its own address');
    await t.page.click('#stBack'); await t.page.waitForTimeout(150); v = await t.see();
    check(v.front && v.hash === '#more', 'Back goes to the front, also without a history');
    await t.page.evaluate(() => { location.hash = '#more/nothing'; }); await t.page.waitForTimeout(150); v = await t.see();
    check(v.front && v.hash === '#more', 'an unknown page is the front'); await t.ctx.close();
  }),
  part('phone', async () => {
    const t = await open({ view: PHONE }); let v = await t.see();
    check(!v.wide && v.pics && v.cards.length === 6 && !v.small.length, 'phone: six cards, nothing sideways ' + v.small);
    await t.page.screenshot({ path: file('more-phone'), fullPage: true });
    await t.page.evaluate(() => scrollTo(0, 200)); await t.page.waitForTimeout(100);
    const y = await t.page.evaluate(() => scrollY);
    await t.page.evaluate(() => { location.hash = '#more/projects'; }); await t.page.waitForTimeout(200); v = await t.see();
    check(v.story && !v.wide && await t.page.evaluate(() => scrollY) === 0, 'phone: a page starts at its top');
    await t.page.goBack(); await t.page.waitForTimeout(200);
    check(Math.abs(await t.page.evaluate(() => scrollY) - y) < 3, 'phone: Back finds the front where it was'); await t.ctx.close();
  }),
  part('sizes', async () => {
    for (const [name, view] of [['laptop', { width: 1280, height: 720 }], ['tablet', { width: 1000, height: 800 }], ['small', { width: 340, height: 640 }]]) {
      const t = await open({ view }); const v = await t.see(); check(!v.wide && v.cards.length === 6, name + ': nothing sideways');
      await t.page.screenshot({ path: file('more-' + name), fullPage: true }); await t.ctx.close();
    }
  }),
  part('parts gone', async () => {
    const e = { error: 'x' };
    const t = await open({ d: answer({ todos: e, calendar: e, arsenal: e, waiting: e, bins: e, rotas: e, birthdays: e, fixed: e, hiscores: e, projects: e, repos: e, intake: e, links: e }) }); const v = await t.see();
    same(v.cards.join(' | '), 'To-dos can’t load right now | Projects', 'parts that fail: no card for them, it says so for the two that stay');
    check(v.front && !!v.line && !v.wide && !t.errors.length, 'parts that fail: the page stands: ' + v.line + t.errors.join()); await t.ctx.close();
  }),
  part('no hub', async () => {
    const t = await open({ d: null }); const v = await t.see();
    check(v.front && v.acts.join() === 'Retry' && !v.cards.length && !t.errors.length, 'no hub on the first visit: a line and Retry: ' + v.line); await t.ctx.close();
  }),
  part('letter', async () => {
    const t = await open({ d: answer({ intake: { week: 1, needs: [{ id: 'r1', at: at(T, '07:00'), who: 'mom', kind: 'letter', summary: 'Insurance letter: a reply is wanted', tasks: 1, needs: true }], recent: [] } }) }); let v = await t.see();
    check(v.ids.join() === 'todo,arsenal,waiting,home,read,projects' && v.cards[4] === 'Insurance letter: a reply is wanted', 'a new letter takes the skills card\'s place'); await t.ctx.close();
  }),
  part('quiet', async () => {
    const t = await open({ d: answer({ todos: { items: [] }, calendar: { events: [] }, waiting: { items: [] }, arsenal: { next: null, last: null }, projects: { updated: at(T, '07:00'), projects: [], parked: [] } }) }); const v = await t.see();
    check(v.line === 'The day is yours' && v.cards.includes('Nothing left on today’s list') && v.cards.includes('Nobody owes you an answer') && v.cards.includes('No project waits for you'), 'a quiet day: ' + v.cards.join(' | ')); await t.ctx.close();
  }),
]);
await browser.close();
console.log(`${n - fails} of ${n} passed`);
process.exit(fails ? 1 : 0);
