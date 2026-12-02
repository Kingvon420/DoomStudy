// The quiz builder: you set the quiz up the way your teacher asks, and it is built from the deck.
// Shared by the app and the phone page, so it carries its own styles.
const Test = (() => {
  const CSS = `
.tm { position: absolute; inset: 0; z-index: 30; display: flex; flex-direction: column; color: var(--pen); background-color: var(--paper); background-image: repeating-linear-gradient(transparent 0 33px, var(--rule) 33px 34px); }
.tm-top { display: flex; align-items: center; gap: 8px; padding: 12px 14px 4px; }
.tm-pill { background: var(--pen); color: var(--paper); border-radius: 99px; padding: 5px 10px; font: 700 .76rem/1.2 var(--body); font-variant-numeric: tabular-nums; white-space: nowrap; }
.tm-pill.low { background: var(--bad); }
.tm-bar { flex: 1; min-width: 0; height: 5px; border-radius: 99px; background: var(--wash); border: 1px solid var(--pen); overflow: hidden; }
.tm-bar i { display: block; height: 100%; width: calc(var(--p, 0) * 100%); background: var(--pen); }
.tm-x { border: 0; background: none; color: var(--pen); font: 700 .8rem/1 var(--body); text-decoration: underline; cursor: pointer; padding: 6px; }
.tm-body { flex: 1; min-height: 0; overflow-y: auto; display: flex; flex-direction: column; gap: 14px; padding: 14px 22px 26px; }
.tm-body::before, .tm-body::after { content: ""; flex: 1; }
.tm-body.list::before, .tm-body.list::after { display: none; }
.tm-body p, .tm-body h2, .tm-body h3 { margin: 0; }
.tm-k { font: 700 .74rem/1.2 var(--body); letter-spacing: .13em; text-transform: uppercase; }
.tm-q { font: 800 1.45rem/1.14 var(--display); letter-spacing: -.02em; text-wrap: balance; }
.tm-big { font: 800 2.4rem/1 var(--display); letter-spacing: -.02em; }
.tm-score { font: 800 4.4rem/.9 var(--display); letter-spacing: -.04em; font-variant-numeric: tabular-nums; }
.tm-p { font: 600 1.02rem/1.35 var(--body); }
.tm-opts { display: grid; gap: 9px; }
.tm-opt { text-align: left; padding: 13px 14px; border: 2px solid var(--pen); border-radius: 14px; background: var(--wash); color: var(--pen); font: 600 1rem/1.25 var(--body); cursor: pointer; }
.tm-opt.on { background: var(--pen); color: var(--paper); }
.tm-opt:disabled { cursor: default; opacity: .55; }
.tm-opt.ok, .tm-opt.bad { opacity: 1; color: var(--paper); border-color: transparent; }
.tm-opt.ok { background: var(--good); }
.tm-opt.bad { background: var(--bad); }
.tm-why { font: 600 1rem/1.3 var(--body); background: var(--pen); color: var(--paper); padding: 12px 14px; border-radius: 14px; }
.tm-btn { border: 0; border-radius: 99px; background: var(--pen); color: var(--paper); font: 800 1rem/1 var(--display); padding: 14px 20px; cursor: pointer; align-self: flex-start; }
.tm-btn.ghost { background: none; color: var(--pen); border: 2px solid var(--pen); padding: 10px 14px; font-size: .88rem; }
.tm-btn:disabled { opacity: .45; cursor: default; }
.tm-row { display: flex; flex-wrap: wrap; gap: 8px; }
.tm-set { display: grid; gap: 8px; }
.tm-chip { border: 2px solid var(--pen); border-radius: 99px; background: var(--wash); color: var(--pen); font: 700 .9rem/1.15 var(--body); padding: 9px 14px; cursor: pointer; text-align: left; }
.tm-chip.on { background: var(--pen); color: var(--paper); }
.tm-chs { display: grid; gap: 6px; }
.tm-ch { display: flex; justify-content: space-between; gap: 12px; font: 600 .95rem/1.25 var(--body); border-bottom: 2px solid var(--pen); padding-bottom: 5px; }
.tm-ch b { font-variant-numeric: tabular-nums; white-space: nowrap; }
.tm-miss { display: grid; gap: 6px; border-top: 2px solid var(--pen); padding-top: 12px; justify-items: start; }
.tm-miss h3 { font: 800 1.05rem/1.2 var(--display); }
.tm-no { color: var(--bad); font-weight: 700; }
.tm-yes { color: var(--good); font-weight: 700; }`;
  const sheet = document.createElement('style');
  sheet.textContent = CSS;
  document.head.append(sheet);

  const PER = 30;
  // The ways a teacher can ask. Each one is built from a different part of the deck.
  const TYPES = [
    ['who', 'Who did it'],
    ['what', 'What they did'],
    ['term', 'Name the term'],
    ['why', 'Why it mattered'],
    ['tf', 'True or false']
  ];
  let box = null, tick = 0, hooks = {}, deck = null, cfg = null, Q = [], given = [], at = 0, left = 0;

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function shuffle(a) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const clock = s => String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');

  // ---- the saved setup, one per deck ----
  const cfgKey = () => 'doomstudy.quiz.' + deck.title;
  function recipe() {
    const all = (deck.concepts || []).map(c => c.id);
    const base = { types: ['who', 'what', 'why'], ch: all, n: 25, hard: true, exam: true };
    try {
      const j = JSON.parse(localStorage.getItem(cfgKey()));
      if (j && Array.isArray(j.types) && Array.isArray(j.ch)) {
        const types = j.types.filter(t => TYPES.some(x => x[0] === t)), ch = j.ch.filter(c => all.includes(c));
        return { types: types.length ? types : base.types, ch: ch.length ? ch : all, n: [10, 25, 40].includes(j.n) ? j.n : 25, hard: j.hard !== false, exam: j.exam !== false };
      }
    } catch (e) { /* no saved setup */ }
    return base;
  }
  function keep() {
    try { localStorage.setItem(cfgKey(), JSON.stringify(cfg)); } catch (e) { /* a convenience only */ }
  }

  // ---- question makers ----
  // Wrong answers come from the same chapter first when the quiz is hard, so they are the ones
  // most easily mixed up; from other chapters first when it is not.
  const near = (pool, c, hard) => {
    const same = shuffle(pool.filter(x => x.c === c)), far = shuffle(pool.filter(x => x.c !== c));
    return hard ? same.concat(far) : far.concat(same);
  };

  // A history deck connects people to events. A deck for another subject names its own pair in
  // `words` (a term and what it means, a cause and its effect), and the questions follow.
  const words = d => Object.assign({
    whoLabel: 'Who did it', whatLabel: 'What they did', whoQ: 'Who goes with this? ', whatQ: '. Which one is theirs?',
    tied: 'Every person is tied to their event.'
  }, d.words || {});

  // Connect each person to their event, in both directions, and as a true-or-false claim.
  // Dates are never asked.
  function linkQs(d, hard) {
    const L = d.links || [], W = words(d);
    const others = (l, key) => {
      const pool = L.filter(x => x !== l && x[key] !== l[key] && !(l.also || []).includes(x.p) && !(x.also || []).includes(l.p));
      return [...new Set(near(pool, l.c, hard).map(x => x[key]))].slice(0, 3);
    };
    return L.map(l => {
      const why = l.p + ': ' + l.why;
      const lie = Math.random() < 0.5 ? others(l, 'p')[0] : null;
      return {
        c: l.c,
        who: { c: l.c, term: l.term, q: W.whoQ + l.e, options: [l.p].concat(others(l, 'p')), answer: 0, why },
        what: { c: l.c, term: l.term, q: l.p + W.whatQ, options: [l.e].concat(others(l, 'e')), answer: 0, why },
        tf: { c: l.c, term: l.term, q: 'True or false? ' + (lie || l.p) + ': ' + l.e + '.', options: ['True', 'False'], answer: lie ? 1 : 0, why, fixed: true }
      };
    });
  }

  // Blanks out the term's own words in its note ("mitochondrion" counts for "Mitochondria"),
  // so the note never gives its own answer away.
  function mask(term, note) {
    let out = note;
    for (const w of term.toLowerCase().split(/[^a-z0-9]+/)) {
      if (w.length < 4 || ['the', 'and', 'with', 'from'].includes(w)) continue;
      const stem = w.length > 6 ? w.slice(0, -3) : w;
      out = out.replace(new RegExp('\\b' + stem + '[a-z]*', 'gi'), '____');
    }
    return out;
  }
  function noted(d) {
    const notes = d.notes || {}, where = {};
    for (const it of d.items || []) if (it.term && it.c) where[it.term] = it.c;
    for (const x of d.terms || []) where[x.term] = x.c;
    return Object.keys(notes).filter(t => where[t]).map(t => ({ t, c: where[t], note: mask(t, notes[t]) }));
  }

  // "Which term is this?" from the deck's notes.
  function termQs(d, hard) {
    const terms = noted(d), notes = d.notes || {};
    if (terms.length < 4) return [];
    return terms.map(x => ({
      c: x.c, term: x.t, q: 'Which term is this? ' + x.note,
      options: [x.t].concat(near(terms.filter(y => y.t !== x.t), x.c, hard).slice(0, 3).map(y => y.t)), answer: 0, why: x.t + ': ' + notes[x.t]
    }));
  }

  // True or false from the notes: half pair a term with its own note, half with a neighbor's.
  function noteTf(d, hard) {
    const terms = noted(d), notes = d.notes || {};
    if (terms.length < 2) return [];
    return terms.map(x => {
      const lie = Math.random() < 0.5 ? near(terms.filter(y => y.t !== x.t), x.c, hard)[0] : null;
      return { c: x.c, term: x.t, q: 'True or false? ' + x.t + ': ' + (lie ? lie.note : x.note), options: ['True', 'False'], answer: lie ? 1 : 0, why: x.t + ': ' + notes[x.t], fixed: true };
    });
  }

  // The written exam questions, plus the quick checks from the feed.
  function whyQs(d) {
    const seen = new Set(), out = [];
    const add = q => { if (q.q && !seen.has(q.q)) { seen.add(q.q); out.push(q); } };
    (d.test || []).forEach(add);
    for (const it of d.items || []) if (it.t === 'quiz') add({ c: it.c, term: it.term, q: it.question, options: it.options, answer: it.answer, why: it.why });
    return out;
  }
  const mythQs = d => (d.items || []).filter(it => it.t === 'myth').map(it => (
    { c: it.c, term: it.term, q: 'True or false? ' + it.claim, options: ['True', 'False'], answer: it.verdict ? 0 : 1, why: it.why, fixed: true }));

  // Shuffles a question's options and remembers where the right one landed.
  function ready(q) {
    const right = q.options[q.answer], opts = q.fixed ? q.options.slice() : shuffle(q.options.slice());
    return { c: q.c, term: q.term, q: q.q, opts, ans: opts.indexOf(right), why: q.why || '' };
  }

  // Builds the quiz from the setup: only the chosen chapters, an even share of each chosen way of
  // asking, and each person-to-event link used once at most.
  function compose(d, c, max) {
    const ok = q => c.ch.includes(q.c), has = t => c.types.includes(t);
    const P = { who: [], what: [], tf: [], term: [], why: [] };
    const linkT = ['who', 'what', 'tf'].filter(has);
    if (linkT.length) shuffle(linkQs(d, c.hard).filter(ok)).forEach((l, i) => { const t = linkT[i % linkT.length]; P[t].push(l[t]); });
    if (has('tf')) P.tf = shuffle(P.tf.concat(mythQs(d).filter(ok), noteTf(d, c.hard).filter(ok)));
    if (has('term')) P.term = shuffle(termQs(d, c.hard).filter(ok));
    if (has('why')) P.why = shuffle(whyQs(d).filter(ok));
    const order = shuffle(c.types.slice()), out = [], n = max || c.n;
    while (out.length < n && order.some(t => P[t].length)) {
      for (const t of order) if (P[t].length && out.length < n) out.push(P[t].pop());
    }
    return shuffle(out).map(ready);
  }

  function frame(k) {
    box.textContent = '';
    const top = el('div', 'tm-top');
    const x = el('button', 'tm-x', 'Leave');
    x.type = 'button';
    x.onclick = () => close();
    box._bar = el('div', 'tm-bar'); box._bar.append(el('i'));
    box._time = el('span', 'tm-pill', '');
    box._n = el('span', 'tm-pill', k);
    top.append(box._n, box._bar, box._time, x);
    const body = el('div', 'tm-body');
    box.append(top, body);
    return body;
  }

  // One row of the setup: a question and its choices. `many` rows allow several picks at once.
  function setRow(label, choices, isOn, tap) {
    const set = el('div', 'tm-set'), row = el('div', 'tm-row');
    for (const [value, text] of choices) {
      const b = el('button', 'tm-chip' + (isOn(value) ? ' on' : ''), text);
      b.type = 'button';
      b.setAttribute('aria-pressed', String(isOn(value)));
      b.onclick = () => { tap(value); keep(); intro(true); };
      row.append(b);
    }
    set.append(el('p', 'tm-k', label), row);
    return set;
  }
  const flip = (list, v) => {
    const i = list.indexOf(v);
    if (i < 0) list.push(v); else if (list.length > 1) list.splice(i, 1);
  };

  // The setup screen: five questions about how your teacher tests, then start.
  function intro(stay) {
    clearInterval(tick);
    const old = box.querySelector('.tm-body'), y = stay && old ? old.scrollTop : 0;
    const body = frame('Build your quiz');
    body.classList.add('list');
    box._time.hidden = true;
    // Only offer the ways of asking this deck has questions for (a deck built from a photo has no
    // person-to-event links, for example).
    const W = words(deck);
    const offer = TYPES.map(([t, l]) => [t, t === 'who' ? W.whoLabel : t === 'what' ? W.whatLabel : l])
      .filter(([t]) => compose(deck, Object.assign({}, cfg, { types: [t], ch: (deck.concepts || []).map(c => c.id) }), 1).length);
    cfg.types = cfg.types.filter(t => offer.some(x => x[0] === t));
    if (!cfg.types.length) cfg.types = offer.map(x => x[0]);
    const can = compose(deck, cfg, 999).length, n = Math.min(cfg.n, can);
    const go = el('button', 'tm-btn', 'Start: ' + n + ' questions');
    go.type = 'button';
    go.disabled = !n;
    go.onclick = () => { Q = compose(deck, cfg); begin(); };
    let best = null;
    try { best = JSON.parse(localStorage.getItem('doomstudy.test.' + deck.title)); } catch (e) { /* no record */ }
    const links = (deck.links || []).length;
    const practice = el('button', 'tm-btn ghost', 'Warm up: connect all ' + links);
    practice.type = 'button';
    practice.onclick = drill;
    const row = el('div', 'tm-row');
    row.append(go);
    if (links) row.append(practice);
    body.append(
      el('p', 'tm-k', deck.title),
      el('h2', 'tm-big', 'Build your quiz.'),
      el('p', 'tm-p', 'Set it up the way your teacher tests. It is saved for next time.'),
      setRow('How does your teacher ask? Pick any', offer, v => cfg.types.includes(v), v => flip(cfg.types, v)),
      setRow('What do they lean on? Pick any', (deck.concepts || []).map(c => [c.id, c.name]), v => cfg.ch.includes(v), v => flip(cfg.ch, v)),
      setRow('How long is the test?', [[10, '10 questions'], [25, '25 questions'], [40, '40 questions']], v => cfg.n === v, v => { cfg.n = v; }),
      setRow('How tricky are the wrong answers?', [[false, 'Fair'], [true, 'Tricky look-alikes (8/10)']], v => cfg.hard === v, v => { cfg.hard = v; }),
      setRow('How do you want it run?', [[true, 'Like the exam: timed, answers at the end'], [false, 'Practice: no clock, answer after each one']], v => cfg.exam === v, v => { cfg.exam = v; }),
      can < cfg.n ? el('p', 'tm-p', 'This setup has ' + can + ' questions in it. Add a chapter or another way of asking for more.') : '',
      best ? el('p', 'tm-p', 'Your best so far: ' + best.right + ' of ' + best.of + '.') : '',
      row
    );
    body.scrollTop = y;
  }

  // The connect drill: every person-to-event link, with the answer shown each time. A miss goes
  // back in the pile, so it only ends when every one has been connected.
  let pile = [], linked = 0, linkTotal = 0;
  function drill() {
    clearInterval(tick);
    const all = linkQs(deck, true);
    pile = shuffle(all.map(l => ({ l, flip: Math.random() < 0.5 })));
    linked = 0; linkTotal = all.length;
    nextLink();
  }
  function nextLink() {
    if (!pile.length) {
      const body = frame('Warm up');
      box._time.textContent = linkTotal + ' / ' + linkTotal;
      box._bar.firstElementChild.style.setProperty('--p', 1);
      const test = el('button', 'tm-btn', 'Now take your quiz');
      test.type = 'button';
      test.onclick = () => intro();
      const again = el('button', 'tm-btn ghost', 'Go again');
      again.type = 'button';
      again.onclick = drill;
      const row = el('div', 'tm-row');
      row.append(test, again);
      body.append(el('p', 'tm-k', 'Warm up'), el('h2', 'tm-big', 'All ' + linkTotal + ' connected.'), el('p', 'tm-p', words(deck).tied), row);
      return;
    }
    const item = pile[0], q = ready(item.flip ? item.l.who : item.l.what);
    const body = frame('Warm up');
    box._time.textContent = linked + ' / ' + linkTotal;
    box._bar.firstElementChild.style.setProperty('--p', linked / linkTotal);
    const opts = el('div', 'tm-opts'), why = el('p', 'tm-why'), next = el('button', 'tm-btn', 'Next');
    why.hidden = true; next.hidden = true; next.type = 'button';
    next.onclick = nextLink;
    q.opts.forEach((t, i) => {
      const b = el('button', 'tm-opt', t);
      b.type = 'button';
      b.onclick = () => {
        [...opts.children].forEach((x, j) => { x.disabled = true; if (j === q.ans) x.classList.add('ok'); });
        pile.shift();
        if (hooks.answer) hooks.answer(q.term, i === q.ans);
        if (i === q.ans) linked++; else { b.classList.add('bad'); item.flip = !item.flip; pile.splice(Math.min(pile.length, 4), 0, item); }
        why.textContent = (i === q.ans ? 'Yes. ' : 'Not quite. ') + q.why;
        why.hidden = false; next.hidden = false;
        box._time.textContent = linked + ' / ' + linkTotal;
        next.focus();
      };
      opts.append(b);
    });
    body.append(el('p', 'tm-k', 'Connect'), el('h2', 'tm-q', q.q), opts, why, next);
  }

  function begin() {
    at = 0; given = Q.map(() => -1); left = Q.length * PER;
    clearInterval(tick);
    // Only the exam-style run is on the clock.
    if (cfg.exam) tick = setInterval(() => {
      left--;
      if (box._time) { box._time.textContent = clock(Math.max(0, left)); box._time.classList.toggle('low', left <= 60); }
      if (left <= 0) results();
    }, 1000);
    ask();
  }

  function ask() {
    const q = Q[at], body = frame((at + 1) + ' / ' + Q.length);
    box._bar.firstElementChild.style.setProperty('--p', at / Q.length);
    if (cfg.exam) box._time.textContent = clock(Math.max(0, left)); else box._time.hidden = true;
    const ch = (deck.concepts || []).find(c => c.id === q.c);
    const opts = el('div', 'tm-opts'), why = el('p', 'tm-why'), next = el('button', 'tm-btn', at + 1 >= Q.length ? 'See your score' : 'Next');
    why.hidden = true; next.hidden = true; next.type = 'button';
    const move = () => { at++; if (at >= Q.length) results(); else ask(); };
    next.onclick = move;
    q.opts.forEach((t, i) => {
      const b = el('button', 'tm-opt', t);
      b.type = 'button';
      b.onclick = () => {
        if (given[at] !== -1) return;
        given[at] = i;
        if (cfg.exam) {
          // No right or wrong here: the next question simply arrives.
          b.classList.add('on');
          setTimeout(move, 220);
          return;
        }
        [...opts.children].forEach((x, j) => { x.disabled = true; if (j === q.ans) x.classList.add('ok'); });
        if (i !== q.ans) b.classList.add('bad');
        why.textContent = (i === q.ans ? 'Yes. ' : 'Not quite. ') + q.why;
        why.hidden = false; next.hidden = false;
        next.focus();
      };
      opts.append(b);
    });
    body.append(el('p', 'tm-k', ch ? ch.name.split(':')[0] : 'Question'), el('h2', 'tm-q', q.q), opts, why, next);
  }

  function results() {
    clearInterval(tick);
    const right = Q.filter((q, i) => given[i] === q.ans).length, pct = Math.round(right / Q.length * 100);
    // Each answer counts toward what you know about that term (an unanswered one counts as missed).
    if (hooks.answer) Q.forEach((q, i) => hooks.answer(q.term, given[i] === q.ans));
    try {
      const k = 'doomstudy.test.' + deck.title, best = JSON.parse(localStorage.getItem(k));
      if (!best || right / Q.length > best.right / best.of) localStorage.setItem(k, JSON.stringify({ right, of: Q.length }));
    } catch (e) { /* a convenience only */ }
    const body = frame('Results');
    body.classList.add('list');
    box._time.textContent = pct + '%';
    box._bar.firstElementChild.style.setProperty('--p', right / Q.length);
    const verdict = pct >= 90 ? 'Exam ready.' : pct >= 76 ? 'Close. Clean up the misses below.' : pct >= 60 ? 'Getting there. Work through the misses below and go again.' : 'Not yet. Go back through the terms below, then try again.';
    const chs = el('div', 'tm-chs');
    for (const c of deck.concepts || []) {
      const mine = Q.map((q, i) => [q, i]).filter(([q]) => q.c === c.id);
      if (!mine.length) continue;
      const row = el('div', 'tm-ch');
      row.append(el('span', '', c.name), el('b', '', mine.filter(([q, i]) => given[i] === q.ans).length + ' / ' + mine.length));
      chs.append(row);
    }
    const again = el('button', 'tm-btn', 'Go again');
    again.type = 'button';
    again.onclick = () => { Q = compose(deck, cfg); begin(); };
    const change = el('button', 'tm-btn ghost', 'Change the quiz');
    change.type = 'button';
    change.onclick = () => intro();
    const back = el('button', 'tm-btn ghost', 'Back to the feed');
    back.type = 'button';
    back.onclick = () => close();
    const row = el('div', 'tm-row');
    row.append(again, change, back);
    body.append(el('p', 'tm-k', 'Your score'), el('p', 'tm-score', right + '/' + Q.length), el('p', 'tm-p', verdict), chs, row);

    const missed = Q.map((q, i) => [q, i]).filter(([q, i]) => given[i] !== q.ans);
    if (missed.length) body.append(el('p', 'tm-k', 'What you missed'));
    for (const [q, i] of missed) {
      const m = el('div', 'tm-miss');
      const study = el('button', 'tm-btn ghost', 'Study ' + q.term);
      study.type = 'button';
      study.onclick = () => { const h = hooks; close(true); if (h.study) h.study(q.term); };
      m.append(
        el('h3', '', q.q),
        el('p', 'tm-no', given[i] === -1 ? 'No answer.' : 'You said: ' + q.opts[given[i]]),
        el('p', 'tm-yes', 'Answer: ' + q.opts[q.ans]),
        el('p', 'tm-p', q.why),
        study
      );
      body.append(m);
    }
  }

  // hooks: { exit(): the quiz closed and the feed should carry on, study(term): jump to that term }
  function start(root, d, h) {
    if (box) return;
    deck = d; hooks = h || {};
    cfg = recipe();
    box = el('div', 'tm');
    root.append(box);
    intro();
  }

  function close(quiet) {
    if (!box) return;
    clearInterval(tick);
    box.remove();
    box = null;
    if (!quiet && hooks.exit) hooks.exit();
  }

  return { start, close, termQs, get open() { return !!box; } };
})();
