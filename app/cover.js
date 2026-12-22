/* The cover: the first thing Paul sees (his pick B, 2026-12-22), there to put him in a good mood.
 * Today's song on a record sleeve, a line from a book (quotes.js), at most two things that are new,
 * and the first appointment. No tasks, no news headlines, no vacancies (Paul, 2026-12-22), and nothing
 * new shows on two days. app.js makes it with what it already has (MorningCover.make) and calls
 * render() with each answer from the hub; the song comes from GET /api/song/:code (paul-hub src/song.js).
 *
 * More (#more, so Back works) shows the rest of Morning as it was. A new day opens on the cover again. */
(function (root) {
  'use strict';
  const NEW_MAX = 2;
  const HOUR = 3600000;

  /* Pure: "Lovely Day - 2012 Remaster (feat. X)" reads "Lovely Day". */
  function shortTitle(t) {
    const s = String(t || '')
      .replace(/\s*[([](?:feat|ft|with)\b[^)\]]*[)\]]/gi, '')
      .replace(/\s*[([][^)\]]*\b(?:remaster(?:ed)?|version|edit|mono|stereo)\b[^)\]]*[)\]]/gi, '')
      .replace(/\s+-\s+[^-]*\b(?:remaster(?:ed)?|version|edit|mono|stereo|live)\b.*$/i, '').trim();
    return s || String(t || '');
  }

  /* Pure: everything that could be news, best first: [{ key, text }]. Only from yesterday on;
   * repeating things (tasks, workouts, jobs that ran), headlines and vacancies are never news. h: ok, ymd, addDays. */
  function newsOf(data, arsenal, now, h) {
    const out = [];
    if (!data) return out;
    const from = h.addDays(h.ymd(now), -1);
    const recent = (iso) => { const t = Date.parse(iso); return Number.isFinite(t) && t <= now.valueOf() + HOUR && h.ymd(t) >= from; };
    const a = h.ok(arsenal) ? arsenal.last : null;
    if (a && recent(a.kickoff)) {
      const score = a.result === 'Lost' ? `${a.them}–${a.us}` : `${a.us}–${a.them}`;
      const verb = { Won: 'beat', Lost: 'lost to', Drew: 'drew with' }[a.result];
      if (verb) out.push({ key: 'ars:' + a.kickoff, text: `Arsenal ${verb} ${a.opponent} ${score}${a.pens ? ', on penalties' : ''}` });
    }
    const read = h.ok(data.intake) && Array.isArray(data.intake.recent) ? data.intake.recent : [];
    for (const r of read) if (r && r.summary && recent(r.at)) out.push({ key: 'in:' + r.id, text: r.summary });
    const events = h.ok(data.events) && Array.isArray(data.events.events) ? data.events.events : [];
    const per = new Set();
    for (const e of events) {
      if (!e || !e.text || !recent(e.at) || ['task', 'job', 'workout', 'dinner'].includes(e.kind)) continue;
      if (['intake', 'lift', 'todo', 'plan-regreso', 'defence-digest'].includes(e.source) || /^(projects list refreshed|vacancy\b)/i.test(e.text)) continue;
      if (per.has(e.source)) continue; // one line per app
      per.add(e.source);
      out.push({ key: 'ev:' + e.id, text: e.text });
    }
    return out;
  }

  /* Pure: what to show today. `shown` is { key: the day it first showed }; what showed on an earlier
   * day stays off, what already shows today keeps its place. */
  function chooseNew(items, shown, today) {
    const open = items.filter((i) => !shown[i.key] || shown[i.key] === today);
    const kept = open.filter((i) => shown[i.key] === today).slice(0, NEW_MAX);
    const add = open.filter((i) => !shown[i.key]).slice(0, NEW_MAX - kept.length);
    return open.filter((i) => kept.includes(i) || add.includes(i));
  }

  /* Pure: the next timed thing today, or null. Something at the same time tomorrow too is a routine.
   * days: app.js's calendarDays. */
  function firstOf(days, today, tomorrow, now) {
    const list = (d) => (days.find((x) => x.date === d) || { list: [] }).list.filter((e) => !e.allDay);
    const again = new Set(list(tomorrow).map((e) => e.title + e.time));
    return list(today).find((e) => e.s > now.valueOf() && !again.has(e.title + e.time)) || null;
  }

  /* Pure: the day's quote: the list in order, one a day, so it comes back only after the whole list. */
  const quoteOf = (list, date) => list[Math.floor(Date.parse(date + 'T00:00:00Z') / 864e5) % list.length];

  function make(h) {
    const $ = h.$, el = $('cover'), app = $('app');
    const SONG = 'morning.song.' + h.code, SHOWN = 'morning.shown.' + h.code;
    let song = h.store.get(SONG); // { date, song, why }
    let day = h.ymd(new Date());
    let state = 'off', timer = 0, turn = 0, say = '';
    const setText = (n, t) => { if (n.textContent !== t) n.textContent = t; };
    const isMore = () => location.hash === '#more';

    /* ---------- The cover or the rest ---------- */
    const theme = document.querySelector('meta[name="theme-color"]');
    const themeMore = theme.content;
    function show() {
      const more = isMore();
      el.hidden = more;
      app.hidden = !more;
      theme.content = more ? themeMore : '#A9D0E8';
    }
    const cover = () => { history.replaceState(null, '', location.pathname + location.search); show(); };
    addEventListener('hashchange', () => { show(); h.render(); scrollTo(0, 0); });
    $('cvMore').addEventListener('click', () => { location.hash = 'more'; });
    $('cvBack').addEventListener('click', () => { cover(); h.render(); scrollTo(0, 0); });

    /* ---------- The song ---------- */
    const today = () => (song && song.date === h.ymd(new Date()) ? song : null);
    async function ask(act, body) {
      const r = await h.hubFetch(h.API + '/api/song/' + h.code + (act ? '/' + act : ''), act
        ? { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body || {}) }
        : { cache: 'no-store' });
      if (!r.ok) throw new Error('status ' + r.status);
      return r.json();
    }
    async function songGet() {
      const t = today();
      if (t && t.song) return;
      try {
        const got = await ask();
        if (got && got.date) { song = got; h.store.set(SONG, got); }
      } catch (e) { /* no hub: the sleeve stays plain */ }
      renderSong();
    }
    function set(next, words = '') { state = next; say = words; renderSong(); }
    function stop(words) { turn++; clearTimeout(timer); set('off', words); }

    /* While it plays, one look at the hub shortly before the song's end: it pauses Spotify there. */
    function watch(left, mine) {
      clearTimeout(timer);
      timer = setTimeout(async () => {
        try {
          const r = await ask('end');
          if (mine !== turn) return;
          if (r.ended) stop(); else watch(r.left, mine);
        } catch (e) { if (mine === turn) stop(); }
      }, Math.max(300, left - 1800));
    }
    /* Is it really playing? Asked until it is, for as long as the hub keeps trying to start it. */
    async function follow(mine, tries) {
      for (let i = 0; i < tries; i++) {
        await new Promise((r) => { timer = setTimeout(r, i ? 2000 : 900); });
        if (mine !== turn) return;
        const r = await ask('now').catch(() => null);
        if (mine !== turn) return;
        if (r && r.playing) { set('on'); watch(r.left, mine); return; }
      }
      stop('Spotify didn’t start. Press play again.');
    }
    const WHY = { premium: 'Spotify says this needs Premium.', busy: 'Spotify is busy. Try again in a minute.' };
    async function play() {
      const mine = ++turn;
      const { uri } = today().song;
      set('starting');
      let r;
      try { r = await ask('play', { kind: h.deviceKind() }); } catch (e) { r = { ok: false, why: 'hub' }; }
      if (mine !== turn) return;
      if (r.ok) { follow(mine, 5); return; }
      if (r.waiting) { h.open(uri); follow(mine, 12); return; } // Spotify is closed: open it, the hub starts the song
      if (WHY[r.why]) { stop(WHY[r.why]); return; }
      stop('Opened in Spotify. Press play there.');
      h.open(uri);
    }
    $('cvPlay').addEventListener('click', () => {
      if (state === 'off') { play(); return; }
      stop();
      ask('pause').catch(() => {});
    });

    function renderSong() {
      const t = today(), s = t && t.song;
      el.dataset.play = state;
      $('cvSong').hidden = !s;
      const img = $('cvImg');
      const src = s && s.cover ? s.cover : '';
      if (img.dataset.src !== src) {
        img.dataset.src = src; img.hidden = true;
        if (src) img.src = src; else img.removeAttribute('src');
      }
      if (s) {
        const title = shortTitle(s.title);
        setText($('cvTitle'), title);
        $('cvTitle').dataset.long = title.length > 34 ? 2 : title.length > 16 ? 1 : 0;
        setText($('cvArtist'), s.artist);
        $('cvLink').href = s.url;
        const b = $('cvPlay'), name = state === 'off' ? 'play' : 'pause';
        if (b.dataset.icon !== name) { b.dataset.icon = name; b.firstElementChild.innerHTML = h.kit(name, 38); }
        b.setAttribute('aria-label', (state === 'off' ? 'Play ' : 'Pause ') + title);
      }
      const connect = t && !s && /connect/.test(t.why || '');
      $('cvConnect').hidden = !connect;
      setText($('cvSay'), say);
      $('cvSay').hidden = !say;
    }
    // The picture shows once it is there; without it (offline, gone) the drawn sleeve stays.
    $('cvImg').addEventListener('load', () => { $('cvImg').hidden = false; });
    $('cvImg').addEventListener('error', () => { $('cvImg').hidden = true; });

    /* ---------- What is new, and the first thing ---------- */
    function render(data, arsenal, now, stale) {
      if (app.hidden === el.hidden) show();
      if (el.hidden) return;
      const d = h.ymd(now);
      if (d !== day) { day = d; stop(); songGet(); }
      setText($('cvDate'), h.dateLine(d));
      setText($('cvStale'), stale || '');
      renderSong();
      const shown = h.store.get(SHOWN) || {};
      const items = chooseNew(newsOf(data, arsenal, now, h), shown, d);
      $('cvNewBox').hidden = !items.length;
      h.setHTML($('cvNew'), items.map((i) => `<li>${h.esc(i.text)}</li>`).join(''));
      const [words, who] = quoteOf(root.MorningQuotes, d);
      setText($('cvQuote'), words);
      setText($('cvWho'), who);
      if (!document.hidden && items.some((i) => !shown[i.key])) {
        const keep = h.addDays(d, -30);
        const next = Object.fromEntries(Object.entries(shown).filter(([, on]) => on >= keep));
        for (const i of items) next[i.key] = next[i.key] || d;
        h.store.set(SHOWN, next);
      }
      const f = data ? firstOf(h.calendarDays(data, now), d, h.addDays(d, 1), now) : null;
      $('cvFirstBox').hidden = !f;
      if (f) setText($('cvFirst'), `${f.title}, ${f.time}`);
    }

    /* Back on the screen: a new day starts on the cover, and the record turns only if it still plays. */
    async function back() {
      if (h.ymd(new Date()) !== day && isMore()) cover();
      songGet();
      if (state !== 'on') return;
      const mine = turn;
      const r = await ask('now').catch(() => null);
      if (r && mine === turn) { if (r.playing) watch(r.left, mine); else stop(); }
    }

    show();
    renderSong();
    songGet();
    return { render, back, hide() { el.hidden = true; } };
  }

  root.MorningCover = { make, shortTitle, newsOf, chooseNew, firstOf, quoteOf };
})(typeof self !== 'undefined' ? self : globalThis);
