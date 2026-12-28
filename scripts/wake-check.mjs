// The bell on the cover and the notification of 7:30, with a made-up hub and a made-up push service.
// The notification part runs the real service worker: a push is delivered to it and what it shows is read back.
//   PORT=8143 npm run serve, then: APP=http://localhost:8143/morning/ npm run wake-check
import { chromium } from 'playwright';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const CODE = 'abcdefgh23456789';
const BASE = process.env.APP || 'http://localhost:8080/morning/';
const OUT = new URL('../verify-shots/', import.meta.url);
mkdirSync(OUT, { recursive: true });
let n = 0, fails = 0;
const check = (ok, what, got) => { n++; if (!ok) fails++; console.log((ok ? 'ok: ' : 'FAIL: ') + what + (ok || got === undefined ? '' : ' ' + JSON.stringify(got))); };
const browser = await chromium.launch({ channel: 'chromium' }); // the full browser: the small headless one has no notifications
const KEY = 'BP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A8';

async function open({ view = { width: 1440, height: 760 }, answer = 'granted', support = true, hub = true, store, real = false, at = '2026-12-29T08:00:00+01:00' } = {}) {
  const ctx = await browser.newContext({ viewport: view, storageState: store });
  const t = { ctx, calls: [], errors: [] };
  await ctx.route('**/localhost:8787/**', async (r) => {
    const req = r.request(), p = new URL(req.url()).pathname;
    const reply = (json, status = 200) => r.fulfill({ json, status, headers: { 'Access-Control-Allow-Origin': '*' } });
    if (p.startsWith('/api/wake/')) {
      t.calls.push({ path: p.replace('/api/wake/' + CODE, ''), method: req.method(), body: req.postData() ? JSON.parse(req.postData()) : null });
      return hub ? reply(req.method() === 'GET' ? { at: '07:30', key: KEY } : { ok: true, sent: true }) : reply({ error: 'x' }, 500);
    }
    if (p === '/api/morning/' + CODE) return reply({ now: at, todos: { items: [], yesterday: { count: 5, items: [] } }, dinner: { away: [] }, calendar: { events: [] }, fixed: { events: [], countdowns: [] }, arsenal: { next: null, last: null }, news: { items: [] }, links: { links: [] } });
    if (p === '/api/song/' + CODE) return reply({ date: at.slice(0, 10), song: { uri: 'spotify:track:0000000000000000000001', title: 'Lovely Day', artist: 'Bill Withers', cover: null, url: 'https://open.spotify.com/track/0000000000000000000001', ms: 200000 } });
    return reply({ error: 'none' }, 404);
  });
  await ctx.route('**/site.**espn.com/**', (r) => r.abort());
  if (!real) await ctx.addInitScript(([answer, support]) => {
    if (!support) { delete window.PushManager; return; }
    let asked = sessionStorage.permission || 'default', sub = JSON.parse(sessionStorage.sub || 'null');
    const wrap = (s) => s && { endpoint: s.endpoint, toJSON: () => s, async unsubscribe() { sub = null; delete sessionStorage.sub; return true; } };
    window.Notification = class { static get permission() { return asked; } static async requestPermission() { window.byTap = navigator.userActivation.isActive; asked = sessionStorage.permission = answer; return answer; } };
    const pushManager = { async getSubscription() { return wrap(sub); }, async subscribe(o) { window.keyLength = o.applicationServerKey.length; sub = { endpoint: 'https://web.push.apple.com/made-up', keys: { p256dh: 'a', auth: 'b' } }; sessionStorage.sub = JSON.stringify(sub); return wrap(sub); } };
    Object.defineProperty(navigator.serviceWorker, 'ready', { get: () => Promise.resolve({ pushManager }) });
  }, [answer, support]);
  t.page = await ctx.newPage();
  t.page.on('pageerror', (e) => t.errors.push(e.message));
  if (!real) await t.page.clock.install({ time: new Date(at) });
  await t.page.goto(BASE + '?c=' + CODE + (real ? '&sw=1' : ''));
  await t.page.waitForTimeout(400);
  t.bell = () => t.page.evaluate(() => { const b = document.getElementById('cvBell'), r = b.getBoundingClientRect(), m = document.getElementById('cvMore').getBoundingClientRect(); return { seen: b.getClientRects().length > 0, state: b.dataset.state, text: b.innerText.trim(), label: b.getAttribute('aria-label'), h: r.height, w: r.width, free: m.left - r.right, same: r.top === m.top, wide: document.documentElement.scrollWidth > innerWidth }; });
  t.tap = async () => { await t.page.click('#cvBell', { timeout: 5000 }); await t.page.waitForTimeout(250); };
  t.shot = (name) => t.page.screenshot({ animations: 'disabled', path: fileURLToPath(new URL(name + '.png', OUT)) });
  return t;
}

