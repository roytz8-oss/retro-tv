'use strict';
/* הטלוויזיה של פעם. One page, driven by a remote: every screen is drawn by a function in SCREENS. */
const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const app = $('#app'), stage = $('#stage');
const BY = Object.fromEntries(CATALOG.map((s) => [s.id, s]));
const LANG = { he: 'עברית', en: 'אנגלית', ja: 'יפנית', fr: 'צרפתית' };
const CATS = [...new Set(CATALOG.map((s) => s.cat))];
const PER = 20;

/* ---------- saved state ---------- */
const KEY = 'rtv1';
const db = Object.assign({ order: [], hidden: [], fav: [], recent: [], age: {}, lang: {}, prog: {}, seen: {}, bad: {}, filter: { lang: 'all', age: 99 }, pin: '' }, load());
function load() { try { return JSON.parse(localStorage.getItem(KEY)) || {}; } catch { return {}; } }
function save() { try { localStorage.setItem(KEY, JSON.stringify(db)); } catch {} }
const toggle = (list, v) => { const i = list.indexOf(v); i < 0 ? list.push(v) : list.splice(i, 1); save(); };

/* ---------- catalog helpers ---------- */
const ageOf = (s) => db.age[s.id] ?? s.age;
// Alphabetical inside each shelf, unless the parents screen set another order. An order saved before this rule is dropped once.
if (!db.abc) { db.order = []; db.abc = 1; }
// Until v13 a language filter hid the language button, so a filter left on looked like missing Hebrew. It is cleared once.
if (!db.v13) { db.filter.lang = 'all'; db.lang = {}; db.v13 = 1; save(); }
const ABC = [...CATALOG].sort((a, b) => CATS.indexOf(a.cat) - CATS.indexOf(b.cat) || a.name.localeCompare(b.name, 'he')).map((s) => s.id);
const ordered = () => { const at = (s) => { const i = db.order.indexOf(s.id); return i < 0 ? 1000 + ABC.indexOf(s.id) : i; }; return [...CATALOG].sort((a, b) => at(a) - at(b)); };
const passes = (s) => !db.hidden.includes(s.id) && ageOf(s) <= db.filter.age && (db.filter.lang === 'all' || s.langs[db.filter.lang]);
const shown = () => ordered().filter(passes);
const langOf = (s) => {
  // The language picked on the series itself wins; the filter only sets where a series starts.
  if (s.langs[db.lang[s.id]]) return db.lang[s.id];
  return s.langs[db.filter.lang] ? db.filter.lang : Object.keys(s.langs)[0];
};
const eps = (s, l = langOf(s)) => s.langs[l];
const partial = (s) => s.part.includes(langOf(s));
const count = (s) => {
  const e = eps(s), cut = e.filter((x) => x[0].startsWith('קטע: ')).length, mix = e.filter((x) => x[0].startsWith('לקט: ')).length, run = e[e.length - 1][0].match(/^פרקים \d+ עד (\d+)$/);
  if (run) return `${run[1]} פרקים ב־${e.length} סרטונים ארוכים`;
  if (mix) return mix === e.length ? `${mix} לקטים` : `${e.length - mix} פרקים ו־${mix} לקטים`;
  return cut ? `${e.length - cut} תוכניות ו־${cut} קטעים` : e.filter((x) => !/^פרק \d+, חלק ב$/.test(x[0])).length + ' פרקים' + (partial(s) ? ' (לא הכול)' : '');
};
const pkey = (s, l = langOf(s)) => s.id + ':' + l;
const prog = (s) => { const p = db.prog[pkey(s)]; return p && p.i < eps(s).length ? p : { i: 0, t: 0, fresh: true }; };
const tag = (s) => { const k = Object.keys(s.langs); return k.length === 1 ? LANG[k[0]] : k.length > 2 ? k.length + ' שפות' : k.map((x) => LANG[x].slice(0, 2)).join(' + '); };
const thumb = (v, q = 'mq') => 'https://i.ytimg.com/vi/' + v + '/' + q + 'default.jpg';
const firstGood = (s, i) => { const e = eps(s); for (let k = 0; k < e.length; k++) { const j = (i + k) % e.length; if (!db.bad[e[j][1]]) return j; } return i; };
const short = (n) => (/^(פרק|עונה) \d/.test(n) ? n.split(': ')[0] : n);
const epName = (n) => { const k = /^(תוכנית|קטע|לקט|ספיישל): /.test(n), a = k ? n.split(': ')[0] : short(n), t = n.slice(a.length + 2); return t ? `<small${k ? ' class="kind"' : ''}>${esc(a)}</small><bdi dir="auto">${esc(t)}</bdi>` : `<bdi class="two-l" dir="auto">${esc(n)}</bdi>`; };
const contText = (s) => { const p = prog(s); return (p.fresh ? 'לצפות: ' : 'להמשיך: ') + short(eps(s)[p.i][0]); };

