// Decks, the one-swipe feed, quiz cards between videos, and the 30 minute session clock.
(() => {
  const $ = id => document.getElementById(id);
  const feed = $('feed');
  const GOAL = 1800;
  const Cards = typeof Motion !== 'undefined' ? Motion : null;
  const HL = ['yellow', 'mint', 'pink', 'blue', 'orange', 'lilac'];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const ICON = {
    on: '<path d="M4 10v4h4l5 4V6L8 10H4z"/><path d="M16.5 9a4 4 0 0 1 0 6"/><path d="M19 6.5a8 8 0 0 1 0 11"/>',
    off: '<path d="M4 10v4h4l5 4V6L8 10H4z"/><path d="M17 9.5l5 5M22 9.5l-5 5"/>',
    out: '<path d="M14 5h5v5"/><path d="M19 5l-8 8"/><path d="M18 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h4"/>'
  };
  let source = 'yt';
  try { if (localStorage.getItem('doomstudy.app') === 'tt') source = 'tt'; } catch (e) { /* stays on YouTube */ }
  // Auto-scroll: when a video ends the feed moves to the next slide by itself. On unless turned off.
  let auto = true;
  try { auto = localStorage.getItem('doomstudy.auto') !== 'off'; } catch (e) { /* stays on */ }
  let decks = [], deck = null, file = '', S = null, cur = 0, gesture = false, lock = false, hue = 0, watchT = 0, toastT = 0, target = null, targetT = 0, lastH = feed.clientHeight, settleT = 0, tl = null;
  // The open deck's terms in feed order, each with its videos and checks.
  let units = [], unitBy = new Map(), madeQs = null;
  const termList = () => units.map(u => u.term).filter(Boolean);
  const bookOpen = () => typeof Shelf !== 'undefined' && Shelf.isOpen;
  function shuffle(a) {
    for (let j = a.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [a[j], a[k]] = [a[k], a[j]]; }
    return a;
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  const svg = name => '<svg class="ic ' + name + '" viewBox="0 0 24 24">' + ICON[name] + '</svg>';
  const slides = () => [...feed.querySelectorAll(':scope > .slide')];
  const clampI = i => Math.max(0, Math.min(slides().length - 1, i));
  const concept = id => (deck && id ? deck.concepts.find(c => c.id === id) : null);
  const cmOf = id => S.cm[id] || (S.cm[id] = { seen: 0, right: 0, wrong: 0 });
  const tidy = t => (t || '').replace(/#[^\s#]+/g, ' ').replace(/\s+/g, ' ').replace(/^[\s|:–-]+|[\s|:–-]+$/g, '') || 'Short';

  // ---- saved progress, one record per deck ----
  const key = f => 'doomstudy.v2.' + f;
  function loadState(f) {
    try {
      const j = JSON.parse(localStorage.getItem(key(f)));
      if (j && j.stats && Array.isArray(j.dead)) return j;
    } catch (e) { /* start fresh */ }
    return { pos: 1, at: '', day: 0, stats: { seen: 0, right: 0, wrong: 0, streak: 0, best: 0 }, cm: {}, elapsed: 0, dead: [], doneShown: false };
  }
  function save() {
    if (!deck) return;
    try { localStorage.setItem(key(file), JSON.stringify(S)); } catch (e) { /* storage is a convenience */ }
  }

  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(toastT);
    toastT = setTimeout(() => { t.hidden = true; }, 2600);
  }

  // ---- slides ----
  function makeVideo(it) {
    const s = el('section', 'slide vid');
    s._it = it;
    const tik = it.t === 'tt';
    // A regular 16:9 video (the best explainer for a term is not always a Short) gets a wide box.
    if (it.wide) s.classList.add('wide');
    // Above the video: the term and its exam fact.
    const top = el('div', 'vtop');
    const c = concept(it.c);
    if (c) {
      const chip = el('span', 'chipc', it.term || c.name);
      chip.dataset.c = HL[deck.concepts.indexOf(c) % HL.length];
      // A deck with book pages: the term's whole page is one tap away.
      if (deck.books && deck.books[it.term] && typeof Shelf !== 'undefined') {
        const row = el('div', 'chiprow');
        const bk = el('button', 'bookbtn', 'Open the book');
        bk.type = 'button';
        bk.onclick = () => openBook(file, it.term);
        row.append(chip, bk);
        top.append(row);
      } else top.append(chip);
    }
    const note = deck.notes && it.term ? deck.notes[it.term] : '';
    if (note) top.append(el('p', 'note', note));
    // The video box. The shared player is parked exactly over it, and nothing else is ever drawn
    // in front of it: YouTube's rules for embedded players forbid overlays and borrowed taps.
    const box = el('div', 'vbox');
    if (!tik) {
      // YouTube hands out each Short's first frame, which fills the box until the player arrives.
      const poster = el('img', 'poster');
      poster.alt = '';
      poster.loading = 'lazy';
      poster.onerror = () => { poster.onerror = null; poster.src = 'https://i.ytimg.com/vi/' + it.id + '/hqdefault.jpg'; };
      poster.src = 'https://i.ytimg.com/vi/' + it.id + (it.wide ? '/hqdefault.jpg' : '/frame0.jpg');
      box.append(poster);
    }
    // Below the video: where it came from, its status, and the controls.
    const bot = el('div', 'vbot');
    const badge = el('p', 'badge');
    badge.hidden = true;
    const snd = el('button', 'vb');
    snd.type = 'button';
    snd.innerHTML = svg('on') + svg('off');
    snd.append('Sound');
    snd.onclick = () => setSound(Player.silent);
    const out = el('a', 'vb');
    // The one way out: this exact video, in the app it came from.
    out.href = tik ? 'https://www.tiktok.com/@' + it.user + '/video/' + it.id
      : it.wide ? 'https://www.youtube.com/watch?v=' + it.id + (it.from ? '&t=' + it.from + 's' : '') : 'https://www.youtube.com/shorts/' + it.id;
    out.target = '_blank';
    out.rel = 'noopener';
    out.innerHTML = svg('out');
    out.append(tik ? 'TikTok' : 'YouTube');
    const next = el('button', 'vb next', 'Next');
    next.type = 'button';
    next.onclick = () => go(cur + 1);
    const btns = el('div', 'vbtns');
    btns.append(snd, out, next);
    bot.append(el('h2', 'vt', tidy(it.title)), el('p', 'by', (it.by || '') + (tik ? ' · TikTok' : it.wide ? ' · YouTube' : ' · YouTube Shorts')), badge, btns);
    s.append(top, box, bot);
    return s;
  }

  function settle(s, ok, why) {
    s.dataset.done = '1';
    const p = s.querySelector('.why');
    p.textContent = (ok ? 'Yes. ' : 'Not quite. ') + why;
    p.hidden = false;
    s.querySelector('.swipe').hidden = false;
    score(s, ok);
    // With auto-scroll on, an answered check moves on by itself after time to read the answer.
    if (auto) setTimeout(() => { if (auto && slides()[cur] === s && !Test.open && !bookOpen()) go(cur + 1); }, ok ? 3500 : 6000);
  }

  function makeQuiz(it) {
    const s = el('section', 'slide card quiz');
    s._it = it;
    s.dataset.c = HL[hue++ % HL.length];
    const body = el('div', 'body');
    const c = concept(it.c);
    body.append(el('p', 'kind', (it.review ? 'Review' : 'Quick check') + (c ? ' · ' + (it.term || c.name) : '') + (it.redo ? ' · round two' : '')));
    const why = el('p', 'why');
    why.hidden = true;
    const swipe = el('p', 'swipe', 'Keep scrolling.');
    swipe.hidden = true;
    const pick = (group, i, right) => {
      if (s.dataset.done) return;
      [...group.children].forEach((x, j) => { x.disabled = true; if (j === right) x.classList.add('right'); });
      if (i !== right) group.children[i].classList.add('wrong');
      settle(s, i === right, it.why || '');
    };
    if (it.t === 'myth') {
      body.append(el('h2', 'head q', '"' + it.claim + '"'));
      const pair = el('div', 'pair opts');
      ['Fact', 'Cap'].forEach((t, i) => {
        const b = el('button', 'opt', t);
        b.type = 'button';
        b.onclick = () => pick(pair, i, it.verdict ? 0 : 1);
        pair.append(b);
      });
      body.append(pair);
    } else {
      body.append(el('h2', 'head q', it.question));
      const opts = el('div', 'opts');
      // Decks list the right answer first, so mix the choices or it would always be A.
      const order = shuffle(it.options.map((o, i) => i));
      const right = order.indexOf(it.answer);
      order.forEach((oi, i) => {
        const b = el('button', 'opt');
        b.type = 'button';
        b.append(el('span', 'key', 'ABCD'[i]), el('span', '', it.options[oi]));
        b.onclick = () => pick(opts, i, right);
        opts.append(b);
      });
      body.append(opts);
    }
    body.append(why, swipe);
    s.append(body);
    return s;
  }

  function makeNote(head, lines, kind) {
    const s = el('section', 'slide card note');
    s.dataset.c = HL[hue++ % HL.length];
    const body = el('div', 'body');
    body.append(el('p', 'kind', kind || 'Session'), el('h2', 'head', head));
    for (const t of lines) body.append(el('p', '', t));
    s.append(body);
    return s;
  }

  // The stop sign at 30 minutes. Stopping is part of the plan: what you missed comes back
  // tomorrow, and coming back is what makes it stick.
  function makeDone() {
    const s = el('section', 'slide card end done');
    s.dataset.c = 'yellow';
    const body = el('div', 'body');
    const c = Memory.counts(file, termList()), left = Memory.daysLeft(file);
    const stop = el('button', 'go', 'Done for today');
    stop.type = 'button';
    stop.onclick = () => go(0);
    const more = el('button', 'ghost', 'Keep going');
    more.type = 'button';
    more.onclick = () => go(cur + 1);
    body.append(el('p', 'kind', "Time's up"), el('h2', 'head', 'Thirty minutes. That was a real study session.'));
    body.append(el('p', '', (c.rightToday ? 'You got ' + c.rightToday + (c.rightToday === 1 ? ' term' : ' terms') + ' right today.' : 'You put the time in today.') +
      (c.missToday ? ' The ' + c.missToday + ' you missed come back tomorrow.' : '')));
    if (left > 0) body.append(el('p', '', 'Exam in ' + left + (left === 1 ? ' day.' : ' days.')));
    body.append(el('p', '', 'Stop here and come back tomorrow. The review is what locks it in.'), stop, more);
    s.append(body);
    return s;
  }

  function makeEnd() {
    const s = el('section', 'slide card end');
    const body = el('div', 'body');
    const again = el('button', 'go', 'Run it back');
    again.type = 'button';
    again.onclick = () => go(1);
    const all = el('button', 'ghost', 'All decks');
    all.type = 'button';
    all.onclick = () => go(0);
    body.append(el('p', 'kind', 'End of deck'), el('h2', 'head', "That's every video in this deck."), el('p', 'endStats'), again, all);
    s.append(body);
    return s;
  }

  function build() {
    slides().forEach(s => { if (s.id !== 'home') { Player.drop(s); s.remove(); } });
    hue = 0;
    const mo = deck.motion || {}, notes = deck.notes || {}, tiks = (source === 'tt' && deck.tiktok) || {};
    // Group the deck by term: its videos (the first is the pick, the rest are backups in case it
    // stops working) and the checks about it.
    units = [];
    madeQs = null;
    const byTerm = unitBy = new Map(), loose = [];
    for (const it of deck.items) {
      const k = it.term || (it.t === 'yt' ? it.id : '');
      if (!k) { loose.push(it); continue; }
      let u = byTerm.get(k);
      if (!u) { u = { term: it.term, n: units.length, c: it.c, vids: [], checks: [] }; byTerm.set(k, u); units.push(u); }
      if (it.t === 'yt') u.vids.push(it); else if (it.t === 'quiz' || it.t === 'myth') u.checks.push(it);
    }
    // Chronological order, so the deck tells one story. Terms with no date keep their place at the end.
    const yr = u => (mo[u.term] ? mo[u.term].when.y1 : Infinity);
    // Years before Christ are stored as negative numbers; they read as "725 BC".
    const yearText = y => (y < 0 ? -y + ' BC' : String(y));
    const tag = u => (u && mo[u.term] ? u.term + ' (' + yearText(mo[u.term].when.y1) + ')' : '');
    units.sort((a, b) => yr(a) - yr(b) || a.n - b.n);
    // The side timeline lists the same terms in the same order and can jump to any of them.
    const kindOf = {};
    for (const [k, terms] of Object.entries(deck.kinds || {})) for (const t of terms) kindOf[t] = k;
    const dated = units.filter(u => mo[u.term]).map(u => ({ term: u.term, year: yearText(mo[u.term].when.y1), c: u.c, kind: kindOf[u.term] }));
    // The YouTube compilation: every term's video in feed order, as one playlist and one per chapter.
    for (const u of units) { const v = u.vids.find(x => !S.dead.includes(x.id)); u.vid = v ? v.id : null; }
    const lists = Timeline.playlists(units, deck.concepts);
    $('ytAll').hidden = !lists.length;
    if (lists.length) {
      const parts = lists.filter(l => l.part).length;
      $('ytAll').href = lists[0].href;
      $('ytAll').textContent = 'Watch the compilation · ' + (parts > 1 ? 'part 1 of ' + parts + ', ' : '') + lists[0].n + ' videos on YouTube';
    }
    tl = dated.length ? Timeline.mount($('timeline'), { units: dated, chapters: deck.concepts, onJump: jump, watch: lists }) : null;
    if (!tl) $('timeline').textContent = '';
    $('testBtn').hidden = !((deck.test && deck.test.length) || (deck.links && deck.links.length) || Object.keys(deck.notes || {}).length >= 4);
    // A deck built from a photo has no hand-written checks, so each term gets one made from its note.
    const made = deck.auto ? new Map(Test.termQs(deck, true).map(q => [q.term, q])) : null;
    units.forEach((u, i) => {
      // Each term is a watch, then a check when there is one. The animated reading cards are
      // optional: they only appear when motion.js is loaded by the page.
      if (Cards && mo[u.term]) {
        const before = tag(units[i - 1]), next = tag(units[i + 1]);
        const chain = [before && 'Before: ' + before, next && 'Next: ' + next].filter(Boolean).join('. ');
        // The person-to-event link for this term (two at most, so the notes card stays short).
        const connect = (deck.links || []).filter(l => l.term === u.term).slice(0, 2).map(l => l.p + ' → ' + l.e).join('. ');
        const r = Cards.build(Object.assign({ term: u.term, note: notes[u.term] || '', chain: chain && chain + '.', connect }, mo[u.term]));
        r._it = { t: 'read', c: u.c, term: u.term };
        feed.append(r);
      }
      const tk = tiks[u.term], v = u.vids.find(x => !S.dead.includes(x.id));
      if (tk && !S.dead.includes(tk.id)) {
        if (!tk.it) tk.it = { t: 'tt', id: tk.id, user: tk.user, c: u.c, term: u.term, title: tk.title, by: tk.by };
        feed.append(makeVideo(tk.it));
      } else if (v) feed.append(makeVideo(v));
      for (const q of u.checks) feed.append(makeQuiz(q));
      // The made check for a term comes one video later, so its note is no longer on screen.
      // The last term's check comes right after it.
      const ask = t => {
        const mq = made && made.get(t);
        if (!mq) return;
        const opts = mq.options.slice();
        for (let j = opts.length - 1; j > 0; j--) { const k = Math.floor(Math.random() * (j + 1)); [opts[j], opts[k]] = [opts[k], opts[j]]; }
        feed.append(makeQuiz({ t: 'quiz', c: made.get(t).c, term: t, question: mq.q, options: opts, answer: opts.indexOf(mq.options[0]), why: mq.why }));
      };
      if (made) {
        if (i > 0) ask(units[i - 1].term);
        if (i === units.length - 1) ask(u.term);
      }
    });
    for (const q of loose) if (q.t === 'quiz' || q.t === 'myth') feed.append(makeQuiz(q));
    feed.append(makeEnd());
    renderSide();
  }

  // ---- side panel and hud ----
  // How much of a chapter you know: each of its terms counts by what you last did with it.
  const WORTH = { new: 0, seen: 0.15, missed: 0.1, got: 0.7, locked: 1 };
  function mastery(id) {
    const mine = units.filter(u => u.c === id && u.term);
    if (!mine.length) return 0;
    return mine.reduce((a, u) => a + WORTH[Memory.state(file, u.term)], 0) / mine.length;
  }

  function renderSide() {
    $('togSound').textContent = 'Sound: ' + (Player.silent ? 'off' : 'on');
    if (!deck) return;
    $('deckTitle').textContent = deck.title;
    $('stSeen').textContent = S.stats.seen;
    $('stQuiz').textContent = S.stats.right + '/' + (S.stats.right + S.stats.wrong);
    $('stBest').textContent = S.stats.best;
    const ul = $('concepts');
    ul.textContent = '';
    for (const c of deck.concepts) {
      const li = el('li'), m = el('div', 'meter'), bar = el('i');
      bar.style.setProperty('--v', mastery(c.id));
      m.append(bar);
      li.append(el('b', '', c.name), m);
      li.title = c.gist || '';
      ul.append(li);
    }
  }

  function renderHud() {
    const e = S ? S.elapsed : 0, left = GOAL - e, t = Math.abs(left);
    $('time').textContent = (left < 0 ? '+' : '') + String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0');
    $('bar').firstElementChild.style.setProperty('--p', Math.min(1, e / GOAL));
    $('bar').setAttribute('aria-valuenow', Math.min(30, Math.floor(e / 60)));
    const n = slides().length - 2;
    $('nav').hidden = cur === 0;
    $('pos').hidden = !(deck && cur > 0 && cur <= n);
    $('pos').textContent = cur + ' / ' + n;
  }

  function renderHome() {
    const box = $('decks');
    box.textContent = '';
    for (const b of $('apps').children) b.setAttribute('aria-pressed', String(b.dataset.app === source));
    // Three buttons per deck, and nothing else: scroll it, watch it on YouTube, or quiz yourself.
    const big = (tag, head, sub) => {
      const b = el(tag, 'deck');
      if (tag === 'button') b.type = 'button';
      b.append(el('b', '', head), el('span', '', sub));
      return b;
    };
    // New decks are built by this PC, so adding a study guide only works on the PC's own copy.
    if (local && typeof Guide !== 'undefined') {
      const add = big('button', '+ Add your study guide', 'A photo or the text. Every term gets a Short and a quick check');
      add.classList.add('add');
      add.onclick = addGuide;
      box.append(add);
    }
    const shown = decks.filter(d => !d.hidden);
    for (const d of shown) {
      const st = loadState(d.file), terms = d.terms || [];
      const row = el('div', 'deckrow');
      const head = el('div', 'dhead');
      const share = el('button', 'share', 'Share');
      share.type = 'button';
      share.setAttribute('aria-label', 'Share ' + d.title);
      share.onclick = () => shareDeck(d);
      head.append(el('p', 'kind', d.title), share);
      row.append(head);
      if (hasShelf(d)) {
        // A deck with book pages is a bookshelf. Its first button is today's book, already picked,
        // so there is never a blank "where do I start?" moment.
        row.append(Shelf.home(d, { state: t => Memory.state(d.file, t), today: todayBook(d, st), open: t => openBook(d.file, t) }));
        row.append(examRow(d.file, terms));
      } else {
        if (terms.length) row.append(...memoryStrip(d.file, terms));
        row.append(examRow(d.file, terms));
        // Terms due from earlier days go first; then it picks up at the term you were on.
        const due = Math.min(12, Memory.due(d.file, terms).length);
        const sub = due ? due + ' from last time first, then ' + (st.at ? 'pick up at ' + st.at : 'keep going')
          : st.at ? 'Pick up at ' + st.at : d.videos + ' videos, one after another';
        const b = big('button', 'Start scrolling', sub);
        b.onclick = () => openDeck(d.file);
        row.append(b);
      }
      if (d.ids && d.ids.length) {
        // One link that hands the whole deck to the YouTube app as a playlist (YouTube takes 50 at
        // most; a bigger deck's second part is in its side panel and on its last slide).
        const total = Math.max(d.videos || 0, d.ids.length);
        const a = big('a', 'Watch the compilation', total > d.ids.length
          ? 'Videos 1-' + d.ids.length + ' of ' + total + ' in order, on YouTube. Part 2 is inside the deck'
          : 'All ' + d.ids.length + ' videos in order, on YouTube');
        a.href = 'https://www.youtube.com/watch_videos?video_ids=' + d.ids.join(',');
        a.target = '_blank';
        a.rel = 'noopener';
        row.append(a);
      }
      const t = big('button', 'Build your quiz', 'Set it up the way your teacher tests');
      t.onclick = async () => { await openDeck(d.file, true); startTest(); };
      row.append(t);
      box.append(row);
    }
    // Offer to install it as an app, unless it already runs as one.
    if (!installed()) {
      if (installEvt) {
        const i = big('button', 'Install the app', 'Its own icon on your home screen. Opens full-screen, no browser bar');
        i.classList.add('add');
        i.onclick = async () => {
          const e = installEvt;
          installEvt = null;
          e.prompt();
          try { await e.userChoice; } catch (err) { /* closed */ }
          renderHome();
        };
        box.prepend(i);
      } else if (iPhone) {
        box.prepend(el('p', 'hint', 'Make it an app: tap the Share button, then Add to Home Screen.'));
      }
    }
    $('homeHint').hidden = shown.length > 0;
    if (!shown.length) $('homeHint').textContent = 'No decks yet. Send Claude a photo of your study guide and your first deck shows up here.';
  }

  // ---- the bookshelf (shelf.js) ----
  const hasShelf = d => typeof Shelf !== 'undefined' && Array.isArray(d.shelf) && d.terms && d.shelf.length === d.terms.length && d.terms.length > 0;
  // Today's book: the one you were in the middle of if it isn't done, otherwise the next one you
  // haven't finished, going on from there in date order.
  function todayBook(d, st) {
    const terms = d.terms, from = Math.max(0, terms.indexOf(st.at));
    for (let k = 0; k < terms.length; k++) {
      const t = terms[(from + k) % terms.length], s = Memory.state(d.file, t);
      if (s === 'new' || s === 'seen') return t;
    }
    return terms[from];
  }
  // A book page covers the screen. Whatever was playing stops, and carries on when it closes.
  async function openBook(f, term) {
    if (Shelf.isOpen || Test.open) return;
    if (file !== f || !deck) await openDeck(f, true);
    if (file !== f || !deck || !deck.books || !deck.books[term]) return;
    $('app').classList.remove('sheet');
    Player.drop(Player.active);
    Shelf.open(deck, term, {
      root: document.querySelector('.stage'),
      order: termList(),
      back: cur > 0 ? 'Back to the video' : 'Shelf',
      watch: t => openDeck(f, false, t),
      exit: () => { if (cur > 0) activate(cur, true); else renderHome(); }
    });
  }

  // What you know in this deck: one square per term in feed order, then the count of each kind.
  function memoryStrip(f, terms) {
    const c = Memory.counts(f, terms);
    const strip = el('div', 'mem');
    strip.setAttribute('role', 'img');
    strip.setAttribute('aria-label', terms.length + ' terms: ' + c.locked + ' locked in, ' + c.got + ' got it, ' + c.missed + ' missed, ' + (c.new + c.seen) + ' to go');
    for (const t of terms) {
      const sq = el('i', Memory.state(f, t));
      sq.title = t;
      strip.append(sq);
    }
    const line = el('p', 'memline');
    const part = (cls, n, text) => {
      if (!n) return;
      const s = el('span');
      s.append(el('i', cls), n + ' ' + text);
      line.append(s);
    };
    part('locked', c.locked, 'locked in');
    part('got', c.got, 'got it');
    part('missed', c.missed, 'missed');
    part('new', c.new + c.seen, 'to go');
    return [strip, line];
  }

  // The exam date, and a daily goal that spreads the unwatched terms over the days left.
  function examRow(f, terms) {
    const wrap = el('div', 'exam');
    const lab = el('label', 'examset');
    const inp = el('input');
    inp.type = 'date';
    inp.value = Memory.exam(f);
    inp.onchange = () => { Memory.setExam(f, inp.value); renderHome(); };
    lab.append(el('span', '', 'Exam day'), inp);
    wrap.append(lab, el('p', 'examtxt', examText(f, terms)));
    return wrap;
  }
  function examText(f, terms) {
    const left = Memory.daysLeft(f);
    if (left === null) return 'Set it and you get a goal for each day.';
    if (left < 0) return "That exam's done. Set the next one.";
    if (left === 0) return 'Exam today. Run your quiz one more time.';
    const days = 'Exam in ' + left + (left === 1 ? ' day.' : ' days.');
    if (!terms.length) return days;
    const c = Memory.counts(f, terms);
    if (!c.new) return days + ' Every term is started. Review and take the quiz.';
    // Counting today's new terms back in keeps the goal steady through the day.
    const per = Math.ceil((c.new + c.today) / left);
    return days + (c.today >= per ? " Today's goal is done (" + c.today + ' new). Review or take the quiz.' : ' About ' + per + ' new terms a day. Today: ' + c.today + ' of ' + per + '.');
  }

  // ---- moving through the feed ----
  function activate(i, force) {
    i = clampI(i);
    if (i === cur && !force) return;
    cur = i;
    const list = slides(), s = list[i], it = s._it;
    Player.focus(s, i);
    const reading = s.classList.contains('mo');
    if (Cards) { if (reading) Cards.play(s); else Cards.stop(); }
    if (tl && it && it.term) tl.setCurrent(it.term);
    $('nav').classList.toggle('low', reading);
    clearTimeout(watchT);
    if (deck && i > 0) {
      S.pos = Math.min(i, list.length - 2);
      // The place to pick up next time is a term, so it survives review cards coming and going.
      if (it && it.term && !it.review && !it.redo) S.at = it.term;
      save();
    }
    if (i === 0) renderHome();
    if (it && (it.t === 'yt' || it.t === 'tt') && !it.seen) {
      watchT = setTimeout(() => {
        if (slides()[cur] !== s || it.seen) return;
        it.seen = true;
        S.stats.seen++;
        if (concept(it.c)) cmOf(it.c).seen++;
        Memory.seen(file, it.term);
        renderSide(); save();
      }, 4000);
    }
    if (s.classList.contains('end') && !s.classList.contains('done')) {
      const c = Memory.counts(file, termList()), all = termList().length;
      s.querySelector('.endStats').textContent = (deck.closing ? deck.closing + ' ' : '') + (c.got + c.locked) + ' of ' + all + ' terms right so far' +
        (c.missed ? '. The ' + c.missed + ' you missed come back next time' : '') + '. Run it back to lock it in.';
    }
    renderHud();
  }

  function go(i, instant) {
    i = clampI(i);
    const top = i * feed.clientHeight;
    if (instant || reduce) { target = null; feed.scrollTop = top; activate(i, true); return; }
    // Start the next video right away, while the slide is still gliding into place.
    target = i;
    clearTimeout(targetT);
    // If the glide has not finished by now, finish it, so the slide and the video never disagree.
    targetT = setTimeout(() => { target = null; feed.scrollTop = cur * feed.clientHeight; }, 900);
    activate(i);
    feed.scrollTo({ top, behavior: 'smooth' });
  }

  // Finger swipes land here: whichever slide fills most of the screen becomes the current one.
  function sync() {
    const h = feed.clientHeight;
    if (!h) return;
    // A resized window, a turned phone or a phone's address bar sliding away changes the height
    // mid-scroll. Never pull the feed back for that: wait for it to settle, then go by where it rests.
    if (h !== lastH) {
      lastH = h;
      clearTimeout(settleT);
      settleT = setTimeout(() => { if (target === null && feed.clientHeight) activate(Math.round(feed.scrollTop / feed.clientHeight)); }, 350);
      return;
    }
    const i = Math.round(feed.scrollTop / h);
    if (target !== null) { if (i === target) target = null; return; }
    activate(i);
  }
  feed.addEventListener('scroll', sync);

  // One wheel flick or trackpad swipe moves exactly one video, never part of one.
  feed.addEventListener('wheel', e => {
    if (e.ctrlKey) return;
    const body = e.target.closest('.body');
    if (body && body.scrollHeight > body.clientHeight + 2) {
      const atEnd = e.deltaY > 0 ? body.scrollTop + body.clientHeight >= body.scrollHeight - 2 : body.scrollTop <= 0;
      if (!atEnd) return;
    }
    e.preventDefault();
    if (lock || Math.abs(e.deltaY) < 10) return;
    lock = true;
    setTimeout(() => { lock = false; }, 650);
    go(cur + (e.deltaY > 0 ? 1 : -1));
  }, { passive: false });

  // Tapping past a reading card's last scene moves on to its video.
  if (Cards) Cards.hooks.past = () => go(cur + 1);

  // The timeline and the test's "Study this" buttons land on a term's reading card.
  function jump(term) {
    const i = slides().findIndex(s => s._it && s._it.term === term);
    if (i < 1) return;
    $('app').classList.remove('sheet');
    go(i, true);
  }

  // Test mode covers the feed. Whatever was playing stops, and picks up again when the test closes.
  function startTest() {
    if (!deck || Test.open) return;
    $('app').classList.remove('sheet');
    Player.drop(Player.active);
    if (Cards) Cards.stop();
    Test.start(document.querySelector('.stage'), deck, {
      exit: () => { if (cur > 0) activate(cur, true); else renderHome(); },
      study: jump,
      // Every quiz answer counts toward what you know, same as the checks in the feed.
      answer: (term, ok) => Memory.answer(file, term, ok)
    });
  }
  $('testBtn').onclick = startTest;

  // Add your study guide: covers the home screen until the deck is built.
  function addGuide() {
    if (Test.open || Guide.open) return;
    $('app').classList.remove('sheet');
    Guide.start(document.querySelector('.stage'), {
      made: async (f, away) => { await boot(); if (away) toast('Your new deck is ready on the home screen.'); },
      open: async f => { await boot(); go(0, true); openDeck(f); }
    });
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) Player.hide(); });
  document.addEventListener('pointerdown', () => { gesture = true; }, true);
  document.addEventListener('keydown', e => {
    gesture = true;
    if (e.metaKey || e.ctrlKey || e.altKey || Test.open || bookOpen() || (typeof Guide !== 'undefined' && Guide.open)) return;
    if (/^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    const k = e.key.toLowerCase();
    const s = slides()[cur];
    if (k === 'arrowdown' || k === 'j' || k === 'pagedown') { e.preventDefault(); go(cur + 1); }
    else if (k === 'arrowup' || k === 'k' || k === 'pageup') { e.preventDefault(); go(cur - 1); }
    else if (k === ' ' && e.target.tagName !== 'BUTTON' && s.classList.contains('vid')) { e.preventDefault(); Player.tap(s); }
    else if (k === ' ' && s.classList.contains('mo')) { e.preventDefault(); Cards.toggle(); }
    else if ((k === 'arrowright' || k === 'arrowleft') && s.classList.contains('mo')) { e.preventDefault(); Cards.step(k === 'arrowright' ? 1 : -1); }
    else if (k === 'm') setSound(Player.silent);
    else if ('abcd'.includes(k) && k.length === 1 && s.classList.contains('quiz')) {
      const b = s.querySelectorAll('.opt')['abcd'.indexOf(k)];
      if (b) b.click();
    }
  });

  function setSound(on) {
    Player.setMuted(!on);
  }
  // The player reports whenever it goes silent or gets its sound back, including when the
  // browser refuses sound by itself, so the buttons always show the truth.
  function soundChanged() {
    feed.classList.toggle('muted', Player.silent);
    $('togSound').textContent = 'Sound: ' + (Player.silent ? 'off' : 'on');
  }

  // ---- scoring ----
  function score(s, ok) {
    const it = s._it, st = S.stats;
    if (ok) { st.right++; st.streak++; st.best = Math.max(st.best, st.streak); } else { st.wrong++; st.streak = 0; }
    if (concept(it.c)) cmOf(it.c)[ok ? 'right' : 'wrong']++;
    Memory.answer(file, it.term, ok);
    if (!ok && !it.redo) {
      const copy = Object.assign({}, it, { redo: true, review: false });
      const list = slides(), i = list.indexOf(s), v = it.review && vidFor(it.term);
      if (v) {
        // A missed review: its video plays again right away, then one more try.
        feed.insertBefore(makeVideo(Object.assign({}, v, { seen: false })), list[i + 1]);
        feed.insertBefore(makeQuiz(copy), list[i + 1]);
      } else {
        // A missed check comes back a few videos later.
        feed.insertBefore(makeQuiz(copy), list[Math.min(i + 5, list.length - 1)]);
      }
    }
    if (ok && st.streak >= 3) toast(st.streak + ' in a row.');
    renderSide(); renderHud(); save();
  }

  // ---- videos that turn out to be unplayable are dropped without anyone having to tap ----
  function dead(s) {
    const it = s._it, list = slides(), i = list.indexOf(s);
    if (!it || i < 0) return;
    if (!S.dead.includes(it.id)) S.dead.push(it.id);
    Player.drop(s);
    s.remove();
    if (i < cur) { cur--; Player.place(); }
    feed.scrollTop = cur * feed.clientHeight;
    if (i === cur) activate(cur, true);
    renderHud(); save();
  }

  Player.init({
    gesture: () => gesture,
    dead,
    skip: s => { if (slides()[cur] === s) go(cur + 1); },
    sound: soundChanged,
    ended: s => {
      if (!auto || slides()[cur] !== s || document.hidden) return false;
      go(cur + 1);
      return true;
    }
  });
  function setAuto(on) {
    auto = on;
    try { localStorage.setItem('doomstudy.auto', on ? 'on' : 'off'); } catch (e) { /* storage is a convenience */ }
    $('togAuto').textContent = 'Auto-scroll: ' + (on ? 'on' : 'off');
    toast(on ? 'Auto-scroll on: the next video starts by itself.' : 'Auto-scroll off: each video repeats until you move on.');
  }
  $('togAuto').textContent = 'Auto-scroll: ' + (auto ? 'on' : 'off');
  $('togAuto').onclick = () => setAuto(!auto);
  // The player sits over a box on the slide, so it has to follow when the window changes size.
  addEventListener('resize', () => Player.place());

  // On the public site there is one app (YouTube) and nobody to send a photo to yet.
  const local = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (!local) { source = 'yt'; $('homeHint').textContent = 'New decks are added by request.'; }

  // ---- installing it as an app ----
  // Android and desktop Chrome hand over an install prompt; an iPhone only installs from Safari's
  // Share menu, so it gets the steps instead.
  let installEvt = null;
  const installed = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const iPhone = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvt = e; if (decks.length) renderHome(); });
  addEventListener('appinstalled', () => { installEvt = null; if (decks.length) renderHome(); });

  // ---- decks ----
  // Deck files normally live in the feeds folder. If they were uploaded next to the app instead,
  // they are found there too.
  async function feedFile(name) {
    const r = await fetch('feeds/' + name, { cache: 'no-store' });
    return r.ok ? r : fetch(name, { cache: 'no-store' });
  }
  // `stay` loads the deck without leaving the home screen (the quiz opens on top of it).
  // `term` starts at that term's video (a book's Watch button).
  async function openDeck(f, stay, term) {
    try {
      if (file !== f || !deck) {
        const r = await feedFile(encodeURIComponent(f));
        if (!r.ok) throw 0;
        const d = await r.json();
        deck = d; file = f; S = loadState(f);
        // The 30-minute clock is per day: each day is a fresh study session.
        const day = Memory.today();
        if (S.day !== day) { S.day = day; S.elapsed = 0; S.doneShown = false; }
        build();
        keepDeck(f);
      }
      if (stay) return;
      const list = slides(), last = list.length - 2;
      if (term) {
        const at = list.findIndex(s => s._it && s._it.term === term && !s._it.review && !s._it.redo);
        if (at >= 1) {
          // You picked this book, so it plays first. Terms due from earlier days come right after
          // it and its check, before the next book.
          let after = at + 1;
          while (after < list.length - 1 && list[after]._it && list[after]._it.term === term) after++;
          review(after);
          go(at, true);
          return;
        }
      }
      let i = S.at ? list.findIndex(s => s._it && s._it.term === S.at && !s._it.review && !s._it.redo) : -1;
      if (i < 1) i = S.pos >= 1 && S.pos <= last ? S.pos : 1;
      go(review(i), true);
    } catch (e) {
      toast("Couldn't open that deck.");
    }
  }

  // ---- terms coming back ----
  // A term's video, for watching it again after a missed review.
  function vidFor(term) {
    const u = unitBy.get(term);
    return u ? u.vids.find(x => !S.dead.includes(x.id)) : null;
  }
  // A check for a term: one of its own, or else "which term is this?" made from its note.
  function checkFor(term) {
    const u = unitBy.get(term);
    if (u && u.checks.length) return Object.assign({}, u.checks[Math.floor(Math.random() * u.checks.length)], { review: true });
    if (!madeQs) madeQs = new Map(Test.termQs(deck, true).map(q => [q.term, q]));
    const mq = madeQs.get(term);
    if (!mq) return null;
    const opts = shuffle(mq.options.slice());
    return { t: 'quiz', c: mq.c, term, question: mq.q, options: opts, answer: opts.indexOf(mq.options[0]), why: mq.why, review: true };
  }
  // Terms from earlier days that are due come first, as quick checks, right where you pick up.
  // Twelve at most, so the review never swallows the session.
  function review(i) {
    if (feed.querySelector('.slide.review')) return i;
    const due = Memory.due(file, termList()).map(checkFor).filter(Boolean).slice(0, 12);
    if (!due.length) return i;
    const at = slides()[i];
    const head = makeNote(due.length + (due.length === 1 ? ' term' : ' terms') + ' from last time, then you pick up where you left off.',
      ['Missed ones come back the next day. Right ones come back a few days later, and that spacing is what makes them stick.', 'Miss one and its video plays again.'], 'Review first');
    head.classList.add('review');
    feed.insertBefore(head, at);
    for (const q of due) feed.insertBefore(makeQuiz(q), at);
    return i;
  }

  // ---- decks on this phone ----
  // A deck opened from a shared link stays on this phone's home screen, even if it isn't listed.
  const MINE = 'doomstudy.mine';
  function keepDeck(f) {
    if (decks.some(d => d.file === f && !d.hidden)) return;
    const withVid = units.filter(u => u.vid);
    const entry = { file: f, title: deck.title, videos: withVid.length, ids: withVid.slice(0, 50).map(u => u.vid), terms: withVid.map(u => u.term).filter(Boolean) };
    // Same shelf data the deck list carries (publish.ps1), so a shared deck shows as a bookshelf too.
    if (deck.books) {
      entry.shelf = withVid.filter(u => u.term).map(u => {
        const b = deck.books[u.term] || {};
        return [deck.concepts.findIndex(c => c.id === u.c), b.short || u.term, b.hc || 0, b.q || ''];
      });
      entry.eras = deck.concepts.map(c => c.name);
    }
    decks = decks.filter(d => d.file !== f).concat(entry);
    try {
      const mine = JSON.parse(localStorage.getItem(MINE) || '[]').filter(d => d.file !== f);
      mine.push(entry);
      localStorage.setItem(MINE, JSON.stringify(mine));
    } catch (e) { /* storage is a convenience */ }
  }

  async function boot() {
    try {
      const r = await feedFile('index.json');
      decks = r.ok ? await r.json() : [];
    } catch (e) { decks = []; }
    if (!Array.isArray(decks)) decks = [];
    let mine = [];
    try { mine = JSON.parse(localStorage.getItem(MINE) || '[]'); } catch (e) { /* none kept */ }
    for (const m of Array.isArray(mine) ? mine : []) {
      const d = decks.find(x => x.file === m.file);
      if (d) d.hidden = false; else if (m && m.file) decks.push(m);
    }
    renderHome();
    await fromLink();
  }
  // A shared link (...#deck=file.json) opens that deck straight away, also when the app is open.
  async function fromLink() {
    const m = /[#&]deck=([^&]+)/.exec(location.hash);
    if (!m) return;
    history.replaceState(null, '', location.pathname + location.search);
    await openDeck(decodeURIComponent(m[1]));
  }
  addEventListener('hashchange', fromLink);

  async function shareDeck(d) {
    const url = location.origin + location.pathname + '#deck=' + encodeURIComponent(d.file);
    if (navigator.share) {
      try { await navigator.share({ title: 'Study Time!', text: 'Study ' + d.title + ' with me on Study Time!', url }); } catch (e) { /* closed */ }
      return;
    }
    try { await navigator.clipboard.writeText(url); toast('Link copied. Send it to your class.'); } catch (e) { toast(url); }
  }

  // Switching apps rebuilds the open deck and lands on the same term.
  function setSource(v) {
    if (v === source) return;
    source = v;
    try { localStorage.setItem('doomstudy.app', v); } catch (e) { /* storage is a convenience */ }
    renderHome();
    if (!deck) return;
    const at = slides()[cur], term = at && at._it && at._it.term;
    build();
    const i = term ? slides().findIndex(s => s._it && s._it.term === term) : -1;
    if (cur > 0) go(i > 0 ? i : 1, true);
  }
  for (const b of $('apps').children) b.onclick = () => setSource(b.dataset.app);

  $('navUp').onclick = () => go(cur - 1);
  $('navDown').onclick = () => go(cur + 1);
  $('togSound').onclick = () => setSound(Player.silent);
  $('allDecks').onclick = () => { $('app').classList.remove('sheet'); renderHome(); go(0); };
  $('openSide').onclick = () => $('app').classList.add('sheet');
  $('closeSide').onclick = () => $('app').classList.remove('sheet');

  // The session clock runs only while a deck slide is on screen and the tab is visible.
  setInterval(() => {
    if (!deck || cur === 0 || document.hidden) return;
    S.elapsed++;
    renderHud();
    if (S.elapsed % 10 === 0) save();
    if (S.elapsed >= GOAL && !S.doneShown) {
      S.doneShown = true;
      const list = slides();
      feed.insertBefore(makeDone(), list[Math.min(cur + 1, list.length - 1)]);
      save();
    }
  }, 1000);

  renderHud();
  boot();
})();
