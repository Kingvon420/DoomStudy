// Add your study guide: a photo or pasted text goes in, you check the terms it found, and the PC
// builds a deck (one Short and one note per term). Needs the app's own server, so it only runs on the PC.
// Uses the quiz builder's styles (test.js) plus a few of its own.
const Guide = (() => {
  const CSS = `
.gd-text { width: 100%; min-height: 150px; resize: vertical; border: 2px solid var(--pen); border-radius: 14px; background: var(--wash); color: var(--pen); font: 600 .95rem/1.4 var(--body); padding: 12px 14px; }
.gd-in { width: 100%; border: 2px solid var(--pen); border-radius: 12px; background: var(--wash); color: var(--pen); font: 700 1rem/1.2 var(--body); padding: 10px 12px; }
.gd-add { display: flex; gap: 8px; }
.gd-add .gd-in { flex: 1; min-width: 0; }
.gd-term { display: inline-flex; align-items: center; gap: 4px; border: 2px solid var(--pen); border-radius: 99px; background: var(--wash); color: var(--pen); font: 700 .9rem/1.15 var(--body); padding: 4px 4px 4px 12px; }
.gd-term button { border: 0; background: none; color: var(--pen); font: 800 1.1rem/1 var(--body); width: 28px; height: 28px; border-radius: 50%; cursor: pointer; }
.gd-term button:hover { background: var(--pen); color: var(--paper); }
.gd-miss { font: 600 .95rem/1.35 var(--body); color: var(--bad); }`;
  const sheet = document.createElement('style');
  sheet.textContent = CSS;
  document.head.append(sheet);

  let box = null, hooks = {}, text = '', guide = null, pollT = 0;

  function el(tag, cls, txt) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (txt != null) e.textContent = txt;
    return e;
  }
  function btn(cls, txt, fn) {
    const b = el('button', cls, txt);
    b.type = 'button';
    b.onclick = fn;
    return b;
  }

  // ---- turning a study guide's text into chapters and terms ----
  const HEAD = /^(chapter|chap\.?|ch\.?|unit|module|section|part|week|lesson|topic)\s*[\divx]+\b/i;
  const TITLE = /study guide|exam|midterm|final|review|quiz|\btest\b/i;
  const NOT_TERMS = /^(name|date|period|page \d+|directions|instructions|terms?|key terms|vocab(ulary)?|definitions?)$/i;
  function clean(line) {
    return line
      .replace(/^\s*(?:[•●○◦▪■□►▸✓✔*·>–—-]|o(?=\s))\s*/, '')
      .replace(/^\(?\d{1,3}[.)]\s+/, '')
      .replace(/^\(?[a-z][.)]\s+/i, '')
      .replace(/\s+/g, ' ')
      .replace(/[\s.;,]+$/, '')
      .trim();
  }
  function parse(src) {
    let title = '';
    const chapters = [], seen = new Set();
    const add = t => {
      t = t.replace(/[\s.:;,]+$/, '').trim();
      const k = t.toLowerCase();
      if (t.length < 2 || !/[a-z]/i.test(t) || NOT_TERMS.test(t) || seen.has(k)) return;
      seen.add(k);
      if (!chapters.length) chapters.push({ name: 'Terms', terms: [] });
      chapters[chapters.length - 1].terms.push(t);
    };
    src.split(/\r?\n/).map(clean).filter(Boolean).forEach((line, i) => {
      if (!title && i < 3 && TITLE.test(line) && !HEAD.test(line)) { title = line; return; }
      const words = line.split(' ');
      // "Chapter 3: Cells", or a short label like "People:" starts a new chapter.
      if (HEAD.test(line) || (/:$/.test(line) && words.length <= 4)) {
        chapters.push({ name: line.replace(/:$/, ''), terms: [] });
        return;
      }
      // "Term - what it means": keep the term.
      const def = line.match(/^(.{2,60}?)(?:\s[-–—=]\s|:\s)/);
      if (def) { add(def[1]); return; }
      // "Mitosis, Meiosis": several terms on one line.
      const parts = line.split(/[,;]\s*/);
      if (parts.length > 1 && parts.every(p => p.split(' ').length <= 5)) { parts.forEach(add); return; }
      // Long sentences are instructions, not terms.
      if (words.length > 7) return;
      add(line);
    });
    return { title: title || 'My study guide', chapters: chapters.filter(c => c.terms.length) };
  }
  const count = g => g.chapters.reduce((n, c) => n + c.terms.length, 0);

  function frame(k) {
    box.textContent = '';
    const top = el('div', 'tm-top');
    box._bar = el('div', 'tm-bar'); box._bar.append(el('i'));
    top.append(el('span', 'tm-pill', k), box._bar, btn('tm-x', 'Leave', () => close()));
    const body = el('div', 'tm-body list');
    box.append(top, body);
    return body;
  }

  // Step 1: a photo or the text.
  function intro(msg) {
    const body = frame('New deck');
    const area = el('textarea', 'gd-text');
    area.placeholder = 'Or paste your study guide here';
    area.value = text;
    area.setAttribute('aria-label', 'Study guide text');
    const file = el('input');
    file.type = 'file'; file.accept = 'image/*'; file.hidden = true;
    const photo = btn('tm-btn', 'Take or pick a photo', () => file.click());
    const find = btn('tm-btn ghost', 'Find the terms', () => { text = area.value; guide = parse(text); check(); });
    find.disabled = !area.value.trim();
    area.oninput = () => { find.disabled = !area.value.trim(); };
    const note = el('p', 'tm-p', msg || '');
    note.hidden = !msg;
    file.onchange = async () => {
      const f = file.files[0];
      if (!f) return;
      photo.disabled = true; photo.textContent = 'Reading your photo...';
      try {
        const r = await fetch('api/ocr', { method: 'POST', headers: { 'Content-Type': f.type || 'image/jpeg' }, body: f });
        const j = await r.json();
        if (j.error || !j.text || !j.text.trim()) throw new Error(j.error || 'No words were found in that photo. Try a closer, brighter one, or paste the text.');
        text = (area.value.trim() ? area.value.trim() + '\n' : '') + j.text;
        guide = parse(text);
        check();
      } catch (e) {
        intro(e.message && !/fetch|json/i.test(e.message) ? e.message : "That photo couldn't be read. Try again, or paste the text.");
      }
    };
    body.append(
      el('p', 'tm-k', 'Step 1 of 2'),
      el('h2', 'tm-big', 'Add your study guide.'),
      el('p', 'tm-p', 'Take a photo of it or paste the text. You check the list of terms before anything gets built.'),
      note, photo, file, area, find
    );
  }

  // Step 2: the terms it found, to fix before building.
  function check(focusAdd) {
    const body = frame('New deck');
    const n = count(guide);
    const name = el('input', 'gd-in');
    name.value = guide.title;
    name.setAttribute('aria-label', 'Deck name');
    name.oninput = () => { guide.title = name.value; };
    const parts = [el('p', 'tm-k', 'Step 2 of 2'), el('h2', 'tm-big', 'Check the terms.'),
      el('p', 'tm-p', n ? n + ' terms in ' + guide.chapters.length + (guide.chapters.length === 1 ? ' group' : ' groups') + '. Tap × on anything that is not a term, and add what was missed.' : 'No terms found yet. Add them below, one at a time.'),
      el('p', 'tm-k', 'Deck name'), name];
    guide.chapters.forEach((ch, ci) => {
      const row = el('div', 'tm-row');
      ch.terms.forEach((t, ti) => {
        const chip = el('span', 'gd-term', t);
        const x = btn('', '×', () => {
          ch.terms.splice(ti, 1);
          if (!ch.terms.length) guide.chapters.splice(ci, 1);
          check();
        });
        x.setAttribute('aria-label', 'Remove ' + t);
        chip.append(x);
        row.append(chip);
      });
      parts.push(el('p', 'tm-k', ch.name), row);
    });
    const addIn = el('input', 'gd-in');
    addIn.placeholder = 'Add a term';
    addIn.setAttribute('aria-label', 'Add a term');
    const addIt = () => {
      const t = addIn.value.trim();
      if (!t) return;
      if (!guide.chapters.length) guide.chapters.push({ name: 'Terms', terms: [] });
      guide.chapters[guide.chapters.length - 1].terms.push(t);
      check(true);
    };
    addIn.onkeydown = e => { if (e.key === 'Enter') addIt(); };
    const addRow = el('div', 'gd-add');
    addRow.append(addIn, btn('tm-btn ghost', 'Add', addIt));
    // About 2.5 seconds a term, four at a time.
    const mins = Math.max(1, Math.round(n * 2.5 / 60));
    const go = btn('tm-btn', n ? 'Build my deck · about ' + mins + (mins === 1 ? ' minute' : ' minutes') : 'Build my deck', build);
    go.disabled = !n;
    const row = el('div', 'tm-row');
    row.append(go, btn('tm-btn ghost', 'Back', () => intro()));
    body.append(...parts, addRow, row);
    if (focusAdd) { addIn.focus(); body.scrollTop = body.scrollHeight; }
  }

  // Step 3: the PC finds the videos and notes; this watches it work.
  async function build() {
    const body = frame('Building');
    const n = count(guide);
    const line = el('p', 'tm-p', '0 of ' + n + ' terms');
    body.append(el('p', 'tm-k', guide.title), el('h2', 'tm-big', 'Finding your videos.'), el('p', 'tm-p', 'One Short and one note for every term. You can leave this screen open or not; the deck shows up on the home screen when it is done.'), line);
    let job;
    try {
      const r = await fetch('api/build', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ title: guide.title.trim() || 'My study guide', chapters: guide.chapters }) });
      const j = await r.json();
      if (!j.job) throw new Error(j.error || '');
      job = j.job;
    } catch (e) { return failed(e.message); }
    // Keeps watching even after Leave, so the home screen still gets the deck when it lands.
    const here = box;
    const poll = async () => {
      let s = null;
      try { s = await (await fetch('api/status?job=' + job, { cache: 'no-store' })).json(); } catch (e) { /* mid-write; try again */ }
      if (box !== here) {
        if (s && s.state === 'done' && hooks.made) hooks.made(s.file, true);
        if (!s || s.state === 'working') pollT = setTimeout(poll, 1000);
        return;
      }
      if (s && s.state === 'error') return failed(s.message);
      if (s && s.state === 'done') return ready(s);
      if (s) {
        line.textContent = s.done + ' of ' + s.total + ' terms' + (s.term ? ' · ' + s.term : '');
        box._bar.firstElementChild.style.setProperty('--p', s.total ? s.done / s.total : 0);
      }
      pollT = setTimeout(poll, 1000);
    };
    poll();
  }

  function ready(s) {
    if (hooks.made) hooks.made(s.file);
    const body = frame('Done');
    box._bar.firstElementChild.style.setProperty('--p', 1);
    const parts = [el('p', 'tm-k', guide.title), el('h2', 'tm-big', 'Your deck is ready.'),
      el('p', 'tm-p', s.videos + ' of ' + s.total + ' terms got a Short. Each one has a quick check after it, and Build your quiz works on it too.')];
    const miss = [].concat(s.missing || []);
    if (miss.length) parts.push(el('p', 'gd-miss', 'No Short found for: ' + miss.join(', ') + '. Those still show up in your quizzes.'));
    const row = el('div', 'tm-row');
    row.append(btn('tm-btn', 'Start scrolling', () => { const h = hooks; close(true); if (h.open) h.open(s.file); }));
    text = ''; guide = null;
    body.append(...parts, row);
  }

  function failed(msg) {
    const body = frame('New deck');
    body.append(el('h2', 'tm-big', 'That did not work.'), el('p', 'tm-p', msg || 'The PC could not build the deck. Make sure Doomstudy is running on it and try again.'),
      btn('tm-btn', 'Try again', () => check()));
  }

  // hooks: { made(file, away): a new deck exists (away: the screen was closed), open(file): start scrolling it, exit(): closed }
  function start(root, h) {
    if (box) return;
    hooks = h || {};
    box = el('div', 'tm');
    root.append(box);
    if (guide) check(); else intro();
  }
  function close(quiet) {
    if (!box) return;
    box.remove();
    box = null;
    if (!quiet && hooks.exit) hooks.exit();
  }

  return { start, close, parse, get open() { return !!box; } };
})();