/* ---------- drawing and focus ---------- */
let screen = 'home', arg = {}, focusKey = '', acts = {}, timers = [];
const ui = { cat: CATS[0], sel: null, page: 0, q: '', ql: 'all', pin: '', pinMode: '' };
function b(key, html, fn, cls = 'btn', attrs = '') { acts[key] = fn; return `<button data-k="${key}" class="${cls}" ${attrs}>${html}</button>`; }
function show(name, a = {}, focus = '') {
  timers.forEach(clearInterval); timers = [];
  screen = name; arg = a; focusKey = focus; draw();
}
function draw() {
  acts = {};
  const s = SCREENS[screen];
  app.className = ['pin', 'parents'].includes(screen) ? 'dark' : '';
  app.innerHTML = s.html();
  $$('img', app).forEach((im) => { im.onerror = () => { im.style.visibility = 'hidden'; }; });
  $$('button', app).forEach((el) => { el.onclick = () => { setFocus(el.dataset.k); ok(); }; });
  if (!acts[focusKey]) focusKey = s.first();
  paint(); tick();
}
const cur = () => $(`[data-k="${CSS.escape(focusKey)}"]`, app);
function setFocus(k) {
  if (!acts[k]) return;
  focusKey = k;
  const s = SCREENS[screen];
  if (s.onFocus && s.onFocus(k)) return;
  paint();
}
function paint() {
  $$('.f', app).forEach((e) => e.classList.remove('f'));
  setTimeout(hint);
  const el = cur(); if (!el) return;
  el.classList.add('f');
  const box = el.closest('[data-scroll]');
  if (box) {
    const inner = box.firstElementChild, row = el.closest('.row') || el;
    const max = Math.max(0, inner.offsetHeight - box.offsetHeight);
    const y = Math.min(max, Math.max(0, row.offsetTop - box.offsetHeight * 0.4));
    inner.style.transform = `translateY(${-y}px)`;
  }
}
/* Say how many tapes are above and below the visible part of the shelf. */
function hint() {
  const box = $('.shelf', app), h = $('.hint', app); if (!box || !h) return;
  const y = -(parseFloat((box.firstElementChild.style.transform.match(/-?[\d.]+/) || [0])[0]));
  const t = $$('.tape', box), up = t.filter((e) => e.offsetTop + e.offsetHeight / 2 < y).length, down = t.filter((e) => e.offsetTop + e.offsetHeight / 2 > y + box.offsetHeight).length;
  h.innerHTML = (down ? `<b data-step="6">▼ עוד ${down} למטה</b>` : '') + (up ? `<b data-step="-6">▲ ${up} למעלה</b>` : '');
}
/* Mouse only: wheel over the shelf, or a click on the hint. */
function step(n) {
  const k = $$('.shelf .tape', app).map((e) => e.dataset.k); if (!k.length) return;
  setFocus(k[Math.max(0, Math.min(k.length - 1, k.indexOf('s:' + ui.sel) + n))]);
}
let wheeled = 0;
addEventListener('wheel', (e) => { if (screen !== 'home' || !e.target.closest('.shelf,.hint') || Date.now() - wheeled < 90) return; wheeled = Date.now(); step(e.deltaY > 0 ? 1 : -1); }, { passive: true });
addEventListener('click', (e) => { const h = e.target.closest?.('[data-step]'); if (h) step(+h.dataset.step); });
function ok() { const f = acts[focusKey]; if (f) f(); }
/* Nearest button in the direction pressed; data-left="key" and so on override it. */
function move(dir) {
  const el = cur(); if (!el) return;
  const fixed = el.dataset[dir];
  if (fixed && acts[fixed]) return setFocus(fixed);
  const a = el.getBoundingClientRect(), v = dir === 'up' || dir === 'down', sign = dir === 'down' || dir === 'right' ? 1 : -1;
  let best = null, score = 1e9;
  for (const o of $$('button', app)) {
    if (o === el) continue;
    const r = o.getBoundingClientRect();
    const main = v ? (sign > 0 ? r.top - a.bottom : a.top - r.bottom) : (sign > 0 ? r.left - a.right : a.left - r.right);
    if (main < -8) continue;
    const over = v ? Math.min(a.right, r.right) - Math.max(a.left, r.left) : Math.min(a.bottom, r.bottom) - Math.max(a.top, r.top);
    const off = v ? Math.abs((a.left + a.right) - (r.left + r.right)) / 2 : Math.abs((a.top + a.bottom) - (r.top + r.bottom)) / 2;
    const c = Math.max(0, main) + (over > 0 ? off * 0.15 : 300 + off * 2);
    if (c < score) { score = c; best = o; }
  }
  if (best && !(SCREENS[screen].edge && score > 280 && SCREENS[screen].edge(dir))) setFocus(best.dataset.k);
  else if (!best && SCREENS[screen].edge) SCREENS[screen].edge(dir);
}
function tick() { const d = new Date(), t = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); $$('[data-clock]', app).forEach((c) => { c.textContent = t; }); }
setInterval(tick, 5000);
const tape = (s, extra = '') => `<span class="label"><i style="background:${s.c1};border-color:${s.c2}"></i><b${s.name.length > (partial(s) ? 13 : 14) && ageOf(s) ? ' class="tight"' : ''}>${esc(s.name)}</b><em>${tag(s)}${partial(s) ? '<small>חלקי</small>' : ''}</em>${ageOf(s) ? `<u dir="ltr">${ageOf(s)}+</u>` : ''}</span><span class="ridge"></span>${extra}`;
const epCard = (s, j, key, fn) => {
  const [name, v] = eps(s)[j], p = prog(s), here = !p.fresh && p.i === j;
  return b(key, `<img src="${thumb(v)}" alt="" loading="lazy"><span>${epName(name)}</span>${here ? '<mark>כאן עצרתם</mark>' : ''}`, fn, 'ep' + (db.seen[v] && !here ? ' seen' : ''));
};

