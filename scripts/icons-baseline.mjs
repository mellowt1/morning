// Screenshot baselines for Morning's icon-heavy screens (Kit v2 icons). Compares each screen with
// test/icons-baseline/<name>.png and fails on a visible change; --update writes new baselines.
//   npm run serve, then: node scripts/icons-baseline.mjs            compare
//                        node scripts/icons-baseline.mjs --update   accept the current look as the baseline
// APP=http://localhost:<port>/morning/ for another port.
// Deterministic: fixed clock, mocked data (every value made up, the Worker never called), fonts loaded,
// animations finished. The PC at 1440x900 DPR 1 first (where Morning is mostly read), the phone at 390x844 DPR 3.
import { createRequire } from 'node:module';
import { mkdirSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(resolve(ROOT, 'package.json'));
const tryReq = (m) => { for (const p of [ROOT, resolve(ROOT, '../morning'), resolve(ROOT, '../kitchen'), resolve(ROOT, '../todo')]) { try { return createRequire(resolve(p, 'package.json'))(m); } catch {} } throw new Error('cannot find ' + m); };
const { chromium } = tryReq('playwright');
const { PNG } = tryReq('pngjs');
const UPDATE = process.argv.includes('--update');
const DIR = resolve(ROOT, 'test/icons-baseline');
mkdirSync(resolve(DIR, '_diff'), { recursive: true });

// A pixel counts as changed when a channel moves more than 24/255; a screen fails past 0.1 %.
const THRESH = 24, MAX = 0.001;
function compare(name, buf) {
  const file = resolve(DIR, name + '.png');
  if (UPDATE || !existsSync(file)) { writeFileSync(file, buf); return { name, status: UPDATE ? 'updated' : 'new baseline' }; }
  const a = PNG.sync.read(readFileSync(file)), b = PNG.sync.read(buf);
  if (a.width !== b.width || a.height !== b.height) return { name, status: 'FAIL', why: `size ${b.width}x${b.height} vs ${a.width}x${a.height}` };
  const d = new PNG({ width: a.width, height: a.height });
  let n = 0;
  for (let i = 0; i < a.data.length; i += 4) {
    const diff = Math.max(Math.abs(a.data[i] - b.data[i]), Math.abs(a.data[i + 1] - b.data[i + 1]), Math.abs(a.data[i + 2] - b.data[i + 2]));
    const hit = diff > THRESH; if (hit) n++;
    d.data[i] = hit ? 255 : b.data[i] * 0.3; d.data[i + 1] = hit ? 0 : b.data[i + 1] * 0.3; d.data[i + 2] = hit ? 80 : b.data[i + 2] * 0.3; d.data[i + 3] = 255;
  }
  const share = n / (a.width * a.height);
  if (share > MAX) { writeFileSync(resolve(DIR, '_diff', name + '.png'), PNG.sync.write(d)); return { name, status: 'FAIL', why: `${(share * 100).toFixed(2)} % of pixels changed (diff in test/icons-baseline/_diff/)` }; }
  return { name, status: 'ok', why: n ? `${n} px within tolerance` : '' };
}

// ---- Morning ----
const CODE = 'abcdefgh23456789'; // made up; every route below is mocked
const BASE = process.env.APP || 'http://localhost:8080/morning/';
const PC = { width: 1440, height: 900, dpr: 1 }, PHONE = { width: 390, height: 844, dpr: 3 };
const H = { 'Access-Control-Allow-Origin': '*', 'Access-Control-Allow-Headers': 'Content-Type' };
// Fixed days in The Hague (+01:00 in December): a Wednesday for the home page, a Sunday for the Week view.
const WED = '2026-12-09', SUN = '2026-12-06';
const plus = (d, n) => new Date(Date.parse(d + 'T12:00:00Z') + n * 864e5).toISOString().slice(0, 10);
const iso = (d, hhmm) => new Date(`${d}T${hhmm}:00+01:00`).toISOString();

/* The morning answer (made up, as in cards-shots.mjs), on a fixed day. */
function morning(d, over = {}) {
  const day = (n) => plus(d, n), now = iso(d, '13:00');
  const witem = (n, who, what, since, extra = {}) => ({ id: 'wait00000000000' + n, who, what, since, channel: 'email', chaseDays: 7, nextChase: day(1),
    forWhom: null, source: 'morning', state: 'open', chases: 0, chaseDue: false, chaseTask: null, resolvedAt: null, ...extra });
  const waits = [
    witem(1, 'The ministry', 'the policy officer application', day(-14), { chases: 1, chaseDue: true, nextChase: day(0) }),
    witem(2, 'The agency', 'the application', day(-13), { chaseDue: true, nextChase: day(-1) }),
    witem(3, 'The accountant', 'the tax overview', day(-3), { channel: 'phone' }),
    witem(4, 'The council', 'the parking permit', day(0), { channel: 'letter' }),
  ];
  const due = waits.filter((i) => i.chaseDue);
  return {
    now,
    todos: { items: [{ text: 'Email the landlord about the heating' }, { text: 'Call the dentist' }, { text: 'Book the train' }], updated: now, yesterday: { count: 2, items: ['Paid the rent', 'Went to the gym'] } },
    calendar: { events: [
      { title: 'Quiz night', start: `${day(0)}T21:00:00+01:00`, end: `${day(0)}T23:00:00+01:00`, allDay: false, location: '' },
      { title: 'Lunch with a friend', start: `${day(1)}T13:00:00+01:00`, end: `${day(1)}T14:00:00+01:00`, allDay: false, location: 'Cafe' },
      { title: 'Film at Filmhuis', start: `${day(3)}T19:00:00+01:00`, end: `${day(3)}T21:00:00+01:00`, allDay: false, location: 'Filmhuis' },
    ], sent: now, stale: false },
    fixed: { events: [], countdowns: [{ what: 'the trip', date: day(12) }] },
    weather: { sun: [{ date: day(0), sunrise: `${day(0)}T00:00`, sunset: `${day(0)}T23:59` }] },
    arsenal: { next: { opponent: 'Fictional Rovers', home: true, competition: 'Premier League', kickoff: iso(day(3), '16:00') }, last: { opponent: 'Made Up Town', home: false, us: 0, them: 3, result: 'Lost', pens: null } },
    bins: { collections: [{ date: day(1), types: ['GFT', 'Restafval'] }] },
    birthdays: { birthdays: [{ name: 'Sam', date: day(5), days: 5, age: 40 }] },
    rotas: { rotas: [{ what: 'Cleaning', date: day(2), end: day(3), days: 2, who: 'Alex', then: 'Both of you' }] },
    news: { items: [] },
    kitchen: { tonight: { kind: 'recipe', title: 'Pasta alla Norma', veg: true }, mixToday: true, pizzaOn: day(3) },
    dinner: { away: [{ date: day(0), title: 'dinner with a friend', start: '19:30' }] },
    waiting: { open: waits.length, due: due.length, dueWho: due.map((i) => i.who), items: waits },
    projects: { updated: now, projects: [
      { name: 'Garden planner', status: 'waiting', next: 'Pick a colour for the beds' },
      { name: 'Photo archive', status: 'active', next: 'Sort 2019' },
      { name: 'Recipe box', status: 'live', next: '' },
    ], parked: [{ text: 'Tidy the downloads folder', from: '' }] },
    intake: { week: 1, needs: [], recent: [{ id: 'r2', at: iso(day(-2), '09:00'), who: 'me', kind: 'bill', summary: 'Energy bill for the month, paid by direct debit.', tasks: 0, needs: false }], month: { calls: 3, input: 12000, output: 1500 } },
    events: { events: [{ id: 'e1', source: 'feeling', kind: 'checkin', who: 'Someone', text: 'A friend checked in', at: iso(d, '12:40') }], sources: {} },
    status: { line: 'All jobs on time, 1 thing happened in 1 app, 3 open to-dos.', summary: 'A quiet night. Everything is running.', summaryAt: iso(d, '12:00'), at: now },
    links: { links: [{ name: 'To-do', url: 'https://example.com/todo/' }, { name: 'Kitchen', url: 'https://example.com/kitchen/' }] },
    ...over,
  };
}

/* Sunday's Week view (as in week-check.mjs, cut down): the Oracle, energy, what got done, next week. */
function week() {
  const from = plus(SUN, -6);
  return {
    oracle: { week: from, label: 'Week 49', question: 'You flagged "Book the flights" for this week twice and it is still open. What is stopping you?', state: 'open', answer: null, askedAt: iso(SUN, '05:05'), answeredAt: null },
    archive: { archived: [], handedOff: [], restored: 0 },
    dread: { lies: [], byLevel: { wired: null, normal: null, drained: null }, rated: 0, started: 0, skipped: 0 },
    waiting: { items: [], resolved: 0, chased: 0 },
    thisWeek: [{ id: 'flag00000001', text: 'Book the flights', section: 'soon' }],
    week: 49, from, to: SUN,
    lessons: { proposed: [], kept: [] },
    energy: {
      parts: ['morning', 'afternoon', 'evening'],
      days: [['normal', 'normal', 'drained'], ['wired', 'normal', 'drained'], ['normal', 'drained', 'drained'], ['normal', 'normal', 'normal'],
        [null, 'normal', 'drained'], ['wired', 'normal', 'normal'], ['normal', null, 'drained']].map((parts, i) => ({ date: plus(from, i), parts })),
      sets: 11, most: { wired: 'morning', normal: 'afternoon', drained: 'evening' },
    },
    paragraph: 'You got seven things done, including the rent and the ID card. The hallway light has sat for two weeks now.',
    mirror: null,
    done: { count: 7, groups: [
      { section: 'today', items: [{ text: 'Book the dentist', day: 'Sun' }, { text: 'Pay the rent', day: 'Fri' }, { text: 'Call home', day: 'Thu' }, { text: 'Bins out', day: 'Tue' }] },
      { section: 'soon', items: [{ text: 'Renew the ID card', day: 'Fri' }, { text: 'Back up the bike key', day: 'Tue' }] },
      { section: 'someday', items: [{ text: 'Frame the print', day: 'Sat' }] },
    ] },
    quiet: [{ id: 'quiet0000001', text: 'Cancel the old phone contract', section: 'soon', days: 31 }],
    vacancies: [],
    next: { from: plus(SUN, 1), to: plus(SUN, 7), sent: iso(SUN, '18:30'), stale: false, events: [
      { date: plus(SUN, 1), day: 'Mon', time: '19:00', title: 'Archery' },
      { date: plus(SUN, 2), day: 'Tue', time: '08:30', title: 'Dentist check-up' },
      { date: plus(SUN, 6), day: 'Sat', time: '13:30', title: 'Football' },
    ] },
  };
}

/* Skills (as in skills-check.mjs, cut down): three active roles and a past one, the gaps across them. */
const ID12 = (k) => k.padEnd(12, '0');
function skills() {
  const LABEL = {
    'intl-policy': ['Three years of policy work in an international setting', 'experience'], 'defence-sector': ['Defence or security sector experience', 'experience'],
    procurement: ['Experience with public procurement', 'experience'], negotiation: ['Negotiating with foreign counterparts', 'skill'],
    'programme-mgmt': ['Programme management', 'skill'], 'dutch-english': ['Dutch C1 and English C1', 'language'], 'french-b2': ['French B2', 'language'],
    'screening-a': ['Screening level A', 'clearance'], masters: ['A master’s degree', 'qualification'],
  };
  const SIDE = { l1: 'Made-up line A: four years of policy work at an example ministry', l2: 'Made-up line B: a security studies course at an example school',
    l3: 'Made-up line C: led talks with example partners abroad', l4: 'Made-up line D: Dutch and English, both fluent', l5: 'Made-up line E: a master’s degree from an example university' };
  const Q = (key, must, status, line = null, why = null) => ({ key, label: LABEL[key][0], kind: LABEL[key][1], must, status, line: line ? { id: line, text: SIDE[line], source: 'cv' } : null, why });
  const ROLE = (k, title, org, deadline, reqs, state = 'ready') => {
    const counts = { have: 0, partly: 0, missing: 0, unknown: 0 };
    for (const q of reqs) counts[q.status]++;
    return { id: ID12(k), title, org, link: `https://example.org/vacancies/${k}`, deadline, source: 'digest', taskId: 'task' + k, state, error: null,
      createdAt: '2026-11-20T09:00:00.000Z', readAt: '2026-11-20T09:01:00.000Z', counts, matchedAt: '2026-11-22T10:00:00.000Z', reqs };
  };
  const roles = [
    ROLE('r1', 'Policy Officer, Example Directorate', 'Ministry of Examples', '2026-12-18', [
      Q('intl-policy', true, 'have', 'l1'), Q('defence-sector', true, 'partly', 'l2', 'The course is about security; there is no defence work in it.'),
      Q('negotiation', true, 'have', 'l3'), Q('programme-mgmt', false, 'missing'), Q('dutch-english', true, 'have', 'l4'),
      Q('french-b2', true, 'missing'), Q('screening-a', true, 'missing'), Q('masters', true, 'have', 'l5')]),
    ROLE('r2', 'Project Officer, Example Capabilities', 'Example Defence Agency', '2027-01-08', [
      Q('defence-sector', true, 'partly', 'l2'), Q('procurement', true, 'partly', 'l1', 'Policy work, not buying.'), Q('negotiation', true, 'have', 'l3'),
      Q('french-b2', true, 'missing'), Q('screening-a', true, 'missing')]),
    ROLE('r4', 'Procurement Officer', 'Example Support Agency', '2027-01-20', [Q('procurement', true, 'partly', 'l1'), Q('screening-a', true, 'missing'), Q('dutch-english', true, 'have', 'l4')]),
    ROLE('r5', 'Analyst, Example Institute', 'Example Institute', '2026-11-30', [Q('intl-policy', true, 'have', 'l1'), Q('french-b2', true, 'missing')], 'past'),
  ];
  const act = roles.filter((r) => r.state !== 'past');
  const steps = { 'french-b2': [{ id: 's1aaaaaa', text: 'Example step: book a language course', taskId: 'task9001', source: 'paul' }] };
  const keys = [];
  for (const r of roles) for (const q of r.reqs) if (!keys.includes(q.key)) keys.push(q.key);
  const gaps = keys.map((key) => {
    const asking = act.filter((r) => r.reqs.some((q) => q.key === key));
    const short = asking.map((r) => r.reqs.find((q) => q.key === key)).filter((q) => q.status === 'missing' || q.status === 'partly');
    if (!short.length) return null;
    return { key, label: LABEL[key][0], roles: asking.filter((r) => short.includes(r.reqs.find((q) => q.key === key))).map((r) => r.id),
      must: short.filter((q) => q.must).length, total: short.length, active: act.length, worst: short.some((q) => q.status === 'missing') ? 'missing' : 'partly',
      state: steps[key] ? 'working' : 'open', closedNote: null, closedAt: null, steps: steps[key] || [], options: null };
  }).filter(Boolean).sort((a, b) => b.must - a.must || b.total - a.total);
  return { today: '2026-12-09', side: { lines: 5, closed: 0, updatedAt: '2026-11-22T10:00:00.000Z' }, roles, gaps };
}

/* Network (as in network-check.mjs, cut down): a few made-up people in each sector, and the lines between them. */
function network() {
  const P = (k, name, sector, role, org, last, extra = {}) => ({ id: ID12(k), name, org, role, sector, metWhere: null, metWhen: null, topics: [], notes: null, email: null, phone: null,
    linkedin: null, lastContact: last, source: 'hand', connectedOn: null, reachTask: null, waiting: null, updatedAt: '2026-12-01T08:00:00.000Z', fading: !last || last < '2026-06-09', ...extra });
  const people = [
    P('claire', 'Claire Dubois', 'emb', 'Defence attaché office', 'Embassy of France', '2026-11-10'),
    P('lars', 'Lars Eriksen', 'emb', 'Political officer', 'Embassy of Norway', '2026-02-14'),
    P('mark', 'Mark Jansen', 'min', 'Head of unit', 'Buitenlandse Zaken', '2026-11-25'),
    P('anna', 'Anna de Vries', 'min', 'Policy advisor', 'Ministerie van Defensie', '2026-11-30', {
      metWhere: 'A career event', metWhen: '2026-03', topics: ['Defence procurement', 'Economic security'], notes: 'Asked me to keep her posted on the vacancy.',
      email: 'anna@example.org', phone: '+31 6 0000 0000', linkedin: 'https://www.linkedin.com/in/example-anna' }),
    P('ruben', 'Ruben Smit', 'min', 'Programme manager', 'An agency', '2026-10-20'),
    P('pieter', 'Pieter de Groot', 'ind', 'Network coordinator', 'An association', '2026-11-08'),
    P('tom', 'Tom Visser', 'ind', 'Business development', 'A company', '2026-06-12'),
    P('henrik', 'Henrik Larsen', 'nato', 'Procurement officer', 'An agency abroad', '2026-11-14'),
    P('olga', 'Olga Petrova', 'nato', 'Recruiter', 'Another agency', '2026-09-02'),
    P('femke', 'Femke Janssen', 'other', 'Research fellow', 'A think tank', '2026-09-28'),
  ].sort((a, b) => a.name.localeCompare(b.name));
  const T = (a, b, kind) => ({ a: ID12(a), b: ID12(b), kind });
  return { today: '2026-12-09', fadeMonths: 6, sectors: [{ id: 'emb', name: 'Embassies' }, { id: 'min', name: 'Ministries' }, { id: 'ind', name: 'Industry' }, { id: 'nato', name: 'NATO and EU' }, { id: 'other', name: 'Other' }],
    people, ties: [T('mark', 'anna', 'introduced'), T('pieter', 'tom', 'introduced'), T('anna', 'henrik', 'introduced'), T('anna', 'ruben', 'works_with'), T('henrik', 'olga', 'works_with')] };
}

/* The energy hub: a level set this morning and its pick. */
function energy(d, level) {
  return { level, setAt: iso(d, '09:00'), until: iso(d, '15:00'), source: 'morning',
    pick: { task: { id: 'task00000001', name: 'Return the lamp', section: 'today', due: null, time: null }, count: 3, left: 3, position: 1 } };
}

// open(browser, screen) -> a page with mocked data and a fixed clock; the screen's own go() takes it from there.
async function open(browser, { vp, day = WED, path = '', query = '', data = {} }) {
  const ctx = await browser.newContext({ viewport: { width: vp.width, height: vp.height }, deviceScaleFactor: vp.dpr, hasTouch: vp.width < 700 });
  const page = await ctx.newPage();
  await page.clock.setFixedTime(new Date(iso(day, day === SUN ? '18:30' : '13:00')));
  // Skip the day's first-light entrance, so the page is at rest.
  await page.addInitScript((d) => { try { localStorage.setItem('morning.enteredOn', JSON.stringify(d)); } catch (e) {} }, day);
  // Nothing reaches a real hub: every route not mocked below fails at once.
  await page.route('**/api/**', (r) => r.abort());
  await page.route('**/site.**espn.com/**', (r) => r.abort());
  const json = (body) => (r) => (r.request().method() === 'OPTIONS' ? r.fulfill({ status: 204, headers: H }) : r.fulfill({ json: body, headers: H }));
  for (const [route, body] of Object.entries(data)) await page.route(`**/api/${route}/**`, json(body));
  await page.goto(BASE + path + '?c=' + CODE + query + (path ? '' : '#more'));
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(400);
  return page;
}
const settle = (page, ms = 300) => page.waitForTimeout(ms);
const scrollTo = async (page, sel, block = 'center') => { await page.evaluate(([s, b]) => document.querySelector(s).scrollIntoView({ block: b }), [sel, block]); await settle(page); };
const SUNDAY = { morning: { ...morning(SUN, { kitchen: { tonight: null, mixToday: false, pizzaOn: null,
  planWeek: { k: 'plan-week', label: 'Next week', value: 'Plan dinners', sub: '1 of 7 planned', week: '2026-W50', who: 'paul', planned: 1, days: 7 } } }), week: week() } };
const asOf = (page) => page.waitForFunction(() => /As of/.test(document.getElementById('asOf').textContent));

const SCREENS = [
  // The PC (1440 x 900, DPR 1): the facts and the dial; the waiting panel and its close; Sunday's Week view at
  // the top (Next week's chevron, Past weeks) and further down (the energy batteries, the done ticks); Skills
  // (the role's more button, Past's chevron); a person's card on Network (its close).
  { name: 'pc-home', vp: PC, query: '&on=energy', data: { morning: morning(WED), energy: energy(WED, 'normal') }, go: asOf },
  { name: 'pc-waiting-panel', vp: PC, data: { morning: morning(WED) },
    go: async (page) => { await asOf(page); await page.click('#tray [data-panel="waiting"]'); await settle(page, 600); } },
  { name: 'pc-week', vp: PC, day: SUN, query: '&on=energy', data: SUNDAY, go: async (page) => { await page.waitForSelector('#orPast'); } },
  { name: 'pc-week-done', vp: PC, day: SUN, query: '&on=energy', data: SUNDAY,
    go: async (page) => { await page.waitForSelector('.done-row'); await scrollTo(page, '#wkEnergyCard', 'start'); } },
  { name: 'pc-skills', vp: PC, path: 'skills/', data: { skills: skills() }, go: async (page) => { await page.waitForSelector('#menuBtn'); } },
  { name: 'pc-network-card', vp: PC, path: 'network/', query: '&p=' + ID12('anna'), data: { network: network() }, go: async (page) => { await page.waitForSelector('#cardClose'); } },
  // The phone (390 x 844, DPR 3): the facts; the dial in Start with. (The waiting panel's close is the PC's only.)
  { name: 'phone-home', vp: PHONE, data: { morning: morning(WED) }, go: async (page) => { await asOf(page); await scrollTo(page, '#facts'); } },
  { name: 'phone-energy', vp: PHONE, query: '&on=energy', data: { morning: morning(WED), energy: energy(WED, 'drained') },
    go: async (page) => { await page.waitForSelector('#startDial .dial-btn'); await scrollTo(page, '#startDial'); } },
];
// ------------------------------

// ONLY=pc-week,phone-home runs a few of them.
const ONLY = process.env.ONLY ? process.env.ONLY.split(',') : null;
const browser = await chromium.launch();
const results = [];
for (const s of SCREENS.filter((x) => !ONLY || ONLY.includes(x.name))) {
  const page = await open(browser, s);
  await s.go(page);
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(600);
  results.push(compare(s.name, await page.screenshot({ animations: 'disabled', caret: 'hide' })));
  await page.context().close();
}
await browser.close();
for (const r of results) console.log(`${r.status.padEnd(12)} ${r.name} ${r.why || ''}`);
const bad = results.filter((r) => r.status === 'FAIL').length;
console.log(bad ? `${bad} screen(s) changed` : 'icon screens match their baselines');
process.exit(bad ? 1 : 0);
