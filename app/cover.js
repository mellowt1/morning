/* The cover: the first thing Paul sees, there to put him in a good mood and get the day going (his
 * pick 2026-12-28, "A. Glow"). Today's song on its sleeve, the whole screen in that sleeve's own
 * colour, a line from a book (quotes.js), what went well yesterday and what is coming up. No tasks,
 * no news, no vacancies (Paul, 2026-12-22). The colour moves only while the song plays.
 *
 * app.js makes it with what it already has (MorningCover.make) and calls render() with each answer
 * from the hub; the song comes from GET /api/song/:code (paul-hub src/song.js). The bar behind More
 * holds the same player, so everything about the song is written to every .js-… place at once.
 * More (#more, so Back works) is more.js. A new day opens on the cover again. */
(function (root) {
  'use strict';
  const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
  /* Pure: 5 -> "five", 23 -> "23". */
  const words = (n) => NUMBER[n] || String(n);

  /* Pure: "Lovely Day - 2012 Remaster (feat. X)" reads "Lovely Day". */
  function shortTitle(t) {
    const s = String(t || '')
      .replace(/\s*[([](?:feat|ft|with)\b[^)\]]*[)\]]/gi, '')
      .replace(/\s*[([][^)\]]*\b(?:remaster(?:ed)?|version|edit|mono|stereo)\b[^)\]]*[)\]]/gi, '')
      .replace(/\s+-\s+[^-]*\b(?:remaster(?:ed)?|version|edit|mono|stereo|live)\b.*$/i, '').trim();
    return s || String(t || '');
  }

  /* Pure: the day's quote: the list in order, one a day, so it comes back only after the whole list. */
  const quoteOf = (list, date) => list[Math.floor(Date.parse(date + 'T00:00:00Z') / 864e5) % list.length];

  /* Pure: what went well yesterday, { text, fig, line } or null: the whole sentence, and the same thing as a
   * figure in a ring with the rest beside it (no fig = a tick). h: ok, ymd, addDays. */
  function winOf(data, arsenal, now, h) {
    if (!data) return null;
    const yesterday = h.addDays(h.ymd(now), -1);
    const l = h.ok(data.lift) ? data.lift.last : null;
    if (l && l.date === yesterday && l.volume > 0) { const text = `You lifted ${l.volume.toLocaleString('en-GB')} kg yesterday`; return { text, fig: '', line: text }; }
    const y = h.ok(data.todos) ? data.todos.yesterday : null;
    if (y && y.count > 0) return { text: `You finished ${words(y.count)} thing${y.count === 1 ? '' : 's'} yesterday`, fig: String(y.count), line: `thing${y.count === 1 ? '' : 's'} finished yesterday` };
    const a = h.ok(arsenal) ? arsenal.last : null;
    if (a && a.result === 'Won' && h.ymd(Date.parse(a.kickoff)) === yesterday) { const text = `Arsenal beat ${a.opponent} ${a.us}–${a.them} yesterday`; return { text, fig: '', line: text }; }
    return null;
  }

  /* Pure: the first nice thing ahead within a week, { text, go, fig, line, near } or null: the match or a
   * night out. fig is the day for in the ring, near (0 to 1) how much of the ring is closed: full on the day.
   * h also: hm, dayWord (more.js: "tonight", "tomorrow", "on Wednesday"). */
  function aheadOf(data, arsenal, now, h) {
    const today = h.ymd(now), edge = h.addDays(today, 6), out = [];
    const soon = (d) => { const n = Math.round((Date.parse(d) - Date.parse(today)) / 864e5); return { fig: n ? new Date(d + 'T12:00:00Z').toLocaleDateString('en-GB', { weekday: 'short', timeZone: 'UTC' }) : 'Today', near: (7 - n) / 7 }; };
    const n = h.ok(arsenal) ? arsenal.next : null;
    if (n) {
      const k = Date.parse(n.kickoff), d = h.ymd(k);
      if (n.live || (k <= now.valueOf() && now.valueOf() - k < 9e6)) return { text: 'Arsenal are playing now', go: 'arsenal', fig: 'Now', near: 1, line: `Arsenal play ${n.opponent}` };
      if (d <= edge && k > now.valueOf()) out.push({ at: d + h.hm(k), text: `Arsenal play ${h.dayWord(d, today, h.hm(k))}, ${h.hm(k)}`, go: 'arsenal', line: `Arsenal play ${n.opponent}, ${h.hm(k)}`, ...soon(d) });
    }
    const away = data && h.ok(data.dinner) && Array.isArray(data.dinner.away) ? data.dinner.away : [];
    for (const x of away) {
      if (!x || !(x.date >= today && x.date <= edge) || (x.date === today && x.start && h.hm(now) >= x.start)) continue;
      const place = String(x.title || '').split(/\s+[-–—:]\s+/)[0].trim();
      out.push({ at: x.date + (x.start || '18:00'), text: `Dinner${place ? ' at ' + place : ' out'} ${h.dayWord(x.date, today, x.start || '18:00')}${x.start ? ', ' + x.start : ''}`, go: 'home', line: `Dinner${place ? ' at ' + place : ' out'}${x.start ? ', ' + x.start : ''}`, ...soon(x.date) });
    }
    return out.sort((a, b) => (a.at < b.at ? -1 : 1))[0] || null;
  }

  /* Pure: the hue (0 to 359) a sleeve is mostly made of, from its pixels (RGBA bytes): every pixel votes
   * in one of 24 slices of the colour circle, stronger the more colour it has. A grey sleeve gives 260. */
  function hueOf(px) {
    const lin = (v) => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4);
    const bins = Array.from({ length: 24 }, () => ({ w: 0, a: 0, b: 0 }));
    for (let k = 0; k < px.length; k += 4) {
      const r = lin(px[k]), g = lin(px[k + 1]), bl = lin(px[k + 2]);
      const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * bl);
      const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * bl);
      const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * bl);
      const a = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s, b = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
      const c = Math.hypot(a, b);
      if (c < 0.03) continue;
      const q = bins[Math.floor(((Math.atan2(b, a) * 180 / Math.PI + 360) % 360) / 15) % 24];
      q.w += c; q.a += a * c; q.b += b * c;
    }
    const top = bins.reduce((x, y) => (y.w > x.w ? y : x));
    return top.w ? Math.round((Math.atan2(top.b, top.a) * 180 / Math.PI + 360) % 360) : 260;
  }

  /* Pure: that hue -> every colour of the page. Warm sleeves (red to lime) give a light page with dark
   * words, cool ones a deep page with white words: both read well at any hue. */
  function palette(hue) {
    const ok = (l, c, h) => `oklch(${l} ${c} ${((h % 360) + 360) % 360})`;
    const page = { dark: ok(0.27, 0.085, hue), accent: ok(0.84, 0.1, hue), tint: ok(0.9, 0.035, hue) };
    if (hue >= 30 && hue <= 125) return { ...page, ink: ok(0.23, 0.07, hue), paper: ok(0.985, 0.015, hue), soft: 'rgba(30,14,0,.2)', ground: ok(0.83, 0.155, hue + 22), x: ok(0.9, 0.13, hue + 38), y: ok(0.76, 0.175, hue - 8) };
    return { ...page, ink: '#FFFFFF', paper: ok(0.3, 0.14, hue), soft: 'rgba(255,255,255,.32)', ground: ok(0.44, 0.22, hue - 18), x: ok(0.53, 0.21, hue - 38), y: ok(0.55, 0.24, hue + 48) };
  }

  /* A fact as a ring that closes, with a figure, a day or a tick in it, and its line beside it. */
  const RING = 2 * Math.PI * 27;
  function factHTML(f, h, i) {
    const tag = f.go ? 'a' : 'p';
    return `<${tag} class="cv-fact"${f.go ? ` href="#more/${f.go}"` : ''} aria-label="${h.esc(f.text)}"${f.go ? '' : ' role="img"'} style="--i:${i};--gap:${(RING * (1 - (f.near === undefined ? 1 : f.near))).toFixed(1)}">` +
      `<span class="cv-ring" aria-hidden="true"><svg data-art viewBox="0 0 60 60"><circle cx="30" cy="30" r="27"/><circle class="cv-arc" cx="30" cy="30" r="27"/></svg>${f.fig ? `<b data-n="${f.fig.length}">${h.esc(f.fig)}</b>` : h.kit('check', 28)}</span>` +
      `<span class="cv-fl" aria-hidden="true">${h.esc(f.line)}</span></${tag}>`;
  }

  const clock = (ms) => { const s = Math.max(0, Math.round(ms / 1000)); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };

  function make(h) {
    const $ = h.$, el = $('cover'), app = $('app');
    const each = (sel, fn) => { for (const n of document.querySelectorAll(sel)) fn(n); };
    const SONG = 'morning.song.' + h.code, ON = 'morning.playing.' + h.code, HUE = 'morning.hue';
    let song = h.store.get(SONG); // { date, song, why }
    let day = h.ymd(new Date());
    let state = 'off', timer = 0, turn = 0, say = '', endsAt = 0;
    const setText = (n, t) => { if (n.textContent !== t) n.textContent = t; };
    const isMore = () => /^#more\b/.test(location.hash);

    /* ---------- The cover or the rest ---------- */
    const theme = document.querySelector('meta[name="theme-color"]');
    let ground = theme.content;
    function show() {
      const more = isMore();
      el.hidden = more;
      app.hidden = !more;
      theme.content = more ? '#FFFFFF' : ground;
    }
    const cover = () => { history.replaceState(null, '', location.pathname + location.search); show(); };
    addEventListener('hashchange', () => { show(); h.render(); });
    each('.js-cover', (b) => b.addEventListener('click', () => { cover(); h.render(); scrollTo(0, 0); }));

    /* ---------- The colour of the day ---------- */
    let painted = null;
    function paint(hue) {
      if (painted === hue) return;
      painted = hue;
      const p = palette(hue);
      for (const k in p) document.documentElement.style.setProperty('--sl-' + k, p[k]);
      // The browser's own bar wants a plain colour: one pixel of the ground, read back.
      const c = document.createElement('canvas').getContext('2d');
      c.fillStyle = p.ground; c.fillRect(0, 0, 1, 1);
      const [r, g, b] = c.getImageData(0, 0, 1, 1).data;
      ground = `rgb(${r}, ${g}, ${b})`;
      show();
    }
    /* Read from the sleeve once a day and kept, so the next open has the colour before the picture. */
    function hueFrom(img, src) {
      const known = h.store.get(HUE);
      if (known && known.src === src) { paint(known.hue); return; }
      try {
        const c = document.createElement('canvas');
        c.width = c.height = 48;
        const x = c.getContext('2d', { willReadFrequently: true });
        x.drawImage(img, 0, 0, 48, 48);
        const hue = hueOf(x.getImageData(0, 0, 48, 48).data);
        h.store.set(HUE, { src, hue });
        paint(hue);
      } catch (e) { /* the picture may not be read: the colour stays */ }
    }

    /* ---------- The song ---------- */
    const today = () => (song && song.date === h.ymd(new Date()) ? song : null);
    async function ask(act, body) {
      const r = await h.hubFetch(h.API + '/api/song/' + h.code + (act ? '/' + act : ''), act
        ? { method: 'POST', cache: 'no-store', headers: { 'Content-Type': 'text/plain;charset=UTF-8' }, body: JSON.stringify(body || {}) }
        : { cache: 'no-store' });
      if (!r.ok) throw new Error('status ' + r.status);
      return r.json();
    }
    /* Asked on opening, on return, on a new day and after each answer of the hub (app.js load), so a failed
     * first try mends itself. One request at a time, and none once today's song is there. */
    let asking = false;
    async function songGet() {
      const t = today();
      if (asking || (t && t.song)) return;
      asking = true;
      try {
        const got = await ask();
        if (got && got.date) { song = got; h.store.set(SONG, got); }
      } catch (e) { /* no hub: the page stays without a song */ }
      asking = false;
      renderSong();
    }
    function set(next, line = '') { state = next; say = line; if (next !== 'on') endsAt = 0; renderSong(); }
    function stop(line) { turn++; clearTimeout(timer); h.store.set(ON, null); set('off', line); }

    /* A note on this device of how long the song can still be on, so the page finds it again after a reload. */
    const note = (ms) => h.store.set(ON, { date: song.date, uri: song.song.uri, until: Date.now() + ms });
    function noted() {
      const n = h.store.get(ON), t = today();
      return !!(n && t && t.song && n.date === t.date && n.uri === t.song.uri && n.until > Date.now());
    }

    /* While it plays, one look at the hub shortly before the song's end: it pauses Spotify there. */
    function watch(left, mine) {
      note(left);
      endsAt = Date.now() + left;
      renderBar();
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
      const { uri, ms } = today().song;
      note((ms || 0) + 30000); // the hub may need half a minute to start it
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
    each('.js-play', (b) => b.addEventListener('click', () => {
      if (state === 'off') { play(); return; }
      stop();
      ask('pause').catch(() => {});
    }));

    function renderBar() {
      const t = today(), ms = t && t.song ? t.song.ms || 0 : 0;
      const at = endsAt && ms ? Math.min(ms, Math.max(0, ms - (endsAt - Date.now()))) : 0;
      $('cvFill').style.width = (ms ? 100 * at / ms : 0).toFixed(2) + '%';
      $('cvBar').setAttribute('aria-valuenow', String(ms ? Math.round(100 * at / ms) : 0));
      setText($('cvNow'), clock(at));
      setText($('cvLeft'), '-' + clock(ms - at));
    }
    setInterval(() => { if (state === 'on' && !el.hidden && !document.hidden) renderBar(); }, 1000);

    function renderSong() {
      const t = today(), s = t && t.song;
      el.dataset.play = app.dataset.play = state;
      $('cvSong').hidden = !s;
      document.querySelector('.mp').hidden = !s;
      const src = s && s.cover ? s.cover : '';
      const known = h.store.get(HUE);
      if (src && known && known.src === src) paint(known.hue);
      each('.js-img', (img) => {
        if (img.dataset.src === src) return;
        img.dataset.src = src; img.hidden = true;
        if (src) img.src = src; else img.removeAttribute('src');
      });
      if (s) {
        const title = shortTitle(s.title), off = state === 'off';
        each('.js-title', (n) => setText(n, title));
        each('.js-artist', (n) => setText(n, s.artist));
        if (s.fresh) setText($('cvArtist'), s.artist + ' · New to you'); // not in his library yet
        $('cvLink').href = s.url;
        $('cvLink').setAttribute('aria-label', `${title} by ${s.artist}, in Spotify`);
        each('.js-play', (b) => {
          const name = off ? 'play' : 'pause', ico = b.querySelector('.js-ico');
          if (b.dataset.icon !== name) { b.dataset.icon = name; ico.innerHTML = h.kit(name, 26); }
          b.setAttribute('aria-label', off ? 'Start the day: play ' + title : 'Pause ' + title);
        });
        setText($('cvPlayWord'), off ? 'Start the day' : 'Pause');
        renderBar();
      }
      $('cvConnect').hidden = !(t && !s && /connect/.test(t.why || ''));
      setText($('cvSay'), say);
      $('cvSay').hidden = !say;
    }
    // The picture shows once it is there; without it (offline, gone) its place keeps the page's colour.
    each('.js-img', (img) => {
      img.addEventListener('load', () => { img.hidden = false; hueFrom(img, img.dataset.src); });
      img.addEventListener('error', () => { img.hidden = true; });
    });

    /* ---------- The words ---------- */
    function render(data, arsenal, now, stale) {
      if (app.hidden === el.hidden) show();
      const d = h.ymd(now);
      if (d !== day) { day = d; stop(); songGet(); }
      if (el.hidden) return;
      const hour = +h.hm(now).slice(0, 2);
      setText($('cvHi'), `Good ${hour < 5 ? 'evening' : hour < 12 ? 'morning' : hour < 18 ? 'afternoon' : 'evening'}, Paul`);
      setText($('cvDate'), h.dateLine(d));
      setText($('cvStale'), stale || '');
      renderSong();
      const [line, who] = quoteOf(root.MorningQuotes, d);
      // Each word is its own box, so they can come up one after the other.
      h.setHTML($('cvQuote'), line.split(' ').map((w, i) => `<span style="--i:${i}">${h.esc(w)}</span>`).join(' '));
      $('cvQuote').dataset.size = line.length <= 32 ? 'xl' : line.length <= 58 ? 'l' : 'm';
      setText($('cvWho'), who);
      const win = winOf(data, arsenal, now, h), ahead = aheadOf(data, arsenal, now, h);
      h.setHTML($('cvLines'), [win, ahead].filter(Boolean).map((f, i) => factHTML(f, h, i)).join(''));
    }

    /* Does it still play? One look at the hub, on opening and on return, while the song is on or the
     * note says it may be. */
    async function check() {
      if (state === 'starting' || (state === 'off' && !noted())) return;
      const mine = turn;
      const r = await ask('now').catch(() => null);
      if (!r || mine !== turn) return;
      if (r.playing) { set('on'); watch(r.left, mine); } else stop();
    }

    /* Back on the screen: a new day starts on the cover. */
    function back() {
      if (h.ymd(new Date()) !== day && isMore()) cover();
      songGet();
      check();
    }

    const known = h.store.get(HUE);
    paint(known && Number.isFinite(known.hue) ? known.hue : 260);
    renderSong();
    songGet();
    check();
    return { render, back, songGet, playing: () => state !== 'off', sleeve: () => { const t = today(); return (t && t.song && t.song.cover) || ''; }, hide() { el.hidden = true; } };
  }

  root.MorningCover = { make, words, shortTitle, quoteOf, winOf, aheadOf, hueOf, palette };
})(typeof self !== 'undefined' ? self : globalThis);