/* ---------- screens ---------- */
const SCREENS = {
  home: {
    list() {
      const all = shown().filter((s) => s.cat === ui.cat), out = [], used = new Set();
      const put = (head, l) => { l = l.filter((s) => !used.has(s.id)); if (l.length) out.push({ head }); l.forEach((s) => { used.add(s.id); out.push(s); }); };
      put('ראינו לאחרונה', db.recent.map((id) => BY[id]).filter((s) => all.includes(s)).slice(0, 2));
      put('מועדפים', all.filter((s) => db.fav.includes(s.id)));
      put('כל ' + (ui.cat === CATS[0] ? 'המצוירים' : 'התוכניות') + (db.order.length ? '' : ', לפי א׳ ב׳'), all);
      return out;
    },
    html() {
      const cats = CATS.filter((c) => shown().some((s) => s.cat === c));
      if (!cats.includes(ui.cat)) ui.cat = cats[0] || CATS[0];
      const list = this.list(), series = list.filter((s) => s.id);
      if (!series.some((s) => s.id === ui.sel)) ui.sel = series[0]?.id;
      const s = BY[ui.sel], filtered = db.filter.lang !== 'all' || db.filter.age < 99;
      let h = `<div class="top"><div class="grp">${cats.map((c) => b('cat' + CATS.indexOf(c), `${c} <small>${shown().filter((x) => x.cat === c).length}</small>`, () => { ui.cat = c; ui.sel = null; draw(); }, 'btn' + (c === ui.cat ? ' on' : ''), s ? `data-down="s:${s.id}"` : '')).join('')}</div><div class="grp">`
        + b('filter', db.filter.lang !== 'all' ? 'סינון: ' + LANG[db.filter.lang] : filtered ? 'סינון פעיל' : 'סינון', () => show('filter'), 'btn' + (filtered ? ' on' : ''), 'data-down="play"') + b('search', 'חיפוש', () => show('search'), 'btn', 'data-down="play"')
        + b('surprise', 'הפתעה', () => surprise(), 'btn red', 'data-down="play"') + b('parents', 'להורים', () => { ui.pin = ''; show('pin'); }, 'btn', 'data-down="play"') + '</div></div>';
      if (!s) return h + '<div class="mid" style="top:200px"><p>אין סדרות שמתאימות לסינון הזה.</p></div>';
      const p = prog(s), e = eps(s), multi = Object.keys(s.langs).length > 1, near = e.slice(0, 1) && [0, 1, 2, 3].map((k) => p.i + k).filter((j) => j < e.length);
      h += `<div class="hint"></div><div class="shelf${series.length > 7 ? ' long' : ''}" data-scroll><div>${list.map((x) => x.head ? `<div class="head">${x.head}</div>` : b('s:' + x.id, tape(x), () => openSeries(x), 'tape' + (x.id === s.id ? ' sel' : ''), 'data-left="play"' + (x === series[0] ? ` data-up="cat${CATS.indexOf(ui.cat)}"` : ''))).join('')}</div></div>`;
      const back = `data-right="s:${s.id}"`;
      h += `<div class="tv"><div class="glass"><img src="${thumb(e[p.i][1], 'hq')}" alt=""><div><h1 class="${s.name.length > 12 ? 'l' : s.name.length > 6 ? 'm' : ''}">${esc(s.name)}</h1><p>${s.year ? s.year + ' · ' : ''}${LANG[langOf(s)]} · ${count(s)}<br>${esc(s.desc)}</p></div></div>
        <div class="vcr"><div class="slot"><div><i style="background:${s.c1}"></i>${esc(s.name)} · ${p.fresh ? 'עוד לא התחלנו' : 'עצרנו ב' + (/^(פרק|עונה) /.test(e[p.i][0]) ? '' : '־') + esc(short(e[p.i][0]))}</div></div><div class="clock" data-clock></div></div></div>`;
      h += `<div class="acts">${b('play', esc(contText(s)), () => play(s, p.i, 'home'), 'btn main', back)}${multi ? b('lang', 'שפה: ' + LANG[langOf(s)], () => { nextLang(s); draw(); }, 'btn', '') : ''}${b('rnd', multi ? 'בהפתעה' : 'פרק בהפתעה', () => surprise(s))}${b('all', 'כל הפרקים', () => openSeries(s), 'btn', '')}</div>`;
      h += `<div class="strip">${near.map((j) => epCard(s, j, 'e' + j, () => play(s, j, 'home'))).join('')}</div>`;
      return h;
    },
    first: () => ui.sel ? 's:' + ui.sel : 'filter',
    onFocus(k) { if (k.startsWith('s:') && k.slice(2) !== ui.sel) { ui.sel = k.slice(2); const y = $('.shelf>div', app)?.style.transform; draw(); const n = $('.shelf>div', app); if (n && y) { const to = n.style.transform; n.style.transition = 'none'; n.style.transform = y; n.offsetHeight; n.style.transition = ''; n.style.transform = to; } return true; } },
    edge(dir) { if (dir === 'right' && ui.sel) { setFocus('s:' + ui.sel); return true; } },
    back: () => false
  },
  series: {
    html() {
      const s = BY[arg.id], e = eps(s), p = prog(s), pages = Math.ceil(e.length / PER), from = ui.page * PER;
      const multi = Object.keys(s.langs).length > 1;
      return `<div class="side">${b('home', 'חזרה למדף', () => this.back())}
        <h1 class="${s.name.length > 9 ? 'l' : ''}">${esc(s.name)}</h1><p class="soft">${s.year ? s.year + ' · ' : ''}${LANG[langOf(s)]} · ${count(s)}</p><p>${esc(s.desc)}</p>
        ${b('play', esc(contText(s)), () => play(s, p.i, 'series'), 'btn main')}
        ${multi ? b('lang', 'שפה: ' + LANG[langOf(s)], () => { nextLang(s); ui.page = Math.floor(prog(s).i / PER); draw(); }, 'btn small') : ''}
        <div class="two">${b('fav', db.fav.includes(s.id) ? 'במועדפים' : 'למועדפים', () => { toggle(db.fav, s.id); draw(); }, 'btn' + (db.fav.includes(s.id) ? ' on' : ''))}${b('rnd', 'בהפתעה', () => surprise(s))}</div>
        ${pages > 1 ? `<div class="two bottom">${pageList(pages).map(([i, t]) => b((t ? 'j' : 'p') + i, t || `${i * PER + 1} עד ${Math.min(e.length, (i + 1) * PER)}`, () => { ui.page = i; if (t) focusKey = 'p' + i; draw(); }, 'btn' + (i === ui.page && !t ? ' on' : ''))).join('')}</div>` : ''}</div>
        <div class="grid">${e.slice(from, from + PER).map((_, k) => epCard(s, from + k, 'e' + (from + k), () => play(s, from + k, 'series'))).join('')}</div>`;
    },
    first: () => 'play',
    edge(dir) {
      const m = focusKey.match(/^e(\d+)$/), n = eps(BY[arg.id]).length; if (!m) return false;
      const j = +m[1], to = dir === 'down' ? j + 5 : dir === 'up' ? j - 5 : -1;
      if (dir === 'down' && Math.floor(j / PER) < Math.floor((n - 1) / PER)) { ui.page++; focusKey = 'e' + Math.min(n - 1, to); draw(); return true; }
      if (dir === 'up' && to >= 0) { ui.page--; focusKey = 'e' + to; draw(); return true; }
      return dir === 'down' || dir === 'up';
    },
    back() { show('home', {}, 's:' + arg.id); return true; }
  },
  search: {
    html() {
      const norm = (t) => t.replace(/[ךםןףץ]/g, (c) => 'כמנפצ'['ךםןףץ'.indexOf(c)]).replace(/['"]/g, '');
      const hits = shown().filter((s) => norm(s.name).includes(norm(ui.q).trim()) && (ui.ql === 'all' || s.langs[ui.ql])).slice(0, 7);
      return `<div class="top"><h1 class="big" style="font-size:100px">מה מחפשים?</h1>${b('home', 'חזרה למדף', () => this.back())}</div><div class="query">${esc(ui.q)}</div>
        <div class="keys">${[...'אבגדהוזחטיכלמנסעפצקרשת'].map((c) => b('k' + c, c, () => { ui.q = (ui.q + c).slice(0, 14); draw(); })).join('')}${b('sp', 'רווח', () => { ui.q += ' '; draw(); }, 'btn word')}${b('del', 'מחיקה', () => { ui.q = ui.q.slice(0, -1); draw(); }, 'btn red word')}</div>
        <div class="hits"><div class="grp">${[['all', 'הכול'], ['he', 'עברית'], ['en', 'אנגלית']].map(([k, t]) => b('l' + k, t, () => { ui.ql = k; draw(); }, 'btn' + (ui.ql === k ? ' on' : ''))).join('')}</div>
        ${hits.map((s) => b('s:' + s.id, tape(s), () => { ui.cat = s.cat; ui.sel = s.id; openSeries(s); }, 'tape')).join('') || '<p style="font-size:36px;line-height:1.5">אין סדרה כזאת על המדף.<br>אפשר לבקש מההורים להוסיף.</p>'}</div>`;
    },
    first: () => 'kא', back() { show('home', {}, 'search'); return true; }
  },
  filter: {
    html() {
      const f = db.filter, row = (t, k, o) => `<div class="grp"><h2>${t}</h2>${o.map(([v, l]) => b(k + v, l, () => { f[k] = v; if (k === 'lang') db.lang = {}; save(); draw(); }, 'btn' + (f[k] === v ? ' on' : ''))).join('')}</div>`;
      return `<div class="top"><h1 class="big" style="font-size:120px">מה בא לנו לראות?</h1></div><div class="opts">${row('שפה', 'lang', [['all', 'הכול'], ['he', 'עברית'], ['en', 'אנגלית']])}${row('גיל', 'age', [[99, 'הכול'], [0, 'לכולם'], [8, 'עד גיל 8'], [12, 'עד גיל 12']])}
        <div class="grp" style="margin-top:60px">${b('go', `להציג ${shown().length} סדרות`, () => this.back(), 'btn main')}${b('clear', 'לנקות סינון', () => { f.lang = 'all'; f.age = 99; db.lang = {}; save(); draw(); })}<p class="soft" style="font-size:32px">הסינון חל גם על חיפוש ועל הפתעה</p></div></div>`;
    },
    first: () => 'lang' + db.filter.lang, back() { show('home', {}, 'filter'); return true; }
  },
  surprise: {
    html() {
      const s = BY[arg.id], n = eps(s)[arg.i][0];
      return `<div class="mid"><h1 class="big">ומה יצא לנו?</h1><div class="tape"><span class="label"><i style="background:${s.c1};border-color:${s.c2}"></i><b>${esc(s.name)}<small>${esc(n)} · ${LANG[langOf(s)]}</small></b></span><span class="ridge"></span></div>
        <p class="soft">מתחיל לבד עוד <span id="cd">${arg.n}</span> שניות</p><div class="grp">${b('go', 'לצפות עכשיו', () => play(s, arg.i, 'home', true), 'btn main')}${b('again', 'להגריל שוב', () => surprise(arg.one ? s : null, 'again'))}${b('home', 'חזרה למדף', () => this.back())}</div></div>`;
    },
    first: () => 'go', back() { show('home', {}, 's:' + arg.id); return true; }
  },
  next: {
    html() {
      const s = BY[arg.id], e = eps(s);
      return `<div class="mid"><p class="soft">נגמר ${esc(e[arg.i - 1][0])}</p><h1 class="big">הפרק הבא כבר מתחיל</h1><div class="tape"><span class="label"><i style="background:${s.c1};border-color:${s.c2}"></i><b>${esc(s.name)}<small>${esc(e[arg.i][0])}</small></b></span><span class="ridge"></span></div>
        <div class="clock">00:0<span id="cd">${arg.n}</span></div><div class="grp">${b('go', 'לצפות עכשיו', () => play(s, arg.i, arg.from), 'btn main')}${b('stop', 'מספיק להיום', () => this.back())}</div></div>`;
    },
    first: () => 'go', back() { leave(arg.id, arg.from); return true; }
  },
  done: {
    html() { const s = BY[arg.id]; return `<div class="mid"><h1 class="big">סיימתם את ${esc(s.name)}!</h1><p>ראיתם את הפרק האחרון. אפשר להתחיל שוב או לבחור משהו חדש.</p><div class="grp">${b('home', 'חזרה למדף', () => this.back(), 'btn main')}${b('go', 'להתחיל מההתחלה', () => play(s, 0, 'home'))}</div></div>`; },
    first: () => 'home', back() { show('home', {}, 's:' + arg.id); return true; }
  },
  oops: {
    html() {
      const s = BY[arg.id], e = eps(s), nx = arg.gone ? firstGood(s, arg.i) : arg.i, other = arg.gone && nx !== arg.i;
      return `<div class="mid"><h1 class="big">אופס, הסרט נתקע</h1><p>${arg.gone ? esc(e[arg.i][0]) + ' לא זמין כרגע. הוספנו אותו לרשימת הבדיקה של ההורים.' : 'לא הצלחנו לנגן. כדאי לבדוק את החיבור לאינטרנט ולנסות שוב.'}${arg.code ? ` <span class="soft">(קוד ${arg.code})</span>` : ''}</p>
        <div class="grp">${!arg.gone || other ? b('go', arg.gone ? 'ל' + esc(e[nx][0]) : 'לנסות שוב', () => play(s, nx, arg.from), 'btn main') : ''}${b('home', 'לבחור סדרה אחרת', () => { show('home', {}, 's:' + s.id); })}</div></div>`;
    },
    first: () => acts.go ? 'go' : 'home', back() { leave(arg.id, arg.from); return true; }
  },
  pin: {
    html() {
      const fresh = !db.pin || ui.pinMode === 'new';
      return `<div class="pin"><h1>${fresh ? 'בחירת קוד להורים' : 'כניסה להורים'}</h1><p class="soft">${arg.msg || (fresh ? 'בחרו 4 ספרות שהילדים לא ינחשו' : 'הקישו את הקוד בן 4 הספרות')}</p><div class="dots">${[0, 1, 2, 3].map((i) => `<i class="${i < ui.pin.length ? 'y' : ''}"></i>`).join('')}</div>${b('home', 'חזרה למדף', () => this.back())}</div>
        <div class="pad">${['1', '2', '3', '4', '5', '6', '7', '8', '9', 'ניקוי', '0', 'מחיקה'].map((k) => b('n' + k, k, () => this.press(k), 'btn' + (k.length > 1 ? ' word' : ''))).join('')}</div>`;
    },
    press(k) {
      ui.pin = k === 'ניקוי' ? '' : k === 'מחיקה' ? ui.pin.slice(0, -1) : ui.pin + k;
      if (ui.pin.length < 4) return draw();
      const v = ui.pin; ui.pin = '';
      if (!db.pin || ui.pinMode === 'new') { db.pin = v; ui.pinMode = ''; save(); return show('parents'); }
      if (v === db.pin) return show('parents');
      show('pin', { msg: 'הקוד לא נכון. נסו שוב' }, focusKey);
    },
    first: () => 'n5', back() { ui.pinMode = ''; show('home', {}, 'parents'); return true; }
  },
  parents: {
    html() {
      const l = ordered(), bad = Object.keys(db.bad).length, step = (i, d) => () => { const o = l.map((s) => s.id), j = i + d; if (j < 0 || j >= o.length) return; [o[i], o[j]] = [o[j], o[i]]; db.order = o; save(); focusKey = (d < 0 ? 'u' : 'd') + o[j]; draw(); };
      return `<div class="side"><p style="font-size:52px;font-weight:700">מסך הורים</p><p class="soft">${l.length - db.hidden.length} סדרות מוצגות, ${db.hidden.length} מוסתרות. הסדר כאן הוא הסדר על המדף.</p>
        ${b('bad', bad ? `לבדוק שוב ${bad} פרקים` : 'אין פרקים תקולים', () => { db.bad = {}; save(); draw(); })}${b('upd', arg.upd || 'לבדוק אם יש גרסה חדשה', () => { arg.upd = 'בודק...'; draw(); update(true).then((x) => { if (!x && screen === 'parents') { arg.upd = 'הגרסה מעודכנת'; draw(); } }); })}${b('code', 'החלפת קוד', () => { ui.pinMode = 'new'; ui.pin = ''; show('pin'); })}${b('wipe', arg.sure ? 'בטוח? ללחוץ שוב' : 'איפוס מה שראינו', () => { if (!arg.sure) { arg.sure = true; return draw(); } db.prog = {}; db.seen = {}; db.recent = []; save(); arg.sure = false; draw(); })}<div class="bottom" style="display:grid">${b('home', 'חזרה למדף', () => this.back(), 'btn main')}</div></div>
        <div class="rows" data-scroll><div>${l.map((s, i) => { const off = db.hidden.includes(s.id), a = ageOf(s); return `<div class="row ${off ? 'off' : ''}"><i style="background:${s.c1}"></i><b>${esc(s.name)}</b>${b('t' + s.id, off ? 'מוסתרת' : 'מוצגת', () => { toggle(db.hidden, s.id); draw(); }, 'btn w' + (off ? '' : ' on'))}${b('a' + s.id, a ? 'מגיל ' + a : 'לכולם', () => { db.age[s.id] = a === 0 ? 8 : a === 8 ? 12 : 0; save(); draw(); }, 'btn w')}${b('u' + s.id, 'למעלה', step(i, -1))}${b('d' + s.id, 'למטה', step(i, 1))}</div>`; }).join('')}</div></div>`;
    },
    first: () => 't' + ordered()[0].id, back() { show('home', {}, 'parents'); return true; }
  }
};
// Long series: six page buttons around the current page, plus the first and the last.
function pageList(n) {
  if (n <= 8) return Array.from({ length: n }, (_, i) => [i]);
  const from = Math.max(0, Math.min(ui.page - 2, n - 6));
  return [...Array.from({ length: 6 }, (_, i) => [from + i]), [0, 'להתחלה'], [n - 1, 'לסוף']];
}
function openSeries(s) { ui.page = Math.floor(prog(s).i / PER); show('series', { id: s.id }); }
function nextLang(s) { const k = Object.keys(s.langs); db.lang[s.id] = k[(k.indexOf(langOf(s)) + 1) % k.length]; save(); }
function leave(id, from) { if (from === 'series') { ui.page = Math.floor(prog(BY[id]).i / PER); show('series', { id }, 'e' + prog(BY[id]).i); } else show('home', {}, 's:' + id); }
function countdown(fn) { timers.push(setInterval(() => { arg.n--; const c = $('#cd'); if (c) c.textContent = Math.max(0, arg.n); if (arg.n <= 0) fn(); }, 1000)); }
function surprise(one, focus = '') {
  const l = one ? [one] : shown(); if (!l.length) return;
  const s = l[Math.floor(Math.random() * l.length)], i = firstGood(s, Math.floor(Math.random() * eps(s).length));
  show('surprise', { id: s.id, i, one: !!one, n: 5 }, focus);
  countdown(() => play(s, i, 'home', true));
}

/* ---------- player (YouTube's own, nothing drawn over it) ---------- */
let player = null, now = null, passKeys = false, poll = 0, apiWait = [];
window.onYouTubeIframeAPIReady = () => { apiWait.forEach((f) => f()); apiWait = []; };
function loadApi() { const s = document.createElement('script'); s.src = 'https://www.youtube.com/iframe_api'; s.onerror = () => { s.remove(); setTimeout(loadApi, 4000); }; document.head.append(s); }
function setPass(on) { passKeys = on; if (window.TV) TV.setPlayerMode(on); const f = $('iframe', stage); if (on && f) f.focus(); else window.focus(); }
function play(s, i, from, single = false) {
  timers.forEach(clearInterval); timers = [];
  i = firstGood(s, i);
  const p = db.prog[pkey(s)], v = eps(s)[i][1];
  now = { s, i, v, from, single, key: pkey(s), t: 0, started: false, at: Date.now() };
  const start = p && p.i === i && p.t > 10 ? Math.floor(p.t) : 0;
  now.t = start; now.low = 0;
  stage.className = 'show';
  const make = () => {
    if (!now || now.v !== v) return;
    if (player) { try { player.destroy(); } catch {} }
    stage.innerHTML = '<div id="yt"></div>';
    player = new YT.Player('yt', {
      width: '100%', height: '100%', videoId: v,
      playerVars: { autoplay: 1, controls: 0, rel: 0, playsinline: 1, iv_load_policy: 3, hl: langOf(s), start, origin: location.origin },
      events: {
        onReady: (e) => { e.target.playVideo(); if (!passKeys) window.focus(); },
        onStateChange: (e) => { if (e.data === 0 && now && now.v === v && atEnd()) finish(); },
        onApiChange: () => { if (!passKeys) noCaptions(); },
        onError: (e) => { if (now && now.v === v) fail(e.data); }
      }
    });
  };
  window.YT && YT.Player ? make() : apiWait.push(make);
  clearInterval(poll); poll = setInterval(watch, 1000);
}
// During an ad YouTube may report the ad's own clock. A time far behind the known one is an ad, unless it lasts.
const isAd = (t) => t < now.t - 20;
// The TV or YouTube may switch captions on by itself; keep them off unless someone turns them on in YouTube's own controls.
function noCaptions() { try { player.setOption('captions', 'track', {}); player.unloadModule('captions'); } catch {} }
function atEnd() { const d = player.getDuration() || 0; return d > 0 && Math.max(player.getCurrentTime() || 0, now.t) >= d * 0.9; }
function watch() {
  if (!now) return;
  if (!player || !player.getPlayerState) { if (Date.now() - now.at > 20000) fail(0); return; }
  const st = player.getPlayerState(), t = player.getCurrentTime() || 0, d = player.getDuration() || 0;
  if (st === 0 && atEnd()) return finish();
  if (st === 1 && t > 0) {
    if (isAd(t) && ++now.low < 120) return;
    now.low = 0;
    if (!now.started) { now.started = true; noCaptions(); db.recent = [now.s.id, ...db.recent.filter((x) => x !== now.s.id)].slice(0, 6); }
    now.t = t;
    if (d > 60 && t > d * 0.9) db.seen[now.v] = 1;
    if (!now.single || t > 60) db.prog[now.key] = { i: now.i, t };
    save();
  }
}
function shut() { clearInterval(poll); setPass(false); if (player) { try { player.destroy(); } catch {} player = null; } stage.className = ''; stage.innerHTML = ''; const n = now; now = null; return n; }
function finish() {
  const n = shut(), e = eps(n.s); db.seen[n.v] = 1;
  let j = n.i + 1; while (j < e.length && db.bad[e[j][1]]) j++;
  db.prog[n.key] = { i: j < e.length ? j : 0, t: 0 }; save();
  if (j >= e.length) return show('done', { id: n.s.id });
  show('next', { id: n.s.id, i: j, from: n.from, n: 5 }); countdown(() => play(n.s, j, n.from));
}
function fail(code) {
  const n = shut(), gone = [100, 101, 150].includes(code);
  if (gone) { db.bad[n.v] = 1; save(); }
  show('oops', { id: n.s.id, i: n.i, from: n.from, gone, code });
}
function playerKey(k) {
  if (k === 'back') { if (passKeys) { setPass(false); return true; } const n = shut(); leave(n.s.id, n.from); return true; }
  if (!player || !player.getPlayerState) return true;
  const st = player.getPlayerState();
  if (k === 'ok') st === 1 ? player.pauseVideo() : player.playVideo();
  if ((k === 'right' || k === 'left') && st !== -1) {
    const t = player.getCurrentTime() || 0;
    if (!isAd(t)) { now.t = Math.max(0, t + (k === 'right' ? 10 : -10)); player.seekTo(now.t, true); }
  }
  if (k === 'up') setPass(true); // hands the remote to YouTube, for example to skip an ad
  return true;
}

/* ---------- remote ---------- */
let backLock = 0;
function key(k) {
  if (now) return playerKey(k);
  if (k === 'back') { if (Date.now() - backLock < 250) return true; backLock = Date.now(); return SCREENS[screen].back(); }
  k === 'ok' ? ok() : move(k);
  return true;
}
window.tvKey = key;
addEventListener('keydown', (e) => {
  const k = { ArrowLeft: 'left', ArrowRight: 'right', ArrowUp: 'up', ArrowDown: 'down', Enter: 'ok', Escape: 'back', Backspace: 'back' }[e.key];
  if (k) { e.preventDefault(); key(k); }
});
addEventListener('pagehide', save);
// The TV keeps the page open in the background, so look for a new version ourselves and reload when nobody is watching.
const VER = (document.querySelector('script[src*="app.js"]').src.match(/v=(\d+)/) || [])[1];
let checked = Date.now();
async function update(force) {
  if (!force && (now || screen !== 'home' || Date.now() - checked < 60000)) return false;
  checked = Date.now();
  try {
    const v = ((await (await fetch('index.html?t=' + checked, { cache: 'no-store' })).text()).match(/app\.js\?v=(\d+)/) || [])[1];
    if (!v || v === VER || location.search === '?u=' + v || now || !(force || screen === 'home')) return false;
    save(); location.replace(location.pathname + '?u=' + v); return true;
  } catch { return false; }
}
document.addEventListener('visibilitychange', () => { if (!document.hidden) update(); });
setInterval(() => update(), 600000);
function fit() { const k = Math.min(innerWidth / 1920, innerHeight / 1080); app.style.transform = `translate(${(innerWidth - 1920 * k) / 2}px,${(innerHeight - 1080 * k) / 2}px) scale(${k})`; }
addEventListener('resize', fit); fit(); loadApi(); draw();