const parts = [
  async () => { // on, a reload, a day later, off
    const t = await open();
    let b = await t.bell();
    check(b.seen && b.text === '7:30' && /every day at 7:30/.test(b.label), 'the bell says 7:30', b);
    check(b.h >= 44 && b.w >= 44 && b.free >= 8 && b.same && !b.wide, 'beside More, big enough to tap', b);
    check(t.calls.length === 0, 'nothing is asked of the hub before the tap', t.calls);
    await t.shot('wake-pc-off');
    await t.tap(); b = await t.bell();
    check(b.text === 'Every day at 7:30', 'a tap turns it on and says so', b);
    check(await t.page.evaluate(() => window.byTap && window.keyLength === 65), 'the browser is asked right in the tap, with the hub\'s key');
    check(t.calls.length === 2 && t.calls[1].body.hello === true && t.calls[1].body.sub.endpoint.endsWith('made-up') && t.calls[1].body.sub.keys.auth === 'b', 'the hub gets the address and shows one at once', t.calls);
    await t.page.clock.fastForward(4100); b = await t.bell();
    check(b.state === 'on' && b.text === '' && b.w === 44 && /: on$/.test(b.label), 'then only the bell stays', b);
    await t.shot('wake-pc-on');
    await t.page.reload(); await t.page.waitForTimeout(400); b = await t.bell();
    check(b.state === 'on' && t.calls.length === 2, 'still on after a reload, the hub is left alone', [b, t.calls.length]);
    await t.page.clock.setFixedTime(new Date('2026-12-30T08:00:00+01:00')); await t.page.reload(); await t.page.waitForTimeout(400);
    check(t.calls.length === 3 && !t.calls[2].body.hello, 'the next day the hub hears the address again, without a notification', t.calls.slice(2));
    await t.tap(); b = await t.bell();
    check(b.text === 'Turn off?' && t.calls.length === 3, 'a tap while it is on asks first', b);
    await t.tap(); b = await t.bell();
    check(b.text === 'Off' && t.calls[3].path === '/off' && t.calls[3].body.endpoint.endsWith('made-up'), 'a second tap turns it off', [b, t.calls[3]]);
    check(t.errors.length === 0, 'no script errors', t.errors);
    await t.ctx.close();
  },
  async () => { // no, no hub, no support, the question left alone
    let t = await open({ answer: 'denied' });
    await t.tap(); let b = await t.bell();
    check(b.text === 'Blocked in settings' && t.calls.length === 0, 'refused: it says where to look', b);
    await t.ctx.close();
    t = await open({ answer: 'default' }); await t.tap(); b = await t.bell();
    check(b.text === '7:30' && t.calls.length === 0, 'the question closed: the bell is as it was', b);
    await t.ctx.close();
    t = await open({ hub: false }); await t.tap(); b = await t.bell();
    check(b.text === 'Didn’t work', 'no hub: it says so', b);
    await t.page.clock.fastForward(4100); b = await t.bell();
    check(b.text === '7:30', 'and can be tapped again', b);
    await t.ctx.close();
    t = await open({ support: false }); b = await t.bell();
    check(!b.seen && t.errors.length === 0, 'no bell where it cannot work', [b, t.errors]);
    check(await t.page.evaluate(() => innerWidth - document.getElementById('cvMore').getBoundingClientRect().right < 80), 'More stays on the right without it');
    await t.ctx.close();
  },
  async () => { // the phone
    const t = await open({ view: { width: 390, height: 844 } });
    let b = await t.bell();
    check(b.seen && b.text === '' && b.w === 44 && b.free >= 8 && !b.wide, 'phone: the bell alone, beside More', b);
    check(await t.page.evaluate(() => document.documentElement.scrollHeight <= innerHeight + 1 && ['cvHi', 'cvDate'].every((id) => document.getElementById(id).getBoundingClientRect().height < 26)), 'phone: the greeting keeps its lines and nothing scrolls');
    await t.shot('wake-phone-off');
    await t.tap(); b = await t.bell();
    check(b.text === 'Every day at 7:30' && !b.wide && b.same && b.h === 44, 'phone: the answer fits too', b);
    await t.shot('wake-phone-ok');
    await t.ctx.close();
  },
  async () => { // the real worker: what it shows, and the tap
    const t = await open({ real: true });
    await t.ctx.grantPermissions(['notifications'], { origin: new URL(BASE).origin });
    await t.page.evaluate(() => navigator.serviceWorker.ready.then(() => new Promise((ok) => setTimeout(ok, 500))));
    const cdp = await t.ctx.newCDPSession(t.page), reg = new Promise((ok) => cdp.on('ServiceWorker.workerRegistrationUpdated', (e) => { if (e.registrations[0]) ok(e.registrations[0].registrationId); }));
    await cdp.send('ServiceWorker.enable');
    const registrationId = await reg, origin = new URL(BASE).origin;
    const deliver = async (data) => { await cdp.send('ServiceWorker.deliverPushMessage', { origin, registrationId, data }); await t.page.waitForTimeout(500); return t.page.evaluate(async () => (await (await navigator.serviceWorker.ready).getNotifications()).map((x) => ({ title: x.title, body: x.body, icon: x.icon }))); };
    const quote = await t.page.evaluate(() => MorningLines.quoteOf(MorningQuotes, '2026-12-29')[0]);
    let got = await deliver(JSON.stringify({ date: '2026-12-29', song: { title: 'Lovely Day - 2012 Remaster', artist: 'Bill Withers' } }));
    check(got.length === 1 && got[0].title === 'Start the day' && got[0].body === `“${quote}”\nLovely Day, Bill Withers` && /icon-192/.test(got[0].icon), 'a push shows the day\'s quote and the song', got);
    got = await deliver(JSON.stringify({ date: '2026-12-29', song: null }));
    check(got.length === 1 && got[0].body === `“${quote}”`, 'without a song: the quote alone, and still one notification', got);
    got = await deliver('nonsense');
    check(got.length === 1 && got[0].body.length > 5, 'a broken push still shows something', got);
    await t.page.evaluate(() => { location.hash = 'more'; });
    const worker = t.ctx.serviceWorkers()[0];
    const moved = await worker.evaluate(async () => { const [x] = await self.registration.getNotifications(); const e = new NotificationEvent('notificationclick', { notification: x }); self.dispatchEvent(e); await new Promise((ok) => setTimeout(ok, 400)); return (await self.registration.getNotifications()).length; });
    check(moved === 0 && await t.page.evaluate(() => !document.getElementById('cover').hidden), 'a tap on it closes it and brings the cover', moved);
    await t.ctx.close();
  },
];
await Promise.all(parts.map((p, i) => p().catch((e) => check(false, `part ${i + 1}: ${e.message.split('\n')[0]}`))));
await browser.close();
console.log(`${n - fails} of ${n} passed`);
process.exit(fails ? 1 : 0);
