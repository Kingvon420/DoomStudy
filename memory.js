// What you know, term by term, for each deck. A term you miss comes back the next day. One you
// get right comes back after 1, then 3, then 7 days; right on three different days and it counts
// as locked in. Also keeps the exam date. Everything stays in this browser only.
const Memory = (() => {
  const DAY = 864e5;
  // Today as a whole number of days, by the phone's own clock (so "tomorrow" starts at midnight).
  const today = () => Math.floor((Date.now() - new Date().getTimezoneOffset() * 6e4) / DAY);
  const GAP = [0, 1, 3, 7, 21];
  const key = f => 'doomstudy.mem.' + f;
  const cache = {};

  function get(f) {
    if (cache[f]) return cache[f];
    let m = null;
    try { m = JSON.parse(localStorage.getItem(key(f))); } catch (e) { /* start fresh */ }
    if (!m || typeof m.t !== 'object' || !m.t) m = { t: {}, exam: '' };
    return (cache[f] = m);
  }
  function put(f) {
    try { localStorage.setItem(key(f), JSON.stringify(get(f))); } catch (e) { /* storage is a convenience */ }
  }
  // b: -1 missed, 0 not checked yet, 1-4 right that many different days. w: first day watched.
  const rec = (f, term) => get(f).t[term] || (get(f).t[term] = { b: 0, w: 0, due: 0, last: 0 });

  function seen(f, term) {
    if (!f || !term) return;
    const r = rec(f, term);
    if (!r.w) { r.w = today(); put(f); }
  }

  function answer(f, term, ok) {
    if (!f || !term) return;
    const r = rec(f, term), d = today();
    if (!r.w) r.w = d;
    if (ok) {
      // Right twice on the same day still only counts once: spacing is what makes it stick.
      if (r.b <= 0) r.b = 1; else if (r.last < d) r.b = Math.min(4, r.b + 1);
      r.due = d + GAP[r.b];
    } else {
      r.b = -1;
      r.due = d + 1;
    }
    r.last = d;
    put(f);
  }

  // new, seen (watched, not checked yet), missed, got (right), locked (right on 3+ days).
  function state(f, term) {
    const r = get(f).t[term];
    if (!r) return 'new';
    if (r.b < 0) return 'missed';
    if (r.b >= 3) return 'locked';
    if (r.b > 0) return 'got';
    return r.w ? 'seen' : 'new';
  }

  // Terms answered on an earlier day that are due to come back today, missed ones first.
  function due(f, terms) {
    const t = get(f).t, d = today();
    return (terms || Object.keys(t))
      .filter(x => t[x] && t[x].b !== 0 && t[x].due <= d && t[x].last < d)
      .sort((a, b) => t[a].b - t[b].b);
  }

  function counts(f, terms) {
    // today: terms first watched today. rightToday / missToday: terms last answered today.
    const out = { new: 0, seen: 0, missed: 0, got: 0, locked: 0, today: 0, rightToday: 0, missToday: 0 }, d = today();
    for (const x of terms) {
      out[state(f, x)]++;
      const r = get(f).t[x];
      if (r && r.w === d) out.today++;
      if (r && r.last === d) out[r.b > 0 ? 'rightToday' : 'missToday']++;
    }
    return out;
  }

  // The exam date, as typed into a date box (YYYY-MM-DD), and how many days are left until it.
  const exam = f => get(f).exam || '';
  function setExam(f, v) {
    get(f).exam = /^\d{4}-\d{2}-\d{2}$/.test(v) ? v : '';
    put(f);
  }
  function daysLeft(f) {
    const v = exam(f);
    if (!v) return null;
    const [y, m, dd] = v.split('-').map(Number);
    return Math.round(Date.UTC(y, m - 1, dd) / DAY) - today();
  }

  return { today, seen, answer, state, due, counts, exam, setExam, daysLeft };
})();
