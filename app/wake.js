/* The bell on the cover: a notification from Morning every day at 7:30, to start the day with (Paul,
 * 2026-12-28). A tap on the bell asks the browser, tells the hub (paul-hub src/wake.js) and shows today's
 * one at once, so he sees that it works. While it is on, the bell alone stays; a tap then asks first, and a
 * second one turns it off. The bell is only there where it can work: on an iPhone in the app on the Home
 * Screen, not in Safari. The notification itself is made in sw.js. */
(function (root) {
  'use strict';
  const AT = '7:30';

  function make(h) {
    const el = h.$('cvBell'), word = h.$('cvBellWord');
    const ON = 'morning.wake.' + h.code; // { endpoint, date } as last told to the hub
    if (!('serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window)) return;
    let state = '', timer = 0, busy = false;

    const WORD = { off: AT, on: '', ask: 'Turn off?', wait: 'One moment', ok: `Every day at ${AT}`, bye: 'Off', blocked: 'Blocked in settings', error: 'Didn’t work' };
    const LABEL = { off: `Send me a notification every day at ${AT}`, on: `Notification every day at ${AT}: on`, ask: `Turn off the notification at ${AT}?` };
    function set(next, then) {
      clearTimeout(timer);
      state = next;
      el.dataset.state = next;
      el.setAttribute('aria-label', LABEL[next] || WORD[next]);
      word.textContent = WORD[next];
      word.hidden = !WORD[next];
      el.hidden = false;
      if (then) timer = setTimeout(() => set(then), 4000);
    }

    async function hub(path, body) {
      const r = await h.hubFetch(h.API + '/api/wake/' + h.code + path, body
        ? { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body) }
        : { cache: 'no-store' });
      if (!r.ok) throw new Error('status ' + r.status);
      return r.json();
    }
    const push = async () => (await navigator.serviceWorker.ready).pushManager;
    const bytes = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    async function subscribe(hello) {
      const pm = await push();
      let sub = await pm.getSubscription();
      if (!sub) sub = await pm.subscribe({ userVisibleOnly: true, applicationServerKey: bytes((await hub('')).key) });
      await hub('', { sub: sub.toJSON(), hello });
      h.store.set(ON, { endpoint: sub.endpoint, date: h.ymd(new Date()) });
    }

    async function turnOn() {
      set('wait');
      // First thing after the tap: an iPhone only lets a tap ask.
      const answer = await Notification.requestPermission();
      if (answer !== 'granted') { set(answer === 'denied' ? 'blocked' : 'off', answer === 'denied' ? 'off' : ''); return; }
      await subscribe(true);
      set('ok', 'on');
    }
    async function turnOff() {
      set('wait');
      const sub = await (await push()).getSubscription();
      if (sub) { await hub('/off', { endpoint: sub.endpoint }); await sub.unsubscribe(); }
      h.store.set(ON, null);
      set('bye', 'off');
    }
    el.addEventListener('click', async () => {
      if (busy) return;
      if (state === 'on') { set('ask', 'on'); return; }
      const off = state === 'ask';
      busy = true;
      try { await (off ? turnOff() : turnOn()); } catch (e) { set('error', off ? 'on' : 'off'); }
      busy = false;
    });

    /* On opening: is it on here? Once a day the hub hears the address again, which a browser may change. */
    (async () => {
      const kept = h.store.get(ON);
      const on = !!kept && Notification.permission === 'granted';
      set(on ? 'on' : 'off');
      if (!on) return;
      const sub = await (await push()).getSubscription();
      if (busy || (sub && sub.endpoint === kept.endpoint && kept.date === h.ymd(new Date()))) return;
      await subscribe(false);
    })().catch(() => { /* no hub: the next opening tries again */ });
  }

  root.MorningWake = { make };
})(self);
