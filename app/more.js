/* Behind More (Paul's pick 2026-12-28, after Espresso by The Economist): the day in one line with a
 * picture, then six cards that each say one thing and open a page of their own. The lists here are
 * read only; everything with a button (Waiting on's Add, Parked, Time to decide, the week on Sunday)
 * is plain DOM in index.html under the page it belongs to (data-for) and filled by app.js.
 *
 * The hash is the page: #more, #more/todo, #more/arsenal, ... so Back works and a reload stays put.
 * Every word is made by the pure functions below from the hub's answer; nothing is asked of Claude. */
(function (root) {
  'use strict';
  const { words } = root.MorningCover;
  const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const wd = (d) => new Date(d + 'T12:00:00Z').getUTCDay();
  const gap = (a, b) => Math.round((Date.parse(b) - Date.parse(a)) / 864e5);
  const dm = (d) => `${+d.slice(8, 10)} ${MONTHS[+d.slice(5, 7) - 1]}`;
  const upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);
  const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
  const and = (list) => (list.length < 2 ? list.join('') : list.slice(0, -1).join(', ') + ' and ' + list[list.length - 1]);

  /* Pure: "today", "tonight" (from 17:00), "tomorrow", "on Wednesday" within a week, else "on 14 Jan". */
  function dayWord(date, today, time) {
    const d = gap(today, date);
    if (d <= 0) return time && time >= '17:00' ? 'tonight' : 'today';
    return d === 1 ? 'tomorrow' : d < 7 ? 'on ' + DAYS[wd(date)] : 'on ' + dm(date);
  }
  const dayShort = (date, today) => { const d = gap(today, date); return d <= 0 ? 'Today' : d === 1 ? 'Tomorrow' : `${DAYS[wd(date)].slice(0, 3)} ${dm(date)}`; };

  /* Pure: To-do's text -> { name, time, gym }: no [intake] mark, no date, "Gym: Legs" known as the gym. */
  function task(text) {
    let t = String(text).replace(/\s*\[intake\]$/, '');
    const m = t.match(/\s*·\s*(\d{4}-\d{2}-\d{2})(?:[ T](\d{2}:\d{2}))?$/);
    if (m) t = t.slice(0, m.index);
    t = t.replace(/^Apply:\s*/i, '').trim();
    return { name: upper(t), date: m ? m[1] : null, time: m && m[2] ? m[2] : null, gym: /^gym:/i.test(t) };
  }

  /* Pure: today's plan: { timed: [{ time, name }] still ahead (or on now), gym: name | null, loose: [name], left }.
   * days: app.js's calendarDays (what has ended is not in it). Something at the same time tomorrow too is a
   * routine (vitamins) and stays out of the headline, not out of the list. */
  function planOf(c) {
    const { data, days, today, now, h } = c;
    const list = (d) => (days.find((x) => x.date === d) || { list: [] }).list;
    const again = new Set(list(h.addDays(today, 1)).filter((e) => !e.allDay).map((e) => e.title + e.time));
    const timed = list(today).filter((e) => !e.allDay).map((e) => ({ time: h.hm(e.s), name: e.title, end: e.en > e.s ? h.hm(e.en) : '', place: e.location, routine: again.has(e.title + e.time), on: e.s <= now.valueOf() }));
    const allDay = list(today).filter((e) => e.allDay).map((e) => e.title);
    const tasks = (h.ok(data.todos) ? data.todos.items : []).map((i) => task(i.text));
    const clock = h.hm(now);
    for (const t of tasks) if (t.time && !timed.some((e) => e.time === t.time && e.name.toLowerCase() === t.name.toLowerCase())) timed.push({ time: t.time, name: t.name, end: '', place: '', routine: false, on: false, late: t.time < clock });
    timed.sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0));
    const g = tasks.find((t) => t.gym), l = h.ok(data.lift) ? data.lift : null;
    const gym = g ? g.name.replace(/^gym:\s*/i, '') : l && l.today && l.next ? l.next.name : null;
    return { timed, allDay, gym, loose: tasks.filter((t) => !t.time && !t.gym).map((t) => t.name), left: tasks.length };
  }

  /* Pure: the day in one line. */
  function headline(c) {
    const p = planOf(c);
    const say = (e) => (e.on ? `${e.name}${e.end ? ' until ' + e.end : ''}` : `${e.name} at ${e.time}`);
    const ahead = p.timed.filter((e) => !e.routine && !e.late).slice(0, 2).map(say);
    if (ahead.length === 2) return `${ahead[0]}, then ${ahead[1]}`;
    if (ahead.length && p.gym) return `${ahead[0]}, then the gym`;
    if (ahead.length) return ahead[0];
    if (p.gym) return `Gym today: ${p.gym}`;
    if (p.allDay.length) return `${p.allDay[0]} today`;
    const later = c.days.find((d) => d.date > c.today);
    if (!later) return p.loose.length ? `Start with ${p.loose[0]}` : 'The day is yours';
    const e = later.list[0];
    return `Nothing fixed today. ${e.title} ${dayWord(later.date, c.today, e.allDay ? '' : e.time)}`;
  }

  // The town names its collections in Dutch.
  const BIN = { Papier: 'Paper', Kerstbomen: 'Christmas trees', Restafval: 'General waste', Glas: 'Glass', Textiel: 'Textiles', Grofvuil: 'Bulky waste' };

  /* Pure: what is due at home, soonest first: [{ date, name, who, short }]. */
  function homeOf(c) {
    const { data, today, now, h } = c, out = [];
    const bins = h.ok(data.bins) && Array.isArray(data.bins.collections) ? data.bins.collections : [];
    for (const b of bins) if (b.types && b.types.length && (b.date > today || (b.date === today && h.hm(now) < '12:00'))) out.push({ date: b.date, name: and(b.types.map((x) => BIN[x] || x)), kind: 'bins' });
    const rotas = h.ok(data.rotas) && Array.isArray(data.rotas.rotas) ? data.rotas.rotas : [];
    for (const r of rotas) out.push({ date: r.date < today ? today : r.date, name: upper(r.what), who: r.who, then: r.then || '', kind: 'rota' });
    const born = h.ok(data.birthdays) && Array.isArray(data.birthdays.birthdays) ? data.birthdays.birthdays : [];
    for (const b of born) { const d = gap(today, b.date); if (d >= 0 && d <= 14) out.push({ date: b.date, name: b.age ? `${b.name} turns ${b.age}` : `${b.name}’s birthday`, kind: 'birthday' }); }
    const counts = h.ok(data.fixed) && Array.isArray(data.fixed.countdowns) ? data.fixed.countdowns : [];
    for (const x of counts) if (x.date >= today) out.push({ date: x.date, name: upper(x.what), kind: 'countdown' });
    const away = h.ok(data.dinner) && Array.isArray(data.dinner.away) ? data.dinner.away : [];
    for (const x of away) if (x.date >= today) out.push({ date: x.date, name: 'Dinner at ' + upper(String(x.title || 'a place').split(/\s+[-–—:]\s+/)[0].trim()), time: x.start || '', kind: 'dinner' });
    const k = h.ok(data.kitchen) ? data.kitchen : null;
    if (k && k.tonight && !away.some((x) => x.date === today)) out.push({ date: today, name: k.tonight.title, time: '18:00', kind: 'kitchen' });
    if (k && k.mixToday) out.push({ date: today, name: 'Mix the pizza dough', kind: 'kitchen' });
    return out.sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  }

  /* Pure: the skills closest to their next level: [{ id, name, level, togo }]. */
  const nearest = (b) => b.skills.filter((s) => s.next && s.next > s.xp).map((s) => ({ id: s.id, name: s.name, level: s.level, togo: s.next - s.xp })).sort((x, y) => x.togo - y.togo);

  const sees = (n) => n.toLocaleString('en-GB');
  const FULHAM = { img: 'pics/match.jpg', pos: '60% 50%', credit: 'Craven Cottage by Richard West, CC BY-SA 2.0' };

  /* Pure: the pages, in the order of the cards: { id: { t, s, h, rows: [{ k, v, sub }|{ head }], pic, links } }.
   * pic: { img, pos } | { fig, bg } | { skill } | { apps: [names] }. A part the hub could not send has no card. */
  function pages(c) {
    const { data, arsenal, today, now, days, h } = c, out = {};
    if (!data) return out;
    // These two hold parts of their own (Time to decide, Parked, Lately), so they are always there.
    const lost = (t, links) => ({ t, s: '', h: t, rows: [], pic: { fig: '–', bg: '#5B5F66' }, links });
    const SIDE = ['read', 'hiscores', 'sky', 'network', 'skills', 'restless'];

    // To-do, and the calendar with it
    if (h.ok(data.todos)) {
      const p = planOf(c), n = p.left, done = data.todos.doneToday ? data.todos.doneToday.count : 0;
      const first = p.loose[0] || (p.timed[0] && !p.timed[0].on ? p.timed[0].name : '') || (p.gym ? 'Gym' : '');
      const rows = [...p.timed.map((e) => ({ k: e.on ? 'Now' : e.time, v: e.name, sub: [e.end ? 'until ' + e.end : '', e.place].filter(Boolean).join(', ') })),
        ...p.allDay.map((v) => ({ k: 'All day', v })), ...(p.gym ? [{ k: 'Gym', v: p.gym }] : []), ...p.loose.map((v) => ({ k: 'Any time', v }))];
      const later = days.filter((d) => d.date > today);
      if (later.length) rows.push({ head: 'The next days' }, ...later.flatMap((d) => d.list.map((e) => ({ k: dayShort(d.date, today) + (e.allDay ? '' : ', ' + e.time.slice(0, 5)), v: e.title, sub: e.location }))));
      const week = data.todos.week && data.todos.week.left ? data.todos.week.left : 0;
      out.todo = {
        t: !n ? 'Nothing left on today’s list' : n === 1 ? `Only this: ${first}` : `${first} first, then ${words(n - 1)} more`,
        s: done ? `${done} done today` : week ? `${week} more this week` : '',
        h: !n ? 'Nothing left today' : `${upper(words(n))} left today`, rows,
        pic: { fig: String(n), bg: '#15161A' }, links: ['todo', 'archive'],
      };
    } else out.todo = lost('To-dos can’t load right now', ['todo', 'archive']);

    // Arsenal
    const a = h.ok(arsenal) ? arsenal : null;
    if (a && (a.next || a.last)) {
      const n = a.next, l = a.last, rows = [];
      let t = 'No next match listed yet', s = '', pic = { fig: 'AFC', bg: '#B3121C' };
      if (n) {
        const k = Date.parse(n.kickoff), d = h.ymd(k), time = h.hm(k), live = n.live || (k <= now.valueOf() && now.valueOf() - k < 9e6);
        t = live ? `Arsenal are playing ${n.opponent} now` : `${n.opponent} ${n.home ? 'at home' : 'away'} ${dayWord(d, today, time)}`;
        s = [live ? 'Kicked off ' + time : time, n.competition].filter(Boolean).join(', ');
        rows.push({ k: live ? 'Now' : `${dayShort(d, today)}, ${time}`, v: n.home ? `Arsenal – ${n.opponent}` : `${n.opponent} – Arsenal`, sub: n.competition });
        pic = /^fulham$/i.test(n.opponent) && !n.home ? FULHAM : { fig: String(+d.slice(8, 10)), bg: '#B3121C' };
      }
      if (l) {
        const score = l.home ? `Arsenal ${l.us}–${l.them} ${l.opponent}` : `${l.opponent} ${l.them}–${l.us} Arsenal`;
        const d = h.ymd(Date.parse(l.kickoff));
        if (!n) s = `${l.result}: ${score}`;
        rows.push({ k: gap(d, today) === 1 ? 'Yesterday' : gap(d, today) === 0 ? 'Today' : `${DAYS[wd(d)].slice(0, 3)} ${dm(d)}`, v: score, sub: l.result + (l.pens ? ' on penalties, ' + l.pens : '') });
      }
      out.arsenal = { t, s, h: t, rows, pic };
    }

    // Waiting on
    const w = h.ok(data.waiting) && Array.isArray(data.waiting.items) ? data.waiting : null;
    if (w) {
      // "Nick: Taxes" from Nick is about "Taxes".
      const about = (x) => { return x.what.toLowerCase().startsWith(x.who.toLowerCase() + ':') ? x.what.slice(x.who.length + 1).trim() : x.what; };
      const items = w.items.filter((x) => x && x.who && x.what), age = (x) => Math.max(0, gap(x.since, today));
      const old = [...items].sort((x, y) => (x.since < y.since ? -1 : 1)), due = old.find((x) => x.chaseDue), top = due || old[0];
      out.waiting = {
        t: !top ? 'Nobody owes you an answer' : due ? `Time to chase ${top.who}` : `${top.who} hasn’t answered yet`,
        s: !top ? '' : `About ${about(top)}, ${plural(age(top), 'day')}`,
        h: !top ? 'Nobody owes you an answer' : items.length === 1 ? 'One answer to come' : `${upper(words(items.length))} answers to come`,
        rows: [...old].sort((x, y) => !!y.chaseDue - !!x.chaseDue).map((x) => ({ k: `Since ${dm(x.since)}`, v: x.who, sub: upper(about(x)) + (x.forWhom ? `, for ${x.forWhom}` : '') + (x.chaseDue ? '. Time to chase.' : '') })),
        pic: { fig: String(top ? age(top) : 0), bg: due ? '#C8321F' : '#24407A' },
      };
    }

    // At home
    const home = homeOf(c);
    if (home.length) {
      const x = home[0], y = home.slice(1).find((q) => q.kind !== x.kind);
      const say = (e) => (e.kind === 'kitchen' ? e.name + ' tonight' : `${e.name} ${dayWord(e.date, today, e.time)}`);
      const second = y ? say(y) : '';
      const rota = [x, y].find((q) => q && q.who);
      out.home = {
        // "GFT on Wednesday, cleaning on Saturday": a chore loses its capital, a name keeps it.
        t: say(x) + (y ? ', ' + (y.kind === 'rota' ? second.charAt(0).toLowerCase() + second.slice(1) : second) : ''),
        s: rota ? `${rota.name}: ${rota.who}` : '', h: say(x),
        rows: home.map((e) => ({ k: dayShort(e.date, today) + (e.time && e.kind === 'dinner' ? ', ' + e.time : ''), v: e.name, sub: e.who ? upper(e.who) + (e.then ? `, then ${e.then}` : '') : '' })),
        pic: { img: 'pics/clean.jpg', pos: '40% 50%' },
      };
    }

    // Read for you: a card only while something came in since yesterday or needs him, else a link under Projects
    const r = h.ok(data.intake) ? data.intake : { recent: [], needs: [] };
    const mails = h.ok(data.mail) && Array.isArray(data.mail.later) ? data.mail.later.filter((m) => m && m.subject) : [];
    const needs = Array.isArray(r.needs) ? r.needs : [];
    const fresh = [...needs, ...(Array.isArray(r.recent) ? r.recent : []).filter((q) => q && q.at && h.ymd(Date.parse(q.at)) >= h.addDays(today, -1))][0];
    const top = fresh ? { t: fresh.summary, s: 'Read for you' } : mails[0] ? { t: mails[0].subject, s: 'Mail for later' } : null;
    out.read = { t: top ? top.t : 'Read for you', s: top ? top.s : '', h: 'Read for you', rows: [], pic: { fig: String(needs.length + mails.length || 1), bg: '#6A4A1E' }, quiet: !top };

    // Hiscores
    if (h.ok(data.hiscores) && Array.isArray(data.hiscores.skills)) {
      const b = data.hiscores, near = nearest(b), up = c.levelUps || [];
      const n = near[0];
      const said = up.length ? `You reached ${up[0].name} level ${up[0].level}` : n ? `${n.name} is ${sees(n.togo)} XP from level ${n.level + 1}` : '';
      if (n) out.skills = {
        t: said, s: `Total level ${sees(b.total)}`, h: said,
        rows: near.slice(0, 6).map((q) => ({ k: `${q.name} ${q.level}`, v: `${sees(q.togo)} XP to go` })), pic: { skill: up.length ? up[0].id : n.id }, links: ['hiscores'],
        quiet: !!top, // seven cards do not fit: a letter comes first
      };
    }

    // Projects
    if (h.ok(data.projects) && Array.isArray(data.projects.projects)) {
      const all = data.projects.projects.filter((x) => x && x.name && !h.offMorning(x.name));
      const of = (st) => all.filter((x) => x.status === st), mine = of('waiting'), names = mine.map((x) => h.chipName(x.name));
      const group = (head, list) => (list.length ? [...(head ? [{ head }] : []), ...list.map((x) => ({ k: h.chipName(x.name), v: x.next || '' }))] : []);
      const repos = h.ok(data.repos) && Array.isArray(data.repos.repos) ? data.repos.repos : [];
      const parked = Array.isArray(data.projects.parked) ? data.projects.parked.length : 0;
      const shown = mine.length ? mine : of('active');
      out.projects = {
        t: names.length ? `${and(names.slice(0, 2))} ${names.length > 1 ? 'wait' : 'waits'} for you` : 'No project waits for you',
        s: [names.length > 2 ? `${names.length - 2} more` : '', parked ? `${parked} parked` : ''].filter(Boolean).join(', '),
        h: names.length ? `${upper(words(names.length))} project${names.length === 1 ? ' waits' : 's wait'} for you` : 'No project waits for you',
        rows: [...group('', mine), ...group('Building', of('active')), ...group('Next', of('next')),
          ...(repos.length ? [{ head: 'Only on the PC' }, { k: plural(repos.length, 'project'), v: and(repos.map((x) => x.name)) }] : [])],
        pic: { apps: shown.slice(0, 2).map((x) => x.name) }, links: SIDE,
      };
    } else out.projects = { ...lost('Projects', SIDE), s: h.ok(data.projects) || !data.projects ? '' : 'Can’t load right now' };

    // Sundays: the week
    if (h.ok(data.week) && data.week.done) out.week = { t: 'Your week', s: '', h: c.weekLine || 'Your week', rows: [], pic: { fig: String(data.week.week || ''), bg: '#24407A' }, quiet: true };
    return out;
  }

  const ORDER = ['todo', 'arsenal', 'waiting', 'home', 'read', 'skills', 'projects'];

  function make(h) {
    const $ = h.$, esc = h.esc;
    const setText = (n, t) => { if (n.textContent !== t) n.textContent = t; };
    const at = () => { const m = location.hash.match(/^#more(?:\/([a-z]+))?$/); return m ? m[1] || '' : null; };
    let was = at(), frontY = 0, drawn = null;

    function picture(p, big) {
      if (p.img) return `<img src="${esc(p.img)}" alt="" style="object-position:${esc(p.pos || '50% 50%')}">`;
      if (p.skill) return `<span class="pic-skill"><img src="hiscores/assets/${esc(p.skill)}${big ? '-big' : ''}.png" alt=""></span>`;
      if (p.apps) {
        const icons = p.apps.map((n) => h.appIconSrc(n)).filter(Boolean);
        return `<span class="pic-apps">${(icons.length ? icons : ['icons/apps/morning.png']).map((src) => `<img src="${esc(src)}" alt="">`).join('')}</span>`;
      }
      return `<span class="pic-fig" data-n="${p.fig.length}" style="background:${esc(p.bg)}"><b>${esc(p.fig)}</b></span>`;
    }
    const rowsHTML = (rows) => {
      let html = '', open = false;
      for (const r of rows) {
        if (r.head) { html += (open ? '</ul>' : '') + `<h2>${esc(r.head)}</h2>`; open = false; continue; }
        if (!open) { html += '<ul class="st-rows">'; open = true; }
        html += `<li><span class="st-k">${esc(r.k)}</span><span class="st-v">${esc(r.v)}${r.sub ? `<span class="st-sub">${esc(r.sub)}</span>` : ''}</span></li>`;
      }
      return html + (open ? '</ul>' : '');
    };

    /* The picture of the day: the gym on a gym day, the match on a match day, else today's sleeve. */
    function heroPic(c) {
      if (!c.data) return c.sleeve;
      if (planOf(c).gym || (h.ok(c.data.lift) && c.data.lift.doneToday)) return 'pics/hero.jpg';
      const n = h.ok(c.arsenal) && c.arsenal.next;
      return n && h.ymd(Date.parse(n.kickoff)) === c.today ? 'pics/match.jpg' : c.sleeve || 'pics/hero.jpg';
    }

    function render(c) {
      const id = at();
      for (const [k, z] of [['here', 'Europe/Amsterdam'], ['miami', 'America/New_York'], ['ecuador', 'America/Guayaquil']]) {
        const el = document.querySelector(`[data-clock="${k}"]`), d = h.ymd(c.now, z);
        setText(el, (d !== c.today ? DAYS[wd(d)].slice(0, 3) + ' ' : '') + h.hm(c.now, z));
      }
      h.setHTML($('appLinks'), h.apps(c.data).map((x) => `<a class="app-link" href="${esc(x.url)}" rel="noreferrer" title="${esc(x.name)}" aria-label="${esc(x.name)}"><img src="${esc(x.icon)}" alt="" width="48" height="48"></a>`).join(''));
      if (id === null) return;
      const all = pages(c);

      // The front
      setText($('heroDate'), h.dateLine(c.today));
      setText($('heroStale'), c.stale || '');
      setText($('heroLine'), c.data ? headline(c) : c.first);
      h.setHTML($('heroActs'), (all.todo ? '<a class="hero-btn" href="#more/todo">See all of today</a>' : '') + (all.week ? '<a class="hero-btn hero-btn-2" href="#more/week">Your week</a>' : '') +
        (!c.data && c.failed ? '<button type="button" class="hero-btn" data-retry>Retry</button>' : ''));
      const src = heroPic(c);
      h.setHTML($('heroPic'), src ? `<img src="${esc(src)}" alt="">` : '');
      const cards = ORDER.filter((k) => all[k] && !all[k].quiet);
      h.setHTML($('frontCards'), cards.map((k) => { const p = all[k]; return `<a class="fc" href="#more/${k}"><span class="fc-pic">${picture(p.pic, true)}</span><span class="fc-words"><span class="fc-t">${esc(p.t)}</span>${p.s ? `<span class="fc-s">${esc(p.s)}</span>` : ''}</span></a>`; }).join(''));
      $('frontCards').style.setProperty('--n', cards.length || 1);

      // A page of its own
      const p = id ? all[id] : null;
      const lost = id && !p && c.data; // no such page today: the front
      if (lost) history.replaceState(null, '', location.pathname + location.search + '#more');
      $('front').hidden = !!p || (!!id && !lost && !!c.data);
      $('story').hidden = !p;
      $('app').dataset.page = p ? id : '';
      if (!p) { drawn = ''; $('front').hidden = false; return; }
      setText($('stH'), p.h);
      h.setHTML($('stPic'), picture(p.pic, true));
      h.setHTML($('stRows'), rowsHTML(p.rows));
      for (const x of document.querySelectorAll('.st-x')) x.hidden = x.dataset.for !== id;
      h.setHTML($('stLinks'), (p.links || []).map((l) => h.link(l)).filter(Boolean).join(''));
      $('stCredit').hidden = !p.pic.credit;
      setText($('stCredit'), p.pic.credit ? 'Photo: ' + p.pic.credit : '');
      if (drawn !== id) { h.viewed(id); if (drawn !== null) $('stH').focus({ preventScroll: true }); drawn = id; }
    }

    $('stBack').innerHTML = `${h.kit('chev-left', 24)}Back`;
    // Back is the browser's own when the front is where he came from, so the history stays short.
    let from = null;
    $('stBack').addEventListener('click', () => { if (from === '') history.back(); else location.hash = 'more'; });
    addEventListener('scroll', () => { if (at() === '' && !$('front').hidden) frontY = scrollY; }, { passive: true });
    // After the page has been drawn for the new hash: the front where it was, anything else from the top.
    addEventListener('hashchange', () => {
      const id = at(), y = id === '' && was ? frontY : 0;
      from = was; was = id;
      scrollTo(0, y);
    });
    return { render };
  }

  root.MorningMore = { make, dayWord, task, planOf, headline, homeOf, pages };
})(typeof self !== 'undefined' ? self : globalThis);
