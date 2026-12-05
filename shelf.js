// The bookshelf. A deck with book pages (deck.books) shows on the home screen as a shelf: one spine
// per term, by chapter, with today's book picked out so there is always an obvious place to start.
// Tapping a spine opens its book page: the question it answers, what was happening at the time, a
// map of what it grew out of and what it led to, and three ways in (watch its video, read its
// Wikipedia page, or ask Claude). Carries its own styles, like test.js.
const Shelf = (() => {
  // Bookcloth colors, one per chapter.
  const CL = ['#9a4a2f', '#66652a', '#2f4f72', '#6e3b62', '#2f6250', '#7a2530', '#3f3f68'];
  const color = i => CL[((i % CL.length) + CL.length) % CL.length];
  const GOLD = '#d4ad55';
  const CSS = `
.sh { display: grid; gap: 12px; }
.sh-ask { margin: 0; font: 800 1.55rem/1.05 var(--display); letter-spacing: -.02em; text-wrap: balance; }
.sh-today { position: relative; display: grid; gap: 5px; text-align: left; border: 2px solid var(--pen); border-radius: 16px; padding: 18px 18px 16px; background: var(--cl); color: #fbf3e2; box-shadow: 5px 5px 0 var(--pen), inset 0 0 0 7px var(--cl), inset 0 0 0 8px ${GOLD}; cursor: pointer; }
.sh-tk { font: 700 .72rem/1.2 var(--body); letter-spacing: .12em; text-transform: uppercase; color: #ecd08a; }
.sh-today b { font: 800 1.6rem/1.05 var(--display); letter-spacing: -.02em; }
.sh-tq { font: 600 1.02rem/1.3 var(--body); }
.sh-open { justify-self: start; margin-top: 6px; background: #fbf3e2; color: var(--pen); border-radius: 99px; padding: 8px 16px; font: 800 .95rem/1 var(--display); }
.sh-or { margin: 4px 0 0; font: 700 .9rem/1.3 var(--body); }
.sh-era { display: grid; gap: 3px; }
.sh-el { margin: 0; font: 700 .68rem/1.2 var(--body); letter-spacing: .1em; text-transform: uppercase; opacity: .72; }
.sh-row { display: flex; align-items: flex-end; gap: 2px; padding: 12px 3px 0; border-bottom: 7px solid #6b4a2f; box-shadow: 0 3px 0 rgba(23, 20, 31, .18); }
.sh-sp { position: relative; flex: 1 1 0; min-width: 0; max-width: 38px; padding: 14px 0 16px; border: 0; border-radius: 3px 3px 1px 1px; background: var(--cl); color: #fbf3e2; display: flex; align-items: center; justify-content: center; overflow: hidden; cursor: pointer; box-shadow: inset -3px 0 0 rgba(0, 0, 0, .22), inset 2px 0 0 rgba(255, 255, 255, .12); transition: transform .15s; }
.sh-sp span { writing-mode: vertical-rl; font: 700 .66rem/1 var(--body); letter-spacing: .02em; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-height: 100%; }
.sh-sp.hc::before { content: ""; position: absolute; left: 3px; right: 3px; bottom: 6px; height: 2px; background: ${GOLD}; box-shadow: 0 -4px 0 ${GOLD}; }
.sh-sp:not(.new)::after { content: ""; position: absolute; top: 0; right: 3px; width: 6px; height: 15px; background: var(--rb); clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 72%, 0 100%); }
.sh-sp.seen { --rb: rgba(251, 243, 226, .7); }
.sh-sp.got { --rb: var(--hl-mint); }
.sh-sp.missed { --rb: var(--bad); }
.sh-sp.locked { --rb: var(--hl-yellow); }
.sh-sp.now { transform: translateY(-9px); outline: 3px solid var(--pen); outline-offset: 1px; }
.sh-sp:hover { filter: brightness(1.18); }
.sh-sp:focus-visible { outline: 3px solid var(--pen); outline-offset: 2px; }
.sh-key { display: flex; flex-wrap: wrap; gap: 4px 12px; font: 700 .82rem/1.2 var(--body); }
.sh-key span { display: inline-flex; align-items: center; gap: 5px; white-space: nowrap; }
.sh-key i { width: 7px; height: 13px; background: var(--rb); clip-path: polygon(0 0, 100% 0, 100% 100%, 50% 72%, 0 100%); }
.sh-key .seen { --rb: #b9ae99; }
.sh-key .got { --rb: var(--hl-mint); box-shadow: inset 0 0 0 1px var(--pen); }
.sh-key .missed { --rb: var(--bad); }
.sh-key .locked { --rb: var(--hl-yellow); box-shadow: inset 0 0 0 1px var(--pen); }

.bk { position: absolute; inset: 0; z-index: 30; display: flex; flex-direction: column; color: var(--pen); background: var(--paper); }
.bk-top { display: flex; align-items: center; justify-content: space-between; gap: 8px; padding: 11px 14px; border-bottom: 2px solid var(--pen); }
.bk-x { border: 2px solid var(--pen); background: none; color: var(--pen); border-radius: 99px; padding: 7px 14px; font: 700 .88rem/1 var(--body); cursor: pointer; }
.bk-n { font: 700 .72rem/1.2 var(--body); letter-spacing: .12em; text-transform: uppercase; }
.bk-body { flex: 1; min-height: 0; overflow-y: auto; overscroll-behavior: contain; padding-bottom: 22px; }
.bk-cover { background: var(--cl); color: #fbf3e2; padding: 18px 20px 24px; box-shadow: inset 0 -8px 0 var(--cl), inset 0 -9px 0 ${GOLD}; }
.bk-era { margin: 0 0 12px; font: 700 .72rem/1.2 var(--body); letter-spacing: .12em; text-transform: uppercase; color: #ecd08a; }
.bk-who { display: flex; gap: 14px; align-items: flex-end; }
.bk-pic, .bk-mono { width: 86px; height: 106px; flex: none; border: 3px solid #fbf3e2; border-radius: 8px; background: rgba(255, 255, 255, .1); }
.bk-pic { object-fit: cover; object-position: center 20%; }
.bk-mono { display: grid; place-items: center; font: 800 2.6rem/1 var(--display); }
.bk-t { margin: 0; font: 800 1.9rem/1.02 var(--display); letter-spacing: -.02em; text-wrap: balance; }
.bk-life { margin: 6px 0 0; font: 600 .92rem/1.3 var(--body); opacity: .92; }
.bk-hc { margin: 12px 0 0; font: 700 .78rem/1.2 var(--body); color: #ecd08a; }
.bk-sec { display: grid; gap: 6px; padding: 18px 20px 0; }
.bk-k { margin: 0; font: 700 .72rem/1.2 var(--body); letter-spacing: .13em; text-transform: uppercase; color: var(--cl); }
.bk-qq { margin: 0; font: 800 1.45rem/1.15 var(--display); letter-spacing: -.015em; text-wrap: balance; }
.bk-p { margin: 0; font: 500 1.02rem/1.45 var(--body); }
.bk-map { position: relative; display: grid; justify-items: center; gap: 24px; padding: 6px 0 4px; }
.bk-lines { position: absolute; left: 0; top: 0; pointer-events: none; overflow: visible; }
.bk-lines path { fill: none; stroke: var(--cl); stroke-width: 2; opacity: .5; }
.bk-ml { justify-self: start; margin: 0 0 -16px; font: 700 .66rem/1 var(--body); letter-spacing: .12em; text-transform: uppercase; opacity: .6; }
.bk-row { position: relative; display: flex; flex-wrap: wrap; justify-content: center; gap: 8px; width: 100%; }
.bk-chip { position: relative; display: grid; gap: 1px; text-align: left; background: #fff9ec; color: var(--pen); border: 2px solid var(--pen); border-left: 7px solid var(--c2); border-radius: 10px; padding: 6px 10px; cursor: pointer; }
.bk-chip b { font: 700 .9rem/1.15 var(--body); }
.bk-chip small { font: 600 .72rem/1.2 var(--body); opacity: .7; }
.bk-me { position: relative; display: flex; flex-direction: column; align-items: center; gap: 6px; }
.bk-me img, .bk-me .m { width: 66px; height: 66px; border-radius: 50%; object-fit: cover; object-position: center 20%; border: 3px solid var(--cl); background: var(--paper); }
.bk-me .m { display: grid; place-items: center; font: 800 1.6rem/1 var(--display); color: var(--cl); }
.bk-me b { background: var(--cl); color: #fbf3e2; border-radius: 99px; padding: 6px 13px; font: 800 1rem/1.1 var(--display); text-align: center; }
.bk-ideas { flex-wrap: nowrap; align-items: flex-start; }
.bk-idea { position: relative; flex: 1 1 0; max-width: 11em; background: var(--paper); border: 2px solid var(--cl); border-radius: 14px; padding: 7px 8px; font: 700 .86rem/1.2 var(--body); text-align: center; }
.bk-read { justify-self: start; display: inline-flex; gap: 6px; align-items: center; color: var(--pen); font: 700 .98rem/1.3 var(--body); text-decoration-color: var(--cl); text-underline-offset: 3px; }
.bk-turn { display: flex; justify-content: space-between; gap: 10px; padding: 24px 20px 0; }
.bk-turn button { max-width: 48%; border: 2px solid var(--pen); background: none; color: var(--pen); border-radius: 99px; padding: 8px 12px; font: 700 .84rem/1.2 var(--body); cursor: pointer; }
.bk-turn button:only-child { margin-left: auto; }
.bk-credit { margin: 0; padding: 16px 20px 0; font: 600 .74rem/1.3 var(--body); opacity: .65; }
.bk-credit a { color: inherit; }
.bk-go { display: grid; grid-template-columns: 1.35fr 1fr 1fr; gap: 8px; padding: 10px 12px 12px; border-top: 2px solid var(--pen); background: var(--paper); }
.bk-play, .bk-btn { min-height: 48px; border-radius: 14px; display: flex; align-items: center; justify-content: center; gap: 6px; text-align: center; cursor: pointer; }
.bk-play { border: 0; background: var(--pen); color: var(--paper); font: 800 1rem/1.1 var(--display); padding: 8px; }
.bk-play svg { width: 15px; height: 15px; fill: currentColor; flex: none; }
.bk-pw { display: grid; text-align: left; }
.bk-pw b { font: 800 1.05rem/1.05 var(--display); }
.bk-pw small { font: 600 .72rem/1.2 var(--body); opacity: .8; }
.bk-btn { border: 2px solid var(--pen); background: #fff9ec; color: var(--pen); text-decoration: none; font: 700 .88rem/1.15 var(--body); padding: 6px; }
.bookbtn { border: 1.5px solid currentColor; background: none; color: inherit; border-radius: 99px; padding: 3px 10px; font: 700 .72rem/1.3 var(--body); letter-spacing: .04em; cursor: pointer; }`;
  const sheet = document.createElement('style');
  sheet.textContent = CSS;
  document.head.append(sheet);

  const NS = 'http://www.w3.org/2000/svg';
  let box = null, hooks = {}, deck = null, order = [], at = '', cOf = new Map(), ro = null;

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  const yearText = y => (y == null ? '' : y < 0 ? -y + ' BC' : String(y));
  // A steady, slightly different height per spine, so the shelf looks like real books.
  const tall = t => { let h = 0; for (const ch of t) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return 86 + h % 22; };
  const WORDS = { new: '', seen: ', watched', got: ', got it', missed: ', missed', locked: ', locked in' };

  // ---- the shelf on the home screen ----
  // entry: the deck's index entry { terms, shelf: [[chapter, short, hc, question]], eras }.
  // opts: { state(term), today: term, open(term) }
  function home(entry, opts) {
    const wrap = el('div', 'sh'), terms = entry.terms, sh = entry.shelf, eras = entry.eras || [];
    const ti = Math.max(0, terms.indexOf(opts.today));
    wrap.append(el('h2', 'sh-ask', 'What are we learning about today?'));
    const today = el('button', 'sh-today');
    today.type = 'button';
    today.style.setProperty('--cl', color(sh[ti][0]));
    today.append(el('span', 'sh-tk', "Today's book · " + (ti + 1) + ' of ' + terms.length), el('b', '', terms[ti]));
    if (sh[ti][3]) today.append(el('span', 'sh-tq', sh[ti][3]));
    today.append(el('span', 'sh-open', 'Open it'));
    today.onclick = () => opts.open(terms[ti]);
    wrap.append(today, el('p', 'sh-or', 'Or pick any book off the shelf.'));
    // One plank per chapter, in date order.
    const count = { seen: 0, got: 0, missed: 0, locked: 0 };
    let row = null, cur = -1;
    terms.forEach((t, i) => {
      const [c, short, hc] = sh[i];
      if (c !== cur) {
        cur = c;
        const era = el('div', 'sh-era');
        row = el('div', 'sh-row');
        era.append(el('p', 'sh-el', eras[c] || ''), row);
        wrap.append(era);
      }
      const st = opts.state(t);
      if (st in count) count[st]++;
      const b = el('button', 'sh-sp ' + st + (hc ? ' hc' : '') + (i === ti ? ' now' : ''));
      b.type = 'button';
      b.style.setProperty('--cl', color(c));
      // Tall enough for its name, which runs down the spine.
      b.style.height = Math.max(tall(t), Math.ceil(short.length * 6.7 + 34)) + 'px';
      b.title = t;
      b.setAttribute('aria-label', t + (WORDS[st] || '') + (hc ? ', Harvard Classics volume ' + hc : ''));
      b.append(el('span', '', short));
      b.onclick = () => opts.open(t);
      row.append(b);
    });
    // The ribbons: what you have done with each book.
    const key = el('p', 'sh-key');
    const part = (cls, n, text) => { if (!n) return; const s = el('span'); s.append(el('i', cls), n + ' ' + text); key.append(s); };
    part('seen', count.seen, 'watched');
    part('got', count.got, 'got it');
    part('missed', count.missed, 'missed');
    part('locked', count.locked, 'locked in');
    const left = terms.length - count.seen - count.got - count.missed - count.locked;
    key.append(el('span', '', left + ' to go'));
    wrap.append(key);
    return wrap;
  }

  // ---- the book page ----
  // hooks: { root, order: terms in feed order, back: label, watch(term), exit() }
  function open(d, term, h) {
    close(true);
    deck = d;
    hooks = h || {};
    order = (hooks.order || Object.keys(d.books)).filter(t => d.books[t]);
    cOf = new Map();
    for (const it of d.items || []) if (it.term && !cOf.has(it.term)) cOf.set(it.term, d.concepts.findIndex(c => c.id === it.c));
    box = el('div', 'bk');
    box.setAttribute('role', 'dialog');
    box.setAttribute('aria-modal', 'true');
    (hooks.root || document.body).append(box);
    addEventListener('keydown', onKey);
    show(term);
  }

  function onKey(e) {
    if (!box) return;
    if (e.key === 'Escape') { e.preventDefault(); close(); }
    else if (e.key === 'ArrowRight' && e.target.tagName !== 'INPUT') turn(1);
    else if (e.key === 'ArrowLeft' && e.target.tagName !== 'INPUT') turn(-1);
  }
  function turn(n) {
    const i = order.indexOf(at) + n;
    if (i >= 0 && i < order.length) show(order[i]);
  }

  function chip(t) {
    const b = deck.books[t], c = el('button', 'bk-chip');
    c.type = 'button';
    c.style.setProperty('--c2', color(cOf.get(t)));
    c.append(el('b', '', b.short || t), el('small', '', yearText(deck.motion && deck.motion[t] ? deck.motion[t].when.y1 : null)));
    c.title = t;
    c.onclick = () => show(t);
    return c;
  }

  function show(term) {
    const b = deck.books[term];
    if (!b) return;
    at = term;
    const ci = cOf.get(term), n = order.indexOf(term);
    box.style.setProperty('--cl', color(ci));
    box.setAttribute('aria-label', term);
    box.textContent = '';
    if (ro) { ro.disconnect(); ro = null; }

    const top = el('div', 'bk-top');
    const x = el('button', 'bk-x', '← ' + (hooks.back || 'Shelf'));
    x.type = 'button';
    x.onclick = () => close();
    top.append(x, el('span', 'bk-n', 'Book ' + (n + 1) + ' of ' + order.length));

    const body = el('div', 'bk-body');
    // The cover: who or what, when and where, and the Harvard Classics volume.
    const cover = el('header', 'bk-cover');
    cover.append(el('p', 'bk-era', (deck.concepts[ci] || {}).name || ''));
    const who = el('div', 'bk-who');
    if (b.img) {
      const img = el('img', 'bk-pic');
      img.src = b.img;
      img.alt = '';
      img.onerror = () => img.replaceWith(el('div', 'bk-mono', term.charAt(0)));
      who.append(img);
    } else who.append(el('div', 'bk-mono', term.charAt(0)));
    const name = el('div');
    name.append(el('h2', 'bk-t', term), el('p', 'bk-life', b.life || ''));
    who.append(name);
    cover.append(who);
    if (b.hc) cover.append(el('p', 'bk-hc', 'Harvard Classics, volume ' + b.hc));

    const sec = (k, ...kids) => { const s = el('section', 'bk-sec'); s.append(el('p', 'bk-k', k), ...kids); return s; };
    body.append(cover, sec("Today's question", el('p', 'bk-qq', b.q)));
    const note = deck.notes && deck.notes[term];
    if (note) body.append(sec('The story', el('p', 'bk-p', note)));

    // The map: what it grew out of, the book itself and its big ideas, and what it led to.
    const map = el('div', 'bk-map');
    const lines = document.createElementNS(NS, 'svg');
    lines.setAttribute('class', 'bk-lines');
    lines.setAttribute('aria-hidden', 'true');
    map.append(lines);
    const before = (b.from || []).filter(t => deck.books[t]);
    // What came after: books that name this one first come first, then by date. Five at most.
    const after = order.filter(t => (deck.books[t].from || []).includes(term))
      .sort((p, q) => (deck.books[p].from.indexOf(term) > 0) - (deck.books[q].from.indexOf(term) > 0) || order.indexOf(p) - order.indexOf(q))
      .slice(0, 5);
    let rowB = null, rowA = null;
    if (before.length) {
      rowB = el('div', 'bk-row');
      before.forEach(t => rowB.append(chip(t)));
      map.append(el('p', 'bk-ml', 'Grew out of'), rowB);
    }
    const me = el('div', 'bk-me');
    if (b.img) {
      const im = el('img');
      im.src = b.img;
      im.alt = '';
      im.onerror = () => im.replaceWith(el('span', 'm', term.charAt(0)));
      me.append(im);
    } else me.append(el('span', 'm', term.charAt(0)));
    me.append(el('b', '', b.short || term));
    map.append(me);
    const ideas = el('div', 'bk-row bk-ideas');
    (b.ideas || []).forEach(t => ideas.append(el('span', 'bk-idea', t)));
    map.append(ideas);
    if (after.length) {
      rowA = el('div', 'bk-row');
      after.forEach(t => rowA.append(chip(t)));
      map.append(el('p', 'bk-ml', 'Led to'), rowA);
    }
    body.append(sec('The map', map));
    if (b.today) body.append(sec('Where you see it today', el('p', 'bk-p', b.today)));
    if (b.read) {
      const a = el('a', 'bk-read', b.read.t + ' →');
      a.href = b.read.u;
      a.target = '_blank';
      a.rel = 'noopener';
      body.append(sec('Read the real thing, free', a));
    }
    // Turning pages, in date order.
    const turnRow = el('div', 'bk-turn');
    const prev = order[n - 1], next = order[n + 1];
    if (prev) { const p = el('button', '', '← ' + (deck.books[prev].short || prev)); p.type = 'button'; p.onclick = () => turn(-1); turnRow.append(p); }
    if (next) { const q = el('button', '', (deck.books[next].short || next) + ' →'); q.type = 'button'; q.onclick = () => turn(1); turnRow.append(q); }
    body.append(turnRow);
    if (b.img && b.credit) {
      const cr = el('p', 'bk-credit', 'Picture: ');
      const a = el('a', '', 'Wikimedia Commons');
      a.href = b.credit;
      a.target = '_blank';
      a.rel = 'noopener';
      cr.append(a);
      body.append(cr);
    }

    // Three ways in, always on screen.
    const go = el('div', 'bk-go');
    const play = el('button', 'bk-play');
    play.type = 'button';
    play.innerHTML = '<svg viewBox="0 0 24 24"><path d="M7 4l13 8-13 8z"/></svg>';
    const words = el('span', 'bk-pw');
    words.append(el('b', '', 'Watch'), el('small', '', (b.min || 1) + ' min video'));
    play.append(words);
    play.onclick = () => { const t = at, h = hooks; close(true); if (h.watch) h.watch(t); };
    const link = (text, href) => { const a = el('a', 'bk-btn', text); a.href = href; a.target = '_blank'; a.rel = 'noopener'; return a; };
    go.append(play, link('Read the page', b.wiki), link('Ask Claude', askClaude(term, b)));

    box.append(top, body, go);
    body.scrollTop = 0;
    x.focus({ preventScroll: true });

    const draw = () => drawMap(map, lines, rowB, me, ideas, rowA);
    requestAnimationFrame(draw);
    ro = new ResizeObserver(draw);
    ro.observe(map);
    if (document.fonts) document.fonts.ready.then(() => { if (box) draw(); });
  }

  // Curves from what it grew out of into the book, from the book to each idea, and from the ideas
  // (gathered at one point) to what it led to.
  function drawMap(map, svg, rowB, me, ideas, rowA) {
    if (!map.isConnected) return;
    const m = map.getBoundingClientRect();
    if (!m.width) return;
    svg.setAttribute('width', m.width);
    svg.setAttribute('height', m.height);
    svg.setAttribute('viewBox', '0 0 ' + m.width + ' ' + m.height);
    const pt = (e, edge) => { const r = e.getBoundingClientRect(); return [r.left - m.left + r.width / 2, (edge === 'top' ? r.top : r.bottom) - m.top]; };
    const curve = (a, z) => { const y = (a[1] + z[1]) / 2; return 'M' + a[0] + ' ' + a[1] + 'C' + a[0] + ' ' + y + ' ' + z[0] + ' ' + y + ' ' + z[0] + ' ' + z[1]; };
    const d = [];
    if (rowB) for (const c of rowB.children) d.push(curve(pt(c, 'bottom'), pt(me, 'top')));
    for (const i of ideas.children) d.push(curve(pt(me, 'bottom'), pt(i, 'top')));
    if (rowA) {
      const low = Math.max(...[...ideas.children].map(i => pt(i, 'bottom')[1]));
      const hub = [m.width / 2, low + 10];
      for (const i of ideas.children) d.push(curve(pt(i, 'bottom'), hub));
      for (const c of rowA.children) d.push(curve(hub, pt(c, 'top')));
    }
    svg.innerHTML = d.map(p => '<path d="' + p + '"/>').join('');
  }

  // A ready-made prompt for Claude: the history first, then the ideas, then a quick self-check.
  function askClaude(term, b) {
    const q = "I'm studying philosophy through history, starting from zero. Teach me about " + term + ' (' + (b.life || '') + ') in about five minutes. ' +
      'Start with what was happening in the world at the time. Then explain the big ideas in plain words: ' + (b.ideas || []).join('; ') + '. ' +
      'Along the way, answer this question: ' + b.q + ' Give one example of where I would see it today, and end with three quick questions to check that I understood.';
    return 'https://claude.ai/new?q=' + encodeURIComponent(q);
  }

  function close(quiet) {
    if (!box) return;
    if (ro) { ro.disconnect(); ro = null; }
    removeEventListener('keydown', onKey);
    box.remove();
    box = null;
    if (!quiet && hooks.exit) hooks.exit();
  }

  return { home, open, close, get isOpen() { return !!box; } };
})();
