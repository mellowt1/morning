// The Swiss Cards layout with the Worker mocked: phone and laptop, light and dark, plus the
// states each card can be in. Every value here is made up.
//   npm run serve, then: npm run cards-shots
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CODE = 'abcdefgh23456789'; // made up; the Worker is mocked
const BASE = process.env.APP || 'http://localhost:8080/morning/';
const OUT = new URL('../verify-shots/', import.meta.url);
mkdirSync(OUT, { recursive: true });
const file = (n) => fileURLToPath(new URL(n + '.png', OUT));

const pad = (n) => String(n).padStart(2, '0');
const day = (plus) => { const d = new Date(Date.now() + plus * 864e5); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
// The Hague's offset on that day (+02:00 in summer, +01:00 in winter), so the fixed clocks read the same all year.
const offset = (d) => { const m = new Date(d + 'T12:00:00Z').toLocaleString('en-US', { timeZone: 'Europe/Amsterdam', timeZoneName: 'shortOffset' }).match(/GMT([+-]\d+)/); const h = m ? Number(m[1]) : 1; return (h < 0 ? '-' : '+') + pad(Math.abs(h)) + ':00'; };
const at = (plus, hhmm) => `${day(plus)}T${hhmm}:00${offset(day(plus))}`;

function answer({ dark = false, ...over } = {}) {
  // Dark: sunset already passed today; light: sunset late tonight.
  const sun = [{ date: day(0), sunrise: `${day(0)}T00:00`, sunset: dark ? `${day(0)}T00:01` : `${day(0)}T23:59` }];
  return {
    now: new Date().toISOString(),
    todos: { items: [{ text: 'Email the landlord about the heating' }, { text: 'Call the dentist' }, { text: 'Book the train' }], updated: new Date().toISOString(), yesterday: { count: 2, items: ['Paid the rent', 'Went to the gym'] } },
    calendar: { events: [
      { title: 'Quiz night', start: at(0, '23:00'), end: at(0, '23:00'), allDay: false, location: '' },
      { title: 'Lunch with a friend', start: at(1, '13:00'), end: at(1, '14:00'), allDay: false, location: 'Cafe' },
      { title: 'Club - evening', start: at(4, '20:00'), end: at(4, '20:00'), allDay: false, location: '' },
      { title: 'Film at Filmhuis', start: at(5, '19:00'), end: at(5, '21:00'), allDay: false, location: 'Filmhuis' },
      { title: 'Day off', start: day(4), end: day(5), allDay: true, location: '' },
    ], sent: new Date().toISOString(), stale: false },
    fixed: { events: [], countdowns: [{ what: 'the trip', date: day(12) }] },
    weather: { sun },
    arsenal: { next: { opponent: 'Fictional Rovers', home: true, competition: 'Premier League', kickoff: new Date(Date.now() + 3 * 864e5).toISOString() }, last: { opponent: 'Made Up Town', home: false, us: 0, them: 3, result: 'Lost', pens: null } },
    bins: { collections: [{ date: day(1), types: ['GFT', 'Restafval'] }] },
    birthdays: { birthdays: [{ name: 'Sam', date: day(5), days: 5, age: 40 }] },
    rotas: { rotas: [{ what: 'Cleaning', date: day(2), end: day(3), days: 2, who: 'Alex', then: 'Both of you' }] },
    news: { items: [] },
    kitchen: { tonight: { kind: 'recipe', title: 'Pasta alla Norma', veg: true }, mixToday: true, pizzaOn: day(3) },
    projects: {
      updated: new Date().toISOString(),
      projects: [
        { name: 'Garden planner', status: 'waiting', next: 'Pick a colour for the beds' },
        { name: 'Photo archive', status: 'active', next: 'Sort 2019' },
        { name: 'Language drills', status: 'next', next: 'Answer two questions to start' },
        { name: 'Recipe box', status: 'live', next: '' },
        { name: 'Budget sheet', status: 'live', next: '' },
        { name: 'Old blog', status: 'parked', next: 'Move the posts' },
      ],
      parked: [{ text: 'Move passwords to a manager', from: 'Admin' }, { text: 'Tidy the downloads folder', from: '' }],
    },
    repos: { updated: new Date().toISOString(), repos: [{ name: 'photo-archive', why: 'No remote yet' }, { name: 'garden', why: '2 commits not pushed' }] },
    intake: { week: 2, needs: [{ id: "r1", at: new Date().toISOString(), who: "mom", kind: "letter", summary: "Insurance letter: a reply is wanted before the 20th.", tasks: 1, needs: true }], recent: [{ id: "r1", at: new Date().toISOString(), who: "mom", kind: "letter", summary: "Insurance letter: a reply is wanted before the 20th.", tasks: 1, needs: true }, { id: "r2", at: new Date(Date.now() - 2 * 864e5).toISOString(), who: "me", kind: "bill", summary: "Energy bill for September, paid by direct debit.", tasks: 0, needs: false }], month: { calls: 3, input: 12000, output: 1500 } },
    events: { events: [{ id: 'e1', source: 'feeling', kind: 'checkin', who: 'Nick', text: 'Nick checked in', at: new Date(Date.now() - 20 * 60000).toISOString() }, { id: 'e2', source: 'plan-regreso', kind: 'task', who: 'Dad', text: 'Dad ticked Pasaporte', at: new Date(Date.now() - 26 * 3600000).toISOString() }], sources: {} },
    status: { line: 'All jobs on time, 2 things happened in 2 apps, 3 open to-dos.', summary: 'Quiet night: Nick checked in and Dad ticked Pasaporte. Everything is running.', summaryAt: new Date(Date.now() - 3600000).toISOString(), at: new Date().toISOString() },
    links: { links: [{ name: 'To-do', url: 'https://example.com/todo/' }, { name: 'Kitchen', url: 'https://example.com/kitchen/' }, { name: 'Plan de regreso', url: 'https://example.com/plan/' }, { name: 'Bad', url: 'javascript:alert(1)' }] },
    ...over,
  };
}

const browser = await chromium.launch();
const errors = [];
let failed = false;
let checks = 0, fails = 0;
const check = (ok, what) => { checks++; if (!ok) { fails++; failed = true; console.error('FAIL:', what); } };

// The page's clock is fixed at 13:00 in The Hague (the sun is up) unless a test says otherwise.
const NOON = at(0, '13:00');
async function shoot(data, viewport, name, act, when = NOON) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2 });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(when));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/api/morning/**', (r) => r.fulfill({ json: data, headers: { 'Access-Control-Allow-Origin': '*' } }));
  await page.route('**/site.**espn.com/**', (r) => r.abort());
  await page.goto(BASE + '?c=' + CODE + '#more');
  await page.waitForFunction(() => /As of/.test(document.getElementById('asOf').textContent));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(1600); // first light: the sun takes its place after 320 ms, the entrance ends by 1.5 s
  if (act) await act(page);
  const out = await page.evaluate(() => ({
    theme: document.documentElement.dataset.theme,
    date: document.querySelector('.js-date').textContent,
    say: document.querySelector('.js-say').textContent,
    sun: !!document.querySelector('.sun-stop'),
    href: document.getElementById('startLink').getAttribute('href'),
    agenda: [...document.querySelectorAll('#todayList .evt')].map((li) => li.innerText.replace(/\s+/g, ' ').trim()),
    nextDot: document.querySelectorAll('#todayList .nd.next').length,
    tasks: [...document.querySelectorAll('#todayList .task')].map((li) => li.innerText.trim()),
    days: [...document.querySelectorAll('#days .ev')].map((e) => e.innerText.replace(/\s+/g, ' ').trim()),
    start: document.getElementById('start').hidden ? '' : document.querySelector('.start-text').textContent,
    today: [...document.querySelectorAll('#todayList li')].map((li) => li.innerText.replace(/\s+/g, ' ').trim()),
    tiles: [...document.querySelectorAll('#todayList .tile, #facts .tile')].map((t) => t.innerText.replace(/\s+/g, ' ').trim()),
    // The PC (the kit, 2026-12-06): the facts as a row under both columns, Coming up's rows, the tray, the skill bullets.
    facts: [...document.querySelectorAll('#facts .tile')].map((t) => t.dataset.k),
    next: (() => { const c = document.querySelector('#days .cu'); return c ? c.innerText.replace(/\s+/g, ' ').trim() : null; })(),
    rail: document.querySelectorAll('#days .cu').length,
    tray: document.getElementById('tray').hidden ? null : [...document.querySelectorAll('#tray .tchip')].map((c) => c.innerText.replace(/\s+/g, ' ').trim()),
    bullets: [...document.querySelectorAll('#todayList .task .tskill')].map((b) => b.title || 'dot'),
    readouts: getComputedStyle(document.getElementById('readouts')).display !== 'none',
    panels: ['projects', 'waiting', 'intake', 'feed', 'arsenal', 'lift', 'hiscores'].filter((id) => { const e = document.getElementById(id); return !e.hidden && e.getBoundingClientRect().height > 0; }),
    chips: document.querySelectorAll('#projList .chip').length,
    live: (document.querySelector('#projList .live-line') || {}).textContent || '',
    turn: document.querySelectorAll('#projList .proj-turn').length,
    projects: document.getElementById('projects').hidden ? -1 : document.querySelectorAll('#projList .proj').length,
    parked: document.getElementById('parked').hidden ? '' : document.getElementById('parkHead').innerText.replace(/\s+/g, ' ').trim() || '',
    week: document.querySelectorAll('#days .ev').length,
    band: getComputedStyle(document.getElementById('weekBand')).display === 'none' ? null
      : [...document.querySelectorAll('#bandDays .bd')].map((d) => d.innerText.replace(/\s+/g, ' ').trim()),
    agendaShown: document.querySelectorAll('#todayList .evt').length,
    arsenal: document.getElementById('arsenalBody').innerText.replace(/\s+/g, ' ').trim(),
    overflow: document.documentElement.scrollWidth > innerWidth,
    intake: document.getElementById('intake').hidden ? -1 : [...document.querySelectorAll('#intakeList .read-row')].map((d) => d.innerText.replace(/\s+/g, ' ').trim()),
    feed: document.getElementById('feed').hidden ? -1 : [...document.querySelectorAll('#feedList .feed-row')].map((d) => d.innerText.replace(/\s+/g, ' ').trim()),
    projNext: document.querySelectorAll('#projList .proj-next').length,
    apps: document.getElementById('apps').hidden ? [] : [...document.querySelectorAll('#appLinks a')].map((a) => a.textContent + ' ' + a.getAttribute('href')),
    repos: [...document.querySelectorAll('#projList .repo-line span')].map((d) => d.textContent + ' ' + d.title),
  }));
  if (name) await page.screenshot({ path: file(name), fullPage: true });
  await ctx.close();
  return out;
}

const phone = { width: 390, height: 844 };
const laptop = { width: 1440, height: 900 };
// Up to 1099 px the cards stay in the page; the card checks below use this width (the PC keeps them behind the tray).
const desk = { width: 1000, height: 900 };
// The dial and the Dread meter are switched off on Morning (app.js OFF, 2026-12-06). The energy, dread and
// Time to decide sections switch them back on with ?on= (localhost only), so they still hold for the day
// they come back; "Switched off" at the end checks the live page.
const ON = '&on=energy,dread';

let r = await shoot(answer(), phone, 'cards-phone');
console.log(r);
check(r.theme === 'light', 'one daylight theme');
check(r.apps.length === 2 && r.apps[1] === 'Kitchen https://example.com/kitchen/', 'apps row: two https links, javascript: dropped: ' + r.apps);
check(r.repos.length === 2 && r.repos[0] === 'photo-archive No remote yet', 'not pushed: ' + r.repos);
check(/^[A-Z][a-z]+day \d{1,2} [A-Z][a-z]+$/.test(r.date), 'the date line above the clock reads "Sunday 6 December": ' + r.date);
check(r.start === 'Email the landlord about the heating', 'start with');
check(r.tasks.length === 2, 'two to-dos after Start with');
check(!r.sun, 'no sun dot: the clock is the focal number (the kit, 2026-12-06)');
// The line under the clock: the day's facts in a few words; the day's sentence only on a day without them.
check(/^Bins tomorrow · Sam turns 40 on \w+day$/.test(r.say), 'the line under the clock: ' + r.say);
{
  const plain = await shoot(answer({ bins: { collections: [] }, birthdays: { birthdays: [] } }), phone, '');
  check(plain.say === 'Quiz night at 23:00.', 'no facts: the day in one sentence: ' + plain.say);
}
check(/^\.\.\/todo\/\?c=/.test(r.href), 'Start with opens the to-do app');
check(r.agenda.length === 1 && /^23:00 Quiz night$/.test(r.agenda[0]) && r.nextDot === 1, 'today holds today: ' + r.agenda);
check(r.tiles.length === 6, 'tiles: dinner, bins, birthday, countdown, cleaning, yesterday');
// Out for dinner (the hub's dinner.away from Day): the next night out only, on both widths.
// On that night the Dinner tile gives way; the dough still shows when it needs mixing.
{
  const dinner = { away: [{ date: day(0), title: 'dinner with a friend', start: '19:30' }, { date: day(2), title: 'Team dinner', start: '18:30' }] };
  for (const [vp, name] of [[phone, 'cards-phone-away'], [laptop, 'cards-laptop-away']]) {
    const a = await shoot(answer({ dinner }), vp, name);
    const out = a.tiles.filter((t) => /^eating out/i.test(t)).map((t) => t.replace(/^eating out /i, ''));
    check(out.length === 1 && out[0] === 'Dinner with a friend Tonight 19:30', name + ': ' + out);
    check(!a.tiles.some((t) => /^dinner /i.test(t)) && a.tiles.some((t) => /^dough mix the dough today/i.test(t)), name + ': no Dinner tile on a night out: ' + a.tiles);
  }
  // The phone: on the PC a night out later this week is only in the band (the declutter, 2026-11-04).
  const place = await shoot(answer({ dinner: { away: [{ date: day(1), title: 'Harbour Cafe - Table 4', start: '20:00' }] } }), phone, '');
  check(place.tiles.some((t) => t === 'EATING OUT Harbour Cafe Tomorrow 20:00' || t === 'Eating out Harbour Cafe Tomorrow 20:00'), 'eating out shows the place only: ' + place.tiles);
  const none = await shoot(answer({ dinner: null }), phone, '');
  check(!none.tiles.some((t) => /^eating out/i.test(t)), 'no tile without dinner.away');
}
check(r.tiles.some((x) => /^Cleaning Alex (This weekend|\w+day)$/i.test(x)), 'cleaning tile: ' + r.tiles.find((x) => /^Cleaning/i.test(x)));
check(r.tiles.some((x) => /^Dinner Pasta alla Norma Mix the dough today$/i.test(x)), 'dinner tile');
check(r.tiles.some((x) => /^Bins Tomorrow GFT and Restafval out$/i.test(x)), 'bins tile');
check(r.tiles.some((x) => /^Yesterday 2 done$/i.test(x)), 'wins tile');
check(r.turn === 1 && r.projects === 3 && r.chips === 0 && /^[0-9]+ live$/.test(r.live), 'projects: your turn, building, up next, live as one count: ' + r.live);
check(/^Parked 3$/i.test(r.parked), 'parked card header: ' + r.parked);
// One line each: kind, the gist, then its tasks (needs you) or when it was read.
check(r.intake.length === 2 && /^letter Insurance letter.* 1 task$/i.test(r.intake[0]) && /^bill Energy bill/i.test(r.intake[1]), 'read for you: ' + r.intake);
check(r.projNext === 0, 'projects: names only, no descriptions');
// Plan de regreso stays off Morning, so its feed line is left out.
check(r.feed.length === 1 && /^Nick checked in \d\d:\d\d$/.test(r.feed[0]), 'lately: one line per thing, time on the right: ' + r.feed);
check(r.week === 4 && /^Tomorrow Lunch with a friend, Cafe 13:00$/.test(r.days[0]), 'coming up starts tomorrow: ' + r.days[0]);
check(r.days.some((x) => /Club: evening/.test(x)), 'a spaced dash becomes a colon');
check(r.days.some((x) => /Film at Filmhuis 19:00$/.test(x)), 'the place is dropped when the title says it');
check(/Arsenal v Fictional Rovers\s*Last: Lost 0 to 3 at Made Up Town/.test(r.arsenal), 'arsenal');
check(!r.overflow, 'no sideways scroll on the phone');

// No bins or birthday this week here, so the line under the clock is the evening sentence.
r = await shoot(answer({ dark: true, bins: { collections: [] }, birthdays: { birthdays: [] } }), phone, 'cards-phone-dark', null, at(0, '23:30'));
check(r.theme === 'light', 'the same daylight board after sunset');
check(/^Nothing more today\. Lunch with a friend tomorrow at 13:00\.$/.test(r.say), 'evening sentence: ' + r.say);
check(r.band === null, 'no week band on the phone');
r = await shoot(answer({ todos: { ...answer().todos, items: answer().todos.items.map((x, i) => (i === 1 ? { ...x, skill: 'herblore' } : x)) } }), laptop, 'cards-laptop');
check(!r.overflow, 'no sideways scroll on the laptop');
// The PC (the kit, 2026-12-06): Start with and Today on the left, Coming up on the right (today's next thing first), the facts in a row under both, the rest in the tray.
check(r.band === null && !r.readouts, 'focus: no week band and no read-outs on the PC');
check(r.next === '23:00 Quiz night in 10 h', 'focus: the next thing is Coming up\'s first row, with how long until it: ' + r.next);
check(r.rail === 5 && r.agendaShown === 0, 'focus: Coming up on the right from today, no agenda rows in Today: ' + r.rail);
check(r.facts.includes('bins') && r.facts.includes('countdown') && r.facts.includes('cleaning') && r.facts.includes('birthday'), 'focus: the facts as a row of cards, each with its kind: ' + r.facts);
check(r.bullets.length === r.tasks.length && r.bullets.includes('Herblore') && r.bullets.includes('dot'), 'focus: a skill bullet on a task with a skill, a dot on the rest: ' + r.bullets);
check(r.panels.length === 0, 'focus: the cards behind the tray are out of the page: ' + r.panels);
check(r.tray && r.tray.some((c) => /Your turn$/i.test(c)) && r.tray.some((c) => /^Read for you \d+$/.test(c)) && r.tray.some((c) => /^Arsenal/.test(c)), 'focus: the tray has Your turn, Read for you and Arsenal: ' + JSON.stringify(r.tray));
await shoot(answer({ dark: true }), laptop, 'cards-laptop-dark', null, at(0, '23:30'));
await shoot(answer(), { width: 820, height: 1180 }, 'cards-tablet');

// A chip opens its card above the tray; the chip again, Escape or a click outside closes it.
{
  const ctx = await browser.newContext({ viewport: laptop });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(NOON));
  await page.route('**/api/morning/**', (rt) => rt.fulfill({ json: answer(), headers: { 'Access-Control-Allow-Origin': '*' } }));
  await page.route('**/site.**espn.com/**', (rt) => rt.abort());
  await page.goto(BASE + '?c=' + CODE + '#more');
  await page.waitForFunction(() => /As of/.test(document.getElementById('asOf').textContent));
  await page.waitForTimeout(800);
  const st = () => page.evaluate(() => { const c = document.getElementById('intake'), t = document.getElementById('tray'); const r = c.getBoundingClientRect();
    return { open: document.getElementById('app').dataset.open || '', shown: r.height > 0, above: r.bottom <= t.getBoundingClientRect().top, fixed: getComputedStyle(c).position, exp: document.querySelector('#tray [data-panel="intake"]').getAttribute('aria-expanded'), focus: document.activeElement.dataset.panel || '' }; });
  await page.click('#tray [data-panel="intake"]');
  let p = await st();
  check(p.open === 'intake' && p.shown && p.above && p.fixed === 'fixed' && p.exp === 'true', 'tray: Read for you opens above the row: ' + JSON.stringify(p));
  await page.screenshot({ path: file('cards-laptop-panel') });
  await page.keyboard.press('Escape');
  p = await st();
  check(!p.open && p.exp === 'false' && p.focus === 'intake', 'tray: Escape closes it, the focus back on its chip: ' + JSON.stringify(p));
  await page.waitForTimeout(260); // the kit's 200 ms exit
  p = await st();
  check(!p.shown, 'tray: the panel is gone after its exit: ' + JSON.stringify(p));
  await page.click('#tray [data-panel="intake"]');
  await page.mouse.click(700, 150);
  await page.waitForTimeout(260);
  p = await st();
  check(!p.open && !p.shown, 'tray: a click outside closes it');
  await page.click('#tray [data-panel="intake"]');
  await page.click('#tray [data-panel="intake"]');
  p = await st();
  check(!p.open, 'tray: the chip again closes it');
  await ctx.close();
}
// Today: the next three to-dos, then "+N more" into the to-do app.
{
  const items = ['One', 'Two', 'Three', 'Four', 'Five', 'Six'].map((text) => ({ text }));
  let more = '';
  const m = await shoot(answer({ todos: { items, updated: null, yesterday: { count: 0, items: [] } } }), laptop, '', async (page) => {
    more = await page.evaluate(() => { const a = document.querySelector('#todayList .more-link'); return a ? a.textContent + ' ' + a.getAttribute('href') : ''; });
  });
  check(m.tasks.length === 3 && /^\+2 more \.\.\/todo\/\?c=/.test(more), 'three to-dos and +2 more: ' + m.tasks + ' / ' + more);
}
// Projects: Live is one count, no chips (the declutter, 2026-11-04). Lately leaves out what the page shows.
{
  const p = answer().projects;
  const d = await shoot(answer({
    projects: { ...p, projects: [...p.projects, { name: 'Kitchen', status: 'live', next: '' }] },
    events: { events: [
      { id: 'a', source: 'feeling', kind: 'checkin', text: 'Nick checked in', at: new Date(Date.now() - 6e5).toISOString() },
      { id: 'b', source: 'day', kind: 'dinner', text: 'Out for dinner Mon 26 Oct', at: new Date(Date.now() - 7e5).toISOString() },
      { id: 'c', source: 'pc', kind: 'job', text: 'Projects list refreshed', at: new Date(Date.now() - 8e5).toISOString() },
    ] },
  }), laptop, '');
  check(d.chips === 0 && /^[0-9]+ live$/.test(d.live), 'live projects are one count, no chips: ' + d.live);
  check(d.feed.length === 1 && /^Nick checked in/.test(d.feed[0]), 'lately leaves out dinner and the projects refresh: ' + d.feed);
}
// No hub and nothing kept: Retry on the cards, Offline by the clock, no empty week band.
{
  const ctx = await browser.newContext({ viewport: laptop });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.setFixedTime(new Date(NOON));
  await page.route('**/api/**', (r) => r.abort());
  await page.goto(BASE + '?c=' + CODE + '#more');
  await page.waitForFunction(() => /No connection/.test(document.getElementById('asOf').textContent));
  const o = await page.evaluate(() => ({
    retry: document.querySelectorAll('[data-retry]').length,
    stale: document.getElementById('stale').hidden ? '' : document.getElementById('stale').textContent,
    band: document.getElementById('weekBand').hidden,
    loading: /Loading/.test(document.getElementById('todayList').textContent),
  }));
  check(o.retry >= 2 && o.stale === 'Offline' && o.band && !o.loading, 'offline: ' + JSON.stringify(o));
  await page.screenshot({ path: file('cards-offline'), fullPage: true });
  await ctx.close();
}

// Empty and broken states.
r = await shoot(answer({ projects: null, intake: null, events: null, status: null, kitchen: null, bins: { collections: [] }, birthdays: { birthdays: [] }, fixed: { events: [], countdowns: [] }, todos: { items: [], updated: null, yesterday: { count: 0, items: [] } } }), phone, 'cards-empty');
check(r.projects === -1, 'projects hidden before the first push');
check(r.intake === -1, 'read-for-you hidden before the first letter');
check(r.feed === -1, 'lately hidden before the first event');
check(r.start === '', 'start hidden with no tasks');
check(r.today.includes('Nothing for today.'), 'empty today');
r = await shoot(answer({ events: null }), phone);
check(r.feed === -1, 'lately hidden without events (the status paragraph is no longer on Morning)');
r = await shoot(answer({ projects: { error: 'x' }, arsenal: { error: 'x' }, todos: { error: 'x' } }), phone);
check(r.projects === 0 && /can't load/.test(r.arsenal) && r.today.some((x) => /can't load/.test(x)), 'errors shown per card');

// Since you last looked: a to-do added while the page was away gets a tick; nothing else does.
{
  const ctx = await browser.newContext({ viewport: phone });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.setFixedTime(new Date(NOON));
  let data = answer();
  await page.route('**/api/morning/**', (r) => r.fulfill({ json: data, headers: { 'Access-Control-Allow-Origin': '*' } }));
  await page.goto(BASE + '?c=' + CODE + '#more');
  await page.waitForFunction(() => /As of/.test(document.getElementById('asOf').textContent));
  const firstOpen = await page.evaluate(() => document.querySelectorAll('.is-new').length);
  check(firstOpen === 0, 'the first ever open marks nothing');
  data = answer({ todos: { items: [{ text: 'Email the landlord about the heating' }, { text: 'Call the dentist' }, { text: 'Water the plants' }, { text: 'Book the train' }], updated: NOON, yesterday: { count: 0, items: [] } } });
  await page.reload();
  await page.waitForFunction(() => document.querySelectorAll('#todayList .task').length === 3);
  const marked = await page.evaluate(() => [...document.querySelectorAll('.is-new')].map((e) => e.innerText.trim()));
  check(marked.length === 1 && marked[0] === 'Water the plants', 'only the new to-do is marked: ' + marked);
  const firstAgain = await page.evaluate(() => document.documentElement.classList.contains('first'));
  check(!firstAgain, 'first light plays once a day');
  await ctx.close();
}

// The minute: the tick lands on the minute and only the changed digit rolls.
{
  const ctx = await browser.newContext({ viewport: laptop });
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  await page.clock.install({ time: new Date(at(0, '13:08').replace(':00+', ':50+')) });
  await page.route('**/api/morning/**', (r) => r.fulfill({ json: answer(), headers: { 'Access-Control-Allow-Origin': '*' } }));
  await page.goto(BASE + '?c=' + CODE + '#more');
  await page.clock.runFor(2000);
  const before = await page.evaluate(() => document.querySelector('[data-clock="here"]').textContent);
  await page.clock.runFor(8200);
  const rolling = await page.evaluate(() => document.querySelector('[data-clock="here"]').innerHTML);
  await page.clock.runFor(700);
  const after = await page.evaluate(() => document.querySelector('[data-clock="here"]').innerHTML);
  check(before === '13:08' && /r-old[^>]*>8<.*r-new">9</.test(rolling) && (rolling.match(/class="roll"/g) || []).length === 1 && after === '13:09',
    'minute roll: ' + before + ' / ' + rolling + ' / ' + after);
  await ctx.close();
}

// The energy dial (paul-hub src/energy.js, mocked like the real routes): the PC read-out, the taps,
// the pick in Start with, Not this one, Surprise me, every task turned down, a level set elsewhere,
// the phone's dial in Start with, and the first paint from the copy on this device.
{
  const tasks = [
    { id: 'task00000001', name: 'Return the lamp', section: 'today', due: null, time: null },
    { id: 'task00000002', name: 'Text a friend', section: 'soon', due: day(4), time: null },
    { id: 'task00000003', name: 'Sort the receipts', section: 'soon', due: null, time: '16:00' },
  ];
  const dm = (d) => `${+d.slice(8, 10)} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+d.slice(5, 7) - 1]}`;
  const world = (level = null) => {
    const w = { level, sets: [], picks: [], gets: 0, down: false };
    const state = () => ({ level: w.level, setAt: w.level ? new Date(NOON).toISOString() : null,
      until: w.level ? new Date(Date.parse(NOON) + 4 * 36e5).toISOString() : null, source: w.level ? 'morning' : null });
    const pick = (skip = [], mode = 'next', current = null) => {
      if (!w.level) return null;
      const left = tasks.filter((t) => !skip.includes(t.id));
      let task = left[0] || null;
      if (mode === 'surprise' && left.length > 1) task = left.filter((t) => t.id !== current).pop();
      return { task, count: tasks.length, left: left.length, position: tasks.length - left.length + 1 };
    };
    w.route = async (r) => {
      const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' };
      const q = r.request();
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: h });
      if (w.down) return r.abort();
      if (q.method() === 'GET') { w.gets++; return r.fulfill({ json: { ...state(), pick: /pick=1/.test(q.url()) ? pick() : undefined }, headers: h }); }
      const b = q.postDataJSON();
      await new Promise((ok) => setTimeout(ok, 150)); // a little network time, so a double tap lands while the first is out
      if (q.url().endsWith('/pick')) { w.picks.push(b); return r.fulfill({ json: { ...state(), pick: pick(b.skip, b.mode, b.current) }, headers: h }); }
      w.sets.push(b);
      w.level = b.level;
      return r.fulfill({ json: { ...state(), pick: pick() }, headers: h });
    };
    return w;
  };
  const openE = async (w, viewport) => {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, hasTouch: viewport.width < 700 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.clock.setFixedTime(new Date(NOON));
    await page.addInitScript((d) => { try { localStorage.setItem('morning.enteredOn', JSON.stringify(d)); } catch (e) {} }, day(0));
    await page.route('**/api/morning/**', (r) => r.fulfill({ json: answer(), headers: { 'Access-Control-Allow-Origin': '*' } }));
    await page.route('**/api/energy/**', w.route);
    await page.route('**/site.**espn.com/**', (r) => r.abort());
    await page.goto(BASE + '?c=' + CODE + ON + '#more');
    await page.waitForFunction(() => /As of/.test(document.getElementById('asOf').textContent));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    return { ctx, page };
  };
  const st = (page) => page.evaluate(() => {
    const vis = (el) => !!el && !el.closest('[hidden]') && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().height > 0;
    const t = (sel) => { const el = document.querySelector(sel); return vis(el) ? el.textContent.trim() : ''; };
    return {
      ro: [...document.querySelectorAll('#readouts .ro')].length,
      dial: [...document.querySelectorAll('#readouts .dial-btn, #startDial .dial-btn')].filter(vis).map((b) => b.textContent.trim() + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')),
      dialH: [...document.querySelectorAll('#startDial .dial-btn')].map((b) => Math.round(b.getBoundingClientRect().height)),
      phoneDial: [...document.querySelectorAll('#startDial .dial-btn')].filter(vis).map((b) => b.textContent.trim() + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')),
      phoneDialH: [...document.querySelectorAll('#startDial .dial-btn')].map((b) => Math.round(b.getBoundingClientRect().height)),
      start: t('#start .start-text'), meta: t('#start .start-meta'), note: t('#start .start-note'), go: t('#start .start-go'),
      acts: [...document.querySelectorAll('#startActs button')].filter(vis).map((b) => b.textContent.trim()),
      tasks: [...document.querySelectorAll('#todayList .task:not(.task-done)')].map((li) => li.innerText.trim()),
      overflow: document.documentElement.scrollWidth > innerWidth,
    };
  });
  const tap = async (page, sel, settle = 450) => { await page.click(sel); await page.waitForTimeout(settle); };

  // The PC: the dial is the fourth read-out; nothing set, Start with is as before.
  const w = world();
  const { ctx, page } = await openE(w, laptop);
  let s = await st(page);
  check(s.dial.join() === 'Wired,Normal,Drained' && s.dialH.every((h) => h >= 34), 'energy: the dial sits in Start with on the PC too (Focus layout), three buttons of 34 px or more for a mouse: ' + JSON.stringify(s));
  check(s.start === 'Email the landlord about the heating' && !s.note && s.go === 'Open ›' && !s.acts.length && !s.meta, 'energy: no level, Start with as before: ' + JSON.stringify(s));
  await page.screenshot({ path: file('energy-pc-unset'), clip: { x: 0, y: 0, width: 1440, height: 560 } });
  // Drained: one POST, the button pressed, the pick in Start with, Today keeps the first to-do.
  await tap(page, '#startDial [data-energy="drained"]');
  s = await st(page);
  check(w.sets.length === 1 && w.sets[0].level === 'drained' && w.sets[0].source === 'morning', 'energy: tapping Drained sends level drained: ' + JSON.stringify(w.sets));
  check(s.dial.join() === 'Wired,Normal,Drained*', 'energy: Drained is pressed: ' + s.dial);
  check(s.start === 'Return the lamp' && s.meta === 'Today' && s.note === 'Drained · 1 of 3 that fit' && !s.go && s.acts.join() === 'Start,Not this one,Surprise me',
    'energy: Start with shows the pick: ' + JSON.stringify(s));
  check(s.tasks[0] === 'Email the landlord about the heating' && s.tasks.length === 3, 'energy: Today lists the first to-do once the pick holds Start with: ' + s.tasks);
  await page.screenshot({ path: file('energy-pc'), fullPage: true });
  // Not this one: skip the one on screen, record it, show the next. A double tap sends once.
  await page.evaluate(() => { const b = document.querySelector('[data-pick="skip"]'); b.click(); b.click(); });
  await page.waitForTimeout(450);
  s = await st(page);
  check(w.picks.length === 1 && w.picks[0].mode === 'next' && w.picks[0].skipped === 'task00000001' && w.picks[0].current === 'task00000001' && w.picks[0].skip.join() === 'task00000001' && w.picks[0].source === 'morning',
    'energy: Not this one sends skipped, once for a double tap: ' + JSON.stringify(w.picks));
  check(s.start === 'Text a friend' && s.meta === 'Soon · ' + dm(day(4)) && s.note === 'Drained · 2 of 3 that fit', 'energy: the next pick: ' + JSON.stringify(s));
  // Surprise me: not a skip.
  await tap(page, '[data-pick="surprise"]');
  check(w.picks[1].mode === 'surprise' && w.picks[1].skip.join() === 'task00000001' && w.picks[1].current === 'task00000002' && !w.picks[1].skipped, 'energy: Surprise me is not a skip: ' + JSON.stringify(w.picks[1]));
  s = await st(page);
  check(s.start === 'Sort the receipts' && s.meta === 'Soon · 16:00' && s.note === 'Drained · 2 of 3 that fit' && s.acts.join() === 'Start,Not this one,Surprise me', 'energy: the surprise: ' + JSON.stringify(s));
  // Turn the rest down: every task that fits is gone, Start again clears the skips.
  await tap(page, '[data-pick="skip"]');
  s = await st(page);
  check(s.start === 'Text a friend' && s.acts.join() === 'Start,Not this one', 'energy: with one left, no Surprise me: ' + JSON.stringify(s));
  await tap(page, '[data-pick="skip"]');
  s = await st(page);
  check(w.picks[3].skip.join() === 'task00000001,task00000003,task00000002', 'energy: the skip list grows: ' + JSON.stringify(w.picks[3]));
  check(s.start === 'That was every task that fits drained.' && s.acts.join() === 'Start again' && !s.meta && s.note === 'Drained', 'energy: every task turned down: ' + JSON.stringify(s));
  await page.locator('#start').screenshot({ path: file('energy-pc-out') });
  await tap(page, '[data-pick="again"]');
  s = await st(page);
  check(w.picks[4].skip.length === 0 && !w.picks[4].skipped && s.start === 'Return the lamp', 'energy: Start again starts over: ' + JSON.stringify(w.picks[4]));
  // A level set in To-do shows on return to the page, and the skips start over.
  await tap(page, '[data-pick="skip"]');
  w.level = 'wired';
  const gets = w.gets;
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await page.waitForTimeout(450);
  s = await st(page);
  check(w.gets === gets + 1 && s.dial.join() === 'Wired*,Normal,Drained' && s.note === 'Wired · 1 of 3 that fit', 'energy: a level set elsewhere shows on return: ' + JSON.stringify(s));
  await tap(page, '[data-pick="skip"]');
  check(w.picks[w.picks.length - 1].skip.join() === 'task00000001', 'energy: a new level starts a new skip list: ' + JSON.stringify(w.picks[w.picks.length - 1]));
  // Tapping the level that is on clears it: Start with goes back to the first Today task.
  await tap(page, '#startDial [data-energy="wired"]');
  s = await st(page);
  check(w.sets[w.sets.length - 1].level === null && s.dial.join() === 'Wired,Normal,Drained' && s.start === 'Email the landlord about the heating' && !s.acts.length,
    'energy: tapping the level that is on clears it: ' + JSON.stringify(w.sets) + JSON.stringify(s));
  // The hub away: the copy on this device paints first, and the page carries on.
  await tap(page, '#startDial [data-energy="normal"]');
  w.down = true;
  await page.reload();
  await page.waitForFunction(() => /As of/.test(document.getElementById('asOf').textContent));
  await page.waitForTimeout(300);
  s = await st(page);
  check(s.dial.join() === 'Wired,Normal*,Drained' && s.start === 'Return the lamp' && s.tasks.length === 3, 'energy: the last answer paints after a reload with the hub away: ' + JSON.stringify(s));
  await ctx.close();

  // The phone: no header read-outs; the dial sits on top of Start with.
  const pw = world('drained');
  const p = await openE(pw, phone);
  s = await st(p.page);
  check(s.phoneDial.join() === 'Wired,Normal,Drained*' && s.phoneDialH.every((h) => h >= 44), 'energy phone: the dial in Start with: ' + JSON.stringify(s));
  check(s.start === 'Return the lamp' && s.acts.join() === 'Start,Not this one,Surprise me' && !s.overflow, 'energy phone: the pick and its buttons, no sideways scroll: ' + JSON.stringify(s));
  await p.page.screenshot({ path: file('energy-phone'), fullPage: true });
  await tap(p.page, '#startDial [data-energy="normal"]');
  check(pw.sets.length === 1 && pw.sets[0].level === 'normal', 'energy phone: the dial in Start with sends: ' + JSON.stringify(pw.sets));
  // Every task turned down on the phone.
  for (let i = 0; i < 3; i++) await tap(p.page, '[data-pick="skip"]');
  s = await st(p.page);
  check(s.start === 'That was every task that fits normal.' && s.acts.join() === 'Start again' && !s.overflow, 'energy phone: every task turned down: ' + JSON.stringify(s));
  await p.page.locator('#start').screenshot({ path: file('energy-phone-out') });
  await p.ctx.close();
}

// The Dread meter (paul-hub src/dread.js, mocked like the real routes): Start on the pick (a double tap
// sends once), the running strip with its question, rating and changing it, keyboard, Skip, Stop, a rate
// the hub refuses (409), a timer started in To-do or Day, the minute poll, the copy on this device with
// the hub away, the phone, and no task names in the console.
{
  const tasks = [
    { id: 'task00000001', name: 'Return the lamp', section: 'today', due: null, time: null },
    { id: 'task00000002', name: 'Text a friend', section: 'soon', due: null, time: null },
  ];
  const iso = (hhmm) => new Date(at(0, hhmm)).toISOString();
  const dworld = ({ level = 'drained', running = null } = {}) => {
    const w = { level, running, posts: [], gets: 0, stopped: null, down: false };
    const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' };
    w.energy = (r) => {
      if (r.request().method() === 'OPTIONS') return r.fulfill({ status: 204, headers: h });
      if (w.down) return r.abort();
      const on = !!w.level;
      return r.fulfill({ json: { level: w.level, setAt: on ? iso('12:00') : null, until: on ? iso('16:00') : null, source: on ? 'todo' : null,
        pick: on ? { task: tasks[0], count: 2, left: 2, position: 1 } : null }, headers: h });
    };
    w.dread = async (r) => {
      const q = r.request();
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: h });
      if (w.down) return r.abort();
      if (q.method() === 'GET') {
        w.gets++;
        const out = { running: w.running, stopped: w.stopped };
        w.stopped = null;
        return r.fulfill({ json: out, headers: h });
      }
      const path = new URL(q.url()).pathname.split('/').pop();
      const b = q.postDataJSON();
      w.posts.push({ path, body: b });
      await new Promise((ok) => setTimeout(ok, 150)); // network time, so a double tap lands while the first is out
      if (path === 'start') {
        const t = tasks.find((x) => x.id === b.task);
        if (!t) return r.fulfill({ status: 404, json: { error: 'no such open task' }, headers: h });
        w.running = { task: t.id, name: t.name, section: t.section, startedAt: new Date(NOON).toISOString(), dread: b.dread || null, level: w.level, source: b.source, mins: 0 };
        return r.fulfill({ json: { running: w.running }, headers: h });
      }
      if (path === 'rate') {
        if (!w.running || w.running.task !== b.task) return r.fulfill({ status: 409, json: { error: 'not running' }, headers: h });
        w.running = { ...w.running, dread: b.dread };
        return r.fulfill({ json: { running: w.running }, headers: h });
      }
      const was = w.running;
      w.running = null;
      return r.fulfill({ json: { running: null, stopped: was ? { task: was.task, name: was.name, mins: 3, dread: was.dread, done: false } : null }, headers: h });
    };
    return w;
  };
  const logs = [];
  const openD = async (w, viewport, clock = 'fixed') => {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, hasTouch: viewport.width < 700 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => logs.push(m.text()));
    if (clock === 'fixed') await page.clock.setFixedTime(new Date(NOON));
    else await page.clock.install({ time: new Date(NOON) });
    await page.addInitScript((d) => { try { localStorage.setItem('morning.enteredOn', JSON.stringify(d)); } catch (e) {} }, day(0));
    await page.route('**/api/morning/**', (r) => r.fulfill({ json: answer(), headers: { 'Access-Control-Allow-Origin': '*' } }));
    await page.route('**/api/energy/**', w.energy);
    await page.route('**/api/dread/**', w.dread);
    await page.route('**/site.**espn.com/**', (r) => r.abort());
    await page.goto(BASE + '?c=' + CODE + ON + '#more');
    if (clock !== 'fixed') await page.clock.runFor(1000);
    await page.waitForFunction(() => /As of/.test(document.getElementById('asOf').textContent));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    return { ctx, page };
  };
  const ds = (page) => page.evaluate(() => {
    const vis = (el) => !!el && !el.closest('[hidden]') && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().height > 0;
    const t = (sel) => { const el = document.querySelector(sel); return vis(el) ? el.textContent.trim() : ''; };
    const box = document.getElementById('start');
    const startBtn = document.querySelector('#startActs [data-dread="start"]');
    return {
      start: t('#start .start-text'), meta: t('#start .start-meta'), note: t('#start .start-note'),
      metaInk: getComputedStyle(document.querySelector('#start .start-meta')).color,
      running: box.classList.contains('is-running'), tilt: getComputedStyle(box).transform,
      acts: [...document.querySelectorAll('#startActs button')].filter(vis).map((b) => b.textContent.trim()),
      startFill: startBtn ? getComputedStyle(startBtn).backgroundColor : '',
      q: t('#startDread .dread-q'),
      group: (document.querySelector('#startDread [role="radiogroup"]') || { getAttribute: () => '' }).getAttribute('aria-labelledby'),
      chips: [...document.querySelectorAll('#startDread .dread-chip')].filter(vis).map((b) => b.textContent.trim() + (b.getAttribute('aria-checked') === 'true' ? '*' : '')),
      chipH: [...document.querySelectorAll('#startDread button')].filter(vis).map((b) => Math.round(b.getBoundingClientRect().height)),
      chipFont: (() => { const c = document.querySelector('#startDread .dread-chip'); return c ? getComputedStyle(c).fontFamily : ''; })(),
      quiet: [...document.querySelectorAll('#startDread .dread-quiet')].filter(vis).map((b) => b.textContent.trim()),
      label: document.getElementById('startLink').getAttribute('aria-label'),
      focus: document.activeElement ? (document.activeElement.dataset.rate || document.activeElement.dataset.dread || document.activeElement.id || document.activeElement.tagName) : '',
      tasks: [...document.querySelectorAll('#todayList .task:not(.task-done)')].map((li) => li.innerText.trim()),
      overflow: document.documentElement.scrollWidth > innerWidth,
    };
  });
  const tap = async (page, sel, settle = 450) => { await page.click(sel); await page.waitForTimeout(settle); };

  // The PC: the pick has Start, green, first.
  const w = dworld();
  const { ctx, page } = await openD(w, laptop);
  let s = await ds(page);
  check(s.start === 'Return the lamp' && s.acts.join() === 'Start,Not this one,Surprise me' && s.startFill === 'oklch(0.53 0.15 252)' && !s.running && !s.q && !s.chips.length,
    'dread: the pick has a steel Start (it needs Paul) before Not this one and Surprise me: ' + JSON.stringify(s));
  check(w.gets >= 1, 'dread: the timer is read on opening: ' + w.gets);
  await page.locator('#start').screenshot({ path: file('dread-pc-pick') });
  // Start: one POST, no dread; the strip holds the task, running, with the question.
  await page.evaluate(() => { const b = document.querySelector('[data-dread="start"]'); b.click(); b.click(); });
  await page.waitForTimeout(450);
  s = await ds(page);
  check(w.posts.length === 1 && w.posts[0].path === 'start' && JSON.stringify(w.posts[0].body) === JSON.stringify({ source: 'morning', task: 'task00000001' }),
    'dread: Start sends start once for a double tap, without a dread: ' + JSON.stringify(w.posts));
  check(s.running && s.start === 'Return the lamp' && s.meta === 'Running since 13:00' && s.metaInk === 'oklch(0.47 0.15 254)' && !s.note && !s.acts.length && s.tilt === 'none',
    'dread: the running strip, square, steel Running since, no pick buttons: ' + JSON.stringify(s));
  check(s.q === 'How much do you dread it?' && s.group === 'dreadQ' && s.chips.join() === '1,2,3,4,5' && s.quiet.join() === 'Skip,Stop' && /Geist/.test(s.chipFont),
    'dread: the question, five numbers in Geist, Skip and Stop: ' + JSON.stringify(s));
  check(s.chipH.every((x) => x >= 44) && s.focus === '1', 'dread: 44 px buttons, the focus on the 1: ' + JSON.stringify({ h: s.chipH, focus: s.focus }));
  check(s.label === 'Start with: Return the lamp, Running since 13:00. Opens the to-do app.' && s.tasks.length === 3, 'dread: the link says it runs, Today unchanged: ' + JSON.stringify(s));
  const row = await page.evaluate(() => [...document.querySelectorAll('#startDread .dread-chip, #startDread .dread-quiet')].map((b) => Math.round(b.getBoundingClientRect().top)));
  check(row.length === 7 && row.every((y) => y === row[0]), 'dread: on the PC the numbers, Skip and Stop share one line: ' + row);
  await page.locator('#start').screenshot({ path: file('dread-pc-running') });
  // Rate 4, then change it to 2: the chosen one is checked and keeps the focus.
  await tap(page, '#startDread [data-rate="4"]');
  s = await ds(page);
  check(w.posts[1].path === 'rate' && JSON.stringify(w.posts[1].body) === JSON.stringify({ source: 'morning', task: 'task00000001', dread: 4 }) && s.chips.join() === '1,2,3,4*,5' && s.focus === '4',
    'dread: 4 sends rate and shows checked: ' + JSON.stringify({ post: w.posts[1], chips: s.chips, focus: s.focus }));
  await page.locator('#start').screenshot({ path: file('dread-pc-rated') });
  // Keyboard: arrows walk the numbers, Enter picks.
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('ArrowLeft');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(450);
  s = await ds(page);
  check(w.posts[2].path === 'rate' && w.posts[2].body.dread === 2 && s.chips.join() === '1,2*,3,4,5' && s.focus === '2', 'dread: the rating changes by keyboard to 2: ' + JSON.stringify({ post: w.posts[2], chips: s.chips, focus: s.focus }));
  // Skip hides the question here only; Stop stays and takes the focus.
  await tap(page, '#startDread [data-dread="skip"]', 100);
  s = await ds(page);
  check(w.posts.length === 3 && !s.q && !s.chips.length && s.quiet.join() === 'Stop' && s.focus === 'stop' && s.running, 'dread: Skip hides the question, nothing sent: ' + JSON.stringify(s));
  await page.locator('#start').screenshot({ path: file('dread-pc-skipped') });
  // Stop: the body is only the source (never done); back to the pick, the focus on Start.
  await tap(page, '#startDread [data-dread="stop"]');
  s = await ds(page);
  check(w.posts[3].path === 'stop' && JSON.stringify(w.posts[3].body) === JSON.stringify({ source: 'morning' }), 'dread: Stop sends only the source: ' + JSON.stringify(w.posts[3]));
  check(!s.running && s.acts.join() === 'Start,Not this one,Surprise me' && s.meta === 'Today' && !s.q && s.focus === 'start', 'dread: back to the pick: ' + JSON.stringify(s));
  // A rating the hub refuses (the timer was stopped elsewhere): Morning asks again and shows the pick.
  await tap(page, '[data-dread="start"]');
  w.running = null;
  const gets = w.gets;
  await tap(page, '#startDread [data-rate="3"]', 600);
  s = await ds(page);
  check(w.posts.at(-1).path === 'rate' && w.gets === gets + 1 && !s.running && s.acts[0] === 'Start', 'dread: a 409 asks the hub again, back to the pick: ' + JSON.stringify({ gets: w.gets - gets, s }));
  // A timer started in Day shows on return to the page.
  w.running = { task: 'task00000002', name: 'Text a friend', section: 'soon', startedAt: iso('12:40'), dread: null, level: 'drained', source: 'day', mins: 20 };
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await page.waitForTimeout(450);
  s = await ds(page);
  check(s.running && s.start === 'Text a friend' && s.meta === 'Running since 12:40, started in Day' && s.chips.join() === '1,2,3,4,5', 'dread: a timer from Day shows on return: ' + JSON.stringify(s));
  // The hub away: the copy on this device paints first.
  w.down = true;
  await page.reload();
  await page.waitForFunction(() => /As of/.test(document.getElementById('asOf').textContent));
  await page.waitForTimeout(300);
  s = await ds(page);
  check(s.running && s.start === 'Text a friend' && s.meta === 'Running since 12:40, started in Day', 'dread: the last answer paints with the hub away: ' + JSON.stringify(s));
  await ctx.close();

  // A timer started in To-do, rated 5, with no level on: Start with holds it, Today leaves it out.
  {
    const tw = dworld({ level: null, running: { task: 'task00000009', name: 'Call the dentist', section: 'today', startedAt: iso('09:14'), dread: 5, level: null, source: 'todo', mins: 226 } });
    const t = await openD(tw, laptop);
    s = await ds(t.page);
    check(s.running && s.start === 'Call the dentist' && s.meta === 'Running since 09:14, started in To-do' && s.chips.join() === '1,2,3,4,5*' && s.quiet.join() === 'Skip,Stop' && !s.acts.length,
      'dread: a timer from To-do holds Start with, its 5 checked: ' + JSON.stringify(s));
    check(s.tasks.join('|') === 'Email the landlord about the heating|Book the train', 'dread: Today leaves the running task out: ' + s.tasks);
    await t.page.locator('#start').screenshot({ path: file('dread-pc-todo') });
    await t.page.screenshot({ path: file('dread-pc'), fullPage: true });
    // Stopped in To-do: the next read shows the first Today task again.
    tw.running = null;
    await t.page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await t.page.waitForTimeout(450);
    s = await ds(t.page);
    check(!s.running && s.start === 'Email the landlord about the heating' && !s.acts.length && !s.q, 'dread: no timer and no level, Start with as before: ' + JSON.stringify(s));
    await t.ctx.close();
  }
  // The minute poll: a start on the phone shows on the PC within a minute.
  {
    const mw = dworld();
    const m = await openD(mw, laptop, 'install');
    const before = mw.gets;
    mw.running = { task: 'task00000001', name: 'Return the lamp', section: 'today', startedAt: iso('12:59'), dread: 3, level: 'drained', source: 'todo', mins: 1 };
    await m.page.clock.runFor(61000);
    await m.page.waitForTimeout(300);
    s = await ds(m.page);
    check(mw.gets > before && s.running && s.meta === 'Running since 12:59, started in To-do' && s.chips.join() === '1,2,3*,4,5', 'dread: read again within a minute: ' + JSON.stringify({ gets: mw.gets - before, meta: s.meta }));
    await m.ctx.close();
  }
  // The phone: the five numbers fill the strip, Skip and Stop under them, nothing scrolls sideways.
  {
    const pw = dworld();
    const p = await openD(pw, phone);
    await tap(p.page, '[data-dread="start"]');
    await tap(p.page, '#startDread [data-rate="5"]');
    s = await ds(p.page);
    const geo = await p.page.evaluate(() => {
      const r = (el) => el.getBoundingClientRect();
      const chips = [...document.querySelectorAll('#startDread .dread-chip')].map(r);
      const row = r(document.querySelector('#startDread .dread-row'));
      return { first: Math.round(chips[0].left - row.left), last: Math.round(row.right - chips[4].right), stop: Math.round(row.right - r(document.querySelector('[data-dread="stop"]')).right),
        under: r(document.querySelector('[data-dread="skip"]')).top >= chips[0].bottom };
    });
    check(s.running && s.chips.join() === '1,2,3,4,5*' && s.chipH.every((x) => x >= 44) && !s.overflow, 'dread phone: running, 44 px, no sideways scroll: ' + JSON.stringify(s));
    check(geo.first === 0 && geo.last === 0 && geo.stop === 0 && geo.under, 'dread phone: the numbers span the strip, Skip and Stop under them, Stop on the right: ' + JSON.stringify(geo));
    await p.page.screenshot({ path: file('dread-phone'), fullPage: true });
    await p.page.locator('#start').screenshot({ path: file('dread-phone-running') });
    await tap(p.page, '#startDread [data-dread="stop"]');
    s = await ds(p.page);
    check(!s.running && s.acts.join() === 'Start,Not this one,Surprise me' && !s.overflow, 'dread phone: Stop goes back to the pick: ' + JSON.stringify(s));
    await p.page.locator('#start').screenshot({ path: file('dread-phone-pick') });
    await p.ctx.close();
  }
  check(!logs.some((l) => /Return the lamp|Text a friend|Call the dentist/.test(l)), 'dread: no task names in the console: ' + logs.length + ' lines');
}

// Waiting on (paul-hub src/waiting.js, mocked like the real routes): the Chases due tile, the card's
// rows, the empty and missing states, the add form (validation, the POST body, a refusal, no hub,
// a double tap), the phone's order, and that the card leaves the PC's week band where it was.
{
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const dm = (d) => `${+d.slice(8, 10)} ${MON[+d.slice(5, 7) - 1]}`;
  const item = (n, who, what, since, extra = {}) => ({ id: 'wait00000000000' + n, who, what, since, channel: 'email', chaseDays: 7, nextChase: day(1),
    forWhom: null, source: 'morning', state: 'open', chases: 0, chaseDue: false, chaseTask: null, resolvedAt: null, ...extra });
  const seed = () => [
    item(1, 'The ministry', 'the policy officer application', day(-14), { chases: 1, chaseDue: true, nextChase: day(0), source: 'apply' }),
    item(2, 'The agency', 'the application', day(-13), { chaseDue: true, nextChase: day(-1) }),
    item(3, 'The accountant', 'the tax overview', day(-3), { channel: 'phone', forWhom: 'Nick' }),
    item(4, 'The council', 'the parking permit', day(0), { channel: 'letter' }),
  ];
  const block = (items) => {
    const due = items.filter((i) => i.chaseDue);
    return { open: items.length, due: due.length, dueWho: due.slice(0, 3).map((i) => i.who), items: items.slice(0, 8) };
  };
  const wworld = (items = seed()) => {
    const w = { items, posts: [], gets: 0, mode: 'ok' };
    const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' };
    w.morning = (r) => { w.gets++; return r.fulfill({ json: answer({ waiting: block(w.items) }), headers: h }); };
    w.waiting = async (r) => {
      const q = r.request();
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: h });
      const b = q.postDataJSON();
      w.posts.push(b);
      await new Promise((ok) => setTimeout(ok, 150)); // network time, so a double tap lands while the first is out
      if (w.mode === 'down') return r.abort();
      if (w.mode === 'refuse') return r.fulfill({ status: 400, json: { error: 'channel: email, phone, letter or in-person' }, headers: h });
      const it = item('x', b.who, b.what, day(0), { channel: b.channel, chaseDays: b.chaseDays, nextChase: day(b.chaseDays), forWhom: b.forWhom || null });
      it.id = 'new0000000000' + String(w.posts.length).padStart(3, '0');
      w.items.push(it);
      return r.fulfill({ json: { item: it }, headers: h });
    };
    return w;
  };
  const openW = async (w, viewport) => {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, hasTouch: viewport.width < 700 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.clock.setFixedTime(new Date(NOON));
    await page.addInitScript((d) => { try { localStorage.setItem('morning.enteredOn', JSON.stringify(d)); } catch (e) {} }, day(0));
    await page.route('**/api/morning/**', w.morning);
    await page.route('**/api/waiting/**', w.waiting);
    await page.route('**/api/energy/**', (r) => r.abort());
    await page.route('**/site.**espn.com/**', (r) => r.abort());
    await page.goto(BASE + '?c=' + CODE + '#more');
    await page.waitForFunction(() => /As of/.test(document.getElementById('asOf').textContent));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    // The PC keeps Waiting on behind its tray chip (Focus layout, 2026-11-04): open it.
    if (viewport.width >= 1100 && (await page.$('#tray [data-panel="waiting"]'))) { await page.click('#tray [data-panel="waiting"]'); await page.waitForTimeout(250); }
    return { ctx, page };
  };
  const ws = (page) => page.evaluate(() => {
    const vis = (el) => !!el && !el.closest('[hidden]') && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().height > 0;
    const card = document.getElementById('waiting');
    const due = document.querySelector('#waitList .tmeta-near');
    return {
      card: vis(card),
      head: vis(card) ? card.querySelector('.card-head .num').innerText.replace(/\s+/g, ' ').trim() : '',
      add: vis(document.getElementById('waitAdd')),
      form: vis(document.getElementById('waitForm')),
      rows: [...document.querySelectorAll('#waitList .wait-row')].map((r) => r.innerText.replace(/\s+/g, ' ').trim()),
      more: vis(document.querySelector('#waitList .more-link')) ? document.querySelector('#waitList .more-link').textContent : '',
      dueInk: due ? getComputedStyle(due).color : '',
      err: vis(document.getElementById('wfErr')) ? document.getElementById('wfErr').textContent : '',
      vals: ['wfWho', 'wfWhat', 'wfFor'].map((id) => document.getElementById(id).value),
      invalid: ['wfWho', 'wfWhat'].filter((id) => document.getElementById(id).getAttribute('aria-invalid') === 'true'),
      focus: document.activeElement && document.activeElement.id,
      tiles: [...document.querySelectorAll('#todayList .tile, #facts .tile')].map((t) => t.innerText.replace(/\s+/g, ' ').trim()),
    // The PC (the kit, 2026-12-06): the facts as a row under both columns, Coming up's rows, the tray, the skill bullets.
    facts: [...document.querySelectorAll('#facts .tile')].map((t) => t.dataset.k),
    next: (() => { const c = document.querySelector('#days .cu'); return c ? c.innerText.replace(/\s+/g, ' ').trim() : null; })(),
    rail: document.querySelectorAll('#days .cu').length,
    tray: document.getElementById('tray').hidden ? null : [...document.querySelectorAll('#tray .tchip')].map((c) => c.innerText.replace(/\s+/g, ' ').trim()),
    bullets: [...document.querySelectorAll('#todayList .task .tskill')].map((b) => b.title || 'dot'),
    readouts: getComputedStyle(document.getElementById('readouts')).display !== 'none',
    panels: ['projects', 'waiting', 'intake', 'feed', 'arsenal', 'lift', 'hiscores'].filter((id) => { const e = document.getElementById(id); return !e.hidden && e.getBoundingClientRect().height > 0; }),
      band: Math.round(document.getElementById('weekBand').getBoundingClientRect().top),
      order: ['#start', '.card-today', '#waiting', '#projects'].map((s) => Math.round(document.querySelector(s).getBoundingClientRect().top)),
      overflow: document.documentElement.scrollWidth > innerWidth,
    };
  });

  // The tile, on both widths: the number and the names. Hidden with nothing due, and without the block.
  for (const vp of [laptop, phone]) {
    const t = await shoot(answer({ waiting: block(seed()) }), vp, '');
    check(t.tiles[0] === 'Chases due 2 The ministry, The agency', `waiting ${vp.width}: the Chases due tile comes first: ` + t.tiles);
  }
  const many = [...seed(), item(5, 'The bank', 'the card', day(-20), { chaseDue: true }), item(6, 'The school', 'the form', day(-19), { chaseDue: true })];
  const tm = await shoot(answer({ waiting: block(many) }), laptop, '');
  check(tm.tiles.some((x) => x === 'Chases due 4 The ministry, The agency, The bank +1'), 'waiting: three names and +1 for the fourth: ' + tm.tiles);
  const t0 = await shoot(answer({ waiting: block(seed().map((i) => ({ ...i, chaseDue: false }))) }), laptop, '');
  const tn = await shoot(answer({ waiting: null }), laptop, '');
  check(!t0.tiles.some((x) => /^Chases due/i.test(x)) && !tn.tiles.some((x) => /^Chases due/i.test(x)), 'waiting: no tile when nothing is due or the block is null');

  // The card on the PC.
  const w = wworld();
  const { ctx, page } = await openW(w, laptop);
  let s = await ws(page);
  check(s.card && s.head === 'Waiting on 4 open' && s.add && !s.form, 'waiting: the card, its header and Add: ' + JSON.stringify(s));
  // Three rows shown (the declutter, 2026-11-04), the rest as "+N more".
  check(s.rows.length === 3 && s.rows[0] === 'The ministry about the policy officer application Chase due' && s.rows[1] === 'The agency about the application Chase due'
    && s.rows[2] === `The accountant about the tax overview · for Nick since ${dm(day(-3))}` && s.more === '+1 more',
    'waiting: three rows, oldest first, Chase due or since, +1 more: ' + s.rows + ' ' + s.more);
  check(s.dueInk === 'rgb(138, 83, 0)', 'waiting: Chase due is amber ink: ' + s.dueInk);
  check((await page.$$('#waitList button')).length === 0, 'waiting: no buttons on the rows');
  await page.screenshot({ path: file('waiting-pc'), fullPage: true });
  await page.locator('#waiting').screenshot({ path: file('waiting-pc-card') });
  // The week band stays where it was without the card (col-a runs beside it, the full height).
  const plain = await shoot(answer({ waiting: null }), laptop, '', async (p) => { s.bandWithout = await p.evaluate(() => Math.round(document.getElementById('weekBand').getBoundingClientRect().top)); });
  check(s.band === s.bandWithout, `waiting: the card leaves the week band at ${s.bandWithout}px (with it: ${s.band}px)`);

  // Add: validation first, nothing sent.
  await page.click('#waitAdd');
  s = await ws(page);
  check(s.form && !s.add && s.focus === 'wfWho', 'waiting: Add opens the form, Who has focus: ' + JSON.stringify({ form: s.form, add: s.add, focus: s.focus }));
  check(await page.$$eval('#waitForm [data-wf="days"] [aria-pressed="true"]', (b) => b.map((x) => x.textContent).join()) === '7 days'
    && await page.$$eval('#waitForm [data-wf="channel"] [aria-pressed="true"]', (b) => b.map((x) => x.textContent).join()) === 'Email', 'waiting: Email and 7 days to start with');
  await page.click('#wfSend');
  s = await ws(page);
  check(s.err === 'Who and About are needed.' && s.invalid.join() === 'wfWho,wfWhat' && s.focus === 'wfWho' && w.posts.length === 0, 'waiting: both empty: ' + JSON.stringify({ err: s.err, invalid: s.invalid, focus: s.focus, posts: w.posts.length }));
  await page.fill('#wfWho', '  The landlord ');
  await page.click('#wfSend');
  s = await ws(page);
  check(s.err === 'About is needed.' && s.invalid.join() === 'wfWhat' && s.focus === 'wfWhat' && w.posts.length === 0, 'waiting: About empty: ' + JSON.stringify({ err: s.err, invalid: s.invalid }));
  await page.fill('#wfWhat', 'the heating repair');
  await page.click('#waitForm [data-v="phone"]');
  await page.click('#waitForm [data-v="14"]');
  await page.fill('#wfFor', 'Nick');
  check(!(await ws(page)).err, 'waiting: the error goes once Who and About are filled');
  await page.waitForTimeout(300); // the chips' colour change
  await page.locator('#waiting').screenshot({ path: file('waiting-pc-form') });
  // The hub refuses: its words show, nothing typed is lost.
  w.mode = 'refuse';
  await page.click('#wfSend');
  await page.waitForTimeout(400);
  s = await ws(page);
  check(s.err === 'Not added: channel: email, phone, letter or in-person' && s.vals.join('|') === '  The landlord |the heating repair|Nick' && s.form, 'waiting: a refusal shows the hub\'s words and keeps the draft: ' + JSON.stringify({ err: s.err, vals: s.vals }));
  // No hub: the same.
  w.mode = 'down';
  await page.click('#wfSend');
  await page.waitForTimeout(400);
  s = await ws(page);
  check(/^Can’t reach the hub/.test(s.err) && s.vals[1] === 'the heating repair' && s.form, 'waiting: no hub keeps the draft: ' + s.err);
  // A double tap sends once; the body is what was picked; the item goes in, then Morning asks again.
  w.mode = 'ok';
  w.posts.length = 0;
  const gets = w.gets;
  await page.evaluate(() => { const b = document.getElementById('wfSend'); b.click(); b.click(); document.getElementById('waitForm').requestSubmit(); });
  await page.waitForTimeout(600);
  s = await ws(page);
  check(w.posts.length === 1, 'waiting: a double tap sends once: ' + w.posts.length);
  check(JSON.stringify(w.posts[0]) === JSON.stringify({ who: 'The landlord', what: 'the heating repair', channel: 'phone', chaseDays: 14, source: 'morning', forWhom: 'Nick' }), 'waiting: the POST body: ' + JSON.stringify(w.posts[0]));
  check(!s.form && s.add && s.focus === 'waitAdd' && s.head === 'Waiting on 5 open' && s.more === '+2 more' && s.rows.length === 3, 'waiting: the new item counts, the form closes: ' + JSON.stringify(s.rows) + s.head);
  check(w.gets === gets + 1, 'waiting: Morning is asked again after an add: ' + (w.gets - gets));
  check(s.vals.join('|') === '||', 'waiting: the form is empty after an add');
  // A second add with nothing picked: Email, 7 days, no forWhom; a sixth item makes "+3 more".
  await page.click('#waitAdd');
  await page.fill('#wfWho', 'The dentist');
  await page.fill('#wfWhat', 'the new appointment');
  await page.press('#wfWhat', 'Enter');
  await page.waitForTimeout(600);
  s = await ws(page);
  check(JSON.stringify(w.posts[1]) === JSON.stringify({ who: 'The dentist', what: 'the new appointment', channel: 'email', chaseDays: 7, source: 'morning' }), 'waiting: the defaults go out with Enter: ' + JSON.stringify(w.posts[1]));
  check(s.rows.length === 3 && s.more === '+3 more' && s.head === 'Waiting on 6 open', 'waiting: three rows and +3 more: ' + s.more + ' ' + s.head);
  // Escape closes the form and keeps a draft.
  await page.click('#waitAdd');
  await page.fill('#wfWho', 'Half typed');
  await page.press('#wfWho', 'Escape');
  await page.click('#waitAdd');
  s = await ws(page);
  check(s.form && s.vals[0] === 'Half typed', 'waiting: Escape closes, the draft stays: ' + s.vals);
  await ctx.close();

  // Empty: only the header and Add. No block: no card.
  {
    const e = await openW(wworld([]), laptop);
    s = await ws(e.page);
    check(s.card && s.head === 'Waiting on' && s.add && !s.rows.length && !s.more && !(await e.page.$$('#waitList *')).length, 'waiting empty: only the header and Add: ' + JSON.stringify(s));
    await e.page.locator('#waiting').screenshot({ path: file('waiting-pc-empty') });
    await e.ctx.close();
    const n = await shoot(answer({ waiting: null }), laptop, '', async (p) => { s.nullCard = await p.evaluate(() => document.getElementById('waiting').hidden); });
    check(s.nullCard === true, 'waiting: no card without the block');
  }

  // The phone (the kit, 2026-12-06): the tray's order after Today, so after Projects; the form fits, nothing scrolls sideways.
  {
    const pw = wworld();
    const p = await openW(pw, phone);
    s = await ws(p.page);
    check(s.order[0] < s.order[1] && s.order[1] < s.order[3] && s.order[3] < s.order[2], 'waiting phone: after Today and Projects (the tray\'s order): ' + s.order);
    check(!s.overflow, 'waiting phone: no sideways scroll');
    await p.page.screenshot({ path: file('waiting-phone'), fullPage: true });
    await p.page.click('#waitAdd');
    await p.page.click('#wfSend');
    s = await ws(p.page);
    const sizes = await p.page.$$eval('#waitForm .wf-in, #waitForm button', (els) => els.map((x) => Math.round(x.getBoundingClientRect().height)));
    check(s.form && s.err === 'Who and About are needed.' && !s.overflow && sizes.every((h) => h >= 44), 'waiting phone: the form, its error, 44 px controls: ' + sizes);
    check(await p.page.$eval('#wfWho', (x) => parseFloat(getComputedStyle(x).fontSize) >= 16), 'waiting phone: inputs at 16 px or more (no zoom on iOS)');
    await p.page.locator('#waiting').screenshot({ path: file('waiting-phone-form') });
    await p.ctx.close();
  }
}

// Email in (paul-hub src/mail.js, mocked like the real routes): read-later mails sit above the
// letters with the event-blue tick, the meta line, the excerpt on tap, Done and Drop (the POST body,
// the row off at once, back with a toast when the POST fails, a 404 keeps it off), the count line,
// the "mails to sort in Day" line, nothing new without the block, and the phone's order.
{
  const NOON_MS = Date.parse(NOON);
  const hmIn = (t) => new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Amsterdam', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(t);
  const ymdIn = (t) => new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Amsterdam' }).format(t);
  const shortIn = (t) => {
    const d = ymdIn(t);
    const wd = new Date(d + 'T12:00:00Z').getUTCDay();
    return `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][wd]} ${+d.slice(8, 10)} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][+d.slice(5, 7) - 1]}`;
  };
  const t1 = NOON_MS - 200 * 60000, t2 = NOON_MS - 864e5, t3 = NOON_MS - 3 * 864e5, t4 = NOON_MS - 9 * 864e5;
  const EX1 = 'The defence budget doubles by 2030, and most of it goes to people, not kit. Three things that means for jobs in The Hague this winter, and where the openings will be first.';
  const mails = () => [
    { id: 'mail0000000000a1', subject: 'Why the defence budget doubles by 2030 and what it means for the jobs in The Hague', sender: 'A newsletter', sentAt: 'Wed, 21 Oct 2026 18:02', excerpt: EX1, at: new Date(t1).toISOString() },
    { id: 'mail0000000000b2', subject: 'New routine ideas for legs day', sender: 'Nick', sentAt: new Date(t2 - 3600000).toISOString(), excerpt: 'Try split squats before the leg press.', at: new Date(t2).toISOString() },
    { id: 'mail0000000000c3', subject: 'Your parcel is on its way', sender: null, sentAt: 'Mon 19 Oct', excerpt: 'Track it in the app.', at: new Date(t3).toISOString() },
    { id: 'mail0000000000d4', subject: 'An older one from last week', sender: 'The bank', sentAt: null, excerpt: '', at: new Date(t4).toISOString() },
  ];
  const mworld = (later = mails(), triage = 2) => {
    const w = { mail: { later, triage }, posts: [], mode: 'ok' };
    const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' };
    w.morning = (r) => r.fulfill({ json: answer({ mail: w.mail }), headers: h });
    w.post = async (r) => {
      const q = r.request();
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: h });
      w.posts.push({ path: new URL(q.url()).pathname, body: q.postDataJSON() });
      await new Promise((done) => setTimeout(done, 400)); // network time, so the row is seen off while the POST is out
      if (w.mode === 'fail') return r.fulfill({ status: 500, json: { error: 'boom' }, headers: h });
      if (w.mode === 'gone') return r.fulfill({ status: 404, json: { error: 'not a read-later line' }, headers: h });
      return r.fulfill({ json: { ok: true }, headers: h });
    };
    return w;
  };
  const openM = async (w, viewport) => {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, hasTouch: viewport.width < 700 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.clock.setFixedTime(new Date(NOON));
    await page.addInitScript((d) => { try { localStorage.setItem('morning.enteredOn', JSON.stringify(d)); } catch (e) {} }, day(0));
    await page.route('**/api/morning/**', w.morning);
    await page.route('**/api/mail/**', w.post);
    await page.route('**/api/energy/**', (r) => r.abort());
    await page.route('**/api/waiting/**', (r) => r.abort());
    await page.route('**/site.**espn.com/**', (r) => r.abort());
    await page.goto(BASE + '?c=' + CODE + '#more');
    await page.waitForFunction(() => /As of/.test(document.getElementById('asOf').textContent));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(300);
    return { ctx, page };
  };
  const ms = (page) => page.evaluate(() => {
    const card = document.getElementById('intake');
    const rows = [...document.querySelectorAll('#mailList .mail-row')];
    const letters = [...document.querySelectorAll('#intakeList .read-row')];
    const toastEl = document.getElementById('mailToast');
    const sort = document.getElementById('mailSort');
    const first = rows[0] && rows[0].querySelector('.mail-subj');
    return {
      card: !card.hidden,
      note: document.getElementById('intakeNote').textContent,
      kinds: rows.map((r) => r.querySelector('.read-kind').textContent),
      metas: rows.map((r) => (r.querySelector('.mail-meta') || {}).textContent || ''),
      ids: rows.map((r) => r.querySelector('[data-mail="done"]').dataset.id),
      btns: rows.map((r) => [...r.querySelectorAll('.mail-btns button')].map((b) => b.textContent).join()),
      edge: rows.length ? getComputedStyle(rows[0], '::before').backgroundColor : '',
      oneLine: first ? first.scrollWidth > first.clientWidth && Math.round(first.getBoundingClientRect().height) < 30 : null,
      excerpt: [...document.querySelectorAll('#mailList .mail-excerpt')].map((e) => e.textContent),
      expanded: first ? first.getAttribute('aria-expanded') : null,
      lastMailBottom: rows.length ? Math.round(rows[rows.length - 1].getBoundingClientRect().bottom) : null,
      firstLetterTop: letters.length ? Math.round(letters[0].getBoundingClientRect().top) : null,
      letters: letters.map((d) => d.innerText.replace(/\s+/g, ' ').trim()),
      empty: !!document.querySelector('#intakeList .empty'),
      toast: toastEl.hidden ? '' : toastEl.textContent,
      sort: sort.hidden ? '' : sort.textContent,
      sortBelow: sort.hidden ? null : sort.getBoundingClientRect().top >= Math.max(...[...card.querySelectorAll('.read-row')].map((r) => r.getBoundingClientRect().bottom)),
      mailListHidden: document.getElementById('mailList').hidden,
      overflow: document.documentElement.scrollWidth > innerWidth,
      btnH: [...document.querySelectorAll('#mailList .mail-btns button')].map((b) => Math.round(b.getBoundingClientRect().height)),
      order: ['#parked', '#intake', '#feed'].map((q) => getComputedStyle(document.querySelector(q)).order),
    };
  });

  // The PC: rows, meta lines, the tick, above the letters, the count, the sort line.
  const w = mworld();
  const { ctx, page } = await openM(w, desk);
  let s = await ms(page);
  check(s.card && s.kinds.join() === 'Mail,Mail,Mail,Mail', 'mail: four rows labelled Mail: ' + s.kinds);
  check(s.ids.join() === 'mail0000000000a1,mail0000000000b2,mail0000000000c3,mail0000000000d4', 'mail: newest first as sent: ' + s.ids);
  check(s.metas[0] === `From A newsletter · forwarded ${hmIn(t1)}` && s.metas[1] === 'From Nick · forwarded yesterday'
    && s.metas[2] === `Forwarded ${shortIn(t3)}` && s.metas[3] === `From The bank · forwarded ${shortIn(t4)}`, 'mail: meta lines: ' + JSON.stringify(s.metas));
  check(s.btns.every((b) => b === 'Done,Drop'), 'mail: Done and Drop on each row: ' + s.btns);
  check(s.edge === 'rgb(201, 206, 213)', 'mail: a grey holder tick (colour is kept for meaning, the kit): ' + s.edge);
  check(s.oneLine === true, 'mail: a long subject stays on one line with an ellipsis');
  check(s.lastMailBottom <= s.firstLetterTop && s.letters.length === 2 && /^letter Insurance letter/i.test(s.letters[0]), 'mail: rows above the letters: ' + s.lastMailBottom + ' / ' + s.firstLetterTop);
  check(s.note === '5 this week', 'mail: the count line adds the 3 mails from the last 7 days to the 2 letters: ' + s.note);
  check(s.sort === '2 mails to sort in Day' && s.sortBelow, 'mail: the sort line at the bottom: ' + s.sort);
  check(s.excerpt.length === 0 && s.expanded === 'false', 'mail: excerpts closed to start with');
  await page.screenshot({ path: file('mail-pc'), fullPage: true });
  await page.locator('#intake').screenshot({ path: file('mail-pc-card') });

  // The excerpt: a tap on the subject opens it, a second tap closes it.
  await page.click('#mailList .mail-row:first-child .mail-subj');
  s = await ms(page);
  check(s.excerpt.length === 1 && s.excerpt[0] === EX1 && s.expanded === 'true', 'mail: the subject opens its excerpt: ' + s.excerpt);
  await page.locator('#intake').screenshot({ path: file('mail-pc-open') });
  await page.click('#mailList .mail-row:first-child .mail-subj');
  s = await ms(page);
  check(s.excerpt.length === 0 && s.expanded === 'false', 'mail: a second tap closes it');
  check((await page.$$('#mailList .mail-row:nth-child(4) button.mail-subj')).length === 0, 'mail: no excerpt, no toggle');

  // Done: off at once, the POST body, still off after.
  await page.click('#mailList [data-mail="done"][data-id="mail0000000000a1"]');
  s = await ms(page);
  check(s.ids.join() === 'mail0000000000b2,mail0000000000c3,mail0000000000d4', 'mail done: the row goes at once: ' + s.ids);
  await page.waitForTimeout(700);
  s = await ms(page);
  check(w.posts.length === 1 && w.posts[0].path === `/api/mail/${CODE}/mail0000000000a1` && JSON.stringify(w.posts[0].body) === '{"action":"done"}', 'mail done: the POST: ' + JSON.stringify(w.posts));
  check(s.ids.length === 3 && !s.toast && s.note === '4 this week', 'mail done: stays off, the count follows: ' + s.ids + ' ' + s.note);

  // Drop.
  await page.click('#mailList [data-mail="drop"][data-id="mail0000000000b2"]');
  await page.waitForTimeout(700);
  s = await ms(page);
  check(w.posts.length === 2 && w.posts[1].path === `/api/mail/${CODE}/mail0000000000b2` && JSON.stringify(w.posts[1].body) === '{"action":"drop"}', 'mail drop: the POST: ' + JSON.stringify(w.posts[1]));
  check(s.ids.join() === 'mail0000000000c3,mail0000000000d4', 'mail drop: the row is gone: ' + s.ids);

  // The POST fails: off at once, back with the toast.
  w.mode = 'fail';
  await page.click('#mailList [data-mail="done"][data-id="mail0000000000c3"]');
  s = await ms(page);
  check(s.ids.join() === 'mail0000000000d4', 'mail fail: off at once while the POST is out: ' + s.ids);
  await page.waitForTimeout(700);
  s = await ms(page);
  check(s.ids.join() === 'mail0000000000c3,mail0000000000d4' && s.toast === 'Couldn’t save that. Try again.', 'mail fail: the row comes back with a toast: ' + s.ids + ' / ' + s.toast);
  await page.locator('#intake').screenshot({ path: file('mail-pc-fail') });

  // A 404 (closed somewhere else): it stays off, no toast.
  w.mode = 'gone';
  await page.evaluate(() => { document.getElementById('mailToast').hidden = true; });
  await page.click('#mailList [data-mail="drop"][data-id="mail0000000000d4"]');
  await page.waitForTimeout(700);
  s = await ms(page);
  check(s.ids.join() === 'mail0000000000c3' && !s.toast, 'mail 404: stays off, no toast: ' + s.ids + ' / ' + s.toast);
  await ctx.close();

  // Nothing new without the block, or with an empty one; one mail to sort reads singular.
  const base = await shoot(answer(), desk, '');
  for (const [mail, what] of [[null, 'null'], [{ later: [], triage: 0 }, 'empty']]) {
    const a = await shoot(answer({ mail }), desk, '', async (p) => { s = await ms(p); });
    check(s.card && s.kinds.length === 0 && s.mailListHidden && !s.sort && !s.toast && s.note === '2 this week'
      && JSON.stringify(a.intake) === JSON.stringify(base.intake), `mail ${what}: the card as before: ` + JSON.stringify({ kinds: s.kinds, sort: s.sort, note: s.note, intake: a.intake }));
  }
  await shoot(answer({ mail: { later: [], triage: 1 } }), desk, '', async (p) => { s = await ms(p); });
  check(s.kinds.length === 0 && s.sort === '1 mail to sort in Day', 'mail: one to sort, singular, no rows: ' + s.sort);
  await shoot(answer({ intake: null, mail: { later: mails().slice(0, 1), triage: 0 } }), desk, '', async (p) => { s = await ms(p); });
  check(s.card && s.kinds.length === 1 && !s.empty && s.letters.length === 0 && s.note === '1 this week', 'mail: shows the card before the first letter, no empty line: ' + JSON.stringify({ card: s.card, kinds: s.kinds, empty: s.empty, note: s.note }));
  await shoot(answer({ intake: null, mail: null }), desk, '', async (p) => { s = await ms(p); });
  check(!s.card, 'mail: no letters and no mail, no card');

  // The phone: the card keeps its order, buttons get their own line at 44 px, nothing scrolls sideways.
  {
    const p = await openM(mworld(), phone);
    s = await ms(p.page);
    check(s.order.join() === '12,8,11', 'mail phone: Read for you in the tray\'s order (after Waiting on, before Lately and Parked): ' + s.order);
    check(!s.overflow && s.btnH.length === 8 && s.btnH.every((h) => h >= 44), 'mail phone: no sideways scroll, 44 px buttons: ' + s.btnH);
    await p.page.screenshot({ path: file('mail-phone'), fullPage: true });
    await p.page.click('#mailList .mail-row:first-child .mail-subj');
    await p.page.locator('#intake').screenshot({ path: file('mail-phone-card') });
    s = await ms(p.page);
    check(s.excerpt[0] === EX1 && !s.overflow, 'mail phone: the excerpt opens and wraps');
    await p.ctx.close();
  }
}

// Time to decide (Archive, paul-hub src/archive.js, mocked like the real routes): the card at due (the
// first only, "Passed on N times", the strip, the four buttons), hidden with nothing due, Later posts and
// moves on, Archive with a note posts and moves to the next, Hand it off posts handoff: true with
// sourceItem (name chips, How, Chase after 7), Do it now starts the Dread meter, Escape, the ledger with
// Restore, the phone, and no task names or notes in the console.
{
  const iso = (hhmm) => new Date(at(0, hhmm)).toISOString();
  const aworld = (due) => {
    const w = { due: structuredClone(due), later: new Set(), posts: [], waitPosts: [], gets: 0, listGets: 0, running: null,
      ledger: [
        { task: 'arch00000001', name: 'Learn the ukulele', added: Date.parse(at(-40, '10:00')), archived: iso('09:00'), skips: 9, note: 'Not this year.' },
        { task: 'arch00000002', name: 'Sort the attic', added: null, archived: new Date(Date.parse(NOON) - 3 * 864e5).toISOString(), skips: 6, note: '' },
      ] };
    const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' };
    w.archive = async (r) => {
      const q = r.request();
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: h });
      const path = new URL(q.url()).pathname.split('/').slice(3); // [code, sub?]
      if (q.method() === 'GET' && path.length === 1) {
        w.gets++;
        return r.fulfill({ json: { due: w.due.filter((x) => !w.later.has(x.task)), archived: w.ledger.length, limit: 5 }, headers: h });
      }
      if (q.method() === 'GET') { w.listGets++; return r.fulfill({ json: { items: structuredClone(w.ledger) }, headers: h }); }
      const b = q.postDataJSON();
      w.posts.push({ path: path[1], body: b });
      await new Promise((ok) => setTimeout(ok, 150)); // network time, so a double tap lands while the first is out
      if (path[1] === 'later') { w.later.add(b.task); return r.fulfill({ json: { ok: true }, headers: h }); }
      if (path[1] === 'archive') {
        const x = w.due.find((t) => t.task === b.task);
        if (!x) return r.fulfill({ status: 404, json: { error: 'no such open task' }, headers: h });
        w.due = w.due.filter((t) => t !== x);
        w.ledger.unshift({ task: x.task, name: x.name, added: null, archived: iso('13:00'), skips: x.skips, note: b.note || '' });
        return r.fulfill({ json: { ok: true, task: x.task, skips: x.skips }, headers: h });
      }
      if (path[1] === 'restore') {
        if (!w.ledger.some((x) => x.task === b.task)) return r.fulfill({ status: 404, json: { error: 'not archived' }, headers: h });
        w.ledger = w.ledger.filter((x) => x.task !== b.task);
        return r.fulfill({ json: { ok: true, task: b.task, section: 'soon' }, headers: h });
      }
      return r.fulfill({ status: 404, json: { error: 'not found' }, headers: h });
    };
    w.waiting = async (r) => {
      const q = r.request();
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: h });
      if (q.method() === 'GET') return r.fulfill({ json: { items: [], open: 0, due: 0, names: ['The landlord', 'Alex'] }, headers: h });
      const b = q.postDataJSON();
      w.waitPosts.push(b);
      await new Promise((ok) => setTimeout(ok, 150));
      return r.fulfill({ json: { item: { id: 'wait00000000009', who: b.who, what: b.what, since: day(0), channel: b.channel, chaseDays: b.chaseDays, nextChase: day(b.chaseDays),
        forWhom: null, source: 'morning', state: 'open', chases: 0, chaseDue: false } }, headers: h });
    };
    w.energy = (r) => (r.request().method() === 'OPTIONS' ? r.fulfill({ status: 204, headers: h })
      : r.fulfill({ json: { level: null, setAt: null, until: null, source: null, pick: null }, headers: h }));
    w.dread = async (r) => {
      const q = r.request();
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: h });
      if (q.method() === 'GET') return r.fulfill({ json: { running: w.running }, headers: h });
      const b = q.postDataJSON();
      w.posts.push({ path: 'dread/' + new URL(q.url()).pathname.split('/').pop(), body: b });
      const x = w.due.find((t) => t.task === b.task);
      w.running = { task: b.task, name: x ? x.name : 'A task', section: x ? x.section : 'soon', startedAt: new Date(NOON).toISOString(), dread: null, level: null, source: 'morning', mins: 0 };
      return r.fulfill({ json: { running: w.running }, headers: h });
    };
    return w;
  };
  const DUE = [
    { task: 'task00000021', name: 'Call the bank about the old account', section: 'soon', skips: 7 },
    { task: 'task00000022', name: 'Fix the bike light', section: 'today', skips: 5 },
    { task: 'task00000023', name: 'Write to the council', section: 'soon', skips: 5 },
  ];
  const NAMES = /Call the bank|Fix the bike light|Write to the council|Learn the ukulele|Sort the attic|Not this year|Battery is fine/;
  const logs = [];
  const openA = async (w, viewport, data = answer()) => {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, hasTouch: viewport.width < 700 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => logs.push(m.text()));
    await page.clock.setFixedTime(new Date(NOON));
    await page.addInitScript((d) => { try { localStorage.setItem('morning.enteredOn', JSON.stringify(d)); } catch (e) {} }, day(0));
    await page.route('**/api/morning/**', (r) => r.fulfill({ json: data, headers: { 'Access-Control-Allow-Origin': '*' } }));
    await page.route('**/api/energy/**', w.energy);
    await page.route('**/api/dread/**', w.dread);
    await page.route('**/api/archive/**', w.archive);
    await page.route('**/api/waiting/**', w.waiting);
    await page.route('**/site.**espn.com/**', (r) => r.abort());
    await page.goto(BASE + '?c=' + CODE + ON + '#more');
    await page.waitForFunction(() => /As of/.test(document.getElementById('asOf').textContent));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(400);
    return { ctx, page };
  };
  const as = (page) => page.evaluate(() => {
    const vis = (el) => !!el && !el.closest('[hidden]') && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().height > 0;
    const t = (sel) => { const el = document.querySelector(sel); return vis(el) ? el.textContent.trim() : ''; };
    const now = document.querySelector('#decideActs [data-decide="now"]');
    return {
      shown: vis(document.getElementById('decide')), head: t('#decideH'), passed: t('#decidePassed'),
      name: t('#decide .decide-name'), meta: t('#decide .decide-meta'),
      acts: [...document.querySelectorAll('#decideActs button')].filter(vis).map((b) => b.textContent.trim()),
      actH: [...document.querySelectorAll('#decide button')].filter(vis).map((b) => Math.round(b.getBoundingClientRect().height)),
      nowFill: now ? getComputedStyle(now).backgroundColor : '',
      laterRight: (() => { const a = document.querySelector('#decideActs'), l = document.querySelector('#decideActs [data-decide="later"]'); return vis(l) ? Math.round(a.getBoundingClientRect().right - l.getBoundingClientRect().right) : -1; })(),
      arch: vis(document.getElementById('decideArch')), hand: vis(document.getElementById('decideHand')),
      archLabel: t('#decideArch .wf-k'), archBtns: [...document.querySelectorAll('#decideArch button')].filter(vis).map((b) => b.textContent.trim()),
      noteMax: document.getElementById('daNote').maxLength, notePh: document.getElementById('daNote').placeholder,
      chips: [...document.querySelectorAll('#dhNames button')].filter(vis).map((b) => b.textContent.trim() + (b.getAttribute('aria-pressed') === 'true' ? '*' : '')),
      how: [...document.querySelectorAll('#decideHand [data-dh="channel"] button[aria-pressed="true"]')].map((b) => b.textContent.trim()).join(),
      days: [...document.querySelectorAll('#decideHand [data-dh="days"] button[aria-pressed="true"]')].map((b) => b.textContent.trim()).join(),
      handBtns: [...document.querySelectorAll('#decideHand button[type="submit"], #decideHand [data-decide="back"]')].filter(vis).map((b) => b.textContent.trim()),
      toast: t('#decideToast span'), err: t('#decideErr') || t('#dhErr'),
      link: t('#archLink'), todayLink: t('#todayList [data-ledger]'),
      start: t('#start .start-text'), startMeta: t('#start .start-meta'),
      focus: document.activeElement ? (document.activeElement.dataset.decide || document.activeElement.id || document.activeElement.textContent.trim()) : '',
      overflow: document.documentElement.scrollWidth > innerWidth,
    };
  });
  const tap = async (page, sel, settle = 450) => { await page.click(sel); await page.waitForTimeout(settle); };

  // The PC: the first due task, its count, the strip, the buttons; the poll reads it on opening.
  const w = aworld(DUE);
  const { ctx, page } = await openA(w, desk);
  let s = await as(page);
  check(s.shown && s.head === 'Time to decide' && s.passed === 'Passed on 7 times' && s.name === 'Call the bank about the old account' && s.meta === 'Soon',
    'decide: the first due task, Passed on 7 times, Soon: ' + JSON.stringify(s));
  check(s.acts.join() === 'Do it now,Hand it off,Archive,Later' && s.nowFill === 'oklch(0.53 0.15 252)' && s.laterRight === 0,
    'decide: Do it now steel first, Later quiet on the right: ' + JSON.stringify({ acts: s.acts, fill: s.nowFill, right: s.laterRight }));
  check(s.link === 'Archived (2)' && !s.todayLink && w.gets >= 1, 'decide: Archived (2) on the card, read on opening: ' + JSON.stringify({ link: s.link, gets: w.gets }));
  check(await page.evaluate(() => { const a = document.getElementById('start').getBoundingClientRect(), d = document.getElementById('decide').getBoundingClientRect(), t = document.querySelector('.card-today').getBoundingClientRect(); return d.top > a.bottom && d.bottom < t.top; }),
    'decide: the card sits between Start with and Today');
  await page.locator('#decide').screenshot({ path: file('archive-pc-card') });
  await page.screenshot({ path: file('archive-pc'), fullPage: true });

  // Later: one POST (a double tap sends once), the card moves to the next.
  await page.evaluate(() => { const b = document.querySelector('[data-decide="later"]'); b.click(); b.click(); });
  await page.waitForTimeout(600);
  s = await as(page);
  check(w.posts.length === 1 && w.posts[0].path === 'later' && JSON.stringify(w.posts[0].body) === JSON.stringify({ source: 'morning', task: 'task00000021' }),
    'decide: Later posts once with the task: ' + JSON.stringify(w.posts));
  check(s.name === 'Fix the bike light' && s.meta === 'Today' && s.passed === 'Passed on 5 times' && /^Later\./.test(s.toast) && s.focus === 'now',
    'decide: Later moves to the next, says so, focus on Do it now: ' + JSON.stringify(s));

  // Archive: opens in place, the note field; Escape goes back; then a note and Archive.
  await tap(page, '[data-decide="archive"]', 200);
  s = await as(page);
  check(s.arch && !s.acts.length && s.archLabel === 'A note, if you want one' && s.noteMax === 80 && s.notePh === 'Optional' && s.archBtns.join() === 'Archive,Back' && s.focus === 'daNote',
    'decide: Archive opens the note in place: ' + JSON.stringify(s));
  await page.locator('#decide').screenshot({ path: file('archive-pc-note') });
  await page.keyboard.type('Battery is fine');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  s = await as(page);
  check(!s.arch && s.acts.length === 4 && s.focus === 'archive', 'decide: Escape goes back, focus on Archive: ' + JSON.stringify(s));
  await tap(page, '[data-decide="archive"]', 100);
  check(await page.inputValue('#daNote') === 'Battery is fine', 'decide: the note draft stays for the same task');
  await page.fill('#daNote', '  Battery is   fine, bike light works  ');
  await tap(page, '#daSend', 700);
  s = await as(page);
  check(w.posts[1].path === 'archive' && JSON.stringify(w.posts[1].body) === JSON.stringify({ source: 'morning', task: 'task00000022', note: 'Battery is fine, bike light works' }),
    'decide: Archive posts the task and the note: ' + JSON.stringify(w.posts[1]));
  check(s.name === 'Write to the council' && !s.arch && /^Archived\./.test(s.toast) && s.link === 'Archived (3)', 'decide: then the next one, Archived (3): ' + JSON.stringify(s));

  // Hand it off: the chips, How, Chase after 7; Who is needed; the POST; the card hides.
  await tap(page, '[data-decide="hand"]', 300);
  s = await as(page);
  check(s.hand && s.chips.join() === 'The landlord,Alex' && s.how === 'Email' && s.days === '7 days' && s.handBtns.join() === 'Hand it off,Back' && s.focus === 'dhWho',
    'decide: Hand it off opens Who with chips, Email, 7 days: ' + JSON.stringify(s));
  await tap(page, '#dhSend', 200);
  s = await as(page);
  check(s.err === 'Who is needed.' && !w.waitPosts.length && s.focus === 'dhWho', 'decide: Who is needed, nothing sent: ' + JSON.stringify(s));
  await tap(page, '#dhNames [data-name="Alex"]', 50);
  await tap(page, '#decideHand [data-dh="channel"] [data-v="phone"]', 300);
  s = await as(page);
  check(await page.inputValue('#dhWho') === 'Alex' && s.chips.join() === 'The landlord,Alex*' && s.how === 'Phone' && !s.err, 'decide: a chip fills Who, Phone chosen: ' + JSON.stringify(s));
  await page.locator('#decide').screenshot({ path: file('archive-pc-hand') });
  await page.evaluate(() => { const b = document.getElementById('dhSend'); b.click(); b.click(); });
  await page.waitForTimeout(700);
  s = await as(page);
  check(w.waitPosts.length === 1 && JSON.stringify(w.waitPosts[0]) === JSON.stringify({ who: 'Alex', what: 'Write to the council', channel: 'phone', chaseDays: 7, sourceItem: 'task00000023', handoff: true, source: 'morning' }),
    'decide: Hand it off posts once, handoff true with sourceItem: ' + JSON.stringify(w.waitPosts));
  check(s.shown && !s.name && !s.acts.length && s.toast === 'Handed off to Alex. It is ticked off and in Waiting on.' && s.focus === 'startLink',
    'decide: nothing left, the card keeps only the toast, focus on Start with: ' + JSON.stringify(s));
  await page.waitForTimeout(6200);
  s = await as(page);
  check(!s.shown && s.todayLink === 'Archived (3)', 'decide: then the card hides, Archived (3) moves under Today: ' + JSON.stringify({ shown: s.shown, today: s.todayLink }));
  check(await page.evaluate(() => JSON.parse(localStorage.getItem('morning.handed.abcdefgh23456789') || '{}').task00000023 > 0), 'decide: the handed-off task is remembered on this device');

  // The ledger: Task, Added, Off, Skips; the note under its row; "–" with no Added; Restore.
  await tap(page, '#todayList [data-ledger]', 400);
  const lg = () => page.evaluate(() => ({
    open: document.getElementById('ledger').open,
    head: [...document.querySelectorAll('#ledger thead th')].map((t) => t.textContent.trim()),
    rows: [...document.querySelectorAll('#ledger .lg-row')].map((r) => [...r.children].map((c) => c.textContent.trim()).join('|')),
    notes: [...document.querySelectorAll('#ledger .lg-note')].map((r) => r.textContent.trim()),
    toast: document.getElementById('ledgerToast').hidden ? '' : document.getElementById('ledgerToast').textContent.trim(),
    overflow: (() => { const d = document.getElementById('ledger'); return d.scrollWidth > d.clientWidth; })(),
  }));
  let l = await lg();
  const offDay = (ms) => { const d = new Date(ms); return `${d.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][d.getMonth()]}`; };
  check(l.open && w.listGets === 1 && l.head.join('|') === 'Task|Added|Off|Skips|Restore', 'ledger: opens with the columns: ' + JSON.stringify(l.head));
  check(l.rows.join(' / ') === `Fix the bike light|–|${offDay(Date.parse(NOON))}|5|Restore / Learn the ukulele|${offDay(Date.parse(at(-40, '10:00')))}|${offDay(Date.parse(NOON))}|9|Restore / Sort the attic|–|${offDay(Date.parse(NOON) - 3 * 864e5)}|6|Restore` && l.notes.join('|') === 'Battery is fine, bike light works|Not this year.' && !l.overflow,
    'ledger: newest first, "–" without Added, the notes under their rows: ' + JSON.stringify(l));
  await page.screenshot({ path: file('archive-pc-ledger') });
  await tap(page, '#ledger [data-restore="arch00000001"]', 500);
  l = await lg();
  check(w.posts.at(-1).path === 'restore' && JSON.stringify(w.posts.at(-1).body) === JSON.stringify({ source: 'morning', task: 'arch00000001' }) && l.rows.length === 2 && l.toast === 'Back in Soon.',
    'ledger: Restore posts the task, the row leaves, Back in Soon: ' + JSON.stringify({ post: w.posts.at(-1), l }));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  const fx = await page.evaluate(() => [document.getElementById('ledger').open, document.activeElement && document.activeElement.outerHTML.slice(0, 120)]);
  check(!fx[0] && />Archived \(2\)</.test(fx[1] || '') && /data-ledger/.test(fx[1]),
    'ledger: Escape closes it, focus back on Archived (2): ' + JSON.stringify(fx));
  await ctx.close();

  // Do it now: the Dread meter's Start; Start with holds the task, running; the card moves on.
  {
    const dw = aworld(DUE.slice(0, 2));
    const { ctx, page } = await openA(dw, desk);
    await tap(page, '[data-decide="now"]', 500);
    const s = await as(page);
    check(dw.posts.length === 1 && dw.posts[0].path === 'dread/start' && JSON.stringify(dw.posts[0].body) === JSON.stringify({ source: 'morning', task: 'task00000021' }),
      'decide: Do it now starts the Dread meter on that task: ' + JSON.stringify(dw.posts));
    check(s.start === 'Call the bank about the old account' && s.startMeta === 'Running since 13:00' && s.name === 'Fix the bike light',
      'decide: Start with runs it, the card moves to the next: ' + JSON.stringify(s));
    await page.screenshot({ path: file('archive-pc-now'), fullPage: true });
    await ctx.close();
  }
  // Nothing due: no card; nothing archived either: no ledger link.
  {
    const ew = aworld([]);
    ew.ledger = [];
    const { ctx, page } = await openA(ew, desk);
    const s = await as(page);
    check(!s.shown && !s.todayLink && ew.gets >= 1, 'decide: nothing due, no card, no Archived link: ' + JSON.stringify(s));
    await ctx.close();
  }
  // The phone: the card under Start with, 44 px targets, no sideways scroll; the forms; the ledger.
  {
    const pw = aworld(DUE);
    const { ctx, page } = await openA(pw, phone);
    let s = await as(page);
    check(s.shown && s.actH.every((x) => x >= 44) && !s.overflow, 'decide phone: shown, 44 px, no sideways scroll: ' + JSON.stringify(s));
    check(await page.evaluate(() => { const t = document.querySelector('.card-today').getBoundingClientRect(), c = document.getElementById('coming').getBoundingClientRect(), d = document.getElementById('decide').getBoundingClientRect(), p = document.getElementById('projects'); return d.top > t.bottom && d.top > c.bottom && (p.hidden || d.bottom < p.getBoundingClientRect().top); }),
      'decide phone: the first of the tray\'s cards, after Today and Coming up, before Projects');
    await page.locator('#decide').screenshot({ path: file('archive-phone-card') });
    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(100);
    const tops = await page.evaluate(() => [...document.querySelectorAll('#decideActs button')].map((b) => Math.round(b.getBoundingClientRect().top)));
    check(tops.length === 4 && tops.every((y) => y === tops[0]) && !(await as(page)).overflow, 'decide phone: at 375 px the three buttons and Later share one line: ' + tops);
    await page.setViewportSize(phone);
    await page.screenshot({ path: file('archive-phone'), fullPage: true });
    await tap(page, '[data-decide="archive"]', 200);
    await page.fill('#daNote', 'Someone else does it now');
    await page.locator('#decide').screenshot({ path: file('archive-phone-note') });
    await tap(page, '#decideArch [data-decide="back"]', 100);
    await tap(page, '[data-decide="hand"]', 300);
    s = await as(page);
    check(s.hand && s.actH.every((x) => x >= 44) && !s.overflow, 'decide phone: hand off form, 44 px, no sideways scroll: ' + JSON.stringify(s.actH));
    await page.locator('#decide').screenshot({ path: file('archive-phone-hand') });
    await tap(page, '#decideHand [data-decide="back"]', 100);
    await tap(page, '#archLink', 400);
    const lgp = await page.evaluate(() => ({ open: document.getElementById('ledger').open, w: document.getElementById('ledger').getBoundingClientRect().width,
      over: document.getElementById('ledger').scrollWidth > document.getElementById('ledger').clientWidth,
      btnH: [...document.querySelectorAll('#ledger button')].map((b) => Math.round(b.getBoundingClientRect().height)) }));
    check(lgp.open && lgp.w <= 390 - 32 + 1 && !lgp.over && lgp.btnH.every((x) => x >= 44), 'ledger phone: fits with a 16 px gutter, 44 px buttons: ' + JSON.stringify(lgp));
    await page.screenshot({ path: file('archive-phone-ledger') });
    await ctx.close();
  }
  check(!logs.some((x) => NAMES.test(x)), 'decide: no task names or notes in the console: ' + logs.length + ' lines');
}

// The Oracle question (paul-hub src/oracle.js, mocked like the real routes): one line under the header
// while this week's question is open (the label, the question on one line, Answer, Past weeks), the box in
// place (the focus in, Cancel and Escape put it back on Answer, a draft stays), Save answer (nothing empty,
// a failed save keeps the words, the POST body, a double tap sends once, a short line then nothing), Not this
// week, no line with nothing open or the hub away, the minute poll, the phone, and nothing in the console.
{
  const OQ = 'You passed on "Call the bank" seven times, then did it in six minutes on Friday. What was different about Friday?';
  const OROW = { week: '2026-10-19', label: 'Week 43', question: OQ, state: 'open', answer: null, askedAt: '2026-10-25T05:02:00.000Z', answeredAt: null };
  const oworld = (current = OROW) => {
    const w = { current: structuredClone(current), posts: [], gets: 0, down: false, status: 0 };
    const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' };
    w.oracle = async (r) => {
      const q = r.request();
      if (q.method() === 'OPTIONS') return r.fulfill({ status: 204, headers: h });
      const sub = new URL(q.url()).pathname.split('/').slice(4)[0] || '';
      if (q.method() === 'GET') {
        if (w.down) return r.fulfill({ status: 503, json: { error: 'not configured' }, headers: h });
        w.gets++;
        return r.fulfill({ json: sub === 'list' ? { weeks: [] } : { current: structuredClone(w.current) }, headers: h });
      }
      const b = q.postDataJSON();
      w.posts.push({ sub, body: b });
      await new Promise((ok) => setTimeout(ok, 150)); // network time, so a double tap lands while the first is out
      if (w.status) return r.fulfill({ status: w.status, json: { error: 'nope' }, headers: h });
      if (!w.current || b.week !== w.current.week) return r.fulfill({ status: 404, json: { error: 'no question that week' }, headers: h });
      const row = sub === 'answer' ? { ...w.current, state: 'answered', answer: b.answer, answeredAt: new Date(NOON).toISOString() } : { ...w.current, state: 'aside', answeredAt: new Date(NOON).toISOString() };
      w.current = null;
      return r.fulfill({ json: { week: row }, headers: h });
    };
    return w;
  };
  const logs = [];
  const openO = async (w, viewport, clock = 'fixed') => {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, hasTouch: viewport.width < 700 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => logs.push(m.text()));
    if (clock === 'fixed') await page.clock.setFixedTime(new Date(NOON));
    else await page.clock.install({ time: new Date(NOON) });
    await page.addInitScript((d) => { try { localStorage.setItem('morning.enteredOn', JSON.stringify(d)); } catch (e) {} }, day(0));
    await page.route('**/api/morning/**', (r) => r.fulfill({ json: answer(), headers: { 'Access-Control-Allow-Origin': '*' } }));
    await page.route('**/api/oracle/**', w.oracle);
    for (const other of ['energy', 'dread', 'archive', 'waiting']) await page.route(`**/api/${other}/**`, (r) => r.abort());
    await page.route('**/site.**espn.com/**', (r) => r.abort());
    await page.goto(BASE + '?c=' + CODE + '#more');
    if (clock !== 'fixed') await page.clock.runFor(1000);
    await page.waitForFunction(() => /As of/.test(document.getElementById('asOf').textContent));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(400);
    return { ctx, page };
  };
  const ol = (page) => page.evaluate(() => {
    const vis = (el) => !!el && !el.closest('[hidden]') && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().height > 0;
    const t = (sel) => { const el = document.querySelector(sel); return vis(el) ? el.textContent.replace(/\s+/g, ' ').trim() : ''; };
    const line = document.getElementById('olLine');
    const q = document.getElementById('olQ');
    const ta = document.getElementById('olText');
    const a = document.activeElement;
    const r = (el) => el.getBoundingClientRect();
    const firstCard = [...document.querySelectorAll('.cols .card')].filter(vis).sort((x, y) => r(x).top - r(y).top)[0];
    return {
      shown: vis(line), bg: getComputedStyle(line).backgroundColor, k: t('#olK'), level: document.getElementById('olK').getAttribute('aria-level'),
      q: t('#olQ'), cut: q.scrollWidth > q.clientWidth, qH: Math.round(r(q).height), ellipsis: getComputedStyle(q).textOverflow,
      answer: vis(document.getElementById('olOpen')) ? document.getElementById('olOpen').textContent.trim() : '',
      expanded: document.getElementById('olOpen').getAttribute('aria-expanded'),
      past: t('#olPast') + (document.querySelector('#olPast svg.kchev') ? ' ›' : ''), pastHref: document.getElementById('olPast').getAttribute('href'),
      open: vis(document.getElementById('olForm')), label: t('#olForm .or-label'), rows: ta.rows, max: ta.maxLength, ph: ta.placeholder, value: ta.value,
      btns: [...document.querySelectorAll('#olForm button')].filter(vis).map((b) => b.textContent.trim()),
      err: t('#olErr'), done: t('#olDone'), doneHref: document.querySelector('#olDone a') ? document.querySelector('#olDone a').getAttribute('href') : '',
      focus: a ? (a.id || a.textContent.replace(/\s+/g, ' ').trim()) : '',
      targets: [...line.querySelectorAll('button, a')].filter(vis).map((b) => Math.round(r(b).height)),
      underHead: vis(line) && r(line).top >= r(document.querySelector('.head')).bottom && (!firstCard || r(line).bottom <= r(firstCard).top),
      overflow: document.documentElement.scrollWidth > innerWidth,
    };
  });
  const tap = async (page, sel, settle = 300) => { await page.click(sel); await page.waitForTimeout(settle); };

  // The PC: the line under the header, read on opening.
  const w = oworld();
  const { ctx, page } = await openO(w, desk);
  let s = await ol(page);
  check(s.shown && s.bg === 'rgb(255, 255, 255)' && s.k === 'This week\'s question' && s.level === '2' && s.q === OQ && s.answer === 'Answer' && s.expanded === 'false' && w.gets >= 1,
    'oracle line: the label, the question, Answer, read on opening: ' + JSON.stringify({ k: s.k, q: s.q, answer: s.answer, gets: w.gets }));
  check(s.past === 'Past weeks ›' && s.pastHref === 'oracle/?c=' + CODE && s.underHead && s.qH <= 26 && s.ellipsis === 'ellipsis',
    'oracle line: Past weeks, under the header, the question on one line: ' + JSON.stringify({ past: s.past, href: s.pastHref, under: s.underHead, h: s.qH }));
  await page.locator('#olLine').screenshot({ path: file('oracle-pc-line') });
  await page.screenshot({ path: file('oracle-pc'), fullPage: true });
  // Answer: the box in place, the focus in it; Escape and Cancel put the focus back on Answer; the draft stays.
  await tap(page, '#olOpen', 150);
  s = await ol(page);
  check(s.open && s.focus === 'olText' && !s.answer && s.label === 'Your answer' && s.rows === 3 && s.max === 1000 && s.ph === 'A sentence or two is enough' && s.btns.join() === 'Save answer,Not this week,Cancel'
    && !s.cut, 'oracle line: Answer opens the box in place, the whole question shows: ' + JSON.stringify({ open: s.open, focus: s.focus, btns: s.btns }));
  await page.keyboard.type('Friday had');
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  s = await ol(page);
  check(!s.open && s.answer === 'Answer' && s.focus === 'olOpen' && s.expanded === 'false', 'oracle line: Escape closes it, the focus back on Answer: ' + JSON.stringify({ open: s.open, focus: s.focus }));
  await tap(page, '#olOpen', 150);
  s = await ol(page);
  check(s.value === 'Friday had' && await page.getAttribute('#olOpen', 'aria-expanded') === 'true', 'oracle line: the draft stays');
  await tap(page, '#olForm [data-ol="cancel"]', 100);
  s = await ol(page);
  check(!s.open && s.focus === 'olOpen' && !w.posts.length, 'oracle line: Cancel closes it, nothing sent: ' + JSON.stringify({ focus: s.focus }));
  // Nothing written: nothing sent.
  await tap(page, '#olOpen', 100);
  await page.fill('#olText', '   ');
  await tap(page, '#olSave', 150);
  s = await ol(page);
  check(!w.posts.length && s.err === 'Write a sentence first, or choose Not this week.' && s.focus === 'olText', 'oracle line: nothing written, nothing sent: ' + JSON.stringify({ err: s.err }));
  // A failed save: the words show, what was typed stays, the box stays open.
  await page.fill('#olText', 'Friday had nothing else on it.');
  w.status = 500;
  await tap(page, '#olSave', 500);
  s = await ol(page);
  check(w.posts.length === 1 && s.err === 'Couldn’t save that. Try again.' && s.open && s.value === 'Friday had nothing else on it.' && s.focus === 'olText',
    'oracle line: a failed save keeps the words: ' + JSON.stringify({ err: s.err, value: s.value }));
  w.status = 0;
  await page.locator('#olLine').screenshot({ path: file('oracle-pc-line-open') });
  // Save answer: one POST for a double tap; a short line with Past weeks, then the line goes.
  await page.evaluate(() => { const b = document.getElementById('olSave'); b.click(); b.click(); });
  await page.waitForTimeout(600);
  s = await ol(page);
  check(w.posts.length === 2 && w.posts[1].sub === 'answer' && JSON.stringify(w.posts[1].body) === JSON.stringify({ week: '2026-10-19', answer: 'Friday had nothing else on it.', source: 'morning' }),
    'oracle line: Save answer posts once: ' + JSON.stringify(w.posts.slice(1)));
  check(s.shown && !s.q && !s.open && s.done === 'Saved. Your answer is in Past weeks.' && s.doneHref === 'oracle/?c=' + CODE && s.focus === 'Past weeks',
    'oracle line: Saved, with the way to Past weeks, the focus on it: ' + JSON.stringify({ done: s.done, focus: s.focus }));
  await page.locator('#olLine').screenshot({ path: file('oracle-pc-line-saved') });
  await page.waitForTimeout(6200);
  s = await ol(page);
  check(!s.shown && s.focus === 'startLink', 'oracle line: then the line goes, the focus on Start with: ' + JSON.stringify({ shown: s.shown, focus: s.focus }));
  // Answered: the next read keeps it gone.
  await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
  await page.waitForTimeout(300);
  check(!(await ol(page)).shown, 'oracle line: answered, gone on return too');
  await ctx.close();

  // Not this week: the aside POST, then the line goes.
  {
    const aw = oworld();
    const { ctx, page } = await openO(aw, desk);
    await tap(page, '#olOpen', 100);
    await tap(page, '#olForm [data-ol="aside"]', 500);
    const s = await ol(page);
    check(aw.posts.length === 1 && aw.posts[0].sub === 'aside' && JSON.stringify(aw.posts[0].body) === JSON.stringify({ week: '2026-10-19', source: 'morning' }) && s.done.startsWith('Put aside for this week.') && !s.q,
      'oracle line: Not this week posts aside: ' + JSON.stringify({ posts: aw.posts, done: s.done }));
    await ctx.close();
  }
  // Nothing open, the hub away: no line, the page as before.
  for (const [what, set] of [['nothing open', (x) => { x.current = null; }], ['the hub away', (x) => { x.down = true; }]]) {
    const nw = oworld();
    set(nw);
    const { ctx, page } = await openO(nw, desk);
    const s = await ol(page);
    check(!s.shown && await page.evaluate(() => !document.getElementById('start').hidden), 'oracle line: ' + what + ', no line: ' + JSON.stringify({ shown: s.shown }));
    await ctx.close();
  }
  // The minute poll: a question asked meanwhile shows within a minute.
  {
    const mw = oworld(null);
    const { ctx, page } = await openO(mw, desk, 'install');
    check(!(await ol(page)).shown, 'oracle line: nothing open at first');
    const before = mw.gets;
    mw.current = structuredClone(OROW);
    await page.clock.runFor(61000);
    await page.waitForTimeout(300);
    const s = await ol(page);
    check(mw.gets > before && s.shown && s.q === OQ, 'oracle line: read again within a minute: ' + JSON.stringify({ gets: mw.gets - before, shown: s.shown }));
    await ctx.close();
  }
  // The phone: the label and Past weeks over the question and Answer; cut with an ellipsis; 44 px; nothing sideways.
  {
    const pw = oworld();
    const { ctx, page } = await openO(pw, phone);
    let s = await ol(page);
    check(s.shown && s.cut && s.underHead && s.targets.every((x) => x >= 44) && !s.overflow, 'oracle line phone: cut to one line, under the header, 44 px, nothing sideways: ' + JSON.stringify({ cut: s.cut, targets: s.targets }));
    await page.locator('#olLine').screenshot({ path: file('oracle-phone-line') });
    await page.screenshot({ path: file('oracle-phone') });
    await tap(page, '#olOpen', 150);
    await page.fill('#olText', 'Nothing else was on that day, so it was the only thing to do.');
    s = await ol(page);
    check(s.open && !s.cut && s.targets.every((x) => x >= 44) && !s.overflow, 'oracle line phone: the box, 44 px, nothing sideways: ' + JSON.stringify({ targets: s.targets }));
    await page.locator('#olLine').screenshot({ path: file('oracle-phone-line-open') });
    await page.setViewportSize({ width: 375, height: 812 });
    await page.waitForTimeout(100);
    s = await ol(page);
    const tops = await page.evaluate(() => [...document.querySelectorAll('#olForm .or-acts button')].map((b) => Math.round(b.getBoundingClientRect().top)));
    check(!s.overflow && tops.length === 3 && tops.every((y) => y === tops[0]), 'oracle line phone: at 375 px the three buttons share one line: ' + tops);
    await ctx.close();
  }
  check(!logs.some((x) => x.includes('Call the bank') || x.includes('Friday had') || x.includes('Nothing else was on')), 'oracle line: no question or answer in the console: ' + logs.length + ' lines');
}

// Switched off (app.js OFF, 2026-12-06): the live page, with a level, a pick and a running timer in the hub's
// answers, still has no dial, no pick and no timer strip: Start with is the first Today task with nothing left
// under it; Time to decide has no Do it now; the apps row keeps Constellation only of the side pages; the
// energy and dread routes are never asked; nothing sideways.
{
  const h = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' };
  const asked = { energy: 0, dread: 0 };
  const ago = (min) => new Date(Date.parse(NOON) - min * 60000).toISOString();
  for (const [name, viewport] of [['off-pc', laptop], ['off-desk', desk], ['off-phone', phone]]) {
    const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, hasTouch: viewport.width < 700 });
    const page = await ctx.newPage();
    page.on('pageerror', (e) => errors.push(e.message));
    await page.clock.setFixedTime(new Date(NOON));
    await page.addInitScript((d) => { try { localStorage.setItem('morning.enteredOn', JSON.stringify(d)); } catch (e) {} }, day(0));
    await page.route('**/api/morning/**', (r) => r.fulfill({ json: answer(), headers: h }));
    await page.route('**/api/energy/**', (r) => { asked.energy++; return r.fulfill({ json: { level: 'drained', setAt: ago(30), until: ago(-180), source: 'todo',
      pick: { task: { id: 'task00000002', name: 'Call the dentist', section: 'today' }, count: 2, left: 2, position: 1 }, play: null }, headers: h }); });
    await page.route('**/api/dread/**', (r) => { asked.dread++; return r.fulfill({ json: { running: { task: 'task00000003', name: 'Book the train', section: 'today', startedAt: ago(10), dread: 4, level: null, source: 'todo', mins: 10 }, offer: null }, headers: h }); });
    await page.route('**/api/archive/**', (r) => r.fulfill({ json: { due: [{ task: 'task00000021', name: 'Call the bank about the old account', section: 'soon', skips: 7 }], archived: 0, limit: 5 }, headers: h }));
    await page.route('**/site.**espn.com/**', (r) => r.abort());
    await page.goto(BASE + '?c=' + CODE + '#more');
    await page.waitForFunction(() => /As of/.test(document.getElementById('asOf').textContent));
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(600);
    const s = await page.evaluate(() => {
      const vis = (el) => !!el && !el.closest('[hidden]') && getComputedStyle(el).display !== 'none' && el.getBoundingClientRect().height > 0;
      const st = document.getElementById('start').getBoundingClientRect(), link = document.getElementById('startLink').getBoundingClientRect();
      return {
        off: document.documentElement.dataset.off,
        start: document.querySelector('#start .start-text').textContent, go: vis(document.querySelector('#start .start-go')),
        dial: document.querySelectorAll('#startDial *').length, running: document.getElementById('start').classList.contains('is-running'),
        pick: document.getElementById('start').classList.contains('is-pick'),
        above: Math.round(link.top - st.top), under: Math.round(st.bottom - link.bottom),
        decide: !document.getElementById('decide').hidden,
        acts: [...document.querySelectorAll('#decideActs button')].filter((b) => !b.closest('[hidden]') && getComputedStyle(b).display !== 'none').map((b) => b.textContent.trim()),
        side: [...document.querySelectorAll('#apps .apps-side')].filter(vis).map((a) => a.textContent.trim()),
        tasks: [...document.querySelectorAll('#todayList .task')].map((li) => li.innerText.trim()),
        tray: [...document.querySelectorAll('#tray .tchip')].map((c) => c.innerText.replace(/s+/g, ' ').trim()),
        overflow: document.documentElement.scrollWidth > innerWidth,
      };
    });
    check(s.off === 'lessons soundtrack dread energy network skills restless', name + ': the OFF list on <html>: ' + s.off);
    check(s.start === 'Email the landlord about the heating' && s.go && !s.dial && !s.running && !s.pick, name + ': Start with is the first Today task, no dial, pick or timer: ' + JSON.stringify(s));
    check(s.tasks.length === 2, name + ': Today lists the other two: ' + s.tasks);
    // The PC's Start with has no padding of its own: nothing at all under the words. Elsewhere the strip's padding is even.
    check(viewport === laptop ? s.under === 0 : Math.abs(s.under - s.above) <= 2, name + ': no empty row under Start with: ' + JSON.stringify({ above: s.above, under: s.under }));
    check(s.decide && s.acts.join() === 'Hand it off,Archive,Later', name + ': Time to decide without Do it now: ' + s.acts);
    check(s.side.join() === 'Constellation', name + ': the apps row keeps Constellation, no Network, Skills or Restless: ' + s.side);
    check(!s.tray.some((c) => /Music|Restless/.test(c)), name + ': no Music or Restless? chip in the tray: ' + JSON.stringify(s.tray));
    check(!s.overflow, name + ': nothing sideways');
    await page.screenshot({ path: file('cards-' + name), fullPage: true });
    await ctx.close();
  }
  check(asked.energy === 0 && asked.dread === 0, 'off: the energy and dread routes are never asked: ' + JSON.stringify(asked));
}

// Sunday's "Next week · Plan dinners" (the hub's kitchen.planWeek, 2026-12-06): while fewer than 4 of next
// week's dinners are planned, one fact card that opens Kitchen on that week's Week view, through the apps
// row's Kitchen link with #week=<week>&p=<who>. Never green; one row at 1440 x 900 above the tray; the phone too.
{
  const plan = { k: 'plan-week', label: 'Next week', value: 'Plan dinners', sub: '2 of 7 planned', week: '2026-W50', who: 'paul', planned: 2, days: 7 };
  const sunday = answer({ kitchen: { ...answer().kitchen, planWeek: plan } });
  const KITCHEN_AT = 'https://example.com/kitchen/#week=2026-W50&p=paul';
  const card = (page) => page.evaluate(() => {
    const c = document.querySelector('#facts .tile[data-k="plan-week"]');
    if (!c) return null;
    const box = (e) => e.getBoundingClientRect();
    const tiles = [...document.querySelectorAll('#facts .tile')];
    const tray = document.getElementById('tray');
    const v = c.querySelector('.tile-value');
    return {
      tag: c.tagName, href: c.getAttribute('href'), text: c.innerText.replace(/\s+/g, ' ').trim(),
      tint: getComputedStyle(c).getPropertyValue('--tint').trim(), go: !!c.querySelector('.tile-go svg'), icon: !!c.querySelector('.tile-ico img[src$="kitchen.png"]'),
      rows: [...new Set(tiles.map((t) => Math.round(box(t).top)))].length,
      factsBottom: Math.round(box(document.getElementById('facts')).bottom),
      trayTop: tray && !tray.hidden && getComputedStyle(tray).display !== 'none' ? Math.round(box(tray).top) : null,
      fits: tiles.every((t) => { const x = t.querySelector('.tile-value'); return x.scrollWidth <= x.clientWidth + 1; }),
      valueFits: v.scrollWidth <= v.clientWidth + 1 && v.scrollHeight <= v.clientHeight + 1,
      w: Math.round(box(c).width),
    };
  });
  for (const [vp, name] of [[laptop, 'cards-laptop-planweek'], [phone, 'cards-phone-planweek']]) {
    let c = null;
    const r = await shoot(sunday, vp, name, async (page) => { c = await card(page); });
    const where = vp === laptop ? 'plan week (PC)' : 'plan week (phone)';
    check(c && c.tag === 'A' && c.href === KITCHEN_AT, where + ': the whole card is a link onto next week in Kitchen: ' + JSON.stringify(c && c.href));
    check(c && c.text === 'Next week Plan dinners 2 of 7 planned', where + ': "Next week · Plan dinners · 2 of 7 planned": ' + (c && c.text));
    check(c && c.icon && c.go, where + ': Kitchen\'s icon, and a chevron that says it opens');
    check(c && c.tint.toUpperCase() === '#FCEAE6', where + ': a pale red tint, not green (green means done): ' + (c && c.tint));
    check(r.facts.indexOf('plan-week') === r.facts.indexOf('dinner') + 1, where + ': right after Dinner: ' + r.facts);
    check(c && c.valueFits && c.fits, where + ': every value fits its card: ' + JSON.stringify(c));
    check(!r.overflow, where + ': nothing sideways');
    if (vp === laptop) {
      check(c && c.rows === 1, where + ': the facts stay one row at 1440: ' + JSON.stringify(c));
      check(c && c.trayTop !== null && c.factsBottom <= c.trayTop, where + ': the row ends above the tray on a 900 px screen: ' + JSON.stringify(c && [c.factsBottom, c.trayTop]));
    }
  }
  // No card without planWeek (a weekday, or 4 planned); no Kitchen link: a plain card, nothing to follow.
  let r = await shoot(answer(), laptop, '');
  check(!r.facts.includes('plan-week'), 'plan week: no card when the hub sends no planWeek: ' + r.facts);
  let c = null;
  await shoot({ ...sunday, links: { links: [{ name: 'To-do', url: 'https://example.com/todo/' }] } }, laptop, '', async (page) => { c = await card(page); });
  check(c && c.tag === 'DIV' && !c.href && !c.go, 'plan week: without a Kitchen link the card is plain: ' + JSON.stringify(c && [c.tag, c.href]));
  // The press, then the tap: Kitchen opens on next week.
  const ctx = await browser.newContext({ viewport: laptop });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(NOON));
  page.on('pageerror', (e) => errors.push(e.message));
  await page.route('**/api/morning/**', (q) => q.fulfill({ json: sunday, headers: { 'Access-Control-Allow-Origin': '*' } }));
  await page.route('**/site.**espn.com/**', (q) => q.abort());
  await page.route('https://example.com/**', (q) => q.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Kitchen</title>' }));
  await page.goto(BASE + '?c=' + CODE + '#more');
  await page.waitForFunction(() => /As of/.test(document.getElementById('asOf').textContent));
  await page.waitForTimeout(1600);
  const at = await page.locator('#facts a.tile[data-k="plan-week"]').boundingBox();
  await page.mouse.move(at.x + at.width / 2, at.y + at.height / 2);
  await page.mouse.down();
  await page.waitForTimeout(250);
  const pressed = await page.evaluate(() => new DOMMatrix(getComputedStyle(document.querySelector('#facts a.tile')).transform).a);
  check(Math.abs(pressed - 0.97) < 0.005, 'plan week: a press gives to .97: ' + pressed);
  await page.mouse.up();
  await page.waitForURL(/example\.com/);
  check(page.url() === KITCHEN_AT, 'plan week: the tap opens Kitchen on next week: ' + page.url());
  await ctx.close();
}

await browser.close();
if (errors.length) { console.error(errors.join('\n')); failed = true; }
console.log(`${checks - fails} of ${checks} checks pass`);
console.log(failed ? 'FAILED' : 'ok');
process.exit(failed ? 1 : 0);
