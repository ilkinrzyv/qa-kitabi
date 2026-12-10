(function () {
'use strict';

/* =========================================================
   1. Data
   ========================================================= */
document.documentElement.lang = 'az';
const BOOK = window.QA_BOOK || JSON.parse(document.getElementById('book-data').textContent);
const PWA = window.QA_PWA || null; // offline app build: own API key, local storage only
const CHAPTERS = BOOK.chapters;
const chById = {}, secById = {}, secCh = {}, taskById = {}, selfById = {};
CHAPTERS.forEach(c => {
  chById[c.id] = c;
  c.sections.forEach(s => {
    secById[s.id] = s; secCh[s.id] = c.id;
    if (s.kind === 'tasks') s.tasks.forEach((t, i) => { taskById[t.id] = { t, n: i + 1, sec: s.id, ch: c.id }; });
    if (s.kind === 'selfcheck') s.items.forEach((q, i) => { selfById[q.id] = { q, n: i + 1, sec: s.id, ch: c.id }; });
  });
});
const MAIN = CHAPTERS.filter(c => c.kind === 'chapter');
const LEARNABLE = [];
MAIN.forEach(c => c.sections.forEach(s => LEARNABLE.push(s.id)));
const ALL_TASKS = Object.keys(taskById);
const GLOSS = BOOK.glossary;
const glById = {}; GLOSS.forEach(g => { glById[g.id] = g; });
const QUIZ = BOOK.quizzes;
const AI_MODEL = { model: 'claude-opus-5-5', modelTier: 'complex', effort: 'high' };
// mini-examples ("Sənin növbən" inside each text section) — answers live in ans-<chapter> next to the tasks
const MINI = {};
MAIN.forEach(c => c.sections.forEach(s => { if (s.x) MINI[s.x.ex.id] = { s, ch: c.id }; }));
const ALL_MINI = Object.keys(MINI);
const LVLS = [['short', 'Qısa'], ['std', 'Standart'], ['deep', 'Dərin']];

/* =========================================================
   2. Utilities
   ========================================================= */
const $ = (sel, root) => (root || document).querySelector(sel);
const $$ = (sel, root) => Array.from((root || document).querySelectorAll(sel));
const esc = s => String(s == null ? '' : s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));
const pad2 = n => String(n).padStart(2, '0');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const today = () => { const d = new Date(); return Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000); };
const pct = (a, b) => b ? Math.round(a * 100 / b) : 0;
function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }
function fold(s) {
  return String(s || '').toLocaleLowerCase('az').replace(/̇/g, ' ')
    .replace(/ə/g, 'e').replace(/ı/g, 'i').replace(/ö/g, 'o').replace(/ü/g, 'u')
    .replace(/ş/g, 's').replace(/ç/g, 'c').replace(/ğ/g, 'g');
}
const ICONS = {
  book: '<path d="M2 4h6a4 4 0 0 1 4 4v13a3 3 0 0 0-3-3H2z"/><path d="M22 4h-6a4 4 0 0 0-4 4v13a3 3 0 0 1 3-3h7z"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.3"/>',
  spark: '<path d="M12 3l1.9 4.6 4.6 1.9-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9z"/><path d="M19 15l.8 1.9 1.9.8-1.9.8-.8 1.9-.8-1.9-1.9-.8 1.9-.8z"/>',
  chart: '<path d="M4 20V11"/><path d="M10 20V5"/><path d="M16 20v-7"/><path d="M21 20H3"/>',
  search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/>',
  sliders: '<path d="M4 6h9M17 6h3M4 12h3M11 12h9M4 18h11M19 18h1"/><circle cx="15" cy="6" r="2"/><circle cx="9" cy="12" r="2"/><circle cx="17" cy="18" r="2"/>',
  back: '<path d="M15 18l-6-6 6-6"/>',
  list: '<path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r=".9"/><circle cx="4.5" cy="12" r=".9"/><circle cx="4.5" cy="18" r=".9"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M6 6l12 12M18 6L6 18"/>',
  send: '<path d="M12 19V5M6 11l6-6 6 6"/>',
  stop: '<rect x="7" y="7" width="10" height="10" rx="2"/>',
  refresh: '<path d="M20 12a8 8 0 1 1-2.4-5.7"/><path d="M20 4v5h-5"/>',
  pencil: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>',
  bulb: '<path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.5 1.1 1.3 1.1 2.2h5c0-.9.4-1.7 1.1-2.2A6 6 0 0 0 12 3z"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2"/><path d="M16 8V5a1 1 0 0 0-1-1H5a1 1 0 0 0-1 1v10a1 1 0 0 0 1 1h3"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  cards: '<rect x="3" y="7" width="13" height="14" rx="2"/><path d="M8 3h11a2 2 0 0 1 2 2v12"/>',
  abc: '<path d="M3 19l4-12 4 12M4.5 15h5"/><path d="M14 7h3.5a2.5 2.5 0 0 1 0 5H14zM14 12h4a2.5 2.5 0 0 1 0 5h-4z"/>',
  help: '<circle cx="12" cy="12" r="9"/><path d="M9.6 9.2a2.5 2.5 0 1 1 3.4 2.3c-.7.3-1 .9-1 1.6v.4"/><path d="M12 17h.01"/>',
  save: '<path d="M6 3h12v18l-6-4-6 4z"/><path d="M12 7v6M9 10h6"/>',
  play: '<path d="M8 5v14l11-7z"/>',
  pause: '<path d="M9 5v14M15 5v14"/>',
  marker: '<path d="M14.5 3.5l6 6-8 8-6-6z"/><path d="M6.5 11.5L4 14v3.5h3.5l2.5-2.5"/><path d="M3 21h18"/>',
  chat: '<path d="M4 5h16v11H9l-5 4z"/>',
  checklist: '<path d="M4 6l1.5 1.5L8 5M4 12l1.5 1.5L8 11M4 18l1.5 1.5L8 17"/><path d="M11 6h9M11 12h9M11 18h9"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13"/>',
  layers: '<path d="M12 3l9 5-9 5-9-5z"/><path d="M3 13l9 5 9-5"/>',
  chev: '<path d="M9 6l6 6-6 6"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 20c0-3.3 2.7-5.5 6-5.5s6 2.2 6 5.5"/><path d="M16 4.6a3.2 3.2 0 0 1 0 6.3M18 14.8c1.9.6 3 2.4 3 5.2"/>',
  steps: '<path d="M4 19h5v-5h5V9h6"/><path d="M17 6l3 3-3 3"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M16.5 6.5l3 3M14 9l2 2"/>',
  ext: '<path d="M14 4h6v6M20 4l-9 9"/><path d="M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5"/><path d="M5 20h14"/>',
  upload: '<path d="M12 20V9M7 14l5-5 5 5"/><path d="M5 4h14"/>',
  phone: '<rect x="7" y="2.5" width="10" height="19" rx="2.2"/><path d="M11 18.5h2"/>',
  monitor: '<rect x="2.5" y="3.5" width="19" height="13" rx="2"/><path d="M8.5 20.5h7M12 16.5v4"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  cart: '<circle cx="9" cy="20" r="1.4"/><circle cx="18" cy="20" r="1.4"/><path d="M2 3h3l2.6 12.2a2 2 0 0 0 2 1.6h8.2a2 2 0 0 0 2-1.5L21.5 8H6.2"/>',
  print: '<path d="M7 9V3h10v6"/><path d="M7 17H5a2 2 0 0 1-2-2v-4a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2v4a2 2 0 0 1-2 2h-2"/><path d="M7 14h10v7H7z"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  star: '<path d="M12 3.5l2.6 5.3 5.8.8-4.2 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.2-4.1 5.8-.8z"/>',
  lock: '<rect x="5" y="11" width="14" height="9.5" rx="2"/><path d="M8 11V8a4 4 0 0 1 8 0v3"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>',
  flame: '<path d="M12 3c.6 3.4 4.8 5.2 4.8 10.2a4.8 4.8 0 0 1-9.6 0c0-2.3 1.2-3.8 2.4-4.7.2 1.6 1 2.7 2.3 3.1C11.1 9.2 10.9 6.3 12 3z"/>',
  bug: '<rect x="7" y="7" width="10" height="13" rx="5"/><path d="M9 7a3 3 0 0 1 6 0M12 11v9M3 13h4M17 13h4M4 8l3 2M20 8l-3 2M4 19l3-2M20 19l-3-2"/>'
};
const icon = (n, cls) => `<svg class="i${cls ? ' ' + cls : ''}" viewBox="0 0 24 24" aria-hidden="true">${ICONS[n] || ''}</svg>`;

let toastTimer = null;
function toast(msg) {
  let t = $('.toast');
  if (!t) { t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); document.body.appendChild(t); }
  t.textContent = msg; t.hidden = false;
  clearTimeout(toastTimer); toastTimer = setTimeout(() => { t.hidden = true; }, 2400);
}

function htmlToText(html) {
  const d = document.createElement('div');
  d.innerHTML = html;
  d.querySelectorAll('figure.diagram').forEach(f => {
    const cap = (f.querySelector('figcaption') || {}).textContent || '';
    const labels = Array.from(f.querySelectorAll('svg text')).map(t => t.textContent.trim()).filter(Boolean).join('; ');
    f.replaceWith(document.createTextNode(`\n[Diaqram: ${cap}. Yazılar: ${labels}]\n`));
  });
  d.querySelectorAll('tr').forEach(tr => {
    const cells = Array.from(tr.children).map(c => c.textContent.replace(/\s+/g, ' ').trim());
    tr.replaceWith(document.createTextNode('| ' + cells.join(' | ') + ' |\n'));
  });
  d.querySelectorAll('li').forEach(li => li.insertAdjacentText('afterbegin', '• '));
  d.querySelectorAll('p,li,pre,h1,h2,h3,h4,div,ul,ol,table').forEach(el => el.insertAdjacentText('beforeend', '\n'));
  return d.textContent.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}
const textCache = {};
function secText(s) {
  if (textCache[s.id]) return textCache[s.id];
  let h = '';
  if (s.kind === 'example') h = s.task + '<p>Həll:</p>' + s.steps.map((u, i) => `<p>Addım ${i + 1}:</p>${u}`).join('');
  else if (s.kind === 'tasks') h = (s.intro || '') + '<ol>' + s.tasks.map(t => `<li>${t.html}</li>`).join('') + '</ol>';
  else if (s.kind === 'selfcheck' || s.kind === 'checklist') h = '<ul>' + s.items.map(t => `<li>${t.html}</li>`).join('') + '</ul>';
  else h = s.html || '';
  return (textCache[s.id] = htmlToText(h));
}
function chText(c, max) {
  let out = c.intro ? htmlToText(c.intro) + '\n\n' : '';
  for (const s of c.sections) { out += '## ' + secLabel(s) + '\n' + secText(s) + '\n\n'; if (max && out.length > max) break; }
  return max ? out.slice(0, max) : out;
}
const chLabel = c => c.num ? `Fəsil ${c.num}. ${c.title}` : c.fullTitle;
const secLabel = s => s.num ? `${s.num}. ${s.title}` : s.title;
const chCode = c => c.num ? pad2(c.num) : (c.id === 'c0' ? '00' : c.id === 'ga' ? 'A' : 'B');
const partOf = c => BOOK.parts.find(p => p.id === c.part);
// each part has its own colour (app.css: --p0 … --p8) and pattern; a chapter's banner shows its number and an icon
const partId = c => c.id === 'c0' ? 'p0' : c.part || 'p8';
const CH_ICON = { c0: 'book', c1: 'search', c2: 'bulb', c3: 'refresh', c4: 'steps', c5: 'layers', c6: 'cards', c7: 'eye', c8: 'sliders', c9: 'checklist', c10: 'help',
  c11: 'list', c12: 'bug', c13: 'send', c14: 'monitor', c15: 'ext', c16: 'chart', c17: 'phone', c18: 'pencil', c19: 'play', c20: 'upload', c21: 'users', gb: 'copy' };
const PART_PAT = [
  [14, '<circle cx="7" cy="7" r="1.4" fill="currentColor"/>'],
  [16, '<circle cx="4" cy="4" r="1.6" fill="currentColor"/><circle cx="12" cy="12" r="1.6" fill="currentColor"/>'],
  [16, '<path d="M0 16L16 0" stroke="currentColor" stroke-width="1.4"/>'],
  [16, '<path d="M16 0H0V16" fill="none" stroke="currentColor" stroke-width="1.1"/>'],
  [16, '<path d="M3 8h10" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>'],
  [18, '<path d="M9 5v8M5 9h8" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"/>'],
  [20, '<circle cx="10" cy="10" r="5" fill="none" stroke="currentColor" stroke-width="1.3"/>'],
  [18, '<path d="M4 14L9 5l5 9z" fill="none" stroke="currentColor" stroke-width="1.3" stroke-linejoin="round"/>'],
  [14, '<circle cx="7" cy="7" r="1.1" fill="currentColor"/>'],
];
function chBanner(c) {
  const pid = partId(c), [sz, shape] = PART_PAT[+pid.slice(1)] || PART_PAT[8], num = c.num ? pad2(c.num) : c.id === 'c0' ? '00' : 'B';
  return `<div class="ch-banner" data-part="${pid}" aria-hidden="true"><svg class="ch-pat"><defs><pattern id="chp-${c.id}" width="${sz}" height="${sz}" patternUnits="userSpaceOnUse">${shape}</pattern></defs><rect width="100%" height="100%" fill="url(#chp-${c.id})"/></svg>`
    + `<span class="ch-bnum">${num}</span><span class="ch-bico">${icon(CH_ICON[c.id] || 'book')}</span></div>`;
}
function partLabel(p) { if (!p) return ''; const m = p.title.match(/^(\S+) hissə — (.*)$/); return m ? { pn: m[1], name: m[2], full: p.title } : { pn: '', name: p.title, full: p.title }; }

/* markdown for Claude's answers */
function mdToHtml(text) {
  let html;
  try {
    if (window.marked && window.DOMPurify) {
      html = window.DOMPurify.sanitize(window.marked.parse(String(text || ''), { gfm: true, breaks: false }), { USE_PROFILES: { html: true } });
    }
  } catch (e) { html = null; }
  if (html == null) html = miniMd(text);
  const d = document.createElement('div'); d.innerHTML = html;
  d.querySelectorAll('table').forEach(t => { if (!t.parentElement.classList.contains('tbl')) { const w = document.createElement('div'); w.className = 'tbl'; t.replaceWith(w); w.appendChild(t); } });
  d.querySelectorAll('pre').forEach(p => p.classList.add('code'));
  d.querySelectorAll('a').forEach(a => { a.target = '_blank'; a.rel = 'noopener'; });
  return d.innerHTML;
}
function miniMd(src) {
  const lines = esc(src || '').split('\n');
  let out = '', inCode = false, list = null;
  const inline = s => s.replace(/`([^`]+)`/g, '<code>$1</code>').replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>').replace(/(^|[^*])\*([^*]+)\*/g, '$1<em>$2</em>');
  const closeList = () => { if (list) { out += `</${list}>`; list = null; } };
  for (const ln of lines) {
    if (/^```/.test(ln)) { closeList(); out += inCode ? '</code></pre>' : '<pre><code>'; inCode = !inCode; continue; }
    if (inCode) { out += ln + '\n'; continue; }
    let m;
    if ((m = ln.match(/^\s*[-*•]\s+(.*)/))) { if (list !== 'ul') { closeList(); out += '<ul>'; list = 'ul'; } out += `<li>${inline(m[1])}</li>`; continue; }
    if ((m = ln.match(/^\s*\d+[.)]\s+(.*)/))) { if (list !== 'ol') { closeList(); out += '<ol>'; list = 'ol'; } out += `<li>${inline(m[1])}</li>`; continue; }
    closeList();
    if ((m = ln.match(/^#{1,4}\s+(.*)/))) { out += `<h4>${inline(m[1])}</h4>`; continue; }
    if (ln.trim()) out += `<p>${inline(ln)}</p>`;
  }
  closeList(); if (inCode) out += '</code></pre>';
  return out;
}
function splitGrade(text) {
  const m = String(text || '').match(/^\s*[*_]*\s*Q[İIi]YM[ƏE]T\s*[*_]*\s*:?\s*[*_]*\s*(Əla|Yaxşı|Yenidən cəhd et)[^\n]*(\n|$)/iu);
  if (!m) return { grade: null, body: text };
  const raw = m[1].toLocaleLowerCase('az');
  const grade = raw.startsWith('əla') ? 'Əla' : raw.startsWith('yax') ? 'Yaxşı' : 'Yenidən cəhd et';
  return { grade, body: text.slice(m[0].length) };
}
const gradeChip = g => !g ? '' : `<span class="chip ${g === 'Əla' ? 'pass' : g === 'Yaxşı' ? 'warn' : 'fail'}">${g === 'Yenidən cəhd et' ? icon('refresh') : icon('check')}${esc(g)}</span>`;

/* =========================================================
   3. Store — db per user, localStorage cache/fallback
   ========================================================= */
const LS = 'qa-kitab:v1:';
const lsGet = k => { try { const v = localStorage.getItem(LS + k); return v ? JSON.parse(v) : null; } catch (e) { return null; } };
const lsSet = (k, v) => { try { localStorage.setItem(LS + k, JSON.stringify(v)); } catch (e) { /* storage blocked */ } };
const lsKeys = () => { const out = []; try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k && k.startsWith(LS) && k !== LS + '_owner') out.push(k.slice(LS.length)); } } catch (e) { } return out; };
function defFor(key) {
  if (key === 'prefs') return { theme: 'system', fs: 17, dir: 'en', lvl: 'std' };
  if (key === 'roleplay') return { s: {} };
  if (key === 'iv') return { run: null, last: null, hist: [], weak: {}, seen: {}, rp: {} };
  if (key === 'progress') return { learned: {}, last: null, quiz: {} };
  if (key === 'cards') return { c: {} };
  if (key === 'checks') return { k: {} };
  if (key === 'chat') return { ctx: 'c1', turns: [] };
  if (key === 'pw') return { code: {}, done: {}, loc: {} };
  if (key === 'en') return { done: {}, txt: {} };
  if (key === 'bh') return { lv: {}, last: 0 };
  if (key === 'lm') return { l: {}, xp: 0, day: {}, tx: {} };
  if (key.startsWith('notes-')) return { n: {} };
  if (key.startsWith('hl-')) return { h: {} };
  if (key.startsWith('ans-')) return { a: {} };
  return {};
}
let DB = null, UID = null;
const Store = {
  docs: {}, timers: {}, pending: new Set(), inflight: {}, again: {}, remote: false, readOnly: false, sync: 'local',
  doc(key) {
    if (!this.docs[key]) { const l = lsGet(key); this.docs[key] = l && typeof l === 'object' ? Object.assign(defFor(key), l) : defFor(key); }
    return this.docs[key];
  },
  changed(key, delay) {
    const d = this.doc(key); d._ts = Date.now(); lsSet(key, d);
    this.pending.add(key);
    clearTimeout(this.timers[key]);
    this.timers[key] = setTimeout(() => this.flush(key), delay || 900);
  },
  async flush(key, retried) {
    clearTimeout(this.timers[key]);
    if (!this.remote || this.readOnly || !DB) return;
    if (this.inflight[key]) { this.again[key] = true; return; }
    this.pending.delete(key);
    this.inflight[key] = true;
    try {
      await DB.doc(`data/users/${UID}/${key}`).set(JSON.parse(JSON.stringify(this.doc(key))));
      this.sync = 'cloud';
    } catch (e) {
      const code = e && e.code;
      if (code === 'unavailable' && !retried) { this.inflight[key] = false; setTimeout(() => this.flush(key, true), 1200 + Math.random() * 1800); return; }
      if (code === 'invalid_argument') { this.readOnly = true; this.sync = 'local'; }
      else if (code === 'quota_exceeded') { toast('Yaddaş limiti dolub — bəzi dəyişikliklər yalnız bu cihazda qaldı.'); }
      else if (code === 'revoked' || code === 'not_granted' || code === 'capability_disabled' || code === 'capability_removed') { this.remote = false; this.sync = 'local'; }
      else { this.pending.add(key); }
    } finally {
      this.inflight[key] = false;
      if (this.again[key]) { this.again[key] = false; this.flush(key); }
    }
  },
  flushAll() { Array.from(this.pending).forEach(k => this.flush(k)); }
};
const P = () => Store.doc('progress');
const PREF = () => Store.doc('prefs');
const notesDoc = cid => Store.doc('notes-' + cid);
const ansDoc = cid => Store.doc('ans-' + cid);

async function initRemote() {
  const cl = window.claude;
  if (!cl || typeof cl.use !== 'function') return;
  let db = null, user = null;
  try { [db, user] = await Promise.all([cl.use('db'), cl.use('user')]); } catch (e) { return; }
  if (!db || !user) return;
  let uid = null;
  try { uid = await user.id(); } catch (e) { uid = null; }
  if (!uid) return;
  DB = db; UID = uid;
  let owner = null; try { owner = localStorage.getItem(LS + '_owner'); } catch (e) { }
  if (owner && owner !== uid) {
    lsKeys().forEach(k => { try { localStorage.removeItem(LS + k); } catch (e) { } });
    Store.docs = {};
  }
  try { localStorage.setItem(LS + '_owner', uid); } catch (e) { }
  await pullRemote(true);
}
async function pullRemote(first) {
  if (!DB || !UID) return;
  let snap;
  try { snap = await DB.collection('data/users/' + UID).get(); } catch (e) { return; }
  let changed = false;
  const seen = new Set();
  snap.docs.forEach(d => {
    const key = d.id; seen.add(key);
    const r = d.data() || {};
    const l = Store.docs[key] || lsGet(key);
    if (Store.pending.has(key) || Store.inflight[key]) return;
    if (!l || (r._ts || 0) > (l._ts || 0)) {
      Store.docs[key] = Object.assign(defFor(key), JSON.parse(JSON.stringify(r)));
      lsSet(key, Store.docs[key]); changed = true;
    } else if ((l._ts || 0) > (r._ts || 0)) Store.pending.add(key);
  });
  if (first) lsKeys().forEach(k => { if (!seen.has(k)) { Store.doc(k); Store.pending.add(k); } });
  Store.remote = true; Store.sync = 'cloud';
  Store.flushAll();
  if (changed) { applyPrefs(); rerender(); }
}

/* =========================================================
   4. Claude (sample)
   ========================================================= */
const AI = {
  fn: null, state: 'pending', modelNote: '',
  async init() {
    if (PWA) { this.fn = PWA.sample; this.modelNote = PWA.modelLabel(); this.setState('on'); return; }
    let fn = null;
    try { fn = window.claude && typeof window.claude.use === 'function' ? await window.claude.use('sample') : null; } catch (e) { fn = null; }
    this.fn = fn; this.setState(fn ? 'on' : 'off');
  },
  setState(s) { this.state = s; document.documentElement.setAttribute('data-ai', s); },
  async call(input, opts) {
    if (this.state === 'pending' && this.ready) await this.ready;
    if (!this.fn) throw { code: 'not_granted', message: 'sample unavailable' };
    if (PWA) { const st = PWA.status(); if (st !== 'ok') throw { code: st, message: st }; }
    const res = await this.fn(input, Object.assign({}, AI_MODEL, opts || {}));
    this.modelNote = PWA ? PWA.modelLabel() : res && res.modelApplied ? 'Claude Opus 5.5 · maksimum düşünmə' : ('Claude · ' + ((res && res.modelTierApplied) || 'complex') + ' səviyyəsi');
    return res;
  }
};
function aiErr(e) {
  switch (e && e.code) {
    case 'not_granted': case 'sampling_disabled': case 'not_declared': case 'capability_disabled': case 'capability_removed':
      AI.setState('off');
      return 'Claude bu görünüşdə əlçatan deyil: icazə verilməyib və ya hesabda söndürülüb.';
    case 'rate_limited': return 'Hazırda çox sorğu var və ya istifadə limitinə çatmısan. Bir az sonra yenidən cəhd et.';
    case 'session_expired': return 'Sessiyanın vaxtı bitib — yenidən daxil ol.';
    case 'refused': return 'Claude bu sorğuya cavab vermədi. Sualı başqa cür yaz.';
    case 'empty_completion': return 'Cavab boş gəldi. Sualı qısalt və ya sadələşdir.';
    case 'prompt_too_large': return 'Mətn çox uzundur. Daha qısa hissə seç.';
    case 'no_key': return 'API açarı yoxdur — bu bölməni claude.ai versiyasında aç, Claude orada öz hesabınla işləyir.';
    case 'offline': return 'İnternet yoxdur. Claude yalnız onlayn işləyir; kitab, testlər və kartlar offline da işləyir.';
    case 'auth': case 'permission': return 'API açarı qəbul edilmədi (yanlışdır və ya ləğv edilib). Claude ayarlarında açarı yoxla.';
    case 'credit': return 'Anthropic API hesabında kredit qalmayıb. Console-da (platform.claude.com) Billing bölməsindən balansı artır.';
    case 'model': return 'Seçilmiş model bu açarla əlçatan deyil. Claude ayarlarında başqa model seç.';
    case 'overloaded': return 'Claude hazırda çox yüklüdür. Bir az sonra yenidən cəhd et.';
    case 'network': return 'Claude-a qoşulmaq alınmadı. İnterneti yoxla və yenidən cəhd et.';
    case 'bad_request': return 'Sorğu qəbul edilmədi' + (e.message ? ': ' + e.message : '.');
    default: return 'Bağlantıda xəta baş verdi. Yenidən cəhd et.';
  }
}
// error box + (offline app) a way out: open Claude settings or the claude.ai version
function aiErrHTML(e) {
  let html = `<div class="ai-err">${esc(aiErr(e))}</div>`;
  if (PWA && e && ['no_key', 'auth', 'permission', 'credit', 'model'].includes(e.code)) {
    html += `<div class="row ai-fix"><button class="btn sm" data-act="claude-setup">${icon('key')}Claude ayarları</button><a class="btn sm ghost" href="${esc(PWA.artifactLink(artHash()))}" target="_blank" rel="noopener">claude.ai-da aç${icon('ext')}</a></div>`;
  }
  return html;
}
// which part of the claude.ai version matches what is on screen
function artHash() {
  if (S.view === 'reader' && S.params.ch) return S.params.ch;
  if (S.view === 'quiz' && S.params.ch) return 'c' + S.params.ch;
  if ((S.view === 'konspekt' || S.view === 'summary') && chById[S.params.ch]) return S.params.ch;
  if (S.view === 'tutor') return S.tutorMode === 'rp' ? 'rol' : 'muellim';
  if (S.view === 'progress') return 'progress';
  if (S.view === 'store') return 'magaza';
  if (S.view === 'glossary' || S.view === 'cards') return 'ga';
  if (S.view === 'practice') return 'mesq';
  return '';
}
// offline app: stop before an AI action when Claude cannot answer here. Without a key the action moves to the
// claude.ai version, where Claude runs on the reader's own claude.ai account (no API key)
let PENDING = null;
function claudeGate(resume, ctx) {
  if (!PWA) return false;
  const st = PWA.status();
  if (st === 'ok') return false;
  if (st === 'offline') { toast('İnternet yoxdur — Claude yalnız onlayn işləyir.'); return true; }
  openOnClaudeAi(Object.assign({ resume }, ctx || {}));
  return true;
}
// what the reader typed or selected never goes into the link (anyone could craft one); it goes to the clipboard
const COPY = { answer: ['Cavabın', 'Cavabımı'], question: ['Sualın', 'Sualımı'], message: ['Mesajın', 'Mesajımı'], selection: ['Seçdiyin hissə', 'Seçdiyim hissəni'] };
function openOnClaudeAi(ctx) {
  const kind = COPY[ctx.copyKind] ? ctx.copyKind : 'answer';
  if (ctx.copy) { try { navigator.clipboard.writeText(ctx.copy).catch(() => { }); } catch (e) { } }
  const w = window.open(PWA.artifactLink(ctx.hash || artHash()), '_blank');
  if (!w) { openClaudeSetup(ctx); return; } // pop-up blocked: the setup sheet has the same link
  try { w.opener = null; } catch (e) { }
  toast(ctx.copy ? `${COPY[kind][0]} kopyalandı — claude.ai-da yapışdır. Claude orada öz hesabınla işləyir.` : 'claude.ai versiyası açıldı — Claude orada öz hesabınla işləyir.');
}
const RULES = `Sən QA (proqram təminatının testi) üzrə təcrübəli və səbirli müəllimsən. Tələbə QA-nı sıfırdan öyrənir: proqramlaşdırma təcrübəsi yoxdur, kursla yanaşı “QA Kitabı: Sıfırdan Peşəkar Testerə” kitabını interaktiv formada oxuyur.
Qaydalar:
- Həmişə Azərbaycan dilində (latın əlifbası) yaz. İngiliscə termini ilk dəfə işlədəndə mötərizədə ver, məsələn: reqressiya testi (regression testing).
- Sadə, aydın cümlələr qur; anlayışı gündəlik həyatdan misalla bağla.
- Kitabın terminologiyasına və yanaşmasına uyğun danış. Kitabdan kənar fakt deyəndə dəqiq ol; əmin deyilsənsə, bunu açıq de.
- Formatlama: markdown — qısa abzaslar, lazım olanda siyahı, cədvəl və ya kod bloku. Böyük başlıqlardan qaçın.`;
const xCache = {};
function secExtra(s) {
  if (!s.x) return '';
  if (xCache[s.id]) return xCache[s.id];
  const x = s.x;
  return (xCache[s.id] = `Yadda saxla:\n${x.keys.map(k => '• ' + htmlToText(k)).join('\n')}\n\nDərindən (əlavə izah):\n${htmlToText(x.deep)}`);
}
function secCtx(sid, max) {
  const s = secById[sid], c = chById[secCh[sid]];
  max = max || 7000;
  const main = secText(s).slice(0, max);
  const extra = s.x ? secExtra(s).slice(0, Math.max(0, Math.round(max * 0.6))) : '';
  return `Fəsil: ${chLabel(c)}\nBölmə: ${secLabel(s)}\n\n<bölmə_mətni>\n${main}\n</bölmə_mətni>` + (extra ? `\n\n<əlavə_qat>\n${extra}\n</əlavə_qat>` : '');
}
const MODES = {
  simple: { kicker: 'Sadə izah', ask: 'Bu bölməni daha sadə dillə yenidən izah et.\n- Gündəlik həyatdan bir analogiya ilə başla.\n- Əsas anlayışları addım-addım aç, ən çətin yeri xüsusi izah et.\n- Sonda “Əsas fikir:” ilə başlayan 2–3 cümləlik xülasə yaz.\nHəcm: 180–300 söz.', cache: true },
  example: { kicker: 'Başqa misal', ask: 'Bu bölmədəki anlayış üçün kitabdakı misallardan FƏRQLİ, yeni bir praktik misal ver. Mümkünsə Azərbaycan reallığından götür (bank, taksi, onlayn mağaza, kommunal ödəniş, dövlət xidməti, mobil oyun). Misalı addım-addım aç və tester-in burada konkret nəyi yoxlayacağını göstər (lazım olsa, kiçik cədvəl). Həcm: 180–300 söz.' },
  quizme: { kicker: 'Məni yoxla', ask: 'Bu bölmə üzrə biliyimi yoxla. Mənə BİR sual ver — kiçik real ssenari üzərində tətbiqi sual olsun. Cavabı yazma, yalnız sualı ver və sonda “Cavabını aşağıda yaz.” cümləsini əlavə et.\nMən cavab yazandan sonra: əvvəlcə cavabımı qiymətləndir (nə düzgündür, nə çatışmır), qısa izah ver, sonra növbəti, bir az daha çətin sualı ver.' },
  lesson: { kicker: 'Addım-addım dərs', ask: LESSON_ASK('bölməni', '4–6') }
};
function LESSON_ASK(what, n) {
  return `Mənə bu ${what} addım-addım dərs kimi keç (Sokrat üsulu ilə). Mövzunu ${n} kiçik addıma böl.
- Hər mesajda yalnız BİR addım ver. Mesajın ilk sətri: “**Addım N/M — qısa başlıq**”.
- Addımda qısa izah (60–130 söz) və mümkünsə gündəlik həyatdan və ya real proqramdan misal olsun.
- Addımın sonunda mənə BİR yoxlama sualı ver və cavabımı gözlə. Sualın cavabını özün yazma.
- Mən cavab verəndən sonra əvvəlcə 1–3 cümlə ilə qiymətləndir: düzgündürsə — niyə düzgündür; səhv və ya natamamdırsa — düzgün fikri izah et. Sonra növbəti addıma keç.
- Mən “bilmirəm” və ya “ipucu” yazsam, sualı sadələşdir və ipucu ver.
- Son addımdan sonra “**Yadda saxla**” başlığı ilə 3 bəndlik xülasə yaz və bitir.
İndi Addım 1-dən başla.`;
}

/* =========================================================
   5. App state & navigation
   ========================================================= */
const S = { view: 'home', params: {}, tab: 'book', stack: [], quiz: null, cards: null, glq: '', tutorBusy: null, tutorMode: 'chat', rp: null, rpBusy: null };
const EX = {}; // revealed steps per example / mini-example (session only)
const LV = {}; // per-section depth override (session only)
const OPEN = {}; // open <details> panels (session only)
const lvlOf = sid => LV[sid] || PREF().lvl || 'std';
let observer = null;

function applyPrefs() {
  const p = PREF();
  const root = document.documentElement;
  if (p.theme === 'light' || p.theme === 'dark') root.setAttribute('data-app-theme', p.theme); else root.removeAttribute('data-app-theme');
  root.style.setProperty('--fs', clamp(p.fs || 17, 15, 21) + 'px');
}
function go(view, params, opts) {
  opts = opts || {};
  if (opts.push !== false && S.view) S.stack.push({ view: S.view, params: S.params });
  if (S.stack.length > 30) S.stack.shift();
  S.view = view; S.params = params || {};
  if (opts.tab) S.tab = opts.tab;
  render(opts);
}
function goTab(tab) {
  S.stack = []; S.tab = tab;
  const map = { book: 'home', practice: 'practice', tutor: 'tutor', progress: 'progress' };
  S.view = map[tab]; S.params = {};
  render({ top: true });
}
function back() {
  const prev = S.stack.pop();
  if (!prev) { goTab(S.tab); return; }
  S.view = prev.view; S.params = prev.params;
  if (prev.view === 'reader') { const l = P().last; S.params = Object.assign({}, prev.params, { sec: l && l.ch === prev.params.ch ? l.sec : prev.params.sec }); }
  render({ back: true });
}
function rerender() { render({ keepScroll: true }); }

function setHeader(cfg) {
  const h = $('#topbar .wrap');
  const left = cfg.back ? `<button class="ibtn" data-act="back" aria-label="Geri">${icon('back')}</button>` : '';
  const right = (cfg.right || []).map(r => `<button class="ibtn" data-act="${r.act}" aria-label="${esc(r.label)}">${icon(r.icon)}</button>`).join('');
  h.innerHTML = `${left}<div class="tb-title"${cfg.back ? '' : ' style="padding-left:2px"'}><span class="tb-kicker">${esc(cfg.kicker || '')}</span><span class="tb-name">${esc(cfg.name || '')}</span></div>${right}<div class="readbar"${cfg.readbar ? '' : ' hidden'}><i></i></div>`;
  $$('#tabbar .tab').forEach(t => t.setAttribute('aria-current', String(t.dataset.tab === S.tab)));
}
function render(opts) {
  opts = opts || {};
  const y = window.scrollY;
  if (observer) { observer.disconnect(); observer = null; }
  hideSelPill(); dgaReset();
  const v = $('#view');
  const views = { home: vHome, reader: vReader, practice: vPractice, quiz: vQuiz, cards: vCards, glossary: vGlossary, tutor: vTutor, progress: vProgress, konspekt: vKonspekt, summary: vSummary, store: vStore, hunt: vHunt, lab: vLab, sql: vSql, exam: vExam, ctfl: vCtfl, release: vRelease, devtools: vDevtools, pw: vPw, git: vGit, iv: vInterview, rs: vScript, en: vEnglish, skills: vSkills, hl: vHighlights, lmplay: vLmPlay, lmpath: vLmPath };
  document.body.removeAttribute('data-part'); // the reader sets it: the chapter's part colour for section numbers and the read bar
  (views[S.view] || vHome)(v);
  document.body.dataset.view = S.view; document.body.dataset.tab = S.tab; // PC layouts are keyed by these (app.css)
  sideRender();
  if (opts.keepScroll) window.scrollTo(0, y);
  else if (!(S.view === 'reader' && S.params.sec)) window.scrollTo(0, 0);
}

/* ---------- PC: from 1024px the tab bar is a sidebar (app.css); from 1280px it also lists the chapter's sections
   in the reader or the practice tools in the practice tab. Drawn only at that width, so phones never get the extra buttons ---------- */
const WIDE = window.matchMedia('(min-width:1280px)');
const SIDE_PR = [['cards', 'cards', 'Fleş kartlar', 'data-act="cards"'], ['glossary', 'abc', 'Lüğət', 'data-act="glossary"'],
  ['ctfl', 'layers', 'ISTQB xəritəsi', 'data-act="ctfl-open"'], ['exam', 'clock', 'Sınaq imtahanı', 'data-act="exam-open"'],
  ['iv', 'chat', 'Müsahibə məşqi', 'data-act="iv-open"'], ['rs', 'users', 'Rol oyunları', 'data-act="rs-open"'],
  ['en', 'pencil', 'İş üçün ingiliscə', 'data-act="en-open"'], ['skills', 'steps', 'Bacarıq xəritəsi', 'data-act="skills-open"'],
  ['store', 'cart', 'Məşq mağazası', () => `data-act="sm-open" data-sc="${SM.id && SM.ver !== REL_D.ver ? SM.id : 'tc01'}"`],
  ['hunt', 'target', 'Bug ovu', () => `data-act="bh-open" data-lv="${BH.lv || ''}"`],
  ['release', 'checklist', 'Reliz testi', 'data-act="rel-open"'], ['devtools', 'bug', 'DevTools', 'data-act="dv-open"'],
  ['sql', 'list', 'SQL', 'data-act="sql-open"'], ['lab', 'send', 'API', 'data-act="lab-open"'],
  ['pw', 'play', 'Playwright', () => `data-act="pw-open" data-tab="${PW.tab}"`], ['git', 'steps', 'Git', () => `data-act="git-open-task" data-id="${GIT.task}"`],
  ['summary', 'print', 'Xülasə vərəqləri', 'data-act="sum" data-ch="all"']];
function sideRender() {
  const box = document.getElementById('sidectx'); if (!box) return;
  const c = S.view === 'reader' && chById[S.params.ch];
  if (!WIDE.matches || !(c || S.tab === 'practice')) { box.innerHTML = ''; return; }
  if (c) {
    const L = P().learned, cur = P().last && P().last.ch === c.id ? P().last.sec : null;
    box.innerHTML = `<div class="side-k">${esc(c.num ? 'Fəsil ' + pad2(c.num) : c.id === 'c0' ? 'Giriş' : 'Əlavə B')} · bölmələr</div><div class="side-list">${c.sections.map(s =>
      `<button class="side-i${L[s.id] ? ' ok' : ''}" data-act="side-go" data-sec="${s.id}"${s.id === cur ? ' aria-current="true"' : ''}><span class="n">${esc(s.num || '')}</span><span class="t">${esc(s.title)}</span>${icon('check')}</button>`).join('')}</div>`;
    return;
  }
  const on = S.view === 'store' && SM.ver === REL_D.ver ? 'release' : S.view;
  box.innerHTML = `<div class="side-k">Məşq alətləri</div><div class="side-list">${SIDE_PR.map(([v, ic, label, a]) =>
    `<button class="side-i tool" ${typeof a === 'function' ? a() : a}${v === on ? ' aria-current="true"' : ''}>${icon(ic)}<span class="t">${label}</span></button>`).join('')}</div>`;
}
// the reader's scroll position marks the section in the sidebar and keeps it in sight there
function sideMark(sid) {
  const box = document.getElementById('sidectx'); if (!box || !box.firstChild) return;
  box.querySelectorAll('.side-i[aria-current]').forEach(b => b.removeAttribute('aria-current'));
  const b = box.querySelector(`.side-i[data-sec="${sid}"]`); if (!b) return;
  b.setAttribute('aria-current', 'true');
  const top = b.offsetTop - box.offsetTop;
  if (top < box.scrollTop + 8 || top + b.offsetHeight > box.scrollTop + box.clientHeight - 8) box.scrollTop = top - box.clientHeight / 3;
}
if (WIDE.addEventListener) WIDE.addEventListener('change', sideRender); else WIDE.addListener(sideRender);

/* =========================================================
   6. Views
   ========================================================= */
function chStats(c) {
  const learned = P().learned;
  const total = c.sections.length;
  const done = c.sections.filter(s => learned[s.id]).length;
  const q = P().quiz[c.num];
  return { total, done, q };
}
function overall() {
  const learned = P().learned;
  const done = LEARNABLE.filter(id => learned[id]).length;
  const quizDone = MAIN.filter(c => P().quiz[c.num]).length;
  const scores = MAIN.map(c => P().quiz[c.num]).filter(Boolean).map(q => q.best / q.n);
  const avg = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) * 100 / scores.length) : 0;
  let answered = 0;
  let minis = 0, retry = 0;
  MAIN.forEach(c => { const a = ansDoc(c.id).a; Object.keys(a).forEach(k => {
    if (!a[k] || !(a[k].t || '').trim()) return;
    if (taskById[k]) answered++; else if (MINI[k]) { answered++; minis++; }
    if ((taskById[k] || MINI[k]) && a[k].g === 'Yenidən cəhd et') retry++;
  }); });
  const cs = Store.doc('cards').c; const t = today();
  let learnedCards = 0, due = 0, seen = 0;
  GLOSS.forEach(g => { const e = cs[g.id]; if (e) { seen++; if (e[0] >= 4) learnedCards++; if (e[1] <= t) due++; } });
  return { done, total: LEARNABLE.length, quizDone, avg, answered, minis, retry, tasks: ALL_TASKS.length + ALL_MINI.length, learnedCards, due, seen, newCards: GLOSS.length - seen };
}

/* ---------- home ---------- */
function vHome(v) {
  setHeader({ kicker: 'QA Kitabı', name: 'Sıfırdan Peşəkar Testerə', right: [{ act: 'search', icon: 'search', label: 'Axtarış' }, { act: 'settings', icon: 'sliders', label: 'Ayarlar' }] });
  const o = overall();
  const last = P().last;
  let cont;
  if (last && chById[last.ch]) {
    const c = chById[last.ch], s = secById[last.sec];
    cont = `<button class="cont" data-act="continue"><div class="t"><div class="k">Qaldığın yerdən davam et</div><div class="n">${esc(chLabel(c))}</div><div class="s">${esc(s ? secLabel(s) : '')}</div></div>${icon('arrow')}</button>`;
  } else {
    cont = `<button class="cont" data-act="open-ch" data-ch="c0"><div class="t"><div class="k">Başla</div><div class="n">Bu kitabı necə oxumalı</div><div class="s">Sonra Fəsil 1 — QA nədir və tester nə iş görür</div></div>${icon('arrow')}</button>`;
  }
  let parts = '';
  BOOK.parts.forEach(p => {
    const pl = partLabel(p);
    const rows = p.chapters.map(cid => {
      const c = chById[cid];
      if (c.kind === 'glossary') return `<button class="chrow" data-act="glossary"><span class="id">A</span><span class="tt"><b>${esc(c.title)}</b><span class="muted" style="font-size:13px">${GLOSS.length} termin · axtarış və fleş kartlar</span></span><span class="side">${icon('arrow')}</span></button>`;
      if (c.kind === 'appendix') return `<button class="chrow" data-act="open-ch" data-ch="${c.id}"><span class="id">B</span><span class="tt"><b>${esc(c.title)}</b><span class="muted" style="font-size:13px">4 şablon · 7 interaktiv checklist</span></span><span class="side">${icon('arrow')}</span></button>`;
      const st = chStats(c);
      const per = pct(st.done, st.total);
      const qchip = st.q ? `<span class="chip ${st.q.best / st.q.n >= 0.7 ? 'pass' : 'warn'}">${st.q.best}/${st.q.n}</span>` : '';
      return `<button class="chrow${per === 100 ? ' done' : ''}" data-act="open-ch" data-ch="${c.id}"><span class="id">${chCode(c)}</span><span class="tt"><b>${esc(c.title)}</b><div class="meter${per === 100 ? ' pass' : ''}"><i style="width:${per}%"></i></div></span><span class="side"><span class="pct">${st.done}/${st.total}</span>${qchip}</span></button>`;
    }).join('');
    parts += `<section class="part" data-part="${p.id}"><div class="part-h">${pl.pn ? `<span class="pn">${esc(pl.pn)}</span>` : ''}<h2>${esc(pl.name)}</h2></div><div class="chlist">${rows}</div></section>`;
  });
  v.innerHTML = `
  <div class="hero">
    <div class="kicker">İnteraktiv kitab · 21 fəsil</div>
    <h1 class="h1">QA-nı sıfırdan, addım-addım</h1>
    <p>Hər bölmədə üç səviyyəli izah — qısa, standart, dərin — həll olunmuş mini-nümunə və sənin növbən. Claude ilə addım-addım dərs, səhvlərinin izahı və real iş söhbətləri üzrə rol oyunları.</p>
    <div class="runline">
      <span class="chip ${o.done ? 'pass' : ''}">${icon('check')}${o.done}/${o.total} bölmə</span>
      <span class="chip">${o.quizDone}/21 test</span>
      <span class="chip ${o.due ? 'acc' : ''}">${o.due ? o.due + ' kart təkrar' : o.newCards + ' yeni termin'}</span>
    </div>
  </div>
  <div class="block">${cont}</div>
  <div class="block"><button class="quizcta alt" data-act="skills-open">${icon('steps')}<div style="flex:1;min-width:0;text-align:left"><b>Bacarıq xəritəsi</b><span>21 fəsil bir yolda: nə bitib, növbəti addım nədir, hansı praktika hara aiddir</span></div>${icon('arrow')}</button></div>${installCard()}
  <section class="part" data-part="p0"><div class="part-h"><span class="pn">0</span><h2>Giriş</h2></div><div class="chlist"><button class="chrow" data-act="open-ch" data-ch="c0"><span class="id">00</span><span class="tt"><b>Bu kitabı necə oxumalı</b><span class="muted" style="font-size:13px">Quruluş, terminlər, oxu sırası</span></span><span class="side">${icon('arrow')}</span></button></div></section>
  ${parts}`;
}

// a computer with a mouse (the install texts and icons say so)
const onPC = () => matchMedia('(min-width:1024px) and (hover:hover) and (pointer:fine)').matches;
// offline app: one quiet invitation to install it, until dismissed
function installCard() {
  if (!PWA || PREF().pwaHint) return '';
  const st = PWA.installState();
  if (st !== 'prompt' && st !== 'ios') return '';
  const pc = st === 'prompt' && onPC();
  const body = pc ? 'Kompüterdə öz pəncərəsində bir kliklə aç və internetsiz oxu.' : st === 'prompt' ? 'Ana ekrandan bir toxunuşla aç və internetsiz oxu.' : 'Safari-də Paylaş düyməsinə toxun, sonra “Ana ekrana əlavə et” (Add to Home Screen).';
  return `<div class="block"><div class="card pwa-inst">${icon(pc ? 'monitor' : 'phone')}<div class="t"><b>Tətbiq kimi quraşdır</b><span>${body}</span>${st === 'prompt' ? `<div class="row"><button class="btn sm primary" data-act="pwa-install">Quraşdır</button></div>` : ''}</div><button class="ibtn" data-act="pwa-hint-off" aria-label="Gizlət">${icon('x')}</button></div></div>`;
}

/* ---------- reader ---------- */
function kindTag(s) {
  return ({ pitfalls: 'Diqqət', example: 'Nümunə', tasks: 'Praktika', selfcheck: 'Təkrar', checklist: 'Checklist', template: 'Şablon' })[s.kind] || 'Giriş';
}
function footerHTML(c, s) {
  const learnable = c.kind === 'chapter';
  const learned = !!P().learned[s.id];
  const note = (notesDoc(c.id).n[s.id] || '');
  const label = (s.kind === 'tasks' || s.kind === 'selfcheck') ? 'Tamamladım' : 'Öyrəndim';
  let r1 = '';
  if (learnable) r1 += `<button class="learn" data-act="learn" data-sec="${s.id}" aria-pressed="${learned}"><span class="box">${icon('check')}</span>${label}</button>`;
  if (s.kind === 'template') r1 += `<button class="btn sm" data-act="copy-tpl" data-sec="${s.id}">${icon('copy')}Kopyala</button>`;
  if (s.kind === 'checklist') r1 += `<button class="btn sm ghost" data-act="chk-reset" data-sec="${s.id}">${icon('refresh')}Sıfırla</button>`;
  r1 += `<button class="btn sm ghost notebtn${note ? ' has' : ''}" data-act="note" data-sec="${s.id}">${icon('pencil')}${note ? 'Qeydim' : 'Qeyd'}</button>`;
  const ai = `<div class="ai-row ai-only">
      ${s.x ? `<button class="aib" data-act="ai" data-mode="lesson" data-sec="${s.id}">${icon('steps')}Dərs</button>` : ''}
      <button class="aib" data-act="ai" data-mode="simple" data-sec="${s.id}">${icon('spark')}Sadə izah</button>
      <button class="aib" data-act="ai" data-mode="example" data-sec="${s.id}">${icon('spark')}Başqa misal</button>
      <button class="aib" data-act="ai" data-mode="quizme" data-sec="${s.id}">${icon('help')}Məni yoxla</button>
    </div>`;
  return `<footer class="sec-f"><div class="r1">${r1}</div>${ai}
    <div class="notebox" data-notebox="${s.id}" hidden><textarea data-note="${s.id}" data-ch="${c.id}" placeholder="Bu bölmə üçün qeydin…">${esc(note)}</textarea><div class="meta"><span>Avtomatik saxlanılır</span><span data-notest="${s.id}"></span></div></div>
  </footer>`;
}
function exampleHTML(s) {
  const n = s.steps.length;
  const shown = Math.min(EX[s.id] || 0, n);
  const steps = s.steps.slice(0, shown).map(u => `<li><div class="prose">${u}</div></li>`).join('');
  return `<div class="ex-task prose" data-hl="e">${s.task}</div>
  <div class="ex-try">${icon('bulb')}<span>Əvvəlcə özün fikirləş: necə həll edərdin? Sonra həlli addım-addım aç.</span></div>
  <ol class="ex-steps" data-steps="${s.id}">${steps}</ol>
  <div class="ex-ctrl" data-exctrl="${s.id}">${exCtrl(s.id, n, shown)}</div>`;
}
const stepsFor = key => secById[key] ? secById[key].steps : MINI[key].s.x.ex.steps;
function exCtrl(key, n, shown) {
  if (shown >= n) return `<button class="btn sm ghost" data-act="ex-reset" data-sec="${key}">${icon('refresh')}Həlli gizlət</button>`;
  return `<button class="btn sm primary" data-act="ex-next" data-sec="${key}">${shown ? 'Növbəti addım' : 'Həlli aç'} · ${shown + 1}/${n}</button><button class="btn sm ghost" data-act="ex-all" data-sec="${key}">Hamısını göstər</button>`;
}
/* depth layers: short / standard / deep */
function lvlCtl(sid, cur, act) {
  return `<div class="lvl" role="group" aria-label="İzah səviyyəsi">${LVLS.map(([v, l]) => `<button data-act="${act || 'lvl'}" data-sec="${sid || ''}" data-v="${v}" aria-pressed="${cur === v}">${l}</button>`).join('')}</div>`;
}
function keysHTML(x) {
  return `<div class="keys"><div class="keys-h">${icon('bulb')}Yadda saxla</div><ol data-hl="k">${x.keys.map(k => `<li><span>${k}</span></li>`).join('\n')}</ol></div>`;
}
function deepHTML(s, open) {
  const k = 'd:' + s.id;
  return `<details class="deep" data-open="${k}"${open || OPEN[k] ? ' open' : ''}><summary>${icon('layers')}<span class="st">Dərindən<span class="sub">əlavə izah, incəliklər, tipik yanlışlar</span></span>${icon('chev', 'chev')}</summary><div class="dbody prose" data-hl="d">${s.x.deep}</div></details>`;
}
/* answer key (build/answers/cNN.json): every exercise has a model answer and criteria the reader checks their own answer
   against, so the book teaches without Claude. A hint first; the answer asks for an attempt once, then opens. Seen answers
   (a.v) and ticked criteria (a.m) are saved with the reader's answers */
const ANSV = {}; // hint open, attempt reminder shown (session only)
const ansDone = (a, ans) => a.g === 'Əla' || a.g === 'Yaxşı' || !!(ans && a.v && (a.m || []).length >= ans.c.length);
const ansLabel = v => `${icon('eye')}${v ? 'Cavabı gizlət' : 'Cavabı göstər'}`;
const ansBtns = (id, cid, ans, v) => !ans ? '' : `${ans.h ? `<button class="btn sm ghost" data-act="ans-hint" data-id="${id}" data-ch="${cid}">${icon('bulb')}İpucu</button>` : ''}<button class="btn sm" data-act="ans-show" data-id="${id}" data-ch="${cid}">${ansLabel(v)}</button>`;
function ansInner(cid, id, ans) {
  const a = ansDoc(cid).a[id] || {}, ui = ANSV[id] || {}, m = a.m || [];
  return `${ui.hint && ans.h ? `<div class="ans-note">${icon('bulb')}<div>${ans.h}</div></div>` : ''}${ui.nudge && !a.v ? `<div class="ans-note">${icon('pencil')}<div>Əvvəlcə özün yaz: cəhd etmədən oxuyanda yaddaşda az qalır. Yenə də görmək istəsən, “Cavabı göstər”i bir də bas.</div></div>` : ''}${a.v ? `<div class="ans">
    <div class="ans-h">Nümunə cavab</div><div class="prose">${ans.a}</div>
    <div class="ans-h">Öz cavabını yoxla</div><ul class="ans-crit">${ans.c.map((x, i) => `<li><label><input type="checkbox" data-crit="${id}" data-ch="${cid}" data-i="${i}"${m.includes(i) ? ' checked' : ''}><span>${x}</span></label></li>`).join('')}</ul>
    <div class="ans-n" data-critn="${id}">${m.length}/${ans.c.length} meyar ödənilib</div></div>` : ''}`;
}
const ansPanel = (cid, id, ans) => !ans ? '' : `<div data-ansbox="${id}">${ansInner(cid, id, ans)}</div>`;
const ansOf = id => { const o = MINI[id] ? MINI[id].s.x.ex : taskById[id] ? taskById[id].t : selfById[id] ? selfById[id].q : null; return o && o.ans; };
function ansRedraw(cid, id) {
  const box = document.querySelector(`[data-ansbox="${id}"]`), ans = ansOf(id); if (!box || !ans) return;
  box.innerHTML = ansInner(cid, id, ans);
  const b = document.querySelector(`[data-act="ans-show"][data-id="${id}"]`), a = ansDoc(cid).a[id] || {};
  if (b) b.innerHTML = ansLabel(a.v);
}
function ansShow(cid, id) {
  const A = ansDoc(cid).a, rec = A[id] || (A[id] = {}), ui = ANSV[id] || (ANSV[id] = {});
  const ta = document.querySelector(`[data-ans="${id}"]`);
  if (!rec.v && !ui.nudge && ta && !ta.value.trim()) { ui.nudge = true; ansRedraw(cid, id); ta.focus(); return; }
  rec.v = !rec.v; Store.changed('ans-' + cid); ansRedraw(cid, id);
}
function ansTick(t) {
  const id = t.dataset.crit, cid = t.dataset.ch, i = +t.dataset.i, A = ansDoc(cid).a, rec = A[id] || (A[id] = {}), ans = ansOf(id);
  const m = new Set(rec.m || []); if (t.checked) m.add(i); else m.delete(i);
  rec.m = [...m].sort((x, y) => x - y); Store.changed('ans-' + cid);
  const n = document.querySelector(`[data-critn="${id}"]`); if (n) n.textContent = `${rec.m.length}/${ans.c.length} meyar ödənilib`;
  const on = ansDone(rec, ans), host = document.getElementById(id) || document.querySelector(`[data-mini="${id}"]`); if (host) host.classList.toggle('done', on);
}
function miniHTML(c, s, open) {
  const ex = s.x.ex, id = ex.id, k = 'm:' + id;
  const a = ansDoc(c.id).a[id] || {};
  const n = ex.steps.length, shown = Math.min(EX[id] || 0, n);
  const done = ansDone(a, ex.ans);
  return `<details class="mini${done ? ' done' : ''}" data-open="${k}" data-mini="${id}"${open || OPEN[k] ? ' open' : ''}><summary>${icon('target')}<span class="st">Mini-nümunə<span class="sub">həll olunmuş misal və sənin növbən</span></span>${done ? `<span class="chip pass">${icon('check')}${esc(a.g || 'Yoxlandı')}</span>` : ''}${icon('chev', 'chev')}</summary>
    <div class="dbody">
      <div class="mini-k">Həll olunmuş nümunə</div>
      <div class="ex-task prose">${ex.task}</div>
      <ol class="ex-steps" data-steps="${id}">${ex.steps.slice(0, shown).map(u => `<li><div class="prose">${u}</div></li>`).join('')}</ol>
      <div class="ex-ctrl" data-exctrl="${id}">${exCtrl(id, n, shown)}</div>
      <div class="turn"><div class="mini-k">${icon('pencil')}Sənin növbən</div><div class="prose">${ex.try}</div>
        ${miniAnswerHTML(c, s)}</div>
    </div></details>`;
}
// the written answer of a section's "Sənin növbən": answer box, answer key, Claude hint and check (also the lesson's end card)
function miniAnswerHTML(c, s) {
  const ex = s.x.ex, id = ex.id, a = ansDoc(c.id).a[id] || {};
  return `<textarea class="field" data-ans="${id}" data-ch="${c.id}" rows="4" placeholder="Cavabını bura yaz…">${esc(a.t || '')}</textarea>${swBox(id, ex.try, a.t)}
        <div class="task-ctrl"><span class="st" data-st="${id}">${a.t ? 'Saxlanıb' : ''}</span>
          ${ansBtns(id, c.id, ex.ans, a.v)}
          <button class="btn sm ghost ai-only" data-act="task-hint" data-task="${id}">${icon('spark')}Claude ipucu</button>
          <button class="btn sm primary ai-only" data-act="task-check" data-task="${id}">${icon('check')}Yoxla</button></div>
        ${ansPanel(c.id, id, ex.ans)}
        <div class="fb" data-fb="${id}"${a.fb || a.h ? '' : ' hidden'}>${fbHTML(a)}</div>`;
}
// good / bad cards (compare.json): the wrong and the right way to write one field; "Niyə?" opens the reason
function cmpHTML(s) {
  if (!s.cmp || !s.cmp.length) return '';
  return `<div class="cmp"><div class="cmp-k">${icon('checklist')}Pis və yaxşı yazılış</div>${s.cmp.map((k, i) => {
    const o = `cmp:${s.id}:${i}`;
    return `<div class="cmp-card"><div class="cmp-tag">${esc(k.tag)}</div>
      <div class="cmp-pair"><div class="cmp-side bad"><span class="cmp-m">${icon('x')}Pis</span><p>${esc(k.bad)}</p></div>
        <div class="cmp-side good"><span class="cmp-m">${icon('check')}Yaxşı</span><p>${esc(k.good)}</p></div></div>
      <details class="cmp-why" data-open="${o}"${OPEN[o] ? ' open' : ''}><summary>${icon('help')}Niyə?</summary><p>${esc(k.why)}</p></details></div>`;
  }).join('')}</div>`;
}
/* sorting exercises (sorting.json): put the steps in order or sort cards into groups. Drag with a mouse or a finger
   (pointer events, so it works on phones), or tap a card and then a group; ▲▼ move a step without dragging. */
const SRT = {};
function srtState(k) {
  if (SRT[k]) return SRT[k];
  const [sid, i] = k.split(':'), ex = secById[sid].srt[+i], idx = ex.items.map((_, j) => j);
  let order = shuffle(idx); while (order.every((v, p) => v === p)) order = shuffle(idx);
  return (SRT[k] = ex.type === 'order' ? { order, checked: false } : { seq: order, at: idx.map(() => -1), pick: null, checked: false });
}
function srtInner(k) {
  const [sid, i] = k.split(':'), ex = secById[sid].srt[+i], st = srtState(k), G = ex.groups || [];
  const ok = j => ex.type === 'order' ? st.order.indexOf(j) === j : st.at[j] === G.indexOf(ex.items[j].g);
  const mark = j => st.checked ? (ok(j) ? ' ok' : ' bad') : '';
  const why = j => st.checked ? `<span class="srt-why">${ok(j) ? '' : ex.type === 'order' ? `Düzgün yeri: ${j + 1}. ` : `Düzgün qrup: ${esc(ex.items[j].g)}. `}${esc(ex.items[j].why)}</span>` : '';
  let body;
  if (ex.type === 'order') {
    body = `<ol class="srt-list">${st.order.map((j, p) => `<li class="srt-item${mark(j)}" data-j="${j}">
      <span class="srt-grip" data-drag="${j}" aria-hidden="true">⠿</span><span class="srt-n">${p + 1}</span>
      <span class="srt-t">${esc(ex.items[j].t)}${why(j)}</span>
      <span class="srt-move"><button class="ibtn" data-act="srt-move" data-k="${k}" data-p="${p}" data-d="-1" aria-label="Yuxarı"${p ? '' : ' disabled'}>▲</button><button class="ibtn" data-act="srt-move" data-k="${k}" data-p="${p}" data-d="1" aria-label="Aşağı"${p < st.order.length - 1 ? '' : ' disabled'}>▼</button></span></li>`).join('')}</ol>`;
  } else {
    const chip = j => `<button class="srt-chip${mark(j)}${st.pick === j ? ' picked' : ''}" data-act="srt-pick" data-k="${k}" data-j="${j}" data-drag="${j}" aria-pressed="${st.pick === j}">${esc(ex.items[j].t)}${why(j)}</button>`;
    const pool = st.seq.filter(j => st.at[j] === -1);
    body = `<div class="srt-pool srt-zone" data-act="srt-put" data-k="${k}" data-g="-1">${pool.length ? pool.map(chip).join('') : '<span class="muted">Bütün kartlar yerləşdirilib.</span>'}</div>
      <div class="srt-groups">${G.map((g, gi) => `<div class="srt-group srt-zone" data-act="srt-put" data-k="${k}" data-g="${gi}"><div class="srt-gh">${esc(g)}</div>${st.seq.filter(j => st.at[j] === gi).map(chip).join('')}</div>`).join('')}</div>`;
  }
  const n = ex.items.length, good = ex.items.filter((_, j) => ok(j)).length;
  return `<div class="srt-k">${icon('target')}Sürüklə-burax · ${esc(ex.title)}</div><p class="srt-hint">${esc(ex.hint || '')}</p>${body}
    <div class="row srt-ctl"><button class="btn sm primary" data-act="srt-check" data-k="${k}">${icon('check')}Yoxla</button><button class="btn sm ghost" data-act="srt-reset" data-k="${k}">${icon('refresh')}Yenidən qarışdır</button>
    ${st.checked ? `<span class="srt-score${good === n ? ' all' : ''}">${good}/${n} düzdür${good === n ? ' — əla!' : ''}</span>` : ''}</div>`;
}
const srtHTML = s => s.srt ? s.srt.map((ex, i) => `<div class="srt" data-srt="${s.id}:${i}" data-type="${ex.type}">${srtInner(s.id + ':' + i)}</div>`).join('') : '';
function srtRedraw(k) { const el = document.querySelector(`[data-srt="${k}"]`); if (el) el.innerHTML = srtInner(k); }
function srtDrop(k, j, to) { // order: to = new position; group: to = group index or -1 (back to the pool)
  const st = srtState(k);
  if ('order' in st) { const o = st.order.filter(v => v !== j); o.splice(to, 0, j); st.order = o; }
  else { st.at[j] = to; st.seq = st.seq.filter(v => v !== j).concat(j); st.pick = null; }
  st.checked = false; srtRedraw(k);
}
let DRAG = null;
document.addEventListener('pointerdown', ev => {
  const h = ev.target.closest('.srt [data-drag]'); if (!h || ev.button > 0) return;
  const card = h.closest('.srt-item, .srt-chip'), r = card.getBoundingClientRect();
  DRAG = { k: h.closest('.srt').dataset.srt, j: +h.dataset.drag, card, x: ev.clientX, y: ev.clientY, dx: ev.clientX - r.left, dy: ev.clientY - r.top, w: r.width, ghost: null };
});
function srtTarget(ev) {
  const el = document.elementFromPoint(ev.clientX, ev.clientY), box = el && el.closest(`[data-srt="${DRAG.k}"]`);
  if (!box) return null;
  if (box.dataset.type === 'order') { // new position = how many other steps sit above the pointer
    const items = [...box.querySelectorAll('.srt-item')].filter(e => +e.dataset.j !== DRAG.j);
    const to = items.filter(e => { const r = e.getBoundingClientRect(); return r.top + r.height / 2 < ev.clientY; }).length;
    return { to, el: items[Math.min(to, items.length - 1)] };
  }
  const z = el.closest('.srt-zone'); return z ? { to: +z.dataset.g, el: z } : null;
}
// while a card is held near the top or bottom edge the page scrolls, so a group below the screen can be reached
function srtAutoScroll() {
  if (!DRAG || !DRAG.ghost) return;
  const y = DRAG.cy, v = y < 90 ? -14 : y > window.innerHeight - 110 ? 14 : 0;
  if (v) window.scrollBy(0, v);
  requestAnimationFrame(srtAutoScroll);
}
document.addEventListener('pointermove', ev => {
  if (!DRAG) return;
  DRAG.cy = ev.clientY;
  if (!DRAG.ghost) {
    if (Math.hypot(ev.clientX - DRAG.x, ev.clientY - DRAG.y) < 6) return;
    DRAG.ghost = DRAG.card.cloneNode(true); DRAG.ghost.classList.add('srt-ghost'); DRAG.ghost.style.width = DRAG.w + 'px';
    document.body.appendChild(DRAG.ghost); DRAG.card.classList.add('srt-lift');
    requestAnimationFrame(srtAutoScroll);
  }
  ev.preventDefault();
  DRAG.ghost.style.transform = `translate(${ev.clientX - DRAG.dx}px,${ev.clientY - DRAG.dy}px)`;
  $$('.srt-over').forEach(e => e.classList.remove('srt-over'));
  const t = srtTarget(ev); if (t && t.el) t.el.classList.add('srt-over');
}, { passive: false });
function srtEnd(ev, drop) {
  if (!DRAG) return;
  const d = DRAG; let t = null;
  if (d.ghost && drop) t = srtTarget(ev);
  DRAG = null;
  if (d.ghost) {
    d.ghost.remove(); d.card.classList.remove('srt-lift'); $$('.srt-over').forEach(e => e.classList.remove('srt-over'));
    // swallow only the click that the browser sends right after this pointerup, not the next real tap
    const stop = e => { e.stopPropagation(); e.preventDefault(); };
    window.addEventListener('click', stop, { capture: true, once: true });
    setTimeout(() => window.removeEventListener('click', stop, { capture: true }), 0);
  }
  if (t) srtDrop(d.k, d.j, t.to);
}
document.addEventListener('pointerup', ev => srtEnd(ev, true));
document.addEventListener('pointercancel', ev => srtEnd(ev, false));
/* interactive diagrams (interactive.json): a BVA number line with a slider and a "buggy code" switch, a state machine
   driven by event buttons, a decision table driven by condition switches. State lives in memory; SVG uses theme tokens. */
const IX = {};
const ixHTML = s => s.ix ? `<div class="ix" data-ix="${s.id}" data-type="${s.ix.type}">${ixInner(s.id)}</div>` : '';
function ixRedraw(sid) { const el = document.querySelector(`[data-ix="${sid}"]`); if (el) el.innerHTML = ixInner(sid); }
function ixInner(sid) {
  const c = secById[sid].ix;
  return `<div class="ix-k">${icon('play')}İnteraktiv · ${esc(c.title)}</div><p class="ix-hint">${esc(c.hint || '')}</p>`
    + (c.type === 'bva' ? bvaHTML(sid, c) : c.type === 'state' ? stHTML(sid, c) : c.type === 'cover' ? covHTML(sid, c) : dtHTML(sid, c));
}
// coverage: the chosen tests' lines and branches give both percentages; t34.js checks the data against the code really run
function covHTML(sid, c) {
  const st = IX[sid] || (IX[sid] = { on: { [c.tests[0].id]: true } });
  const on = c.tests.filter(t => st.on[t.id]);
  const lines = new Set(on.flatMap(t => t.lines)), brs = new Set(on.flatMap(t => t.br));
  const sN = c.stmts.filter(n => lines.has(n)).length, bN = c.branches.filter(b => brs.has(b.id)).length;
  const nums = (a, b) => `${a} / ${b} = ${Math.round(a / b * 100)}%`;
  const code = c.code.map((l, i) => {
    const n = i + 1, isS = c.stmts.includes(n), hit = isS && lines.has(n);
    return `<span class="cov-l${isS ? (hit ? ' hit' : ' miss') : ''}"><span class="cov-m" aria-hidden="true">${isS ? (hit ? '✓' : '·') : ''}</span>${esc(l)}</span>`;
  }).join('');
  const chips = c.tests.map(t => `<button class="chip${st.on[t.id] ? ' acc' : ''}" data-act="ix-cov" data-sid="${sid}" data-t="${t.id}" aria-pressed="${!!st.on[t.id]}">${esc(t.label)}</button>`).join('');
  const brList = c.branches.map(b => `<li class="${brs.has(b.id) ? 'hit' : 'miss'}"><span aria-hidden="true">${brs.has(b.id) ? '✓' : '·'}</span> ${esc(b.l)}${brs.has(b.id) ? '' : ' — yoxlanmayıb'}</li>`).join('');
  const note = !on.length ? c.none : bN === c.branches.length ? c.full : sN === c.stmts.length ? c.gap : c.part;
  return `<div class="row bva-chips" role="group" aria-label="${esc(c.label)}">${chips}</div>
    <pre class="cov-code"><code>${code}</code></pre>
    <div class="ix-info"><div><b>Statement coverage:</b> ${nums(sN, c.stmts.length)}</div><div><b>Branch coverage:</b> ${nums(bN, c.branches.length)}</div>
      <ul class="cov-br">${brList}</ul><div class="cov-note">${esc(note)}</div></div>`;
}
// BVA: the slider re-renders only the picture and the verdict, so dragging it is never interrupted
function bvaHTML(sid, c) {
  const st = IX[sid] || (IX[sid] = { v: c.ep, three: false, bug: false });
  return `<input type="range" class="bva-range" min="${c.from}" max="${c.to}" step="1" value="${st.v}" data-ix-range="${sid}" aria-label="${esc(c.label)}">
    <div class="bva-out">${bvaOut(sid, c)}</div>
    <div class="ix-tgs"><label><input type="checkbox" data-ix-tg="three" data-sid="${sid}"${st.three ? ' checked' : ''}> 3 dəyərli BVA</label>
      ${c.bug ? `<label><input type="checkbox" data-ix-tg="bug" data-sid="${sid}"${st.bug ? ' checked' : ''}><span>Proqramçının səhv kodu: <code>${esc(c.bug.code)}</code></span></label>` : ''}</div>`;
}
function bvaOut(sid, c) {
  const st = IX[sid], v = st.v, W = 340, P = 16, X = n => P + (n - c.from) * (W - 2 * P) / (c.to - c.from);
  const pts = st.three ? [c.min - 2, c.min - 1, c.min, c.min + 1, c.max - 1, c.max, c.max + 1, c.max + 2] : [c.min - 1, c.min, c.max, c.max + 1];
  const ticks = []; for (let n = Math.ceil(c.from / 10) * 10; n <= c.to; n += 10) ticks.push(n);
  const valid = v >= c.min && v <= c.max;
  const cls = v < c.min ? `invalid sinif (${c.min}-dən kiçik)` : v > c.max ? `invalid sinif (${c.max}-dən böyük)` : `valid sinif (${c.min}–${c.max})`;
  const role = v === c.min - 1 || v === c.max + 1 ? 'qonşu sinfin sərhəd dəyəri' : v === c.min || v === c.max ? 'valid sinfin sərhəd dəyəri'
    : v === c.min + 1 || v === c.max - 1 ? 'sərhəd dəyərinin içəridəki qonşusu (3 dəyərli BVA)'
    : v === c.min - 2 || v === c.max + 2 ? 'qonşu sinfin sərhəd dəyərinin qonşusu (3 dəyərli BVA)' : v === c.ep ? 'EP: valid sinifdən bir dəyər' : '';
  const actual = c.bug && st.bug ? v >= c.bug.lo && v <= c.bug.hi : valid;
  const yn = ok => `<b class="${ok ? 'ix-ok' : 'ix-bad'}">${ok ? 'Qəbul' : 'Xəta'}</b>`;
  const svg = `<svg class="ix-svg" viewBox="0 0 ${W} 76" role="img" aria-label="${esc(c.label)} ${v}: ${esc(cls)}">
    <rect class="bva-bad" x="${P}" y="30" width="${X(c.min - 0.5) - P}" height="10" rx="3"/>
    <rect class="bva-good" x="${X(c.min - 0.5)}" y="30" width="${X(c.max + 0.5) - X(c.min - 0.5)}" height="10" rx="3"/>
    <rect class="bva-bad" x="${X(c.max + 0.5)}" y="30" width="${W - P - X(c.max + 0.5)}" height="10" rx="3"/>
    ${pts.map(n => `<line class="bva-pt" x1="${X(n)}" y1="24" x2="${X(n)}" y2="46"/>`).join('')}
    ${ticks.map(n => `<text class="bva-tl" x="${X(n)}" y="62" text-anchor="middle">${n}</text>`).join('')}
    <text class="bva-tl b" x="${X(c.min)}" y="74" text-anchor="middle">${c.min}</text><text class="bva-tl b" x="${X(c.max)}" y="74" text-anchor="middle">${c.max}</text>
    <path class="bva-cur" d="M${X(v) - 6} 8 L${X(v) + 6} 8 L${X(v)} 20 Z"/>
  </svg>`;
  const chips = [c.ep].concat(pts).map(n => `<button class="chip${n === v ? ' acc' : ''}" data-act="ix-set" data-sid="${sid}" data-v="${n}">${n}${n === c.ep ? ' · EP' : ''}</button>`).join('');
  return `${svg}<div class="row bva-chips">${chips}</div>
    <div class="ix-info"><div><b>${esc(c.label)}: ${v}</b> — ${esc(cls)}${role ? ` · ${esc(role)}` : ''}</div>
      <div>Gözlənilən nəticə: ${yn(valid)}</div>
      ${c.bug && st.bug ? `<div>Faktiki nəticə (<code>${esc(c.bug.code)}</code>): ${yn(actual)} — ${actual !== valid ? `<b class="ix-found">Defekt tapıldı!</b> Düzgün kod: <code>${esc(c.bug.fix)}</code>` : 'fərq yoxdur, bu dəyər səhvi tapmır.'}</div>` : ''}</div>`;
}
// state machine: nodes and edges are drawn from the config; the current state, the last edge and the table row light up
function stHTML(sid, c) {
  const st = IX[sid] || (IX[sid] = { cur: c.start, log: [] });
  const S = Object.fromEntries(c.states.map(s => [s.id, s])), W = 64, H = 30, mid = s => [s.x + W / 2, s.y + H / 2];
  const edge = (a, b) => { // clip the centre-to-centre line to both boxes
    const [ax, ay] = mid(a), [bx, by] = mid(b), dx = bx - ax, dy = by - ay;
    const t = (w, h) => Math.min(dx ? w / 2 / Math.abs(dx) : 1e9, dy ? h / 2 / Math.abs(dy) : 1e9);
    const ta = t(W + 6, H + 6), tb = t(W + 10, H + 10);
    return [ax + dx * ta, ay + dy * ta, bx - dx * tb, by - dy * tb];
  };
  const evName = Object.fromEntries(c.events.map(e => [e.id, e.label.split(' ')[0].toLocaleLowerCase('az')]));
  const last = st.log[st.log.length - 1];
  const edges = [];
  Object.entries(c.moves).forEach(([f, mm]) => Object.entries(mm).forEach(([e, m]) => { if (m[0] !== f) edges.push([f, m[0], e]); }));
  // a pair of opposite edges is drawn as two parallel lines; labels sit on one side, near the start of the edge
  const svgEdges = edges.map(([f, t, e]) => {
    const back = edges.some(x => x[0] === t && x[1] === f), [x1, y1, x2, y2] = edge(S[f], S[t]);
    const len = Math.hypot(x2 - x1, y2 - y1) || 1, nx = (y2 - y1) / len, ny = -(x2 - x1) / len, o = back ? 4 : 0;
    const on = last && last.from === f && last.to === t, flat = Math.abs(nx) < 0.35, k = back || flat ? 0.5 : 0.32, lo = back ? 11 : 6;
    const anchor = flat ? 'middle' : nx > 0 ? 'start' : 'end'; // the label grows away from its line, never across it
    return `<line class="st-edge${on ? ' on' : ''}" x1="${x1 + nx * o}" y1="${y1 + ny * o}" x2="${x2 + nx * o}" y2="${y2 + ny * o}" marker-end="url(#ixa-${sid}${on ? '-on' : ''})"/>
      <text class="st-el" x="${x1 + (x2 - x1) * k + nx * lo}" y="${y1 + (y2 - y1) * k + ny * lo + 3}" text-anchor="${anchor}">${esc(evName[e])}</text>`;
  }).join('');
  const loops = c.states.filter(s => Object.values(c.moves[s.id] || {}).some(m => m[0] === s.id)).map(s => {
    const on = last && last.from === s.id && last.to === s.id;
    return `<path class="st-edge${on ? ' on' : ''}" d="M${s.x + 18} ${s.y - 1} C ${s.x + 18} ${s.y - 16}, ${s.x + 46} ${s.y - 16}, ${s.x + 46} ${s.y - 3}" fill="none" marker-end="url(#ixa-${sid}${on ? '-on' : ''})"/>`;
  }).join('');
  const nodes = c.states.map(s => `<g class="st-node${s.id === st.cur ? ' on' : ''}"><rect x="${s.x}" y="${s.y}" width="${W}" height="${H}" rx="9"/><text x="${s.x + W / 2}" y="${s.y + H / 2 + 4}" text-anchor="middle">${esc(s.short)}</text></g>`).join('');
  const maxY = Math.max(...c.states.map(s => s.y)) + H + 8;
  const svg = `<svg class="ix-svg" viewBox="0 -10 348 ${maxY + 10}" role="img" aria-label="Hazırkı vəziyyət: ${esc(S[st.cur].label)}">
    <defs><marker id="ixa-${sid}" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" markerUnits="userSpaceOnUse" orient="auto"><path class="st-arr" d="M0 0L10 5L0 10z"/></marker>
      <marker id="ixa-${sid}-on" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" markerUnits="userSpaceOnUse" orient="auto"><path class="st-arr on" d="M0 0L10 5L0 10z"/></marker></defs>
    ${svgEdges}${loops}${nodes}</svg>`;
  const btns = c.events.map(e => `<button class="btn sm" data-act="ix-ev" data-sid="${sid}" data-e="${e.id}"${(c.moves[st.cur] || {})[e.id] ? '' : ' disabled'}>${esc(e.label)}</button>`).join('');
  const table = `<div class="tbl st-tbl"><table><thead><tr><th>Hazırkı vəziyyət</th>${c.events.map(e => `<th>${esc(e.label)}</th>`).join('')}</tr></thead><tbody>${c.states.map(s => `<tr class="${s.id === st.cur ? 'on' : ''}"><td>${esc(s.label)}</td>${c.events.map(e => {
    const m = (c.moves[s.id] || {})[e.id];
    return `<td class="${m && m[2] === 'warn' ? 'warn' : ''}">${m ? (m[0] === s.id ? `${esc(S[m[0]].label)} qalır` : esc(S[m[0]].label)) : '—'}</td>`;
  }).join('')}</tr>`).join('')}</tbody></table></div>`;
  const log = st.log.length ? `<ol class="st-log">${st.log.slice(-6).map(l => `<li class="${l.warn ? 'warn' : ''}"><b>${esc(S[l.from].short)}</b> — ${esc(l.ev)} → <b>${esc(S[l.to].short)}</b>. ${esc(l.note)}</li>`).join('')}</ol>` : '';
  return `${svg}<div class="ix-info"><div>Hazırkı vəziyyət: <b>${esc(S[st.cur].label)}</b></div></div>
    <div class="row st-btns">${btns}<button class="btn sm ghost" data-act="ix-reset" data-sid="${sid}">${icon('refresh')}Yenidən başla</button></div>${log}${table}`;
}
// decision table: the switches pick a combination, the matching rule's column lights up; "—" conditions are dimmed
function dtHTML(sid, c) {
  const st = IX[sid] || (IX[sid] = { v: Object.fromEntries(c.conditions.map(k => [k.id, true])) });
  const ri = c.rules.findIndex(r => c.conditions.every(k => r.when[k.id] === null || r.when[k.id] === st.v[k.id]));
  const rule = c.rules[ri], free = c.conditions.filter(k => rule && rule.when[k.id] === null);
  const yn = b => b === null ? '—' : b ? 'Bəli' : 'Xeyr';
  const sw = c.conditions.map(k => `<div class="dt-sw${free.includes(k) ? ' dim' : ''}"><span class="lb">${esc(k.label)}${free.includes(k) ? ' <i>(bu qaydada fərqi yoxdur)</i>' : ''}</span>
    <div class="seg">${[true, false].map(b => `<button data-act="ix-dt" data-sid="${sid}" data-c="${k.id}" data-v="${b ? 1 : 0}" aria-pressed="${st.v[k.id] === b}">${yn(b)}</button>`).join('')}</div></div>`).join('');
  const table = `<div class="tbl dt-tbl"><table><thead><tr><th></th>${c.rules.map((_, i) => `<th class="${i === ri ? 'on' : ''}">Qayda ${i + 1}</th>`).join('')}</tr></thead><tbody>
    ${c.conditions.map(k => `<tr><td>${esc(k.label)}</td>${c.rules.map((r, i) => `<td class="${i === ri ? 'on' : ''}">${yn(r.when[k.id])}</td>`).join('')}</tr>`).join('')}
    <tr class="res"><td>Nəticə</td>${c.rules.map((r, i) => `<td class="${i === ri ? 'on' : ''}">${esc(r.result)}</td>`).join('')}</tr></tbody></table></div>`;
  const n = c.conditions.length;
  return `<div class="dt-sws">${sw}</div>
    <div class="ix-info"><div>Bu kombinasiya → <b>Qayda ${ri + 1}</b>: ${esc(rule ? rule.result : '?')}</div>
      <div class="muted">2<sup>${n}</sup> = ${2 ** n} kombinasiya → ${c.rules.length} qayda, yəni ${c.rules.length} test.</div></div>${table}`;
}
function textBody(c, s) {
  const lv = lvlOf(s.id);
  if (lv === 'short') {
    return `<div class="short"><div class="short-k">Qısa</div><div class="prose" data-hl="q">${s.x.short}</div></div>${cmpHTML(s)}${srtHTML(s)}${ixHTML(s)}${simHTML(s)}${relLinkHTML(s)}${dvtLinkHTML(s)}${bhLinkHTML(s)}${labLinkHTML(s)}${sqlLinkHTML(s)}${pwLinkHTML(s)}${ivLinkHTML(s)}${engLinkHTML(s)}${trHTML(s)}${gitLinkHTML(s)}${keysHTML(s.x)}
      <button class="btn sm ghost more" data-act="lvl" data-sec="${s.id}" data-v="std">${icon('book')}Tam mətni oxu</button>${miniHTML(c, s, false)}`;
  }
  return `<div class="prose" data-hl="m">${s.html}</div>${cmpHTML(s)}${srtHTML(s)}${ixHTML(s)}${simHTML(s)}${relLinkHTML(s)}${dvtLinkHTML(s)}${bhLinkHTML(s)}${labLinkHTML(s)}${sqlLinkHTML(s)}${pwLinkHTML(s)}${ivLinkHTML(s)}${engLinkHTML(s)}${trHTML(s)}${gitLinkHTML(s)}${keysHTML(s.x)}${deepHTML(s, lv === 'deep')}${miniHTML(c, s, lv === 'deep')}`;
}
function fbHTML(a) {
  let h = '';
  if (a && a.fb) h += `<div class="fb-h">${gradeChip(a.g)}<span>Claude rəyi</span></div><div class="prose">${mdToHtml(a.fb)}</div>`;
  if (a && a.h) h += `<div class="fb-h" style="${a.fb ? 'margin-top:12px' : ''}">${icon('bulb')}<span>İpucu</span></div><div class="prose">${mdToHtml(a.h)}</div>`;
  return h;
}
/* screen words: answers that describe results get an instant, offline hint when they use opinion, ability, inference,
   "should" or description words instead of what is visible on screen */
const SW_TASK = /gözlənilən|faktiki|bug report|test case|checklist|ssenari/i;
const SW_ON = '(?<!\\p{L})', SW_OFF = '(?!\\p{L})';
const swRe = src => new RegExp(src, 'gu');
const SW_RULES = [
  { kind: 'rəy', re: swRe(`${SW_ON}(düzgün\\s+işlə\\p{L}*|işlə(mir|mədi|məyəcək)|normal(dır|\\s+işlə\\p{L}*)?|qaydasındadır|problemsiz|problem\\s+yoxdur|uğurla|yaxşı\\s+işlə\\p{L}*)${SW_OFF}`),
    tip: 'Bu, rəydir — oxuyan ekranda nəyə baxacağını bilmir. Görünəni yaz: hansı səhifə açılır, hansı mətn çıxır.' },
  { kind: 'bacarıq', re: swRe(`${SW_ON}\\p{L}+[aə]\\s+bil(irəm|ərəm|dim|ir|ər)${SW_OFF}`),
    tip: '“…a bilirəm” sənin bacarığındır, ekranın vəziyyəti deyil. Məsələn: “Your Cart” səhifəsi açılır, siyahıda Sauce Labs Backpack görünür.' },
  { kind: 'çıxarış', re: swRe(`${SW_ON}(sıfırlan\\p{L}*|qəbul\\s+(edil|olun)\\p{L}*|yadda\\s+saxlan\\p{L}*|əlavə\\s+olun\\p{L}*)${SW_OFF}`),
    tip: 'Bu, nəticə çıxarışıdır — bunu ekranda nədən gördün? Məsələn: səbət nişanında 1 görünür, düymənin yazısı “Remove” olur.' },
  { kind: 'gözlənti', re: swRe(`${SW_ON}\\p{L}+(malı|məli)(dır|dir)?${SW_OFF}`),
    tip: '“-malıdır” nə olmalı olduğunu deyir. Nəticəni ekran sözü ilə yaz: “açılır”, “görünür” (“açılmalıdır” yox).' },
  { kind: 'təsvir', re: swRe(`${SW_ON}(düzgün|yanlış|səhv|etibarlı|keçərli|uyğun|mövcud|real)\\s+(parol|şifrə|username|istifadəçi\\s+adı|login|e-?poçt|e-?mail|məlumat|data|dəyər|ad|soyad|kod|nömrə)${SW_OFF}`),
    tip: 'Bu, təsvirdir — klaviaturada olduğu kimi yaza bilməzsən. Konkret dəyər yaz: standard_user, secret_sauce, ali@mail.az.' }
];
const SW_NEG = swRe(`${SW_ON}(açılmır|görünmür|çıxmır|dəyişmir|gəlmir|yüklənmir)${SW_OFF}`);
const SW_POS = /(?<!\p{L})(açılır|görünür|qalır|yazılıb|çıxır|olur|dəyişir)(?!\p{L})/u;
function swFind(text, neg = true) {
  // quoted text is copied from the screen on purpose («Sifarişiniz uğurla qəbul edildi»), so it is not checked
  const t = (text || '').toLocaleLowerCase('az').replace(/“[^”\n]*”|«[^»\n]*»|"[^"\n]*"|„[^“”\n]*[“”]/g, ' '), seen = new Set(), out = [];
  const add = (w, kind, tip) => { const k = kind + '|' + w; if (!seen.has(k) && out.length < 6) { seen.add(k); out.push({ w, kind, tip }); } };
  SW_RULES.forEach(r => { for (const m of t.matchAll(r.re)) add(m[0], r.kind, r.tip); });
  // a negation alone says what is missing, not what the screen shows (the practice store checks those facts itself)
  if (neg) t.split('\n').forEach(line => { if (SW_POS.test(line)) return; for (const m of line.matchAll(SW_NEG)) add(m[0], 'inkar', 'Yalnız inkar yazılıb. Ekranda əvəzinə nə olduğunu da yaz: məsələn, “Checkout: Your Information” səhifəsində qalır.'); });
  return out;
}
const swInner = text => swList(swFind(text));
function swList(f) {
  if (!f.length) return '';
  return `<div class="swc-h">${icon('eye')}<span>Ekran sözləri</span></div><ul>${f.map(x => `<li><mark>${esc(x.w)}</mark><span class="chip warn">${x.kind}</span><span class="tip">${esc(x.tip)}</span></li>`).join('')}</ul>
    <div class="swc-f">Ekranda görünəni yazan sözlər: açılır · görünür · yox olur · çıxır · yazılıb · qalır</div>`;
}
const swBox = (id, itemHtml, text) => SW_TASK.test(itemHtml) ? `<div class="swc" data-swc="${id}" aria-live="polite"${swFind(text).length ? '' : ' hidden'}>${swInner(text)}</div>` : '';
function swUpdate(t) {
  const box = document.querySelector(`[data-swc="${t.dataset.ans}"]`); if (!box) return;
  const h = swInner(t.value); box.innerHTML = h; box.hidden = !h;
}
function tasksHTML(c, s) {
  const A = ansDoc(c.id).a;
  const head = (s.intro ? `<div class="prose">${s.intro}</div>` : '') +
    `<p class="muted" style="margin:0;font-size:14px">Cavabların avtomatik saxlanılır. Əvvəl özün yaz, sonra “Cavabı göstər” ilə nümunəni aç və özünü meyarlarla yoxla.<span class="ai-only"> “Yoxla” — Claude rəyi.</span></p>`;
  return head + s.tasks.map((t, i) => {
    const a = A[t.id] || {};
    const done = ansDone(a, t.ans);
    return `<div class="task${done ? ' done' : ''}" id="${t.id}">
      <div class="task-q"><span class="task-n">${i + 1}</span><div class="prose">${t.html}</div></div>
      ${taskAnswerHTML(c, t)}
    </div>`;
  }).join('');
}
// a chapter task's answer: answer box, answer key, Claude hint and check (also the lesson path's "Sənin növbən")
function taskAnswerHTML(c, t) {
  const a = ansDoc(c.id).a[t.id] || {};
  return `<textarea class="field" data-ans="${t.id}" data-ch="${c.id}" rows="4" placeholder="Cavabını bura yaz…">${esc(a.t || '')}</textarea>${swBox(t.id, t.html, a.t)}
      <div class="task-ctrl"><span class="st" data-st="${t.id}">${a.t ? 'Saxlanıb' : ''}</span>
        ${ansBtns(t.id, c.id, t.ans, a.v)}
        <button class="btn sm ghost ai-only" data-act="task-hint" data-task="${t.id}">${icon('spark')}Claude ipucu</button>
        <button class="btn sm primary ai-only" data-act="task-check" data-task="${t.id}">${icon('check')}Yoxla</button></div>
      ${ansPanel(c.id, t.id, t.ans)}
      <div class="fb" data-fb="${t.id}"${a.fb || a.h ? '' : ' hidden'}>${fbHTML(a)}</div>`;
}
function selfHTML(c, s) {
  const A = ansDoc(c.id).a;
  return s.items.map(q => {
    const a = A[q.id] || {};
    return `<div class="selfq" id="${q.id}"><div class="q prose" style="font-family:var(--f-ui);font-size:15.5px">${q.html}</div>
      <textarea class="field" data-ans="${q.id}" data-ch="${c.id}" rows="2" placeholder="Qısa cavabın…">${esc(a.t || '')}</textarea>${swBox(q.id, q.html, a.t)}
      <div class="task-ctrl"><span class="st" data-st="${q.id}">${a.t ? 'Saxlanıb' : ''}</span>${ansBtns(q.id, c.id, q.ans, a.v)}<button class="btn sm primary ai-only" data-act="self-check" data-q="${q.id}">${icon('check')}Yoxla</button></div>
      ${ansPanel(c.id, q.id, q.ans)}
      <div class="fb" data-fb="${q.id}"${a.fb ? '' : ' hidden'}>${fbHTML(a)}</div></div>`;
  }).join('');
}
function checklistHTML(s) {
  const K = Store.doc('checks').k;
  const done = s.items.filter(i => K[i.id]).length;
  return `<p class="muted" style="margin:0 0 4px;font-size:13.5px" data-chkcount="${s.id}">${done}/${s.items.length} yoxlanılıb</p><ul class="checklist">` +
    s.items.map(i => `<li><label><input type="checkbox" data-chk="${i.id}" data-sec="${s.id}"${K[i.id] ? ' checked' : ''}><span>${i.html}</span></label></li>`).join('') + '</ul>';
}
function secHTML(c, s) {
  const learned = !!P().learned[s.id];
  let body;
  if (s.kind === 'example') body = exampleHTML(s) + trHTML(s);
  else if (s.kind === 'tasks') body = tasksHTML(c, s);
  else if (s.kind === 'selfcheck') body = selfHTML(c, s);
  else if (s.kind === 'checklist') body = checklistHTML(s);
  else if (s.x) body = textBody(c, s);
  else body = `<div class="prose" data-hl="m">${s.html}</div>${cmpHTML(s)}${srtHTML(s)}${ixHTML(s)}${simHTML(s)}${relLinkHTML(s)}${dvtLinkHTML(s)}${bhLinkHTML(s)}${labLinkHTML(s)}${sqlLinkHTML(s)}${pwLinkHTML(s)}${ivLinkHTML(s)}${engLinkHTML(s)}${trHTML(s)}${gitLinkHTML(s)}`;
  return `<section class="sec${learned ? ' learned' : ''}" id="${s.id}" data-sec="${s.id}" data-kind="${s.kind}">
    <header class="sec-h"><span class="sec-num">${esc(s.num || kindTag(s).toLocaleUpperCase('az'))}</span><h2>${esc(s.title)}</h2>${s.x ? lvlCtl(s.id, lvlOf(s.id)) : ''}</header>
    ${body}${footerHTML(c, s)}</section>`;
}
function refreshSec(sid) {
  const el = document.getElementById(sid); if (!el) return;
  const c = chById[secCh[sid]], s = secById[sid];
  const tmp = document.createElement('div'); tmp.innerHTML = secHTML(c, s);
  const nu = tmp.firstElementChild;
  el.replaceWith(nu);
  if (observer) observer.observe(nu);
  $$('.dg-scroll', nu).forEach(d => { if (d.scrollWidth > d.clientWidth + 4) d.closest('figure').classList.add('wide'); });
  dgaDecorate(nu); hlPaint(nu);
  return nu;
}
function vReader(v) {
  const c = chById[S.params.ch] || chById.c0;
  if (c.kind === 'glossary') { S.view = 'glossary'; vGlossary(v); return; }
  const p = partOf(c);
  const pl = partLabel(p);
  const kicker = c.num ? `Fəsil ${pad2(c.num)}${pl ? ' · ' + pl.pn + ' hissə' : ''}` : (c.id === 'c0' ? 'Giriş' : 'Əlavə B');
  setHeader({ back: true, kicker, name: c.title, right: [{ act: 'toc', icon: 'list', label: 'Mündəricat' }, { act: 'search', icon: 'search', label: 'Axtarış' }], readbar: true });
  const st = chStats(c);
  const stats = c.kind === 'chapter' ? `<div class="ch-stats">
      <span class="chip ${st.done === st.total ? 'pass' : ''}">${icon('check')}${st.done}/${st.total} bölmə</span>
      ${st.q ? `<span class="chip ${st.q.best / st.q.n >= .7 ? 'pass' : 'warn'}">Test ${st.q.best}/${st.q.n}</span>` : `<span class="chip">Test: ${QUIZ[c.num] ? QUIZ[c.num].length : 0} sual</span>`}
    </div>` : '';
  const idx = CHAPTERS.indexOf(c);
  const prev = CHAPTERS.slice(0, idx).reverse().find(x => x.kind !== 'glossary');
  const next = CHAPTERS.slice(idx + 1).find(x => x.kind !== 'glossary');
  const q = c.kind === 'chapter' && QUIZ[c.num];
  const rpId = c.kind === 'chapter' && RP_LINKS[c.num];
  const rp = rpId && RP.find(x => x.id === rpId);
  const end = `<div class="ch-end">
    ${q ? `<button class="quizcta" data-act="quiz" data-ch="${c.num}">${icon('target')}<div style="flex:1;min-width:0"><b>Fəsil testi</b><span>${q.length} sual · izahlı cavablar${st.q ? ' · ən yaxşı nəticə ' + st.q.best + '/' + st.q.n : ''}</span></div>${icon('arrow')}</button>` : ''}
    ${c.kind === 'chapter' ? `<button class="quizcta alt" data-act="konspekt" data-ch="${c.id}">${icon('list')}<div style="flex:1;min-width:0"><b>Fəslin konspekti</b><span>hər bölmədən 3 əsas fikir, tipik səhvlər və terminlər</span></div>${icon('arrow')}</button>
    <button class="quizcta alt" data-act="sum" data-ch="${c.id}">${icon('print')}<div style="flex:1;min-width:0"><b>Xülasə vərəqi</b><span>fəsil bir səhifədə: əsas fikirlər, sxem, terminlər · çap et və ya PDF kimi saxla</span></div>${icon('arrow')}</button>` : ''}
    ${rp ? `<button class="quizcta alt" data-act="rs-open" data-rp="${rp.id}">${icon('users')}<div style="flex:1;min-width:0"><b>Rol oyunu: ${esc(rp.title)}</b><span>${esc(rp.who)} ilə real iş söhbəti: seçimlər, nəticə və daha güclü ifadələr</span></div>${icon('arrow')}</button>` : ''}
    <div class="nav2">${prev ? `<button data-act="open-ch" data-ch="${prev.id}"><div class="k">← Əvvəlki</div><div class="n">${esc(prev.title)}</div></button>` : '<span></span>'}
    ${next ? `<button class="next" data-act="open-ch" data-ch="${next.id}"><div class="k">Növbəti →</div><div class="n">${esc(next.title)}</div></button>` : '<span></span>'}</div></div>`;
  const tools = c.kind === 'chapter' ? `<div class="ch-tools">
      <div class="ch-lvl"><span class="lb">İzah səviyyəsi</span>${lvlCtl('', PREF().lvl || 'std', 'lvl-all')}</div>
      <div class="row"><button class="btn sm" data-act="konspekt" data-ch="${c.id}">${icon('list')}Konspekt</button><button class="btn sm" data-act="sum" data-ch="${c.id}">${icon('print')}Xülasə vərəqi</button><button class="btn sm" data-act="hl-open" data-ch="${c.id}">${hlBtn(c.id)}</button><button class="btn sm ai-only" data-act="ch-lesson" data-ch="${c.id}">${icon('steps')}Fəsil üzrə dərs</button></div>
    </div>` : '';
  document.body.dataset.part = partId(c);
  v.innerHTML = `<header class="ch-hero" data-part="${partId(c)}">${chBanner(c)}<div class="kicker"><b>${c.num ? 'Fəsil ' + pad2(c.num) : (c.id === 'c0' ? 'Giriş' : 'Əlavə B')}</b>${pl && pl.pn ? ' · ' + esc(pl.name) : ''}</div>
    <h1 class="h1">${esc(c.title)}</h1>${LESSONS[c.id] ? lmSwitch(c.id, 'book') : ''}${stats}${tools}
    ${c.intro ? `<div class="prose ch-intro">${c.intro}</div>` : ''}</header>
    ${c.sections.map(s => secHTML(c, s)).join('')}${end}`;
  // reading position
  const target = S.params.sec && ((S.params.focus === 'deep' && document.querySelector(`#${S.params.sec} details.deep`)) || document.getElementById(S.params.sec));
  if (target) requestAnimationFrame(() => { target.scrollIntoView({ block: 'start' }); });
  observer = new IntersectionObserver(entries => {
    entries.forEach(en => {
      if (en.isIntersecting) {
        const sid = en.target.id; const p = P(); sideMark(sid);
        if (!p.last || p.last.sec !== sid || p.last.ch !== c.id) { p.last = { ch: c.id, sec: sid }; Store.changed('progress', 2500); }
      }
    });
  }, { rootMargin: '-35% 0px -60% 0px' });
  $$('.sec', v).forEach(el => observer.observe(el));
  $$('.dg-scroll', v).forEach(d => { if (d.scrollWidth > d.clientWidth + 4) d.closest('figure').classList.add('wide'); });
  dgaDecorate(v); hlPaint(v);
  if (!target && (!P().last || P().last.ch !== c.id)) { P().last = { ch: c.id, sec: c.sections[0] ? c.sections[0].id : null }; Store.changed('progress', 2500); }
  onScroll();
}
/* ---------- step-by-step diagrams: diagrams.py (and LEGACY for the older SVGs) puts data-s on the parts of a diagram, the steps
   they belong to; parse_book.py adds data-anim and the captions as a hidden list. The whole diagram stays the default view (print,
   summary sheets). "Addım-addım izlə" shows one step at a time: its parts in full, earlier ones dimmed, later ones faint; its lines
   draw in and a dot runs along its arrows a few times. One diagram plays at a time and nothing is saved ---------- */
const DGA = { fig: null, i: 0, n: 0, caps: [], els: [], auto: false, timer: 0, raf: 0, anims: [] };
const DGA_RM = window.matchMedia('(prefers-reduced-motion: reduce)');
const SVG_NS = 'http://www.w3.org/2000/svg';
const dgaIdle = f => `<button class="btn sm dga-go" data-act="dga" data-v="start">${icon('play')}Addım-addım izlə<span>· ${+f.dataset.anim} addım</span></button>`;
function dgaDecorate(root) {
  $$('figure.diagram[data-anim]', root).forEach(f => {
    if (f.querySelector(':scope > .dga')) return;
    const bar = document.createElement('div'); bar.className = 'dga'; bar.innerHTML = dgaIdle(f);
    f.insertBefore(bar, f.querySelector(':scope > figcaption'));
  });
}
function dgaStart(f) {
  if (DGA.fig && DGA.fig !== f) dgaStop();
  DGA.fig = f; DGA.n = +f.dataset.anim; DGA.auto = false;
  DGA.caps = $$('.dga-steps li', f).map(li => li.innerHTML);
  DGA.els = $$('[data-s]', f).map(el => ({ el, s: el.getAttribute('data-s').split(' ').map(Number) }));
  f.classList.add('dga-on');
  const bar = f.querySelector(':scope > .dga'); bar.classList.add('on');
  bar.innerHTML = `<div class="dga-top"><span class="dga-n"></span><div class="dga-dots">${DGA.caps.map((_, k) => `<button data-act="dga" data-v="go" data-i="${k + 1}" aria-label="Addım ${k + 1}"></button>`).join('')}</div>
      <button class="ibtn" data-act="dga" data-v="stop" aria-label="Bütöv sxemə qayıt">${icon('x')}</button></div>
    <p class="dga-t" aria-live="polite"></p>
    <div class="dga-ctl"><button class="btn sm ghost" data-act="dga" data-v="prev">${icon('back')}Geri</button><button class="btn sm ghost" data-act="dga" data-v="auto"></button><button class="btn sm primary dga-next" data-act="dga"></button></div>`;
  dgaGo(1);
  bar.querySelector('.dga-next').focus({ preventScroll: true });
}
function dgaPaint() {
  const bar = DGA.fig.querySelector(':scope > .dga'), { i, n } = DGA;
  bar.querySelector('.dga-n').textContent = `${i}/${n}`;
  bar.querySelectorAll('.dga-dots button').forEach((b, k) => { b.classList.toggle('done', k + 1 < i); if (k + 1 === i) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
  bar.querySelector('.dga-t').innerHTML = DGA.caps[i - 1] || '';
  bar.querySelector('[data-v="prev"]').disabled = i <= 1;
  const au = bar.querySelector('[data-v="auto"]'); au.setAttribute('aria-pressed', String(DGA.auto));
  au.innerHTML = DGA.auto ? `${icon('pause')}Dayandır` : `${icon('play')}Avtomatik`;
  const nx = bar.querySelector('.dga-next'); nx.dataset.v = i < n ? 'next' : 'stop';
  nx.innerHTML = i < n ? `Növbəti${icon('arrow')}` : `${icon('check')}Bitir`;
}
function dgaGo(i) {
  const f = DGA.fig; if (!f || !f.isConnected) { dgaReset(); return; }
  dgaFxStop();
  DGA.i = clamp(i, 1, DGA.n);
  const cur = [];
  DGA.els.forEach(({ el, s }) => {
    const on = s.includes(DGA.i), first = Math.min(...s);
    el.classList.toggle('dga-c', on); el.classList.toggle('dga-p', !on && first < DGA.i); el.classList.toggle('dga-f', !on && first > DGA.i);
    if (on) cur.push(el);
  });
  dgaPaint(); dgaFx(cur); dgaSeen(cur); dgaTimer();
}
const dgaDur = L => clamp(Math.round(L * 7), 450, 1400);
const dgaParts = (els, sel) => { const out = []; els.forEach(el => { if (el.matches(sel)) out.push(el); out.push(...el.querySelectorAll(sel)); }); return out; };
// the current step's lines draw in (their arrowhead waits for the line), bars grow from the left and a dot runs along each arrow
function dgaFx(cur) {
  if (DGA_RM.matches || typeof Element.prototype.animate !== 'function') return;
  const arrows = [];
  dgaParts(cur, 'line,path,polyline').forEach(p => {
    const mk = p.getAttribute('marker-end'); let L = 0;
    try { L = p.getTotalLength(); } catch (e) { L = 0; }
    if (!L) return;
    const dashed = (getComputedStyle(p).strokeDasharray || 'none') !== 'none';
    if (mk) arrows.push({ p, L, wait: dashed ? 150 : dgaDur(L) });
    if (dashed) return; // a dashed line keeps its dashes; only the dot runs along it
    if (mk) p.removeAttribute('marker-end');
    const a = p.animate([{ strokeDasharray: `${L} ${L}`, strokeDashoffset: L }, { strokeDasharray: `${L} ${L}`, strokeDashoffset: 0 }], { duration: dgaDur(L), easing: 'ease-in-out' });
    const done = () => { if (mk) p.setAttribute('marker-end', mk); };
    a.onfinish = done; a.oncancel = done; DGA.anims.push(a);
  });
  dgaParts(cur, 'rect[data-fx="grow"]').forEach(b => {
    b.style.transformBox = 'fill-box'; b.style.transformOrigin = 'left center';
    DGA.anims.push(b.animate([{ transform: 'scaleX(0)' }, { transform: 'scaleX(1)' }], { duration: 750, easing: 'ease-out' }));
  });
  dgaDots(arrows);
}
function dgaDots(arrows) {
  const svg = DGA.fig.querySelector('svg'), sm = svg && svg.getScreenCTM();
  if (!arrows.length || !sm) return;
  let layer = svg.querySelector(':scope > .dga-fx');
  if (!layer) { layer = document.createElementNS(SVG_NS, 'g'); layer.setAttribute('class', 'dga-fx'); svg.appendChild(layer); }
  const inv = sm.inverse();
  const items = arrows.map(({ p, L, wait }) => {
    const m = p.getScreenCTM(); if (!m) return null;
    const c = document.createElementNS(SVG_NS, 'circle'); c.setAttribute('r', '4'); c.setAttribute('class', 'dga-dot');
    const col = (p.closest('[stroke]') || p).getAttribute('stroke') || '';
    if (/status|categorical/.test(col)) c.style.fill = col; // coloured arrows keep their colour, grey ones get the accent
    c.style.opacity = '0'; layer.appendChild(c);
    return { p, L, c, m: inv.multiply(m), dur: dgaDur(L), wait };
  }).filter(Boolean);
  const t0 = performance.now();
  const tick = now => {
    if (!layer.isConnected) { DGA.raf = 0; return; }
    let alive = false;
    items.forEach(it => {
      const t = now - t0 - it.wait, per = it.dur + 900, k = Math.floor(t / per), u = (t - k * per) / it.dur;
      if (t < 0) { alive = true; return; }
      if (k >= 3) { it.c.style.opacity = '0'; return; } // three runs per step
      alive = true;
      if (u > 1) { it.c.style.opacity = '0'; return; }
      const e = u < .5 ? 2 * u * u : 1 - (2 - 2 * u) * (2 - 2 * u) / 2;
      const pt = it.p.getPointAtLength(e * it.L), q = new DOMPoint(pt.x, pt.y).matrixTransform(it.m);
      it.c.setAttribute('cx', q.x.toFixed(1)); it.c.setAttribute('cy', q.y.toFixed(1)); it.c.style.opacity = '1';
    });
    DGA.raf = alive ? requestAnimationFrame(tick) : 0;
  };
  DGA.raf = requestAnimationFrame(tick);
}
function dgaFxStop() {
  cancelAnimationFrame(DGA.raf); DGA.raf = 0;
  DGA.anims.forEach(a => { try { a.cancel(); } catch (e) { } }); DGA.anims = [];
  const fx = DGA.fig && DGA.fig.querySelector('svg > .dga-fx'); if (fx) fx.textContent = '';
}
// a wide diagram scrolls sideways on a phone: bring the current step into view
function dgaSeen(cur) {
  const sc = DGA.fig.querySelector('.dg-scroll'); if (!sc || sc.scrollWidth <= sc.clientWidth + 4) return;
  const r = sc.getBoundingClientRect(); let l = Infinity, rr = -Infinity;
  cur.forEach(el => { const b = el.getBoundingClientRect(); if (b.width || b.height) { l = Math.min(l, b.left); rr = Math.max(rr, b.right); } });
  if (l === Infinity || (l >= r.left + 8 && rr <= r.right - 8)) return;
  const mid = (l + rr) / 2 - r.left + sc.scrollLeft;
  sc.scrollTo({ left: Math.max(0, mid - sc.clientWidth / 2), behavior: DGA_RM.matches ? 'auto' : 'smooth' });
}
// "Avtomatik": the next step after time to read this one; it stops at the last step
function dgaTimer() {
  clearTimeout(DGA.timer);
  if (!DGA.auto) return;
  if (DGA.i >= DGA.n) { DGA.auto = false; dgaPaint(); return; }
  const len = (DGA.caps[DGA.i - 1] || '').replace(/<[^>]+>/g, '').length;
  DGA.timer = setTimeout(() => dgaGo(DGA.i + 1), 2400 + len * 55);
}
function dgaReset() { clearTimeout(DGA.timer); dgaFxStop(); DGA.fig = null; DGA.auto = false; }
function dgaStop(focus) {
  const f = DGA.fig; dgaReset();
  if (!f || !f.isConnected) return;
  f.classList.remove('dga-on');
  $$('[data-s]', f).forEach(el => el.classList.remove('dga-c', 'dga-p', 'dga-f'));
  const fx = f.querySelector('svg > .dga-fx'); if (fx) fx.remove();
  const bar = f.querySelector(':scope > .dga'); if (!bar) return;
  bar.classList.remove('on'); bar.innerHTML = dgaIdle(f);
  if (focus) bar.querySelector('button').focus({ preventScroll: true });
}
function dgaAct(f, v, i) {
  if (v === 'start' || DGA.fig !== f) { dgaStart(f); return; }
  if (v === 'next') dgaGo(DGA.i + 1);
  else if (v === 'prev') dgaGo(DGA.i - 1);
  else if (v === 'go') dgaGo(+i);
  else if (v === 'auto') { DGA.auto = !DGA.auto; if (DGA.auto && DGA.i >= DGA.n) dgaGo(1); else { dgaPaint(); dgaTimer(); } }
  else if (v === 'stop') dgaStop(true);
}
/* ---------- highlights: the reader selects words in the book's text and marks them in one of four colours, with an optional note.
   Blocks that can be marked carry data-hl (m main text, q short, k "Yadda saxla", d deep, e an example's task). A highlight is kept
   by its text, its offset in the block's text and 32 characters on each side, so it finds its place again when the page is drawn
   anew (glossary links and diagrams included) and survives small edits of the book; one that cannot be found is listed as lost.
   Overlapping highlights merge. Saved per chapter in the hl-<chapter> doc: { h: { sid: [{ id, s, o, t, pre, suf, k, n, at }] } } ---------- */
const HL_K = [['y', 'Vacib'], ['g', 'Termin'], ['b', 'Misal'], ['p', 'Sual']];
const HL_NAME = Object.fromEntries(HL_K);
const HL_ORD = { e: 0, q: 1, m: 2, k: 3, d: 4 };
const HL_MAX = 1200;
const hlDoc = cid => Store.doc('hl-' + cid);
let HLGO = null, hlTap = 0; // a highlight to scroll to after the reader is drawn; the pending open of a tapped highlight
// the block's text nodes in order. Diagrams (and their player) are not text, nor is UI that code puts inside a block, such as the
// SQL run bar of chapter 16: such UI must sit in an element listed here or carry data-nohl
const HL_SKIP = 'figure,.dga,.sql-run,[data-nohl],script,style';
function hlNodes(scope) {
  const out = [], w = document.createTreeWalker(scope, NodeFilter.SHOW_TEXT);
  for (let n = w.nextNode(); n; n = w.nextNode()) { const p = n.parentElement; if (!p || !p.closest(HL_SKIP)) out.push(n); }
  return out;
}
// the block a selection belongs to. A triple click or a drag a little past the last line ends the range at the start of the next
// block (or starts it at the end of the one before): an end outside the block that adds no text is moved back to the block's edge
function hlScopeOf(r) {
  const el = n => n && (n.nodeType === 1 ? n : n.parentElement);
  for (const cand of [el(r.startContainer), el(r.endContainer)]) {
    const scope = cand && cand.closest('[data-hl]'); if (!scope || !scope.closest('.sec')) continue;
    const c = r.cloneRange(), x = document.createRange();
    if (!scope.contains(r.startContainer)) { x.setStart(r.startContainer, r.startOffset); x.setEnd(scope, 0); if (x.toString().trim()) continue; c.setStart(scope, 0); }
    if (!scope.contains(r.endContainer)) { x.setStart(scope, scope.childNodes.length); x.setEnd(r.endContainer, r.endOffset); if (x.toString().trim()) continue; c.setEnd(scope, scope.childNodes.length); }
    return { scope, r: c };
  }
  return null;
}
// saved highlights of a section; items that are not well formed (an edited export file, say) are dropped from memory, never drawn
const hlOk = x => x && typeof x === 'object' && typeof x.id === 'string' && /^[a-z0-9]{1,40}$/i.test(x.id) && typeof x.t === 'string' && x.t.length > 0 && !!HL_NAME[x.k] && HL_ORD[x.s] !== undefined;
function hlList(cid, sid, make) {
  const D = hlDoc(cid); if (!D.h || typeof D.h !== 'object' || Array.isArray(D.h)) D.h = {};
  let L = D.h[sid];
  if (!Array.isArray(L)) { if (!make) return []; L = D.h[sid] = []; }
  for (let i = L.length - 1; i >= 0; i--) {
    const x = L[i]; if (!hlOk(x)) { L.splice(i, 1); continue; }
    x.pre = String(x.pre || ''); x.suf = String(x.suf || ''); x.o = Math.max(0, +x.o || 0); x.n = typeof x.n === 'string' ? x.n : '';
  }
  return L;
}
const hlId = () => 'h' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const hlText = scope => hlNodes(scope).map(n => n.data).join('');
// the selection as [a, b) in the block's text, without the spaces at its ends
function hlRangeOf(scope, r) {
  let acc = 0, a = -1, b = -1;
  const nodes = hlNodes(scope);
  for (const n of nodes) {
    const len = n.data.length;
    if (r.comparePoint(n, 0) === 1) break;
    if (a < 0) { if (n === r.startContainer) a = acc + Math.min(r.startOffset, len); else if (r.comparePoint(n, 0) === 0) a = acc; }
    if (a >= 0) { if (n === r.endContainer) { b = acc + Math.min(r.endOffset, len); break; } if (r.comparePoint(n, len) === 0) b = acc + len; }
    acc += len;
  }
  if (a < 0 || b <= a) return null;
  const text = nodes.map(n => n.data).join('');
  while (a < b && /\s/.test(text[a])) a++;
  while (b > a && /\s/.test(text[b - 1])) b--;
  return b > a ? { a, b, text } : null;
}
// where the highlight is now: its old offset if the text is still there, else the best match by the text around it
function hlFind(text, it) {
  if (text.substr(it.o, it.t.length) === it.t) return it.o;
  // a short highlight ("test") occurs everywhere: elsewhere it counts only with some of its old neighbours around it
  const need = it.t.length < 20 ? Math.min(8, it.pre.length + it.suf.length) : 0;
  let best = -1, score = need - 1;
  for (let i = text.indexOf(it.t); i >= 0; i = text.indexOf(it.t, i + 1)) {
    const pre = text.slice(Math.max(0, i - it.pre.length), i), suf = text.substr(i + it.t.length, it.suf.length);
    let sc = 0; while (sc < pre.length && pre[pre.length - 1 - sc] === it.pre[it.pre.length - 1 - sc]) sc++;
    let k = 0; while (k < suf.length && suf[k] === it.suf[k]) k++;
    const v = sc + k - Math.abs(i - it.o) / 1e7;
    if (v > score) { score = v; best = i; }
  }
  return best;
}
function hlWrap(scope, a, b, it) {
  let acc = 0; const made = [];
  for (const n of hlNodes(scope)) {
    const len = n.data.length, s = Math.max(a, acc) - acc, e = Math.min(b, acc + len) - acc;
    acc += len;
    if (s >= e) { if (acc >= b) break; continue; }
    let mid = n; if (s > 0) mid = n.splitText(s); if (e - s < mid.data.length) mid.splitText(e - s);
    if (!mid.data.trim()) continue; // the gap between two blocks stays outside
    const m = document.createElement('mark'); m.className = `hl hl-${it.k}`; m.dataset.hid = it.id;
    mid.parentNode.insertBefore(m, mid); m.appendChild(mid); made.push(m);
  }
  const first = made[0], last = made[made.length - 1];
  if (last && it.n && it.n.trim()) { last.classList.add('has-n'); last.title = it.n; }
  if (first && !first.closest('a,button')) { // reachable from the keyboard (Enter opens it); a mark inside a link or button leaves it alone
    first.tabIndex = 0; first.setAttribute('role', 'button');
    first.setAttribute('aria-label', `${first.textContent} — işarə: ${HL_NAME[it.k]}${it.n && it.n.trim() ? ', qeydi var' : ''}`);
  }
  return made;
}
function hlPaintSec(sec) {
  const sid = sec.dataset.sec, cid = secCh[sid]; if (!cid) return;
  const old = sec.querySelectorAll('mark.hl');
  if (old.length) { old.forEach(m => m.replaceWith(...m.childNodes)); sec.querySelectorAll('[data-hl]').forEach(x => x.normalize()); }
  const list = hlList(cid, sid); if (!list.length) return;
  sec.querySelectorAll('[data-hl]').forEach(scope => {
    const items = list.filter(x => x.s === scope.dataset.hl); if (!items.length) return;
    const text = hlText(scope);
    items.forEach(it => { const o = hlFind(text, it); if (o >= 0) hlWrap(scope, o, o + it.t.length, it); });
  });
}
function hlPaint(root) {
  (root.matches && root.matches('.sec') ? [root] : $$('.sec', root)).forEach(hlPaintSec);
  if (!HLGO) return;
  const hid = HLGO; HLGO = null;
  const m = document.querySelector(`mark.hl[data-hid="${hid}"]`); if (!m) return;
  requestAnimationFrame(() => requestAnimationFrame(() => { m.scrollIntoView({ block: 'center' }); hlFlash(hid); }));
}
function hlFlash(hid) { $$(`mark.hl[data-hid="${hid}"]`).forEach(m => { m.classList.remove('fl'); void m.offsetWidth; m.classList.add('fl'); }); }
function hlGet(sid, hid) {
  const cid = secCh[sid]; if (!cid) return null;
  const list = hlList(cid, sid), it = list.find(x => x.id === hid);
  return it ? { it, list, cid, sid } : null;
}
function hlMake(text, s, a, b, k, n) {
  while (a < b && /\s/.test(text[a])) a++;
  while (b > a && /\s/.test(text[b - 1])) b--;
  return b <= a ? null : { id: hlId(), s, o: a, t: text.slice(a, b), pre: text.slice(Math.max(0, a - 32), a), suf: text.slice(b, b + 32), k, n: (n || '').slice(0, 1000), at: Date.now() };
}
// a new highlight works like a marker pen: a highlight of the same colour it touches becomes part of it (notes kept), one of another
// colour keeps only what sticks out on either side. k null ("Qeyd") takes the colour of the highlight it touches, else Vacib
function hlAdd(h, k) {
  const cid = secCh[h.sid], sec = document.getElementById(h.sid), scope = sec && sec.querySelector(`[data-hl="${h.s}"]`);
  if (!cid || !scope) return null;
  const list = hlList(cid, h.sid, true), text = hlText(scope), at = new Map();
  list.forEach(x => { if (x.s === h.s) { const o = hlFind(text, x); if (o >= 0) at.set(x, o); } });
  const touches = (x, a, b) => at.has(x) && at.get(x) < b && at.get(x) + x.t.length > a;
  if (!k) { const hit = list.find(x => touches(x, h.a, h.b)); k = hit ? hit.k : 'y'; }
  let a = h.a, b = h.b, grew = true; const drop = new Set(), notes = [], parts = [];
  while (grew) {
    grew = false;
    list.forEach(x => { if (drop.has(x) || x.k !== k || !touches(x, a, b)) return; drop.add(x); grew = true; a = Math.min(a, at.get(x)); b = Math.max(b, at.get(x) + x.t.length); if (x.n.trim()) notes.push(x.n.trim()); });
  }
  list.forEach(x => {
    if (drop.has(x) || !touches(x, a, b)) return;
    const o = at.get(x), e = o + x.t.length; drop.add(x);
    if (o < a) parts.push(hlMake(text, h.s, o, a, x.k, x.n));
    if (e > b) parts.push(hlMake(text, h.s, b, e, x.k, o < a ? '' : x.n));
  });
  const it = hlMake(text, h.s, a, b, k, notes.join('\n')); if (!it) return null;
  for (let i = list.length - 1; i >= 0; i--) if (drop.has(list[i])) list.splice(i, 1);
  list.push(it, ...parts.filter(Boolean)); list.sort((p, q) => HL_ORD[p.s] - HL_ORD[q.s] || p.o - q.o);
  Store.changed('hl-' + cid);
  hlPaintSec(sec); hlFlash(it.id); hlCount(cid);
  return it;
}
const hlBtn = cid => { const n = hlAll(cid).length; return `${icon('marker')}İşarələr${n ? ' · ' + n : ''}`; };
function hlCount(cid) { const b = document.querySelector(`.ch-tools [data-act="hl-open"][data-ch="${cid}"]`); if (b) b.innerHTML = hlBtn(cid); }
function hlTerms(hid) { // glossary terms inside the highlight: the sheet links them, since a tap on the mark opens the sheet
  const out = new Map();
  $$(`mark.hl[data-hid="${hid}"]`).forEach(m => { const g = m.closest('.gt') || m.querySelector('.gt'); if (g && glById[g.dataset.g]) out.set(g.dataset.g, glById[g.dataset.g]); });
  return [...out.values()].slice(0, 6);
}
function hlSheet(sid, hid, focus) {
  const g = hlGet(sid, hid); if (!g) return;
  const { it } = g, s = secById[sid], list = S.view !== 'reader';
  openSheet(sheetHead('İşarə · ' + (s.num || kindTag(s)), s.title) + `<div class="sheet-body hl-sheet" data-sid="${sid}" data-hid="${hid}">
    <blockquote class="hl-q hl-${it.k}">${esc(it.t)}</blockquote>
    <div class="hl-kinds" role="group" aria-label="Rəng">${HL_K.map(([k, l]) => `<button class="hl-kind hl-${k}" data-act="hl-k" data-k="${k}" aria-pressed="${it.k === k}"><i class="hl-dot"></i>${l}</button>`).join('')}</div>
    <label class="hl-nl" for="hl-n">Qeyd</label><textarea id="hl-n" class="field" rows="3" maxlength="1000" placeholder="Niyə işarələdin? Öz sözlərinlə yaz…">${esc(it.n || '')}</textarea>
    <div class="row hl-acts"><button class="btn sm ghost" data-act="hl-del">${icon('trash')}Sil</button>${hlTerms(hid).map(t => `<button class="btn sm" data-act="gt" data-g="${t.id}">${icon('abc')}${esc(t.en)}</button>`).join('')}<button class="btn sm ai-only" data-act="hl-ai">${icon('spark')}İzah et</button><button class="btn sm primary" data-act="sheet-close">Hazır</button></div></div>`, null, list ? () => rerender() : null);
  if (focus) { const t = $('#hl-n'); if (t) t.focus(); } // in the tap itself, so a phone opens its keyboard
}
function hlSheetAct(act, d) {
  const box = $('.hl-sheet'); if (!box) return;
  const g = hlGet(box.dataset.sid, box.dataset.hid); if (!g) { closeSheet(); return; }
  const { it, list, cid, sid } = g;
  const sec = document.getElementById(sid);
  if (act === 'hl-k') {
    if (!HL_NAME[d.k]) return;
    it.k = d.k; Store.changed('hl-' + cid);
    if (sec) hlPaintSec(sec);
    box.querySelector('.hl-q').className = 'hl-q hl-' + it.k;
    $$('.hl-kind', box).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === it.k)));
  } else if (act === 'hl-del') {
    list.splice(list.indexOf(it), 1); if (!list.length) delete hlDoc(cid).h[sid];
    Store.changed('hl-' + cid); closeSheet();
    if (sec) hlPaintSec(sec);
    hlCount(cid); toast('İşarə silindi');
  } else if (act === 'hl-ai') { closeSheet(); aiForSelection(it.t, sid); }
}
function hlNote(t) {
  const box = t.closest('.hl-sheet'); if (!box) return;
  const g = hlGet(box.dataset.sid, box.dataset.hid); if (!g) return;
  g.it.n = t.value.slice(0, 1000); Store.changed('hl-' + g.cid, 1200);
  const ms = $$(`mark.hl[data-hid="${g.it.id}"]`), last = ms[ms.length - 1];
  ms.forEach(m => { m.classList.remove('has-n'); m.removeAttribute('title'); });
  if (last && g.it.n.trim()) { last.classList.add('has-n'); last.title = g.it.n; }
  if (ms[0] && ms[0].hasAttribute('role')) ms[0].setAttribute('aria-label', `${ms[0].textContent} — işarə: ${HL_NAME[g.it.k]}${g.it.n.trim() ? ', qeydi var' : ''}`);
}
// all highlights in book order; "lost" when the text is no longer in the book
function hlAll(cid) {
  const out = [];
  (cid ? [chById[cid]] : CHAPTERS).forEach(c => c.sections.forEach(s => hlList(c.id, s.id).forEach(it => out.push({ c, s, it }))));
  return out;
}
const hlSrc = (s, k) => k === 'm' ? s.html : k === 'q' ? s.x && s.x.short : k === 'd' ? s.x && s.x.deep : k === 'k' ? s.x && s.x.keys.map(x => `<li><span>${x}</span></li>`).join('\n') : k === 'e' ? s.task : '';
const hlTextCache = {};
function hlLost(s, it) {
  const key = s.id + ':' + it.s;
  if (hlTextCache[key] === undefined) { const d = document.createElement('div'); d.innerHTML = hlSrc(s, it.s) || ''; hlTextCache[key] = hlText(d); }
  return !hlTextCache[key].includes(it.t);
}
function hlItemHTML({ c, s, it }) {
  const lost = hlLost(s, it), q = it.t.length > 320 ? it.t.slice(0, 320) + '…' : it.t;
  return `<div class="hl-item hl-${it.k}${lost ? ' lost' : ''}"><button class="hl-go" data-act="hl-go" data-sec="${s.id}" data-hid="${it.id}"${lost ? ' disabled' : ''}>
      <span class="w"><i class="hl-dot"></i>${esc(HL_NAME[it.k])} · ${esc(c.num ? 'Fəsil ' + c.num : c.title)} · ${esc(s.num ? s.num + '. ' + s.title : s.title)}</span>
      <span class="q">${esc(q)}</span>${it.n && it.n.trim() ? `<span class="n">${icon('pencil')}<span>${esc(it.n)}</span></span>` : ''}
      ${lost ? '<span class="lostm">Kitabın mətni dəyişib: bu yer artıq tapılmır.</span>' : ''}</button>
    ${lost ? `<button class="ibtn" data-act="hl-rm" data-sec="${s.id}" data-hid="${it.id}" aria-label="İşarəni sil">${icon('trash')}</button>`
      : `<button class="ibtn" data-act="hl-edit" data-sec="${s.id}" data-hid="${it.id}" aria-label="İşarəni dəyiş: rəng, qeyd, sil">${icon('pencil')}</button>`}</div>`;
}
function hlCopyText(cid) {
  let out = '', cur = null;
  hlAll(cid).forEach(({ c, s, it }) => {
    if (c !== cur) { cur = c; out += (out ? '\n' : '') + chLabel(c) + '\n'; }
    out += `  • [${HL_NAME[it.k]}] “${it.t}” — ${secLabel(s)}${it.n && it.n.trim() ? '\n    Qeyd: ' + it.n.trim().replace(/\n/g, ' ') : ''}\n`;
  });
  return out.trim();
}
function vHighlights(v) {
  const cid = chById[S.params.ch] ? S.params.ch : null, k = HL_NAME[S.params.k] ? S.params.k : '', c = cid && chById[cid];
  setHeader({ back: true, kicker: c ? (c.num ? `Fəsil ${pad2(c.num)}` : c.title) + ' · işarələr' : 'Kitab', name: 'İşarələrim', right: [{ act: 'hl-copy', icon: 'copy', label: 'İşarələri kopyala' }] });
  const all = hlAll(cid), list = k ? all.filter(x => x.it.k === k) : all;
  const n = kk => all.filter(x => x.it.k === kk).length;
  const chips = `<div class="row hl-f"><button class="chip${k ? '' : ' acc'}" data-act="hl-f" data-k="">Hamısı · ${all.length}</button>${HL_K.map(([kk, l]) => `<button class="chip hl-${kk}${k === kk ? ' acc' : ''}" data-act="hl-f" data-k="${kk}"><i class="hl-dot"></i>${l} · ${n(kk)}</button>`).join('')}${c ? `<button class="chip" data-act="hl-f" data-ch="" aria-label="Bütün fəsillər">${esc(c.num ? 'Fəsil ' + c.num : c.title)}${icon('x')}</button>` : ''}</div>`;
  const groups = []; list.forEach(x => { const gr = groups[groups.length - 1]; if (gr && gr.c === x.c) gr.items.push(x); else groups.push({ c: x.c, items: [x] }); });
  v.innerHTML = `<header class="ch-hero"><div class="kicker"><b>İşarələrim</b></div><h1 class="h1">Seçdiyin sözlər və cümlələr</h1>
      <p class="muted" style="margin:8px 0 0;font-size:14.5px">Kitabda söz və ya cümləni seç, aşağıda çıxan rənglərdən birini bas. İşarəyə toxunanda rəngi dəyişə, qeyd yaza və ya silə bilərsən. Buradan işarəyə bassan, kitabda həmin yer açılacaq.</p></header>
    ${all.length ? chips : ''}
    ${groups.length ? groups.map(gr => `<section class="block"><div class="block-h"><h2>${esc(chLabel(gr.c))}</h2><span class="muted" style="font-size:13px">${gr.items.length}</span></div><div class="hl-list">${gr.items.map(hlItemHTML).join('')}</div></section>`).join('')
      : `<div class="empty" style="margin-top:18px">${all.length ? 'Bu rəngdə işarə yoxdur.' : 'Hələ işarə yoxdur. Kitabda istənilən sözü, termini və ya cümləni barmaqla (kompüterdə siçanla) seç — aşağıda dörd rəng çıxacaq: Vacib, Termin, Misal, Sual.'}</div>`}`;
}
/* ---------- chapter summary (konspekt) ---------- */
function konspektText(c) {
  let out = `${chLabel(c)} — konspekt\n\n`;
  c.sections.filter(s => s.x).forEach(s => { out += `${secLabel(s)}\n${s.x.keys.map(k => '  • ' + htmlToText(k)).join('\n')}\n\n`; });
  const pit = c.sections.find(s => s.kind === 'pitfalls');
  if (pit) out += 'Tez-tez edilən səhvlər\n' + htmlToText(pit.html) + '\n\n';
  const terms = GLOSS.filter(g => g.ch.includes(c.num));
  if (terms.length) out += 'Terminlər\n' + terms.map(g => `  • ${g.en} — ${g.az}: ${g.def}`).join('\n') + '\n';
  return out.trim();
}
function vKonspekt(v) {
  const c = chById[S.params.ch] || MAIN[0];
  setHeader({ back: true, kicker: `Konspekt · Fəsil ${pad2(c.num)}`, name: c.title, right: [{ act: 'kon-copy', icon: 'copy', label: 'Konspekti kopyala' }] });
  const L = P().learned;
  const secs = c.sections.filter(s => s.x);
  const pit = c.sections.find(s => s.kind === 'pitfalls');
  const terms = GLOSS.filter(g => g.ch.includes(c.num));
  v.innerHTML = `<header class="ch-hero"><div class="kicker"><b>Fəsil ${pad2(c.num)}</b> · konspekt</div><h1 class="h1">${esc(c.title)}</h1>
      <p class="muted" style="margin:8px 0 0;font-size:14.5px">Hər bölmədən 3 əsas fikir. Bölməyə bassan, oxu ekranında açılacaq.</p>
      <div class="row" style="margin-top:12px"><button class="btn sm" data-act="kon-copy">${icon('copy')}Kopyala</button><button class="btn sm" data-act="sum" data-ch="${c.id}">${icon('print')}Xülasə vərəqi</button><button class="btn sm ai-only" data-act="kon-quiz" data-ch="${c.id}">${icon('help')}Konspekt üzrə məni yoxla</button></div></header>
    <div class="kon">${secs.map(s => `<div class="ksec${L[s.id] ? ' ok' : ''}"><button class="ksec-h" data-act="goto-sec" data-sec="${s.id}"><span class="n">${esc(s.num)}</span><b>${esc(s.title)}</b>${L[s.id] ? `<span class="ok">${icon('check')}</span>` : ''}</button>
      <ol>${s.x.keys.map(k => `<li>${k}</li>`).join('')}</ol></div>`).join('')}</div>
    ${pit ? `<section class="block"><div class="block-h"><h2>Tez-tez edilən səhvlər</h2></div><div class="card kon-pit prose">${pit.html}</div></section>` : ''}
    ${terms.length ? `<section class="block"><div class="block-h"><h2>Fəslin terminləri</h2><span class="muted" style="font-size:13px">${terms.length}</span></div><div class="row">${terms.map(g => `<button class="chip" data-act="gt" data-g="${g.id}">${esc(g.en)}</button>`).join('')}</div></section>` : ''}
    ${hlAll(c.id).length ? `<section class="block"><div class="block-h"><h2>Sənin işarələrin</h2><span class="muted" style="font-size:13px">${hlAll(c.id).length}</span></div><div class="hl-list">${hlAll(c.id).map(hlItemHTML).join('')}</div></section>` : ''}
    <div class="qz-act" style="margin-top:22px"><button class="btn primary" data-act="quiz" data-ch="${c.num}">${icon('target')}Fəsil testi</button><button class="btn ghost" data-act="open-ch" data-ch="${c.id}">${icon('book')}Fəslə qayıt</button></div>`;
}
/* ---------- summary sheet: one chapter on one printed A4 page ---------- */
// the offline app on GitHub Pages: the claude.ai frame may ignore print(), so its fallback links there
const SITE = 'https://ilkinrzyv.github.io/qa-kitabi/';
const dgCache = {};
function chDiagram(c) { // the chapter's first diagram, as rendered in the reader
  if (dgCache[c.id] === undefined) {
    const s = c.sections.find(x => /<figure class="diagram/.test(x.html || ''));
    dgCache[c.id] = s ? s.html.match(/<figure class="diagram[\s\S]*?<\/figure>/)[0] : '';
  }
  return dgCache[c.id];
}
const unP = h => String(h || '').replace(/<\/?p>/g, ' ').trim();
// a long chapter's sheet keeps one sentence per idea, so it still fits one page at a readable size
const sumFirst = h => { const m = /^[\s\S]*?[.!?…](?=\s+[A-ZƏÇŞĞÖÜİ“<`])/.exec(h); return m && (m[0].match(/<code/g) || []).length === (m[0].match(/<\/code/g) || []).length ? m[0] : h; };
const sumFirstLis = (html, n) => { const d = document.createElement('div'); d.innerHTML = html; [...d.querySelectorAll('li')].slice(n).forEach(x => x.remove()); return d.innerHTML; }; // a long chapter's sheet keeps to one page
function sumHTML(c, hl) {
  const L = P().learned, st = chStats(c);
  const secs = c.sections.filter(s => s.x), brief = secs.length > 12;
  const pit = c.sections.find(s => s.kind === 'pitfalls');
  const self = c.sections.find(s => s.kind === 'selfcheck');
  const terms = GLOSS.filter(g => g.ch.includes(c.num));
  const dg = chDiagram(c), pl = partLabel(partOf(c)), q = QUIZ[c.num];
  const shape = !dg ? 'dg-0' : /^<figure class="diagram narrow/.test(dg) ? 'dg-n' : 'dg-w';
  return `<article class="sum ${shape}" data-ch="${c.id}">
    <header class="sum-h"><div class="sum-hl"><div class="sum-k">QA Kitabı · Fəsil ${pad2(c.num)}${pl && pl.pn ? ' · ' + esc(pl.full) : ''}</div><${hl} class="sum-t">${esc(c.title)}</${hl}></div>
      <div class="sum-meta"><span class="chip">${secs.length} əsas fikir</span>${terms.length ? `<span class="chip">${terms.length} termin</span>` : ''}
        <span class="chip${st.done === st.total ? ' pass' : ''}">${icon('check')}${st.done}/${st.total} öyrənildi</span>
        ${q ? `<span class="chip${st.q ? (st.q.best / st.q.n >= .7 ? ' pass' : ' warn') : ''}">${st.q ? `Test ${st.q.best}/${st.q.n}` : `Test: ${q.length} sual`}</span>` : ''}</div></header>
    <section class="sum-ideas"><h3 class="sum-l">${icon('bulb')}Əsas fikirlər</h3><ol>${secs.map(s => `<li${L[s.id] ? ' class="ok"' : ''}><span class="n">${esc(s.num)}</span><div><b>${esc(s.title)}.</b> ${brief ? sumFirst(unP(s.x.short)) : unP(s.x.short)}</div></li>`).join('')}</ol></section>
    ${dg ? `<section class="sum-dg"><h3 class="sum-l">${icon('layers')}Sxem</h3>${dg}</section>` : ''}
    ${pit ? `<section class="sum-pit"><h3 class="sum-l">${icon('x')}Tez-tez edilən səhvlər</h3><div class="sum-pit-b">${brief ? sumFirstLis(pit.html, 6) : pit.html}</div></section>` : ''}
    ${self ? `<section class="sum-self"><h3 class="sum-l">${icon('help')}Özünü yoxla</h3><ul>${(brief ? self.items.slice(0, 5) : self.items).map(i => `<li>${unP(i.html)}</li>`).join('')}</ul></section>` : ''}
    ${terms.length ? `<section class="sum-terms"><h3 class="sum-l">${icon('abc')}Terminlər</h3><ul>${terms.map(g => `<li><button class="gt" data-act="gt" data-g="${g.id}">${esc(g.en)}</button> — ${esc(g.az)}</li>`).join('')}</ul></section>` : ''}
    <footer class="sum-f"><span>${esc(SITE.replace(/^https:\/\//, ''))}#${c.id}</span>${q ? `<span>Fəsil testi: ${q.length} sual</span>` : ''}</footer>
  </article>`;
}
function vSummary(v) {
  const all = S.params.ch === 'all';
  const c = all ? null : MAIN.find(x => x.id === S.params.ch) || MAIN[0];
  setHeader({ back: true, kicker: all ? 'Xülasə vərəqləri' : `Xülasə vərəqi · Fəsil ${pad2(c.num)}`, name: all ? `Bütün fəsillər · ${MAIN.length} səhifə` : c.title, right: [{ act: 'sum-print', icon: 'print', label: 'Çap et və ya PDF kimi saxla' }] });
  const i = all ? -1 : MAIN.indexOf(c), prev = MAIN[i - 1], next = MAIN[i + 1];
  v.innerHTML = `<div class="sum-bar"><p class="muted">${all ? `Hər fəsil bir A4 səhifəsində, cəmi ${MAIN.length} səhifə.` : 'Fəsil bir A4 səhifəsində.'} Çap pəncərəsində printer kimi «PDF kimi saxla» (Save as PDF) seçsən, PDF faylı alınar.</p>
      <div class="row"><button class="btn primary" data-act="sum-print">${icon('print')}${all ? `Hamısını çap et (${MAIN.length} səhifə)` : 'Çap et / PDF'}</button>${all ? '' : `<button class="btn ghost" data-act="konspekt" data-ch="${c.id}">${icon('list')}Konspekt</button><button class="btn ghost" data-act="open-ch" data-ch="${c.id}">${icon('book')}Fəslə qayıt</button>`}</div></div>
    <div class="sums">${(all ? MAIN : [c]).map(x => sumHTML(x, all ? 'h2' : 'h1')).join('')}</div>
    ${all ? '' : `<div class="nav2 sum-nav">${prev ? `<button data-act="sum" data-ch="${prev.id}" data-replace="1"><div class="k">← Fəsil ${prev.num} vərəqi</div><div class="n">${esc(prev.title)}</div></button>` : '<span></span>'}
      ${next ? `<button class="next" data-act="sum" data-ch="${next.id}" data-replace="1"><div class="k">Fəsil ${next.num} vərəqi →</div><div class="n">${esc(next.title)}</div></button>` : '<span></span>'}</div>`}`;
}
// print: .paper gives each sheet its A4 layout; --k shrinks a long chapter's sheet until it fits one page
const PAGE_H = 270 * 96 / 25.4; // A4 height without the 12 mm @page margins, minus 3 mm of slack, in CSS px
function fitSheet(el) {
  el.style.setProperty('--k', '1');
  let lo = 0.6, hi = 1;
  if (el.offsetHeight > PAGE_H) {
    for (let n = 0; n < 7; n++) { const k = (lo + hi) / 2; el.style.setProperty('--k', k.toFixed(3)); if (el.offsetHeight <= PAGE_H) lo = k; else hi = k; }
    el.style.setProperty('--k', lo.toFixed(3));
  } else lo = 1;
  el.dataset.k = lo.toFixed(3);
}
function paperOn() { $$('#view .sum').forEach(el => { el.classList.add('paper'); fitSheet(el); }); }
function paperOff() { $$('#view .sum.paper').forEach(el => el.classList.remove('paper')); }
window.addEventListener('beforeprint', paperOn); // also for the browser's own Print menu
window.addEventListener('afterprint', paperOff);
function printSheets() {
  let opened = false;
  const mark = () => { opened = true; };
  window.addEventListener('beforeprint', mark);
  paperOn();
  try { window.print(); } catch (e) { }
  // a sandboxed frame (the claude.ai version) can ignore print() without an error: then no beforeprint follows
  setTimeout(() => { window.removeEventListener('beforeprint', mark); if (!opened) { paperOff(); printHelp(); } }, 1200);
}
function printHelp() {
  const hash = MAIN.some(c => c.id === S.params.ch) ? S.params.ch + '-xulase' : 'xulase';
  openSheet(sheetHead('Çap', 'Çap pəncərəsi açılmadı') + `<div class="sheet-body">
    <p style="margin:0 0 12px">${PWA ? 'Brauzerin menyusundan «Çap et» (Print) seç. PDF üçün printer siyahısında «PDF kimi saxla» (Save as PDF) seç.'
      : 'claude.ai bu pəncərədən çapa icazə verməyə bilər. Vərəqi oflayn tətbiqdə aç və orada çap et və ya PDF kimi saxla.'}</p>
    ${PWA ? '' : `<a class="btn primary" href="${esc(SITE + '#' + hash)}" target="_blank" rel="noopener">${icon('ext')}Oflayn tətbiqdə aç</a>`}</div>`, 'compact');
}
/* ---------- practice store (store.json): a small shop modelled on saucedemo.com. The reader runs a test case in it and
   writes the actual result; the book compares that text with the screen as it was right after the last step ---------- */
const STORE = BOOK.store;
const REL_D = STORE.release;
const prodById = Object.fromEntries(STORE.products.map(p => [p.id, p]));
const scById = Object.fromEntries(STORE.scenarios.map(s => [s.id, s]));
const SM_PAGES = { login: '', products: 'Products', cart: 'Your Cart', info: 'Checkout: Your Information', overview: 'Checkout: Overview', complete: 'Checkout: Complete!' };
const SM_SORTS = [['az', 'Name (A to Z)'], ['za', 'Name (Z to A)'], ['lohi', 'Price (low to high)'], ['hilo', 'Price (high to low)']];
const SM_FIELDS = { user: 'Username', pass: 'Password', first: 'First Name', last: 'Last Name', zip: 'Zip/Postal Code' };
const SM_BUG = { noAdd: ['bolt', 'fleece'], noRemove: ['bikelight'] }; // problem_user's planted bugs; their labels are in store.json
// error_user's planted bugs (devtools.json): the screen alone does not tell where they are, DevTools does
const SM_ERR = { badAdd: 'onesie', price: { fleece: 4.99 } };
const SM = { id: undefined, ver: '1.0', found: {}, passed: {}, dvt: { open: false, tab: 'net', filter: 'all', sub: 'hdrs', keep: false, sel: null, seq: 0, net: [], con: [] } }; // session only
const money = n => '$' + n.toFixed(2);
const tcName = id => id.replace(/^tc/, 'TC-');
// the price the shop shows and sorts by is the one the server sends: wrong for error_user's Fleece Jacket. Bug hunt
// build 2.1 (st.hunt 1) has its own: T-Shirt (Red) costs more everywhere but on Products. The hunt builds fixed the old bugs
const smPrice = (st, p) => (st.hunt ? st.hunt === 1 && st.page !== 'products' && BH_PRICE[p.id] : st.user === 'error_user' && SM_ERR.price[p.id]) || p.price;
const smFresh = (s0, ver) => ({ page: s0.page, user: s0.user || '', cart: (s0.cart || []).slice(), sort: 'az', order: 'az', err: '', menu: false, ver: ver || '1.0', f: { user: '', pass: '', first: '', last: '', zip: '' } });
function smStart(id, ver) {
  const sc = scById[id] || null, nid = sc ? id : null, v = sc && ver === REL_D.ver ? ver : '1.0';
  // a restart keeps the open bug report: reproducing the bug again is how its frequency (3/3) is measured
  Object.assign(SM, { id: nid, ver: v, sc, dv: null, bh: null, done: 0, off: false, snap: null, fb: null, ans: '', status: '', title: '', touched: {}, st: smFresh(sc ? sc.start : { page: 'login' }, v),
    rep: SM.id === nid && SM.ver === v ? SM.rep : null });
  dvtReset();
}
// the planted bug a failed test case shows: build 1.1 has its own (the regression), the rest keep store.json's
const scBug = sc => (sc && (SM.ver === REL_D.ver && REL_D.bugs[sc.id] || sc.bug)) || null;
function smOrder(st) {
  const name = (a, b) => a.name.localeCompare(b.name, 'en');
  const pr = p => smPrice(st, p);
  const by = { az: name, za: (a, b) => name(b, a), lohi: (a, b) => pr(a) - pr(b) || name(a, b), hilo: (a, b) => pr(b) - pr(a) || name(a, b) };
  return STORE.products.slice().sort(by[st.order]);
}
const smSig = st => [st.page, st.user, st.cart.join(), st.order].join('|');
function smEvent(e) {
  const before = smSig(SM.st), b0 = { page: SM.st.page, cart: SM.st.cart.slice() }, f0 = Object.assign({}, SM.found);
  smApply(SM.st, e, SM.found);
  dvtEvent(e, b0, k => (SM.found[k] || 0) > (f0[k] || 0)); // DevTools: what the shop sent for it
  smStep(e, before);
}
// the shop itself: one event changes one state (the practice store's, or the code tracer's browser); planted bugs that
// fire are noted in `found`. Build 1.1 (store.json "release") fixes add and sort, not Last Name, and breaks Remove on
// Your Cart for every user — the regression the release test has to catch. A bug hunt build (st.hunt) goes through
// bhApply, which plants its own bugs and leaves the rest to smBase with problem_user's and error_user's bugs fixed
function smApply(st, e, found) { if (st.hunt) bhApply(st, e, found); else smBase(st, e, found); }
function smBase(st, e, found) {
  const prob = st.user === 'problem_user' && !st.hunt, errU = st.user === 'error_user' && !st.hunt, v11 = st.ver === REL_D.ver;
  switch (e.ev) {
    case 'login': {
      const u = st.f.user.trim(), p = st.f.pass; Object.assign(e, { user: u, pass: p });
      st.err = !u ? 'Epic sadface: Username is required' : !p ? 'Epic sadface: Password is required'
        : !STORE.users.includes(u) || p !== STORE.password ? 'Epic sadface: Username and password do not match any user in this service'
        : u === 'locked_out_user' ? 'Epic sadface: Sorry, this user has been locked out.' : '';
      if (!st.err) Object.assign(st, { user: u, page: 'products' });
      break;
    }
    case 'add': if (prob && !v11 && SM_BUG.noAdd.includes(e.item)) found.add = (found.add || 0) + 1;
      else if (errU && e.item === SM_ERR.badAdd) found.e400 = (found.e400 || 0) + 1; else if (!st.cart.includes(e.item)) st.cart.push(e.item); break;
    case 'remove': if (prob && e.where === 'products' && SM_BUG.noRemove.includes(e.item)) found.remove = (found.remove || 0) + 1;
      else if (v11 && e.where === 'cart') found.rmcart = (found.rmcart || 0) + 1; else st.cart = st.cart.filter(x => x !== e.item); break;
    case 'sort': st.sort = e.v; if (!prob || v11) st.order = e.v; else if (e.v !== 'az') found.sort = (found.sort || 0) + 1; break;
    case 'cart': Object.assign(st, { page: 'cart', menu: false }); break;
    case 'shop': Object.assign(st, { page: 'products', menu: false }); break;
    case 'checkout': Object.assign(st, { page: 'info', err: '' }); Object.assign(st.f, { first: '', last: '', zip: '' }); break;
    case 'cancel': Object.assign(st, { page: st.page === 'info' ? 'cart' : 'products', err: '' }); break;
    case 'continue': {
      const f = st.f; Object.assign(e, { first: f.first, last: f.last, zip: f.zip });
      st.err = !f.first ? 'Error: First Name is required' : !f.last ? 'Error: Last Name is required' : !f.zip ? 'Error: Postal Code is required' : '';
      if (!st.err) st.page = 'overview';
      break;
    }
    case 'finish': if (errU) found.e500 = (found.e500 || 0) + 1; else Object.assign(st, { page: 'complete', cart: [] }); break;
    case 'home': st.page = 'products'; break;
    case 'logout': Object.assign(st, { page: 'login', user: '', err: '', menu: false }); Object.assign(st.f, { user: '', pass: '' }); break;
    case 'reset': Object.assign(st, { cart: [], sort: 'az', order: 'az', menu: false }); break;
    case 'menu': st.menu = !st.menu; break;
    case 'err-x': st.err = ''; break;
  }
}
// steps tick in order: a typing step checks the field, an action step needs this event; an action that is not the next
// step and changes the page, the cart or the order spoils the run (the screen would no longer be the test case's)
function smStep(e, before) {
  const sc = SM.sc;
  if (!sc || SM.snap || SM.off) return;
  let used = false;
  for (let s = sc.steps[SM.done]; s; s = sc.steps[SM.done]) {
    const on = s.on;
    if (on.ev === 'type' ? (on.v !== undefined ? SM.st.f[on.f] === on.v : SM.touched[on.f]) : !used && Object.keys(on).every(k => on[k] === e[k])) { used = used || on.ev !== 'type'; SM.done++; }
    else break;
  }
  if (!used && !['type', 'menu', 'err-x'].includes(e.ev)) {
    if (smSig(SM.st) !== before) SM.off = true;
    else if (e.ev === 'login' || e.ev === 'continue') toast('Addım sayılmadı: sahələrdəki dəyərləri test data ilə tutuşdur.');
  }
  if (SM.done === sc.steps.length) SM.snap = smSnap();
}
// typing into a field (the store, a Playwright fill); problem_user's planted bug: Last Name's letters land in First Name
function smFill(st, f, v, found) {
  if (f === 'last' && st.user === 'problem_user' && !st.hunt && v) { st.f.first = v.slice(-1); st.f.last = ''; found.last = (found.last || 0) + 1; }
  else st.f[f] = v;
}
function smType(t) {
  const st = SM.st, f = t.dataset.smF;
  SM.touched[f] = true;
  smFill(st, f, t.value, SM.found);
  if (st.f[f] !== t.value) { t.value = st.f[f]; const fi = $('#sm-dev [data-sm-f="first"]'); if (fi) fi.value = st.f.first; }
  smEvent({ ev: 'type', f, v: st.f[f] });
  smRedraw(true);
}
// what the screen shows for one item of the expected result
function smVal(k) {
  const st = SM.st, [a, b] = k.split(':');
  if (a === 'title') return SM_PAGES[st.page];
  if (a === 'badge') return st.page === 'login' ? 0 : st.cart.length;
  if (a === 'error') return st.err;
  if (a === 'header') return st.page === 'complete' ? 'Thank you for your order!' : '';
  if (a === 'first') return st.page === 'products' ? smOrder(st)[0].name : '';
  if (a === 'btn') return st.cart.includes(b) ? 'Remove' : 'Add to cart';
  if (a === 'item') return st.page === 'cart' && st.cart.includes(b);
  return st.f[b];
}
function smSnap() { const o = {}; Object.keys(SM.sc.expect).concat(SM.sc.see || []).forEach(k => { o[k] = smVal(k); }); return o; }
function smLabel(k) {
  const [a, b] = k.split(':'), p = prodById[b];
  return { title: 'Səhifə başlığı', badge: 'Səbət nişanı', error: 'Xəta mesajı', header: 'Mesaj', first: 'Siyahıda birinci məhsul',
    btn: p && `${p.name} düyməsi`, item: p && `Səbət siyahısında ${p.name}`, field: `${SM_FIELDS[b]} sahəsi` }[a];
}
function smShow(k, v) {
  const a = k.split(':')[0];
  if (a === 'badge') return v ? String(v) : 'görünmür';
  if (a === 'item') return v ? 'var' : 'yoxdur';
  if (a === 'first') return v ? `${v} (${money(STORE.products.find(p => p.name === v).price)})` : '—';
  return v ? `«${v}»` : a === 'field' ? 'boş' : 'yoxdur';
}
const smList = o => Object.keys(o).map(k => `${smLabel(k)}: ${smShow(k, o[k])}`).join('; ');
// comparing the written actual result with the screen: folded text, quotes ignored; a short value must stand alone
const fz = s => fold(s).replace(/[«»“”"'’„`]/g, '').replace(/\s+/g, ' ').trim();
const SM_NO = /(yox|gorunmur|itdi|itir|silin|cixdi|qalmadi|qalmir|bos)/;
function smHas(T, v) {
  const x = fz(v).replace(/[.!]+$/, '');
  return x.length < 3 ? new RegExp(`(^|[^a-z0-9])${x.replace(/[^a-z0-9]/g, '\\$&')}([^a-z0-9]|$)`).test(T) : T.includes(x);
}
function smNear(T, v) { const w = fz(v).split(/[^a-z0-9]+/).filter(x => x.length > 2); return w.length > 2 && w.filter(x => T.includes(x)).length / w.length >= 0.6; }
function smJudge(T, k, v, exp) {
  const [a, b] = k.split(':'), r = { k, v, ok: false, note: '' };
  if (a === 'badge') {
    const zero = /(nisan|badge|ikon)[^.;\n]{0,25}\b0\b/.test(T);
    if (v) r.ok = smHas(T, String(v)) && !zero;
    else r.ok = !zero && (/(nisan|badge|ikon)[^.;\n]{0,40}(yox|gorunmur|it(di|ir)|silin|bos|qalm)/.test(T) || /(yox|gorunmur)[^.;\n]{0,30}(nisan|badge)/.test(T));
    if (zero) r.note = 'Ekranda “0” yox idi: nişan ümumiyyətlə görünmürdü. “Səbət nişanı görünmür” yaz.';
    else if (!r.ok && exp && exp !== v && smHas(T, String(exp))) r.note = `${exp} gözlənilən idi — ekranda nişan görünmürdü.`;
    return r;
  }
  if (a === 'item') { const n = smHas(T, prodById[b].name); r.ok = v ? n : n && SM_NO.test(T); return r; }
  if (a === 'field') { const l = T.includes(fz(SM_FIELDS[b])); r.ok = l && (v ? smHas(T, v) : SM_NO.test(T)); return r; }
  if (!v) { r.ok = /(xeta|error)[^.;\n]{0,30}(yox|cixmir|gorunmur)/.test(T); return r; }
  r.ok = smHas(T, v) || (smNear(T, v) && 'near');
  if (!r.ok && typeof exp === 'string' && exp && exp !== v && smHas(T, exp)) r.note = `«${exp}» gözlənilən idi — ekranda ${smShow(k, v)} idi.`;
  return r;
}
// "what happens" needs the object and a behaviour on screen (folded verbs: düşür, dəyişmir, görünür, qalır, açılır, basanda…)
const SM_ACT = /(dus|deyis|gorun|qal|cix|acil|yox|silin|elave|kec|olur|olmur|getmir|gedir|yazil|itir|azal|artir|basanda|secilende)/;
function smBugParts(t, bug) {
  const T = fz(t), has = arr => arr.some(x => T.includes(fz(x)));
  return [['Harada', has(bug.where)], ['Nə baş verir', has(bug.what) && SM_ACT.test(T)], ['Hansı şərtdə', has(bug.when)]];
}
function smCheck() {
  const sc = SM.sc;
  if (!SM.snap) { toast('Əvvəlcə addımları mağazada icra et.'); return; }
  if (!SM.ans.trim()) { toast('Faktiki nəticəni yaz.'); return; }
  if (!SM.status) { toast('Status seç: Passed və ya Failed.'); return; }
  const T = fz(SM.ans), sb = scBug(sc);
  const rows = Object.keys(SM.snap).map(k => smJudge(T, k, SM.snap[k], sc.expect[k]));
  const truth = Object.keys(sc.expect).every(k => SM.snap[k] === sc.expect[k]) ? 'Passed' : 'Failed';
  const bug = truth === 'Failed' && SM.status === 'Failed' && sb ? { parts: smBugParts(SM.title, sb), sw: swFind(SM.title, false), empty: !SM.title.trim() } : null;
  const good = rows.every(r => r.ok === true) && SM.status === truth && (!bug || (!bug.empty && bug.parts.every(p => p[1])));
  SM.fb = { rows, truth, sw: swFind(SM.ans, false), bug, good };
  if (SM.ver === REL_D.ver) REL.runs[sc.id] = { st: SM.status, truth, good }; // the release panel reads the run from here
  else if (good) SM.passed[sc.id] = 1;
  const el = $('#sm-fb'); if (el) el.innerHTML = smFbHTML();
  if (SM.rep) brRedraw();
}
const smMark = ok => ok === true ? `<span class="sm-ok">${icon('check')}</span>` : ok === 'near' ? '<span class="sm-near">≈</span>' : `<span class="sm-no">${icon('x')}</span>`;
function smFbHTML() {
  const f = SM.fb, sc = SM.sc, sb = scBug(sc); if (!f) return '';
  const rows = f.rows.map(r => `<li>${smMark(r.ok)}<div><b>${esc(smLabel(r.k))}</b> — ekranda: ${esc(smShow(r.k, r.v))} · ${r.ok === true ? 'yazmısan' : r.ok === 'near' ? 'mətn tam dəqiq deyil, ekrandakı kimi köçür' : 'faktiki nəticədə yoxdur'}${r.note ? `<div class="sm-note">${esc(r.note)}</div>` : ''}</div></li>`).join('');
  const diff = Object.keys(sc.expect).filter(k => SM.snap[k] !== sc.expect[k]).map(k => `${smLabel(k)}: gözlənilən ${smShow(k, sc.expect[k])}, ekranda ${smShow(k, SM.snap[k])}`);
  const stOk = SM.status === f.truth, b = f.bug;
  return `<div class="sm-fb-h">Faktiki nəticə ekranla tutuşduruldu</div><ul class="sm-rows">${rows}</ul>
    ${f.sw.length ? `<div class="swc">${swList(f.sw)}</div>` : ''}
    <div class="sm-st ${stOk ? 'ok' : 'no'}">${smMark(stOk)}<div><b>Status: ${f.truth}</b> — ${f.truth === 'Passed' ? 'faktiki nəticə gözlənilənlə üst-üstə düşür.' : `faktiki nəticə gözləniləndən fərqlidir. ${esc(diff.join('; '))}.`}${stOk ? '' : ` Sən ${SM.status} seçmisən.`}</div></div>
    ${b ? `<div class="sm-bug"><div class="sm-fb-h">Bug başlığı: [harada] + [nə baş verir] + [hansı şərtdə]</div>
      ${b.empty ? '<p class="muted">Başlıq yazılmayıb.</p>' : `<ul class="sm-rows">${b.parts.map(([n, ok]) => `<li>${smMark(ok)}<div><b>${n}</b>${ok ? '' : ' — başlıqda yoxdur'}</div></li>`).join('')}</ul>`}
      ${b.sw.length ? `<div class="swc">${swList(b.sw)}</div>` : ''}
      ${SM.rep ? '' : `<div class="row" style="margin-top:10px"><button class="btn" data-act="br-open" data-b="${sb.r}">${icon('bug')}Tam bug report yaz</button></div>`}</div>` : ''}
    ${f.good ? `<div class="sm-good">${icon('check')}Əla — faktiki nəticə ekranla, status gözlənilənlə uyğundur.</div>` : ''}
    <details class="cmp-why sm-model"><summary>${icon('eye')}Ekranda nə vardı? (nümunə cavab)</summary><p>${esc(smList(SM.snap))}.</p>
      ${sb && f.truth === 'Failed' ? `<p><b>Bug başlığı:</b> ${esc(sb.model)}</p>` : ''}</details>`;
}
// bug hunt builds: st.gone = removed on screen only (build 2.3, until the next page reads the cart again), st.note = the
// Products page's own warning (build 2.2's cart limit); the title and the tax have planted bugs of their own (bhApply)
function smDevHTML(st = SM.st) {
  const vis = st.gone && st.gone.length ? st.cart.filter(id => !st.gone.includes(id)) : st.cart, n = vis.length, pg = st.page;
  const btn = (e, label, cls, extra) => `<button class="sm-btn${cls ? ' ' + cls : ''}" data-act="sm" data-e="${e}"${extra || ''}>${label}</button>`;
  const err = st.err ? `<div class="sm-err" role="alert"><span>${esc(st.err)}</span><button data-act="sm" data-e="err-x" aria-label="Bağla">✕</button></div>` : '';
  const inp = (f, type) => `<input class="sm-in${st.err ? ' bad' : ''}" data-sm-f="${f}" type="${type || 'text'}" placeholder="${SM_FIELDS[f]}" value="${esc(st.f[f])}" autocomplete="off" autocapitalize="off" spellcheck="false">`;
  const line = (p, b) => `<div class="sm-item">${pg === 'products' ? '' : '<span class="sm-qty">1</span>'}<div><div class="sm-name">${esc(p.name)}</div><div class="sm-price">${money(smPrice(st, p))}</div></div>${b || ''}</div>`;
  const items = vis.map(id => prodById[id]);
  const total = items.reduce((a, p) => a + smPrice(st, p), 0), tax = Math.round((st.hunt === 2 && items.length > 1 ? smPrice(st, items[0]) : total) * 8) / 100;
  const vl = st.hunt ? BHL(st.hunt).build : st.ver === REL_D.ver ? st.ver : '', ver = vl ? ` <span class="sm-ver">${vl}</span>` : '';
  if (pg === 'login') return `<div class="sm-logo big">Mini Store${ver}</div><div class="sm-body">${inp('user')}${inp('pass', 'password')}${err}${btn('login', 'Login', 'main')}
    <div class="sm-cred"><b>Accepted usernames are:</b><br>${STORE.users.join('<br>')}<br><b>Password for all users:</b><br>${esc(STORE.password)}</div></div>`;
  const body = {
    products: () => (st.note ? `<div class="sm-err" role="alert"><span>${esc(st.note)}</span></div>` : '') + smOrder(st).map(p => line(p, st.cart.includes(p.id) ? btn('remove', 'Remove', 'rm', ` data-item="${p.id}" data-where="products"`) : btn('add', 'Add to cart', '', ` data-item="${p.id}" data-where="products"`))).join(''),
    cart: () => `<div class="sm-ch"><span>QTY</span><span>Description</span></div>${(st.user === 'error_user' && !st.hunt ? items.slice(0, 1) : items).map(p => line(p, btn('remove', 'Remove', 'rm', ` data-item="${p.id}" data-where="cart"`))).join('')}
      <div class="sm-acts">${btn('shop', 'Continue Shopping')}${btn('checkout', 'Checkout', 'main')}</div>`,
    info: () => `${inp('first')}${inp('last')}${inp('zip')}${err}<div class="sm-acts">${btn('cancel', 'Cancel')}${btn('continue', 'Continue', 'main')}</div>`,
    overview: () => `<div class="sm-ch"><span>QTY</span><span>Description</span></div>${items.map(p => line(p)).join('')}
      <div class="sm-sum">Payment Information: <b>Test card #0001</b><br>Item total: ${money(total)}<br>Tax: ${money(tax)}<br><b>Total: ${money(total + tax)}</b></div>
      <div class="sm-acts">${btn('cancel', 'Cancel')}${btn('finish', 'Finish', 'main')}</div>`,
    complete: () => `<div class="sm-done-h">Thank you for your order!</div><p class="sm-done-p">Your order has been dispatched.</p>${btn('home', 'Back Home', 'main')}`
  }[pg]();
  return `<div class="sm-bar"><button class="sm-ib" data-act="sm" data-e="menu" aria-label="Open Menu">☰</button><span class="sm-logo">Mini Store${ver}</span>
      <button class="sm-ib sm-cart" data-act="sm" data-e="cart" aria-label="Səbət">${icon('cart')}${n ? `<span class="sm-badge">${n}</span>` : ''}</button></div>
    ${st.menu ? `<div class="sm-menu"><button data-act="sm" data-e="shop">All Items</button><button data-act="sm" data-e="logout">Logout</button><button data-act="sm" data-e="reset">Reset App State</button></div>` : ''}
    <div class="sm-ph"><span class="sm-title">${st.hunt === 1 && pg === 'cart' ? 'Your Chart' : SM_PAGES[pg]}</span>${pg === 'products' ? `<select class="sm-sort" data-sm-sort aria-label="Sıralama">${SM_SORTS.map(([v, l]) => `<option value="${v}"${st.sort === v ? ' selected' : ''}>${l}</option>`).join('')}</select>` : ''}</div>
    <div class="sm-body">${body}</div>`;
}
function smCaseHTML() {
  const sc = SM.sc;
  if (!sc) {
    const ids = Object.keys(STORE.bugs), got = ids.filter(k => SM.found[k]);
    return `<div class="card sm-case"><div class="sm-id">Exploratory testing</div><h2 class="sm-t">${esc(STORE.free.title)}</h2><p class="sm-p">${esc(STORE.free.charter)}</p>
      <div class="sm-state${got.length === ids.length ? ' ok' : ''}">Tapılan bug-lar: <b>${got.length}/${ids.length}</b>${got.length ? `<ul class="sm-found">${got.map(k => `<li>${icon('check')}<div><span>${esc(STORE.bugs[k])}</span>${SM.rep && SM.rep.bid === k ? '' : `<button class="btn sm" data-act="br-open" data-b="${k}">${icon('bug')}Bug report yaz</button>`}</div></li>`).join('')}</ul>` : '<br>Bug tapanda burada görünəcək. Hər tapıntı üçün tam bug report yaz: başlıq 12.2-dəki formula ilə.'}</div>
      <div class="row" style="margin-top:10px"><button class="btn sm ghost" data-act="sm-restart">${icon('refresh')}Mağazanı sıfırla</button></div></div>`;
  }
  const n = sc.steps.length, role = SM.ver === REL_D.ver ? relRole(sc.id) : '';
  const state = SM.off ? `<div class="sm-state off">${icon('x')}Bu hərəkət növbəti addım deyildi və ekranı dəyişdi — nəticə artıq bu test case-in nəticəsi deyil. “Yenidən başla” bas.</div>`
    : SM.snap ? `<div class="sm-state ok">${icon('check')}Son addımdan sonrakı ekran qeydə alındı. İndi faktiki nəticəni yaz: ekranda nə görünür?</div>`
    : `<div class="sm-state">Addımları aşağıdakı mağazada icra et: ${SM.done}/${n}.</div>`;
  return `<div class="card sm-case"><div class="sm-id">${tcName(sc.id)}${SM.ver === REL_D.ver ? ` · Mini Store ${SM.ver}${role ? ' · ' + esc(role) : ''}` : ''}</div><h2 class="sm-t">${esc(sc.title)}</h2>
    <dl class="sm-dl"><dt>İlkin şərt</dt><dd>${esc(sc.pre)}</dd>
      ${sc.data.length ? `<dt>Test data</dt><dd><table class="sm-data">${sc.data.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table></dd>` : ''}
      <dt>Addımlar</dt><dd><ol class="sm-steps">${sc.steps.map((s, i) => `<li class="${i < SM.done ? 'done' : i === SM.done && !SM.snap ? 'cur' : ''}">${esc(s.t)}${i < SM.done ? ` ${icon('check')}` : ''}</li>`).join('')}</ol></dd>
      <dt>Gözlənilən nəticə</dt><dd>${esc(smList(sc.expect))}</dd></dl>
    ${state}<div class="row" style="margin-top:10px"><button class="btn sm ghost" data-act="sm-restart">${icon('refresh')}Yenidən başla</button></div></div>`;
}
function smResHTML() {
  return `<div class="sm-fb-h">Faktiki nəticə</div>
    <textarea class="field" data-sm-ans rows="3" placeholder="Ekranda nə görünür? Məsələn: səhifə başlığı, düymənin yazısı, səbət nişanı">${esc(SM.ans)}</textarea>
    <div class="sm-fb-h" style="margin-top:12px">Status</div>
    <div class="seg sm-seg">${['Passed', 'Failed'].map(v => `<button data-act="sm-status" data-v="${v}" aria-pressed="${SM.status === v}">${v}</button>`).join('')}</div>
    <div id="sm-bt"${SM.status === 'Failed' ? '' : ' hidden'}><div class="sm-fb-h" style="margin-top:12px">Bug report başlığı</div>
      <input class="field sm-title-in" data-sm-title placeholder="[harada] + [nə baş verir] + [hansı şərtdə]" value="${esc(SM.title)}"></div>
    <div class="row" style="margin-top:12px"><button class="btn primary" data-act="sm-check">${icon('check')}Yoxla</button></div>
    <div id="sm-fb" class="sm-fb" aria-live="polite">${smFbHTML()}</div>`;
}
function smRedraw(typing) {
  const cs = $('#sm-case'); if (cs) cs.innerHTML = smCaseHTML();
  const dv = $('#sm-dev'); if (dv && !typing) dv.innerHTML = smDevHTML();
  if (!typing) dvtRedraw();
}
function vStore(v) {
  const id = scById[S.params.sc] ? S.params.sc : null, ver = id && S.params.ver === REL_D.ver ? REL_D.ver : '1.0';
  if (SM.id !== id || SM.ver !== ver || SM.dv || SM.bh) smStart(id, ver);
  const sc = SM.sc, rel = SM.ver === REL_D.ver;
  setHeader({ back: true, kicker: rel ? `Reliz testi · ${SM.ver}` : 'Məşq mağazası', name: sc ? `${tcName(sc.id)} · ${sc.title}` : STORE.free.title });
  // build 1.1: the chips keep the version, their marks are the release runs
  const mark = x => (rel ? REL.runs[x.id] && REL.runs[x.id].good : SM.passed[x.id]) ? ' pass' : '';
  const pick = (rel ? [] : [`<button class="chip${sc ? '' : ' acc'}" data-act="sm-open" data-sc="">${icon('search')}Kəşfiyyat</button>`])
    .concat(STORE.scenarios.map(x => `<button class="chip${x === sc ? ' acc' : mark(x)}" data-act="sm-open" data-sc="${x.id}"${rel ? ` data-ver="${SM.ver}"` : ''}>${mark(x) ? icon('check') : ''}${tcName(x.id)}</button>`)).join('');
  const intro = rel ? `<div class="card rel-bar">${icon('layers')}<div><b>Mini Store ${SM.ver} — reliz testi</b><span>Test case-i yeni build-də icra et, faktiki nəticəni və statusu yaz, “Yoxla” bas — nəticə reliz panelinə düşür.</span></div>
      <button class="btn sm" data-act="rel-open">${icon('back')}Reliz paneli</button></div>`
    : '<p class="muted sm-intro">Mini Store — saucedemo.com-dakı mağazaya bənzəyən sadələşdirilmiş model (real sayt deyil). Test case-in addımlarını burada icra et, faktiki nəticəni yaz: kitab onu ekranda olanla tutuşdurur.</p>';
  v.innerHTML = `${intro}
    <div class="sm-pick">${pick}</div><div id="sm-case">${smCaseHTML()}</div><div class="sm-dev" id="sm-dev">${smDevHTML()}</div>${dvtBoxHTML()}
    ${sc ? `<div class="card sm-res">${smResHTML()}</div>` : ''}<div id="br">${brHTML()}</div>`;
}
/* full bug report (store.json "reports"): every field of 12.1 for one planted bug, checked field by field. The screenshot
   is the shop's screen at that moment, so it proves the bug only after the bug happened, on the page where it shows ---------- */
const REP = STORE.reports;
const BR_SEV = ['Blocker', 'Critical', 'Major', 'Minor', 'Trivial'], BR_PRI = ['High', 'Medium', 'Low'];
const BR_F = { title: 'Başlıq (Summary)', env: 'Mühit (Environment)', sev: 'Severity', pri: 'Priority (təklif)', pre: 'İlkin şərtlər',
  steps: 'Təkrarlama addımları', exp: 'Gözlənilən nəticə', act: 'Faktiki nəticə', freq: 'Təkrarlanma tezliyi', shot: 'Əlavələr (sübut)' };
const BR_SEEN = { add: st => st.page === 'products', remove: st => st.page === 'products' && st.cart.includes('bikelight'),
  sort: st => st.page === 'products' && st.sort !== 'az', last: st => st.page === 'info' && !st.f.last,
  rmcart: st => st.page === 'cart' && st.ver === REL_D.ver && st.cart.length > 0 };
const BR_ENV = /(chrome|firefox|safari|edge|opera|yandex|brauzer|windows|android|ios|iphone|ipad|macos|mac os|linux)/;
function brOpen(bid) {
  const sb = scBug(SM.sc), sc = !!(sb && sb.r === bid);
  SM.rep = { bid, sc, f: { title: sc ? SM.title : '', env: '', sev: '', pri: '', pre: '', steps: '', exp: '', act: '', freq: '' }, shot: null, fb: null };
}
const brSteps = t => String(t || '').split(/\n+|\s+(?=\d+[).]\s)/).map(x => x.replace(/^\s*\d+[).]\s*/, '').trim()).filter(Boolean);
const brMiss = (T, groups) => groups.filter(g => !g.k.some(k => smHas(T, k))).map(g => g.l);
function uaEnv() {
  const u = navigator.userAgent, v = re => (u.match(re) || [])[1];
  const b = v(/Edg\/(\d+)/) ? 'Edge ' + v(/Edg\/(\d+)/) : v(/OPR\/(\d+)/) ? 'Opera ' + v(/OPR\/(\d+)/) : v(/Firefox\/(\d+)/) ? 'Firefox ' + v(/Firefox\/(\d+)/)
    : v(/Chrome\/(\d+)/) ? 'Chrome ' + v(/Chrome\/(\d+)/) : v(/Version\/(\d+)[^]*Safari/) ? 'Safari ' + v(/Version\/(\d+)[^]*Safari/) : '';
  const os = /Android/.test(u) ? 'Android' : /iPhone|iPad/.test(u) ? 'iOS' : /Windows/.test(u) ? 'Windows' : /Mac OS X/.test(u) ? 'macOS' : /Linux/.test(u) ? 'Linux' : '';
  return [os, b].filter(Boolean).join(', ') || 'ƏS və brauzer';
}
function brShot() {
  const r = SM.rep, st = JSON.parse(JSON.stringify(SM.st)), u = REP[r.bid].user; // u: the only user the bug happens to ('' = anyone)
  const d = new Date();
  r.shot = { st, ok: !!SM.found[r.bid] && (!u || st.user === u) && BR_SEEN[r.bid](st), at: [d.getHours(), d.getMinutes(), d.getSeconds()].map(pad2).join(':') };
}
function brCheck() {
  const r = SM.rep, R = REP[r.bid], f = r.f, rows = [];
  const row = (k, ok, note) => rows.push({ k, ok: !!ok, note: note || '' });
  const T = k => fz(f[k]);
  // title: the formula of 12.2, facts without emotion (12.7)
  const parts = smBugParts(f.title, R).filter(p => !p[1]).map(p => p[0].toLowerCase());
  const emo = /!{2,}/.test(f.title) || /(tecili|dehset|berbad|rezil|biabir)/.test(T('title'));
  row('title', f.title.trim() && !parts.length && !emo, !f.title.trim() ? 'Başlıq yazılmayıb.' : emo ? 'Emosiya yox, fakt yaz: “!!!”, “təcili” kimi sözləri çıxar (12.7).'
    : parts.length ? `Formulda çatışmır: ${parts.join(', ')}. Formul: [harada] + [nə baş verir] + [hansı şərtdə].` : '');
  const envOk = BR_ENV.test(T('env'));
  row('env', envOk, !envOk ? `Brauzeri və əməliyyat sistemini yaz. Sənin mühitin: ${uaEnv()}.` : !/\d/.test(f.env) ? 'Versiyanı da yaz: Chrome-da chrome://version, Firefox-da about:support.' : '');
  row('sev', R.sev.includes(f.sev), f.sev ? R.sevWhy : 'Severity seç.');
  row('pri', R.pri.includes(f.pri), f.pri ? R.priWhy : 'Priority seç: tester təklif verir, qərarı adətən Product Owner verir.');
  const preMiss = brMiss(T('pre'), R.pre);
  row('pre', !preMiss.length, preMiss.length ? `İlkin şərtlərdə yoxdur: ${preMiss.join(', ')}.` : '');
  const steps = brSteps(f.steps), needMiss = brMiss(T('pre') + ' ' + T('steps'), R.need), vague = /(nese|bir sey|ve s\.|ve sair|filan)/.test(T('steps'));
  row('steps', steps.length && !needMiss.length && !vague, !steps.length ? 'Addımları yaz: hər sətirdə bir hərəkət.' : needMiss.length ? `Addımlarda yoxdur: ${needMiss.join(', ')}.`
    : vague ? '“nəsə”, “və s.” yox — konkret hərəkət yaz.' : steps.length > R.model.steps.length + 3 ? 'Defekti təkrarlamaq üçün lazım olmayan addımları çıxar (12.7).' : '');
  const act = r.sc ? SM.ans : f.act, expMiss = brMiss(T('exp'), R.exp), same = T('exp') && T('exp') === fz(act);
  row('exp', T('exp') && !expMiss.length && !same, !T('exp') ? 'Gözlənilən nəticəni yaz: tələbə görə nə olmalı idi.' : same ? 'Gözlənilən və faktiki nəticə eynidir — onda baq yoxdur.'
    : expMiss.length ? `Gözlənilən nəticədə yoxdur: ${expMiss.join(', ')}.` : '');
  let sw = swFind(f.title, false);
  if (r.sc) {
    const ok = !!(SM.fb && SM.fb.rows.every(x => x.ok === true));
    row('act', ok, !SM.fb ? 'Faktiki nəticəni yuxarıda yaz və “Yoxla” bas.' : ok ? 'Yuxarıda ekranla tutuşdurulub.' : 'Yuxarıdakı faktiki nəticə ekranla tam uyğun deyil — orada düzəlt və yenidən yoxla.');
  } else {
    const actMiss = brMiss(T('act'), R.act), s2 = swFind(f.act, false);
    sw = sw.concat(s2);
    row('act', T('act') && !actMiss.length && !s2.length, !T('act') ? 'Faktiki nəticəni yaz: ekranda əslində nə görünür?' : actMiss.length ? `Faktiki nəticədə yoxdur: ${actMiss.join(', ')}.`
      : s2.length ? 'Rəy və ya çıxarış sözü var — ekranda görünəni yaz.' : '');
  }
  const m = f.freq.match(/(\d+)\s*\/\s*(\d+)/), n = SM.found[r.bid] || 0;
  const freqOk = m && +m[2] > 0 && +m[1] <= +m[2] && +m[1] <= n;
  row('freq', freqOk, !m ? 'Tezliyi “3/3” kimi yaz: neçə cəhddən neçəsində təkrarlandı.' : +m[1] > +m[2] ? 'Birinci ədəd cəhdlərin sayından çox ola bilməz.'
    : +m[1] > n ? `Baq bu sessiyada ${n} dəfə baş verdi, sən ${m[1]} yazmısan. Neçə dəfə təkrarlamısansa, onu yaz.` : n === 1 ? 'Bir dəfə azdır: 2–3 dəfə təkrarla ki, baqın sabit olduğu görünsün.' : '');
  row('shot', r.shot && r.shot.ok, !r.shot ? 'Baq ekranda görünəndə “Ekran şəkli” bas.' : r.shot.ok ? '' : 'Ekran şəkli baqı göstərmir: baq baş verəndən sonra, onun göründüyü səhifədə çək.');
  r.fb = { rows, sw };
}
function brMd() {
  const r = SM.rep, f = r.f, cell = s => String(s || '—').replace(/\|/g, '\\|').replace(/\s*\n+\s*/g, ' ');
  const rows = [['Başlıq', f.title], ['Mühit', f.env], ['Severity', f.sev], ['Priority', f.pri && f.pri + ' (təklif)'], ['İlkin şərtlər', f.pre],
    ['Addımlar', brSteps(f.steps).map((s, i) => `${i + 1}) ${s}`).join(' ')], ['Gözlənilən nəticə', f.exp], ['Faktiki nəticə', r.sc ? SM.ans : f.act],
    ['Təkrarlanma', f.freq], ['Əlavələr', r.shot ? 'Ekran şəkli' : '']];
  return '| Sahə | Dəyər |\n| --- | --- |\n' + rows.map(([a, b]) => `| ${a} | ${cell(b)} |`).join('\n');
}
function brFbHTML() {
  const r = SM.rep, b = r && r.fb; if (!b) return '';
  const m = REP[r.bid].model, n = b.rows.filter(x => x.ok).length;
  const model = [['Başlıq', m.title], ['Mühit', `${uaEnv()}; Mini Store (kitabdakı model)`], ['Severity', m.sev], ['Priority', m.pri + ' (təklif)'], ['İlkin şərtlər', m.pre],
    ['Addımlar', m.steps.map((s, i) => `${i + 1}) ${s}`).join(' ')], ['Gözlənilən nəticə', m.exp], ['Faktiki nəticə', m.act], ['Təkrarlanma', m.freq], ['Əlavələr', 'Baq görünən ekranın şəkli']];
  return `<div class="sm-fb-h">Hesabat yoxlandı: ${n}/${b.rows.length} sahə qaydasındadır</div>
    <ul class="sm-rows">${b.rows.map(x => `<li>${smMark(x.ok)}<div><b>${BR_F[x.k]}</b>${x.note ? `<div class="sm-note${x.ok ? ' i' : ''}">${esc(x.note)}</div>` : ''}</div></li>`).join('')}</ul>
    ${b.sw.length ? `<div class="swc">${swList(b.sw)}</div>` : ''}
    ${n === b.rows.length ? `<div class="sm-good">${icon('check')}Əla — proqramçı bu report ilə defekti səndən heç nə soruşmadan təkrarlaya bilər.</div>` : ''}
    <details class="cmp-why sm-model br-model"><summary>${icon('eye')}Nümunə hesabat</summary><div class="tbl"><table><tbody>${model.map(([a, v]) => `<tr><td>${a}</td><td>${esc(v)}</td></tr>`).join('')}</tbody></table></div></details>`;
}
function brHTML() {
  const r = SM.rep; if (!r) return '';
  const f = r.f;
  const fld = (k, ctl) => `<label class="br-f"><span class="br-l">${BR_F[k]}</span>${ctl}</label>`;
  const inp = (k, ph) => fld(k, `<input class="field br-in" data-br-f="${k}" value="${esc(f[k])}" placeholder="${esc(ph)}" autocomplete="off" spellcheck="false">`);
  const ta = (k, ph, n) => fld(k, `<textarea class="field br-ta" data-br-f="${k}" rows="${n}" placeholder="${esc(ph)}">${esc(f[k])}</textarea>`);
  const sel = (k, opts) => fld(k, `<select class="field br-sel" data-br-f="${k}"><option value="">— seç —</option>${opts.map(o => `<option${f[k] === o ? ' selected' : ''}>${o}</option>`).join('')}</select>`);
  const act = r.sc ? `<div class="br-f"><span class="br-l">${BR_F.act}</span><div class="br-ro">${SM.ans.trim() ? esc(SM.ans) : '<span class="muted">Yuxarıdakı “Faktiki nəticə” sahəsində yaz.</span>'}</div></div>`
    : ta('act', 'Ekranda əslində nə görünür', 2);
  const shot = r.shot ? `<div class="br-shot${r.shot.ok ? '' : ' bad'}"><div class="br-shot-img" inert aria-hidden="true"><div class="sm-dev">${smDevHTML(r.shot.st)}</div></div>
    <div class="br-shot-m">${icon('camera')}Ekran şəkli · ${esc(r.shot.at)}</div></div>` : '';
  return `<div class="card br"><div class="br-h">${icon('bug')}<div><div class="sm-id">Bug report${r.sc ? ' · ' + tcName(SM.sc.id) : ' · kəşfiyyat'}</div>
      <p class="sm-p">Proqramçı defekti səndən heç nə soruşmadan təkrarlaya bilməlidir (12.1). Hər sahəni doldur, sonra yoxla.</p></div></div>
    ${inp('title', '[harada] + [nə baş verir] + [hansı şərtdə]')}${inp('env', 'Məsələn: Windows 11, Chrome 141, Mini Store')}
    <div class="br-two">${sel('sev', BR_SEV)}${sel('pri', BR_PRI)}</div>
    ${ta('pre', 'Hansı istifadəçi ilə, hansı səhifədə, səbətdə nə var', 2)}${ta('steps', '1) …\n2) …\nHər sətirdə bir hərəkət', 4)}
    ${ta('exp', 'Tələbə görə nə olmalı idi', 2)}${act}${inp('freq', 'Neçə cəhddən neçəsində: məsələn, 3/3')}
    <div class="br-f"><span class="br-l">${BR_F.shot}</span><div class="row"><button class="btn sm" data-act="br-shot">${icon('camera')}Ekran şəkli</button><span class="muted br-hint">Mağaza ekranını olduğu kimi çəkir</span></div>${shot}</div>
    <div class="row br-acts"><button class="btn primary" data-act="br-check">${icon('check')}Hesabatı yoxla</button><button class="btn" data-act="br-copy">${icon('copy')}Markdown kimi kopyala</button><button class="btn ghost" data-act="br-close">Bağla</button></div>
    <div id="br-fb" class="sm-fb" aria-live="polite">${brFbHTML()}</div></div>`;
}
function brRedraw() { const el = $('#br'); if (el) el.innerHTML = brHTML(); }
const simHTML = s => s.sim ? `<div class="sm-link"><div class="srt-k">${icon('play')}Məşq mağazası</div><p class="srt-hint">Bu test case-ləri mağaza modelində icra et və faktiki nəticəni yaz — kitab onu ekranda olanla tutuşdurur.</p>
  <div class="sm-links">${s.sim.map(id => id === 'free' ? `<button class="btn sm" data-act="sm-open" data-sc="">${icon('search')}${esc(STORE.free.title)}</button>`
    : `<button class="btn sm" data-act="sm-open" data-sc="${id}"><b>${tcName(id)}</b> ${esc(scById[id].title)}</button>`).join('')}</div></div>` : '';
/* ---------- release test (store.json "release"): build 1.1 of the practice store arrives with three fixes. Smoke, retest,
   regression and the recommendation, in the order of 6.3; every test case runs in the store on build 1.1 and its
   checked run (status, truth) lands in REL.runs ---------- */
const relFresh = () => ({ map: {}, mapChk: false, verdict: {}, reg: {}, regFb: false, regChk: false, runs: {}, go: '', why: {}, fb: null });
const REL = relFresh(); // session only
const relTk = REL_D.tickets, relCand = Object.keys(REL_D.regression);
const REL_ST = [['Smoke test', 'Build test üçün yararlıdırmı?', 'Komandanın smoke dəsti: giriş, səbətə əlavə, səbət səhifəsi. Geniş, amma dayaz yoxlama (6.3) — biri düşsə, build test üçün qəbul olunmur və geri qaytarılır.'],
  ['Retest', 'Düzəlişlər işləyirmi?', 'Hər “Fixed” defekt bug report-dakı eyni addımlar və eyni data ilə yoxlanılır. Keçdisə — Verified, düşdüsə — Reopened (12.6).'],
  ['Regression', 'Başqa yer sınmayıb?', 'Hamısını yox, dəyişikliyin toxunduğu sahələri seç (təsir analizi): reliz qeydlərində nəyin dəyişdiyinə bax. Smoke dəstindəki test case-lər artıq icra olunub.'],
  ['Tövsiyə', 'Reliz olar?', 'Tester relizi özü dayandırmır: faktları və tövsiyəsini komandaya verir, son qərarı Product Owner verir.']];
const REL_ORD = ['1-ci', '2-ci', '3-cü'];
// the role a test case plays in this release, once the reader has planned it
function relRole(id) {
  const t = REL.mapChk && relTk.find(x => x.tc === id);
  return REL_D.smoke.includes(id) ? 'Smoke' : t ? 'Retest ' + t.key : REL.regChk && REL.reg[id] ? 'Regression' : '';
}
const relSel = () => relCand.filter(id => REL.reg[id]);
function relDone() {
  const s1 = REL_D.smoke.every(id => REL.runs[id]);
  const s2 = s1 && REL.mapChk && relTk.every(t => REL.verdict[t.bug]);
  const s3 = s2 && REL.regChk && relSel().every(id => REL.runs[id]);
  return [s1, s2, s3, s3 && !!REL.fb];
}
// build 1.1 is not ready while a fix failed its retest or the regression broke something
const relGoTruth = () => !Object.keys(REL_D.bugs).length && relTk.every(t => t.verdict === 'Verified');
function relRunHTML(id, on) {
  const r = REL.runs[id];
  const res = r ? `<span class="chip ${r.st === 'Passed' ? 'pass' : 'fail'}">${r.st}</span>` : '<span class="chip">icra olunmayıb</span>';
  return `<li class="rel-run"><div class="rel-tc"><b>${tcName(id)}</b> ${esc(scById[id].title)}${r && r.st !== r.truth ? '<div class="sm-note">Status ekranla uyğun deyil — test case-i yenidən icra et.</div>' : ''}</div>
    <div class="rel-res">${res}<button class="btn sm${r ? ' ghost' : ''}" data-act="rel-run" data-sc="${id}"${on ? '' : ' disabled'}>${icon(r ? 'refresh' : 'play')}${r ? 'Yenidən' : 'İcra et'}</button></div></li>`;
}
function relNotesHTML() {
  const tk = (t, cls, extra) => `<li${cls ? ` class="${cls}"` : ''}><div class="rel-tk-h"><span class="chip acc">${t.key}</span><span class="chip${cls ? ' warn' : ''}">${esc(t.status)}</span></div>
    <div class="rel-tk-t">${esc(STORE.bugs[t.bug])}</div><div class="rel-ch">${icon(cls ? 'clock' : 'pencil')}<span>${esc(extra)}</span></div></li>`;
  return `<div class="srt-k">${icon('list')}Reliz qeydləri <span lang="en">(release notes) · Mini Store ${REL_D.ver}</span></div>
    <ul class="rel-notes">${relTk.map(t => tk(t, '', t.change)).join('')}${REL_D.deferred.map(t => tk(t, 'def', t.note)).join('')}</ul>`;
}
function relSmokeHTML() {
  const done = REL_D.smoke.every(id => REL.runs[id]), ok = REL_D.smoke.every(id => REL.runs[id] && REL.runs[id].truth === 'Passed');
  return `<ul class="rel-runs">${REL_D.smoke.map(id => relRunHTML(id, true)).join('')}</ul>
    ${done ? `<div class="sm-state ${ok ? 'ok' : 'off'}">${icon(ok ? 'check' : 'x')}${ok ? 'Smoke keçdi: build test üçün yararlıdır — retest-ə keç.' : 'Smoke düşdü: build test üçün yararlı deyil.'}</div>` : ''}`;
}
function relVerdictNote(t, v) {
  if (t.verdict === 'Verified') return v === 'Verified' ? 'Retest keçdi: defekt bu build-də təkrarlanmır → Verified, sonra Closed.'
    : `${tcName(t.tc)} build ${REL_D.ver}-də keçdi (Passed): defekt düzəlib — Verified. Reopened yalnız retest düşəndə olur.`;
  return v === 'Reopened' ? 'Retest düşdü: defekt eyni addımlarla yenə təkrarlanır → Reopened, defekt proqramçıya qayıdır. Şərhdə build-i və faktiki nəticəni yaz.'
    : `${tcName(t.tc)} build ${REL_D.ver}-də düşdü (Failed): defekt qalır — Reopened. “Fixed” statusu düzəlişin işlədiyini sübut etmir.`;
}
function relRetestHTML(on) {
  const opts = bug => STORE.scenarios.map(x => `<option value="${x.id}"${REL.map[bug] === x.id ? ' selected' : ''}>${tcName(x.id)} · ${esc(x.title)}</option>`).join('');
  const rows = relTk.map(t => {
    const ok = REL.map[t.bug] === t.tc, r = REL.runs[t.tc], v = REL.verdict[t.bug];
    const after = !REL.mapChk ? '' : `<div class="sm-st ${ok ? 'ok' : 'no'}">${smMark(ok)}<div>${ok ? `Düzdür: ${tcName(t.tc)} bug report-dakı addımları və datanı təkrarlayır.` : `Düzgün seçim — ${tcName(t.tc)}: retest bug report-dakı eyni addımlar və eyni data ilə aparılır.`}</div></div>
      <ul class="rel-runs">${relRunHTML(t.tc, on)}</ul>
      <div class="br-f"><span class="br-l">Retest-in nəticəsi — defektin yeni statusu</span><div class="seg rel-seg">${['Verified', 'Reopened'].map(x => `<button data-act="rel-verdict" data-b="${t.bug}" data-v="${x}" aria-pressed="${v === x}"${r ? '' : ' disabled'}>${x}</button>`).join('')}</div></div>
      ${v ? `<div class="sm-st ${v === t.verdict ? 'ok' : 'no'}">${smMark(v === t.verdict)}<div>${esc(relVerdictNote(t, v))}</div></div>` : r ? '' : '<p class="muted rel-hint">Əvvəlcə test case-i build 1.1-də icra et.</p>'}`;
    return `<li class="rel-tk"><div class="rel-tk-h"><span class="chip acc">${t.key}</span><span class="rel-tk-t">${esc(STORE.bugs[t.bug])}</span></div>
      <label class="br-f"><span class="br-l">Hansı test case ilə retest edəcəksən?</span><select class="field br-sel" data-rel-map="${t.bug}"${on && !REL.mapChk ? '' : ' disabled'}><option value="">— seç —</option>${opts(t.bug)}</select></label>${after}</li>`;
  }).join('');
  return `<ul class="rel-tks">${rows}</ul>${REL.mapChk ? '' : `<div class="row"><button class="btn primary" data-act="rel-map"${on ? '' : ' disabled'}>${icon('check')}Seçimi yoxla</button></div>`}`;
}
function relRegHTML(on) {
  const rows = relCand.map(id => {
    const c = REL_D.regression[id], s = !!REL.reg[id];
    const fb = REL.regFb ? (c.need ? `<div class="sm-note${s ? ' i' : ''}">${s ? '' : 'Mütləq seç: '}${esc(c.why)}</div>` : `<div class="sm-note i">${esc(c.why)}</div>`) : '';
    return `<li><label class="rel-pick${REL.regFb ? (c.need && !s ? ' miss' : '') : ''}"><input type="checkbox" data-rel-reg="${id}"${s ? ' checked' : ''}${on && !REL.regChk ? '' : ' disabled'}>
      <span><b>${tcName(id)}</b> ${esc(scById[id].title)}${fb}</span>${REL.regFb && c.need ? smMark(s) : ''}</label></li>`;
  }).join('');
  const found = relSel().filter(id => REL.runs[id] && REL.runs[id].st === 'Failed' && REL.runs[id].truth === 'Failed');
  return `<ul class="rel-picks">${rows}</ul>
    ${REL.regChk ? `<div class="sm-state ok">${icon('check')}Plan hazırdır: ${relSel().length} test case. İndi onları build ${REL_D.ver}-də icra et.</div>
      <ul class="rel-runs">${relSel().map(id => relRunHTML(id, on)).join('')}</ul>
      ${found.length ? `<div class="sm-state off">${icon('bug')}Yeni defekt (regression): ${found.map(tcName).join(', ')}. Test case-i yenidən aç və “Tam bug report yaz” ilə hesabat yaz.</div>` : ''}`
    : `${REL.regFb ? `<div class="sm-state off">${icon('x')}Dəyişikliyin toxunduğu bütün sahələr seçilməyib — planı düzəlt və yenidən yoxla.</div>` : ''}
      <div class="row"><button class="btn primary" data-act="rel-plan"${on ? '' : ' disabled'}>${icon('check')}Planı yoxla</button></div>`}`;
}
// the facts the reader collected: failed smoke / regression runs, reopened fixes, known open defects
function relFacts() {
  const f = Object.keys(REL.runs).filter(id => !relTk.some(t => t.tc === id) && REL.runs[id].st === 'Failed')
    .map(id => ({ id, t: `${tcName(id)} düşdü (Failed): ${scById[id].title}`, need: REL.runs[id].truth === 'Failed', why: REL.runs[id].truth === 'Failed' ? REL_D.blockWhy : 'Bu test case əslində keçib: statusu ekranla yoxla.' }));
  relTk.filter(t => REL.verdict[t.bug] === 'Reopened').forEach(t => f.push({ id: t.bug, t: `${t.key} retest-dən keçmədi (Reopened)`, need: t.verdict === 'Reopened', why: t.verdict === 'Reopened' ? REL_D.reopenWhy : 'Retest əslində keçib — defekt Verified-dir.' }));
  REL_D.deferred.forEach(t => f.push({ id: t.bug, t: `${t.key} hələ açıqdır (${t.status}): ${STORE.bugs[t.bug]}`, need: false, why: REL_D.deferredWhy }));
  return f;
}
function relJudge() {
  const facts = relFacts(), go = relGoTruth() ? 'go' : 'nogo';
  const rows = facts.map(x => ({ t: x.t, ok: !!REL.why[x.id] === x.need, note: !!REL.why[x.id] === x.need ? '' : x.why }));
  // blockers the reader never wrote down (a wrong status or verdict hid them)
  const miss = [];
  Object.keys(REL_D.bugs).forEach(id => { if (!(REL.runs[id] && REL.runs[id].st === 'Failed')) miss.push(`${tcName(id)}: ${REL_D.bugs[id].model}`); });
  relTk.filter(t => t.verdict === 'Reopened' && REL.verdict[t.bug] !== 'Reopened').forEach(t => miss.push(`${t.key} retest-dən keçmir — Reopened olmalıdır.`));
  const dec = REL.go === go;
  return { dec, rows, miss, good: dec && rows.every(r => r.ok) && !miss.length };
}
function relMd() {
  const row = (id, kind) => `| ${tcName(id)} ${scById[id].title} | ${kind} | ${REL.runs[id] ? REL.runs[id].st : '—'} |`;
  const lines = ['## Test hesabatı: Mini Store ' + REL_D.ver, '', '| Test case | Növ | Status |', '| --- | --- | --- |']
    .concat(REL_D.smoke.map(id => row(id, 'Smoke')), relTk.map(t => row(t.tc, 'Retest ' + t.key)), relSel().map(id => row(id, 'Regression')));
  const newBugs = relSel().filter(id => REL.runs[id] && REL.runs[id].st === 'Failed').map(id => `${tcName(id)} — yeni defekt (regression)`);
  const facts = relFacts().filter(x => REL.why[x.id]).map(x => x.t);
  return lines.concat(['', `**Defektlər:** ${relTk.map(t => `${t.key} — ${REL.verdict[t.bug] || '?'}`).concat(newBugs).join('; ')}.`,
    `**Bu relizə düşməyib:** ${REL_D.deferred.map(t => `${t.key} (${t.status})`).join(', ')}.`,
    `**Tövsiyə:** ${REL.go === 'go' ? 'reliz olar' : REL.go === 'nogo' ? 'reliz olmaz' : '—'}${facts.length ? ' — ' + facts.join('; ') : ''}.`, '', 'Son qərarı Product Owner verir.']).join('\n');
}
function relDecHTML() {
  const facts = relFacts(), b = REL.fb;
  return `<div class="br-f"><span class="br-l">Tövsiyən</span><div class="seg rel-seg">${[['go', 'Reliz olar'], ['nogo', 'Reliz olmaz']].map(([k, l]) => `<button data-act="rel-go" data-v="${k}" aria-pressed="${REL.go === k}">${l}</button>`).join('')}</div></div>
    <div class="br-f"><span class="br-l">Hansı faktlara əsaslanırsan?</span><ul class="rel-picks">${facts.map(x => `<li><label class="rel-pick"><input type="checkbox" data-rel-why="${x.id}"${REL.why[x.id] ? ' checked' : ''}><span>${esc(x.t)}</span></label></li>`).join('')}</ul></div>
    <div class="row"><button class="btn primary" data-act="rel-check">${icon('check')}Tövsiyəni yoxla</button></div>
    <div id="rel-fb" class="sm-fb" aria-live="polite">${b ? `<div class="sm-st ${b.dec ? 'ok' : 'no'}">${smMark(b.dec)}<div><b>${relGoTruth() ? 'Reliz olar' : 'Reliz olmaz'}</b> — ${esc(REL_D.decision)}</div></div>
      <ul class="sm-rows">${b.rows.map(r => `<li>${smMark(r.ok)}<div>${esc(r.t)}${r.note ? `<div class="sm-note">${esc(r.note)}</div>` : ''}</div></li>`).join('')}</ul>
      ${b.miss.length ? `<div class="sm-state off">${icon('x')}Gözdən qaçıb: ${esc(b.miss.join(' '))}</div>` : ''}
      ${b.good ? `<div class="sm-good">${icon('check')}Əla — tövsiyən faktlara əsaslanır: komanda nəyin, niyə hazır olmadığını görür.</div>` : ''}
      <details class="cmp-why sm-model"><summary>${icon('eye')}Nümunə tövsiyə</summary><p>${esc(REL_D.model)}</p></details>
      <div class="sm-fb-h">Test hesabatı <span lang="en">(test completion report)</span></div><pre class="rel-md">${esc(relMd())}</pre>
      <div class="row"><button class="btn" data-act="rel-copy">${icon('copy')}Markdown kimi kopyala</button></div>` : ''}</div>`;
}
function relStageHTML(i, on, done, body) {
  const [name, q, hint] = REL_ST[i];
  return `<section class="card rel-st${on ? '' : ' off'}${done ? ' done' : ''}" id="rel-${i + 1}"><div class="rel-sh"><span class="rel-n">${done ? icon('check') : i + 1}</span><div><b>${name}</b><span>${q}</span></div></div>
    <p class="rel-p">${hint}</p>${on ? body : `<p class="muted rel-lock">Əvvəlcə ${REL_ORD[i - 1]} mərhələni bitir.</p>`}</section>`;
}
function vRelease(v) {
  setHeader({ back: true, kicker: 'Reliz testi', name: `Mini Store ${REL_D.ver} · smoke, retest, regression` });
  const [d1, d2, d3, d4] = relDone();
  v.innerHTML = `<p class="muted sm-intro">${esc(REL_D.intro)}</p>
    <div class="card rel-card">${relNotesHTML()}</div>
    ${relStageHTML(0, true, d1, relSmokeHTML())}${relStageHTML(1, d1, d2, relRetestHTML(d1))}${relStageHTML(2, d2, d3, relRegHTML(d2))}${relStageHTML(3, d3, d4, relDecHTML())}
    <div class="row"><button class="btn sm ghost" data-act="rel-reset">${icon('refresh')}Yenidən başla</button></div>`;
}
const relLinkHTML = s => s.rel ? `<div class="sm-link"><div class="srt-k">${icon('layers')}Reliz testi</div><p class="srt-hint">Mini Store ${REL_D.ver} gəldi: üç düzəliş, bir gizli regression. Smoke, retest, regression və reliz tövsiyəsini bir build üzərində ardıcıl et.</p>
  <div class="sm-links"><button class="btn sm" data-act="rel-open">${icon('layers')}Reliz panelini aç</button></div></div>` : '';
/* ---------- DevTools (devtools.json): the practice store's Network and Console panels, as in Chrome (13.9). The shop
   talks to the practice API (api.json); every event logs the requests it sent and the console lines it printed. A planted
   bug's request or console line carries the bug's key. The tasks are user complaints: reproduce, find the evidence,
   place it in 13.10's table ---------- */
const DVD = BOOK.devtools;
const dvById = Object.fromEntries(DVD.tasks.map(t => [t.id, t]));
const DVS = { id: null, req: '', con: '', row: -1, side: '', fb: null, done: {} }; // session only
const SITE_URL = 'https://ministore.test';
const DVT_F = [['all', 'All'], ['xhr', 'Fetch/XHR'], ['doc', 'Doc']];
const dvName = id => id.replace(/^dv/, 'DV-');
const pidOf = id => STORE.products.findIndex(p => p.id === id) + 1;
const dvtTok = u => 'tok_' + ([...u].reduce((a, ch) => (a * 31 + ch.charCodeAt(0)) >>> 0, 7) >>> 0).toString(16).padStart(8, '0').slice(-8);
const dvtName = x => x.url.replace(/^https:\/\/[^/]+/, '') || '/';
const dvtProducts = st => STORE.products.map(p => ({ id: pidOf(p.id), name: p.name, price: smPrice(st, p) }));
function dvtCart(st, ids) { const items = (ids || st.cart).map(id => ({ id: pidOf(id), name: prodById[id].name, price: smPrice(st, prodById[id]) })); return { items, total: round2(items.reduce((a, p) => a + p.price, 0)) }; }
function dvtCon(lvl, t, src, bug) { const D = SM.dvt; D.con.push({ n: ++D.seq, lvl, t, src, bug: bug || null }); }
// one request; a failed fetch also prints its line in the console, as Chrome does
function dvtReq(type, m, url, st, body, res, bug) {
  const D = SM.dvt, n = ++D.seq;
  D.net.push({ n, type, m, url, st, body: body || null, res, bug: bug || null, user: SM.st.user, ms: type === 'document' ? 24 + n * 17 % 60 : 70 + n * 37 % 190 + (st >= 500 ? 420 : 0) });
  if (st >= 400) dvtCon('error', `${m} ${url} ${st} (${HTTP_TXT[st]})`, 'api.js:18', bug);
}
const dvtApi = (m, path, st, body, res, bug) => dvtReq('fetch', m, API.baseUrl + path, st, body, res, bug);
// a page load: the document, then the page's own requests. A new page clears both logs first unless Preserve log is on
function dvtLoad(st, nav) {
  const D = SM.dvt;
  if (nav && !D.keep) Object.assign(D, { net: [], con: [], sel: null });
  dvtReq('document', 'GET', SITE_URL + TR_URL[st.page], 200, null, null);
  const errU = st.user === 'error_user' && !st.hunt;
  if (st.page === 'products') dvtApi('GET', '/products', 200, null, dvtProducts(st), errU ? 'eprice' : null);
  if (['products', 'cart', 'overview'].includes(st.page)) dvtApi('GET', '/cart', 200, null, dvtCart(st), st.page === 'cart' && errU && st.cart.length > 1 ? 'eview' : null);
  if (st.hunt === 3 && st.page === 'cart') dvtCon('error', 'Uncaught ReferenceError: promoBanner is not defined', 'cart.js:41', 'h3con'); // bug hunt 2.3
}
function dvtReset() { Object.assign(SM.dvt, { net: [], con: [], sel: null }); dvtLoad(SM.st); }
// what the shop sent for one event (smApply already ran); fired(k): planted bug k happened just now
function dvtEvent(e, b0, fired) {
  const st = SM.st;
  if (e.ev === 'login' && e.user && e.pass) { // empty fields are caught by the form itself: nothing is sent
    const code = !st.err ? 200 : /locked out/.test(st.err) ? 403 : 401;
    const res = code === 200 ? { token: dvtTok(e.user), username: e.user } : { error: st.err.replace(/^Epic sadface: /, '') };
    if (st.hunt === 3) dvtApi('GET', `/login?username=${encodeURIComponent(e.user)}&password=${encodeURIComponent(e.pass)}`, code, null, res, 'h3pw'); // bug hunt 2.3: the password in the URL
    else dvtApi('POST', '/login', code, { username: e.user, password: e.pass }, res);
  } else if (e.ev === 'add') {
    const id = e.added || e.item; // bug hunt 2.4: after a sort the shop adds another product than the one pressed
    if (fired('add')) dvtCon('error', "Uncaught TypeError: Cannot read properties of undefined (reading 'id')", 'inventory.js:57', 'add');
    else if (fired('e400')) dvtApi('POST', '/cart', 400, { product_id: pidOf(e.item) }, { error: 'productId is required' }, 'e400');
    else if (fired('h2limit')) { } // the shop's own limit check: nothing is sent
    else if (st.hunt && b0.cart.includes(id)) dvtApi('POST', '/cart', 409, { productId: pidOf(id) }, { error: 'Product is already in the cart' }, 'h4sort');
    else dvtApi('POST', '/cart', 201, { productId: pidOf(id) }, dvtCart(st), fired('h4sort') ? 'h4sort' : null);
  } else if (e.ev === 'remove' && !fired('remove')) { // problem_user's Remove on Products fails in the page: nothing is sent
    if (fired('h3del')) dvtApi('DELETE', '/cart/undefined', 404, null, { error: 'Product is not in the cart' }, 'h3del');
    else if (fired('h4rm2')) dvtApi('DELETE', '/cart', 200, null, dvtCart(st), 'h4rm2');
    else dvtApi('DELETE', '/cart/' + pidOf(e.item), 200, null, dvtCart(st));
  } else if (e.ev === 'cancel' && fired('h4cancel')) {
    dvtApi('DELETE', '/cart', 200, null, dvtCart(st), 'h4cancel');
  } else if (e.ev === 'finish') {
    const f = st.f, body = { firstName: f.first || 'Ali', lastName: f.last || 'Aliyev', zip: f.zip || '1000' }; // a case that starts on Overview filled the form before
    if (fired('e500')) dvtApi('POST', '/orders', 500, body, { error: 'Internal Server Error' }, 'e500');
    else if (st.hunt === 3) { // bug hunt 2.3: the order goes out with the item total, the screen's Total has the tax in it
      const c = dvtCart(st, b0.cart), b = Object.assign({}, body, { total: c.total });
      dvtApi('POST', '/orders', 201, b, Object.assign({ id: 1000 + SM.dvt.seq }, body, c, { status: 'created' }), 'h3total');
    }
    else { const c = dvtCart(st, b0.cart); dvtApi('POST', '/orders', 201, body, Object.assign({ id: 1000 + SM.dvt.seq }, body, c, { tax: round2(c.total * 0.08), status: 'created' })); }
  }
  if (st.page !== b0.page) dvtLoad(st, true);
}
function dvtHdrs(x) {
  if (x.type === 'document') return [['accept', 'text/html']];
  const p = dvtName(x);
  return [['accept', 'application/json']].concat(/^\/(cart|orders)/.test(p) ? [['authorization', 'Bearer ' + dvtTok(x.user)]] : [], x.body ? [['content-type', 'application/json']] : []);
}
// Copy as cURL (bash), the way Chrome writes it
function dvtCurl(x) {
  const q = s => `'${String(s).replace(/'/g, "'\\''")}'`;
  return [`curl ${q(x.url)}`].concat(x.m !== 'GET' ? [`-X ${x.m}`] : [], dvtHdrs(x).map(([k, v]) => `-H ${q(k + ': ' + v)}`), x.body ? [`--data-raw ${q(JSON.stringify(x.body))}`] : []).join(' \\\n  ');
}
function dvtReqHTML(x) {
  const D = SM.dvt, tabs = [['hdrs', 'Headers']].concat(x.body ? [['pay', 'Payload']] : [], [['res', 'Response']]);
  const sub = tabs.some(t => t[0] === D.sub) ? D.sub : 'hdrs';
  const kv = rows => `<table class="dvt-kv">${rows.map(([k, v]) => `<tr><td>${esc(k)}</td><td>${esc(v)}</td></tr>`).join('')}</table>`;
  const body = sub === 'hdrs' ? `<div class="dvt-sh">General</div>${kv([['Request URL', x.url], ['Request Method', x.m], ['Status Code', `${x.st} ${HTTP_TXT[x.st]}`]])}
      <div class="dvt-sh">Response Headers</div>${kv([['content-type', x.type === 'document' ? 'text/html; charset=utf-8' : 'application/json; charset=utf-8']])}
      <div class="dvt-sh">Request Headers</div>${kv(dvtHdrs(x))}`
    : `<pre class="dvt-pre">${sub === 'pay' ? jsonHL(JSON.stringify(x.body, null, 2)) : x.type === 'document' ? '&lt;!doctype html&gt;&lt;html lang="en"&gt;…&lt;/html&gt;' : jsonHL(JSON.stringify(x.res, null, 2))}</pre>`;
  return `<div class="dvt-req"><div class="dvt-rh"><b><span class="dvt-m">${x.m}</span> ${esc(dvtName(x))}</b><button class="btn sm ghost" data-act="dvt-curl" data-n="${x.n}">${icon('copy')}Copy as cURL</button></div>
    <div class="dvt-sub" role="group" aria-label="Sorğunun hissələri">${tabs.map(([k, l]) => `<button data-act="dvt-sub" data-v="${k}" aria-pressed="${sub === k}">${l}</button>`).join('')}</div>${body}</div>`;
}
function dvtNetHTML() {
  const D = SM.dvt, list = D.net.filter(x => D.filter === 'all' || (D.filter === 'xhr') === (x.type === 'fetch')), x = D.net.find(y => y.n === D.sel);
  const rows = list.map(y => `<tr class="${y.st >= 400 ? 'bad' : ''}${y.n === D.sel ? ' sel' : ''}"><td><button class="dvt-nm" data-act="dvt-req" data-n="${y.n}">${esc(dvtName(y))}</button></td><td>${y.st}</td><td>${y.type}</td><td>${y.ms} ms</td></tr>`).join('');
  return `<div class="dvt-flt">${dvtToolHTML()}<span class="dvt-sep" aria-hidden="true"></span>${DVT_F.map(([k, l]) => `<button data-act="dvt-filter" data-v="${k}" aria-pressed="${D.filter === k}">${l}</button>`).join('')}</div>
    ${list.length ? `<div class="dvt-scroll"><table class="dvt-tbl"><thead><tr><th>Name</th><th>Status</th><th>Type</th><th>Time</th></tr></thead><tbody>${rows}</tbody></table></div>`
      : `<p class="dvt-empty">${D.net.length ? 'Bu filtrdə sorğu yoxdur.' : 'Sorğu yoxdur. Mağazada bir hərəkət et — sorğular burada görünəcək.'}</p>`}
    <div class="dvt-foot">${list.length} / ${D.net.length} requests</div>${x ? dvtReqHTML(x) : ''}`;
}
function dvtConHTML() {
  const C = SM.dvt.con;
  return `<div class="dvt-flt">${dvtToolHTML()}</div>` + (C.length ? `<ul class="dvt-con">${C.map(c => `<li class="${c.lvl}"><span class="dvt-ci">${c.lvl === 'error' ? icon('x') : ''}</span><span class="dvt-msg">${esc(c.t)}</span><span class="dvt-src">${esc(c.src)}</span></li>`).join('')}</ul>`
    : '<p class="dvt-empty">Konsol boşdur.</p>');
}
// Clear empties the open panel; Preserve log keeps both logs when the page changes
const dvtToolHTML = () => `<button class="dvt-clr" data-act="dvt-clear">Clear</button><label class="dvt-keep"><input type="checkbox" data-dvt-keep${SM.dvt.keep ? ' checked' : ''}>Preserve log</label>`;
function dvtHTML() {
  const D = SM.dvt, errs = D.con.filter(c => c.lvl === 'error').length;
  return `<div class="dvt-bar"><div class="dvt-tabs" role="group" aria-label="DevTools panelləri">${[['net', 'Network'], ['con', 'Console']].map(([k, l]) => `<button data-act="dvt-tab" data-v="${k}" aria-pressed="${D.tab === k}">${l}${k === 'con' && errs ? `<span class="dvt-errn">${errs}</span>` : ''}</button>`).join('')}</div>
</div>
    <div class="dvt-body">${D.tab === 'net' ? dvtNetHTML() : dvtConHTML()}</div>`;
}
// the store's own toggle; the DevTools practice keeps the panel open
const dvtBoxHTML = () => `<div class="dvt-tg"><button class="btn sm${SM.dvt.open ? '' : ' ghost'}" data-act="dvt-open" aria-pressed="${SM.dvt.open}">${icon('search')}${SM.dvt.open ? 'DevTools-u bağla' : 'DevTools-u aç: Network və Console'}</button></div>${SM.dvt.open ? `<div id="dvt" class="dvt">${dvtHTML()}</div>` : ''}`;
function dvtRedraw() {
  const el = $('#dvt'); if (el) el.innerHTML = dvtHTML();
  const f = $('#dv-form'); if (f) f.innerHTML = dvFormHTML();
}
function dvStart(id) {
  smStart(null);
  SM.dv = id; SM.st = smFresh(dvById[id].start); dvtReset();
  Object.assign(DVS, { id, req: '', con: '', row: -1, side: '', fb: null });
}
const dvLabel = x => `#${x.n} ${x.m} ${dvtName(x)} · ${x.st}`;
function dvFormHTML() {
  const D = SM.dvt, f = DVS.fb, errs = D.con.filter(c => c.lvl === 'error');
  // a cleared log takes its entries with it: a choice that is gone is no choice
  if (DVS.req && DVS.req !== 'none' && !D.net.some(x => String(x.n) === DVS.req)) DVS.req = '';
  if (DVS.con && DVS.con !== 'none' && !errs.some(c => String(c.n) === DVS.con)) DVS.con = '';
  const sel = (k, opts) => `<select class="field dv-sel" data-dv="${k}"><option value="">— seç —</option>${opts.map(([v, l]) => `<option value="${v}"${DVS[k] === v ? ' selected' : ''}>${esc(l)}</option>`).join('')}</select>`;
  const q = (n, t, ctl) => `<div class="br-f"><span class="br-l">${n}. ${t}</span>${ctl}</div>`;
  return `<div class="sm-fb-h">Diaqnoz</div>
    ${q(1, 'Network-da baqı göstərən sorğu', sel('req', [['none', 'Heç bir sorğu getmədi']].concat(D.net.map(x => [String(x.n), dvLabel(x)]))))}
    ${q(2, 'Console-da baqın xətası', sel('con', [['none', 'Qırmızı xəta yoxdur']].concat(errs.map(c => [String(c.n), `#${c.n} ${c.t.length > 72 ? c.t.slice(0, 72) + '…' : c.t}`]))))}
    ${q(3, 'Network-da nə görürsən? (13.10)', `<div class="dv-rows">${DVD.rows.map((r, i) => `<label class="dv-opt"><input type="radio" name="dv-row" data-dv-row="${i}"${DVS.row === i ? ' checked' : ''}><span><b>${esc(r.see)}</b> → ${esc(r.then)}</span></label>`).join('')}</div>`)}
    ${q(4, 'Defekt haradadır?', `<div class="seg dv-seg">${[['frontend', 'Frontend'], ['backend', 'Backend']].map(([k, l]) => `<button data-act="dv-side" data-v="${k}" aria-pressed="${DVS.side === k}">${l}</button>`).join('')}</div>`)}
    <div class="row"><button class="btn primary" data-act="dv-check">${icon('check')}Yoxla</button></div>
    <div id="dv-fb" class="sm-fb" aria-live="polite">${f ? dvFbHTML() : ''}</div>`;
}
function dvCheck() {
  const t = dvById[DVS.id], D = SM.dvt;
  if (!DVS.req || !DVS.con || DVS.row < 0 || !DVS.side) { toast('Dörd sualın hamısını cavabla.'); return; }
  const x = D.net.find(y => String(y.n) === DVS.req), c = D.con.find(y => String(y.n) === DVS.con);
  const seen = D.net.some(y => y.bug === t.bug) || D.con.some(y => y.bug === t.bug);
  const reqOk = t.net === 'none' ? DVS.req === 'none' : !!(x && x.bug === t.bug);
  const conOk = t.con === 'none' ? DVS.con === 'none' : !!(c && c.bug === t.bug);
  const again = 'Əvvəlcə baqı təkrarla: addımları mağazada et, sonra sübutu seç.';
  const rows = [
    { k: 'Network sübutu', ok: reqOk, note: reqOk ? '' : t.net === 'none' ? (seen ? 'Düyməni basanda yeni sorğu yaranmır — seçdiyin sorğu başqa hərəkətə (məsələn, səhifənin yüklənməsinə) aiddir.' : again)
      : !seen ? again : x ? `Bu sorğu baqı göstərmir. Baqı göstərən: ${t.ev}.` : `Sorğu gedir: ${t.ev}. Network-a bax.` },
    { k: 'Console', ok: conOk, note: conOk ? '' : t.con === 'none' ? 'Bu baqda Console-da xəta yoxdur — seçdiyin xəta başqa hərəkətə aiddir (məsələn, yanlış şifrə ilə girişə).'
      : !seen ? again : c ? 'Bu xəta başqa hərəkətə aiddir — baqı təkrarlayanda çıxan xətanı seç.' : 'Console-da qırmızı xəta var — Console tabına bax.' },
    { k: 'Network-da nə görürsən (13.10)', ok: DVS.row === t.row, note: DVS.row === t.row ? '' : `Düzgün sətir: “${DVD.rows[t.row].see}”.` },
    { k: 'Defekt haradadır', ok: DVS.side === t.side, note: DVS.side === t.side ? '' : `Defekt ${t.side === 'frontend' ? 'frontend-dədir: brauzer' : 'backend-dədir: server'} səhv edir.` }
  ];
  DVS.fb = { rows, good: rows.every(r => r.ok) };
  if (DVS.fb.good) DVS.done[t.id] = 1;
}
// what goes into the bug report's attachments (13.12, step 4)
function dvEvidence(t) {
  const D = SM.dvt, x = D.net.find(y => y.bug === t.bug), c = D.con.find(y => y.bug === t.bug);
  const res = r => { const a = Array.isArray(r) && t.focus ? r.filter(i => i.name === t.focus) : r, s = JSON.stringify(a); return a !== r ? `[…, ${s.slice(1, -1)}, …]` : s; };
  const L = [`Başlıq: ${t.model}`];
  if (x) { L.push(`Sorğu: ${x.m} ${x.url}`, `Status: ${x.st} ${HTTP_TXT[x.st]}`); if (x.body) L.push('Payload: ' + JSON.stringify(x.body)); L.push('Response: ' + res(x.res)); }
  else L.push('Network: düyməni basanda sorğu getmir.');
  if (c) L.push(`Console: ${c.t} (${c.src})`);
  return { text: L.concat('Əlavə: ekran şəkli və ya qısa video').join('\n'), x };
}
function dvFbHTML() {
  const t = dvById[DVS.id], f = DVS.fb, ev = f.good ? dvEvidence(t) : null;
  return `<ul class="sm-rows">${f.rows.map(r => `<li>${smMark(r.ok)}<div><b>${esc(r.k)}</b>${r.note ? `<div class="sm-note">${esc(r.note)}</div>` : ''}</div></li>`).join('')}</ul>
    ${f.good ? `<div class="sm-good">${icon('check')}Əla — sübut tapılıb, defektin yeri bəllidir.</div>` : ''}
    <details class="cmp-why sm-model"${f.good ? ' open' : ''}><summary>${icon('eye')}Niyə belədir?</summary><p>${esc(t.why)}</p></details>
    ${ev ? `<div class="sm-fb-h">Bug report-a əlavə et (13.12)</div><pre class="dvt-pre dv-ev">${esc(ev.text)}</pre>
      <div class="row"><button class="btn" data-act="dv-copy">${icon('copy')}Kopyala</button>${ev.x ? `<button class="btn ghost" data-act="dvt-curl" data-n="${ev.x.n}">${icon('copy')}Copy as cURL</button>` : ''}</div>` : ''}`;
}
function dvCaseHTML() {
  const t = dvById[DVS.id];
  return `<div class="card sm-case"><div class="sm-id">${dvName(t.id)} · ${esc(t.start.user)}</div><h2 class="sm-t">${esc(t.title)}</h2><p class="dv-rep">${esc(t.report)}</p>
    <dl class="sm-dl"><dt>İlkin şərt</dt><dd>${esc(t.pre)}</dd><dt>Addımlar</dt><dd><ol class="sm-steps">${t.steps.map(s => `<li>${esc(s)}</li>`).join('')}</ol></dd></dl>
    <div class="row" style="margin-top:10px"><button class="btn sm ghost" data-act="dv-restart">${icon('refresh')}Yenidən başla</button></div></div>`;
}
function vDevtools(v) {
  const id = dvById[S.params.dv] ? S.params.dv : DVD.tasks[0].id;
  if (SM.dv !== id) dvStart(id);
  const t = dvById[id];
  setHeader({ back: true, kicker: 'DevTools məşqi', name: `${dvName(id)} · ${t.title}` });
  const pick = DVD.tasks.map(x => `<button class="chip${x.id === id ? ' acc' : DVS.done[x.id] ? ' pass' : ''}" data-act="dv-open" data-dv="${x.id}">${DVS.done[x.id] ? icon('check') : ''}${dvName(x.id)}</button>`).join('');
  v.innerHTML = `<p class="muted sm-intro">${esc(DVD.intro)}</p><div class="sm-pick">${pick}</div>
    <div id="dv-case">${dvCaseHTML()}</div><div class="sm-dev" id="sm-dev">${smDevHTML()}</div>
    <div id="dvt" class="dvt">${dvtHTML()}</div><div class="card dv-form" id="dv-form">${dvFormHTML()}</div>`;
}
const dvtLinkHTML = s => s.dt ? `<div class="sm-link"><div class="srt-k">${icon('search')}DevTools məşqi</div><p class="srt-hint">Məşq mağazasında Network və Console-u aç: beş istifadəçi şikayəti, hər biri 13.10-dakı cədvəlin bir sətri.</p>
  <div class="sm-links">${DVD.tasks.map(t => `<button class="btn sm" data-act="dv-open" data-dv="${t.id}"><b>${DVS.done[t.id] ? '✓' : dvName(t.id)}</b> ${esc(t.title)}</button>`).join('')}</div></div>` : '';
/* ---------- bug hunt (bughunt.json, #bugov): four new builds of the practice store (2.1–2.4) with planted bugs and no test
   case — an exploratory session with a charter, a timebox and the build's requirements (7.6). bhApply plants the bugs,
   BH_SEEN says when one shows on screen or in DevTools. The reader logs a bug by its title: bhFind identifies it by
   bughunt.json's keyword groups (where: any word; what and when: every group) and takes it only while its evidence is
   there (12.8). Found bugs, hints and notes are the `bh` store doc; the next level opens at BHD.need found bugs. t38 ---------- */
const BHD = BOOK.bughunt;
const BHL = n => BHD.levels[n - 1];
const BH_N = BHD.levels.reduce((a, l) => a + Object.keys(l.bugs).length, 0);
const BH_PRICE = { redshirt: 19.99 }; // build 2.1: T-Shirt (Red) everywhere but on Products
const BH_LIMIT = 5; // build 2.2's requirement: at most 5 products; its bug refuses the 5th
const BH_ERR1 = 'Epic sadface: Password is required', BH_ZIP = 'Error: Postal Code must be 4–6 digits', BH_NOTE = 'Cart limit: 5 items';
const BH = { lv: 0, t0: 0, title: '', sev: '', edit: null, fb: null }; // session only
let bhTick = 0;
// the shop of a hunt build (st.hunt = level): hx marks what a planted bug did, for BH_SEEN; own = whose cart it is
function bhApply(st, e, found) {
  const n = st.hunt, X = st.hx, f = st.f, pg0 = st.page, base = () => smBase(st, e, found), hit = k => { found[k] = (found[k] || 0) + 1; };
  if (!['type', 'menu', 'err-x'].includes(e.ev)) st.note = '';
  switch (e.ev) {
    case 'login': {
      const prev = st.own;
      if (n === 1 && !f.user.trim()) { Object.assign(e, { user: '', pass: f.pass }); st.err = BH_ERR1; break; } // 2.1: the message names the wrong field
      base();
      if (n === 3 && e.user && e.pass) hit('h3pw'); // 2.3: dvtEvent sends the password in the URL
      if (n === 4 && !st.err && st.cart.length && prev && prev !== st.user) { X.leak = 1; hit('h4leak'); } // 2.4: the cart outlives the user
      break;
    }
    case 'logout': base(); if (n !== 4) Object.assign(st, { cart: [], gone: [] }); break; // the requirement: the next user starts with an empty cart
    case 'add': {
      if (st.cart.includes(e.item)) { base(); break; }
      if (n === 2 && st.cart.length >= BH_LIMIT - 1) { st.note = BH_NOTE; X.limit = 1; hit('h2limit'); break; } // 2.2: the limit hits one product early
      if (n === 4 && st.order !== 'az') { // 2.4: the product is taken by its place in the list, read from the A–Z order
        const i = smOrder(st).findIndex(p => p.id === e.item), real = smOrder(Object.assign({}, st, { order: 'az' }))[i].id;
        if (real !== e.item) { e.added = real; if (!st.cart.includes(real)) st.cart.push(real); X.sort = (X.sort || []).concat(real); hit('h4sort'); break; }
      }
      base(); break;
    }
    case 'remove':
      if (n === 3 && e.where === 'cart') { st.gone.push(e.item); X.del = (X.del || []).concat(e.item); hit('h3del'); break; } // 2.3: off the screen, still on the server
      if (n === 4 && e.where === 'cart' && st.cart.length > 1) { st.cart = []; X.rm2 = 1; hit('h4rm2'); break; } // 2.4: one Remove empties the cart
      base(); break;
    case 'cancel':
      if (n === 4 && st.page === 'overview') { Object.assign(st, { page: 'products', cart: [], err: '' }); X.cancel = 1; hit('h4cancel'); break; } // 2.4
      base(); break;
    case 'continue':
      if (n !== 2) { base(); break; }
      // build 2.2's own rules; its bugs: 6 digits are refused (< 6 instead of ≤ 6), a Last Name of spaces passes (not trimmed)
      Object.assign(e, { first: f.first, last: f.last, zip: f.zip });
      st.err = !f.first.trim() ? 'Error: First Name is required' : !f.last ? 'Error: Last Name is required' : !f.zip ? 'Error: Postal Code is required' : !/^\d{4,5}$/.test(f.zip) ? BH_ZIP : '';
      if (st.err === BH_ZIP && /^\d{6}$/.test(f.zip)) hit('h2zip');
      if (!st.err) { st.page = 'overview'; if (!f.last.trim()) hit('h2space'); }
      break;
    case 'finish':
      if (n === 1) { st.page = 'complete'; X.done = 1; hit('h1done'); break; } // 2.1: the order goes, the cart stays
      base(); if (n === 3) hit('h3total'); break; // 2.3: dvtEvent sends the total without the tax
    case 'reset': base(); Object.assign(st, { gone: [], hx: {} }); break;
    default: base();
  }
  if (st.page !== pg0) st.gone = []; // a new page reads the cart from the server again
  if (!st.cart.length) st.own = ''; else if (!st.own) st.own = st.user;
}
const bhIn = k => SM.dvt.net.some(x => x.bug === k) || SM.dvt.con.some(x => x.bug === k); // the evidence is in DevTools now
// a planted bug is "seen" while the screen (or DevTools) shows it: only then can it be logged
const BH_SEEN = {
  h1typo: st => st.page === 'cart',
  h1price: st => (st.page === 'cart' || st.page === 'overview') && st.cart.includes('redshirt'),
  h1err: st => st.page === 'login' && st.err === BH_ERR1 && !st.f.user.trim(),
  h1done: st => !!st.hx.done && st.cart.length > 0 && st.page !== 'login',
  h2zip: st => st.page === 'info' && st.err === BH_ZIP && /^\d{6}$/.test(st.f.zip),
  h2tax: st => st.page === 'overview' && st.cart.length > 1,
  h2limit: st => st.page === 'products' && !!st.hx.limit && st.cart.length === BH_LIMIT - 1,
  h2space: st => st.page === 'overview' && !!st.f.last && !st.f.last.trim(),
  h3pw: () => bhIn('h3pw'),
  h3del: st => (st.hx.del || []).some(id => st.cart.includes(id)),
  h3total: () => bhIn('h3total'),
  h3con: () => bhIn('h3con'),
  h4sort: st => (st.page === 'products' || st.page === 'cart') && (st.hx.sort || []).some(id => st.cart.includes(id)),
  h4leak: st => !!st.hx.leak && st.cart.length > 0 && st.page !== 'login',
  h4cancel: st => !!st.hx.cancel && !st.cart.length && st.page !== 'login',
  h4rm2: st => !!st.hx.rm2 && !st.cart.length && st.page === 'cart'
};
const bhDoc = () => { const d = Store.doc('bh'); if (!ivObj(d.lv)) d.lv = {}; return d; };
function bhRec(n) {
  const L = bhDoc().lv, r = ivObj(L[n]) ? L[n] : (L[n] = {}), bugs = BHL(n).bugs;
  if (!ivObj(r.f)) r.f = {};
  Object.keys(r.f).forEach(k => { if (!bugs[k] || !ivObj(r.f[k]) || typeof r.f[k].t !== 'string') delete r.f[k]; });
  if (!Array.isArray(r.h)) r.h = [];
  if (typeof r.miss !== 'number') r.miss = 0;
  if (typeof r.notes !== 'string') r.notes = '';
  return r;
}
const bhFound = n => Object.keys(bhRec(n).f).length;
const bhOpen = n => n === 1 || bhFound(n - 1) >= BHD.need;
const bhTotal = () => BHD.levels.reduce((a, l) => a + bhFound(l.id), 0);
// [where, what, when]; when is null for a bug whose condition is already in what
function bhParts(t, b) { const T = fz(t), has = arr => arr.some(k => T.includes(fz(k))); return [has(b.where), b.what.every(has), b.when ? b.when.every(has) : null]; }
const bhPartsOk = p => Array.isArray(p) && !!p[0] && !!p[1] && p[2] !== false;
// all found; every title complete; every severity accepted
function bhStars(n) {
  const r = bhRec(n), bugs = BHL(n).bugs, ks = Object.keys(bugs), all = ks.every(k => r.f[k]);
  return [all, all && ks.every(k => bhPartsOk(r.f[k].p)), all && ks.every(k => bugs[k].sev.includes(r.f[k].s))];
}
const BH_STAR = ['hamısı tapılıb', 'hər başlıq tamdır', 'hər severity qəbul olunur'];
const bhStarsHTML = s => `<span class="bh-stars" role="img" aria-label="${s.filter(Boolean).length}/3 ulduz: ${BH_STAR.filter((x, i) => s[i]).join(', ') || 'hələ yoxdur'}">${s.map(x => `<span${x ? ' class="on"' : ''}>${icon('star')}</span>`).join('')}</span>`;
const bhSec = () => Math.max(0, Math.floor((Date.now() - BH.t0) / 1000));
const bhClock = () => { const s = bhSec(); return `${pad2(Math.floor(s / 60))}:${pad2(s % 60)}`; };
function bhTimer() {
  clearInterval(bhTick);
  bhTick = setInterval(() => {
    const el = document.getElementById('bh-time'); if (!el) { clearInterval(bhTick); return; }
    el.textContent = bhClock(); el.classList.toggle('warn', bhSec() > BHL(BH.lv).min * 60);
    const md = document.getElementById('bh-md'); if (md) md.textContent = bhMd(BH.lv);
  }, 1000);
}
function bhStart(n) {
  smStart(null);
  SM.bh = n; SM.st = Object.assign(smFresh({ page: 'login' }), { hunt: n, hx: {}, note: '', gone: [], own: '' });
  Object.keys(BHL(n).bugs).forEach(k => { delete SM.found[k]; });
  if (BHL(n).dvt) SM.dvt.open = true;
  dvtReset();
  Object.assign(BH, { lv: n, t0: Date.now(), title: '', sev: '', edit: null, fb: null });
  bhDoc().last = n; Store.changed('bh', 2500);
}
const bhDefault = () => { const l = bhDoc().last; return BHL(l) && bhOpen(l) ? l : 1; };
// the best match for a title: its "what" groups must all be there; a bug on screen now and one not yet found come first
function bhFind(n, title) {
  const bugs = BHL(n).bugs, r = bhRec(n);
  let best = null;
  Object.keys(bugs).forEach(k => {
    const p = bhParts(title, bugs[k]); if (!p[1]) return;
    const seen = !!BH_SEEN[k](SM.st), sc = (seen ? 4 : 0) + (r.f[k] ? 0 : 2) + (p[0] ? 1 : 0) + (p[2] !== false ? 1 : 0);
    if (!best || sc > best.sc) best = { k, p, seen, sc };
  });
  return best;
}
function bhSubmit() {
  const n = BH.lv, bugs = BHL(n).bugs, r = bhRec(n), t = BH.title.trim().slice(0, 300);
  if (!t) { toast('Bug-ın başlığını yaz.'); return; }
  if (!BH.sev) { toast('Severity seç.'); return; }
  if (BH.edit && r.f[BH.edit]) {
    Object.assign(r.f[BH.edit], { t, s: BH.sev, p: bhParts(t, bugs[BH.edit]) });
    BH.fb = { kind: 'edit', k: BH.edit }; Object.assign(BH, { edit: null, title: '', sev: '' });
  } else {
    const m = bhFind(n, t);
    if (!m) { r.miss++; BH.fb = { kind: 'miss' }; }
    else if (r.f[m.k]) BH.fb = { kind: 'dup', k: m.k };
    else if (!m.seen) BH.fb = { kind: 'gone' };
    else { r.f[m.k] = { t, s: BH.sev, p: m.p, at: bhSec() }; BH.fb = { kind: 'found', k: m.k }; Object.assign(BH, { title: '', sev: '' }); }
  }
  bhDoc().last = n; Store.changed('bh');
}
function bhHint() {
  const r = bhRec(BH.lv), k = Object.keys(BHL(BH.lv).bugs).find(x => !r.f[x] && !r.h.includes(x));
  if (!k) { toast('Tapılmayan bug-ların hamısı üçün ipucu artıq açıqdır — siyahıya bax.'); return; }
  r.h.push(k); Store.changed('bh'); toast('İpucu tapıntılar siyahısında açıldı.');
}
function bhMd(n) {
  const L = BHL(n), r = bhRec(n), ks = Object.keys(L.bugs), got = ks.filter(k => r.f[k]);
  return [`## Test sessiyası: Mini Store ${L.build} — ${L.name}`, '', `**Charter:** ${L.charter}`, `**Timebox:** ${L.min} dəq · **Sərf olunan vaxt:** ${n === BH.lv ? bhClock() : '—'}`, '',
    `**Tapılan bug-lar (${got.length}/${ks.length}):**`].concat(got.length ? got.map((k, i) => `${i + 1}. ${r.f[k].t} — Severity: ${r.f[k].s}`) : ['—'],
    ['', `**İpucu:** ${r.h.length} · **Uyğun gəlməyən qeydlər:** ${r.miss}`, `**Qeydlər:** ${r.notes.trim() || '—'}`]).join('\n');
}
function bhPickHTML(cur) {
  return BHD.levels.map(l => {
    const open = bhOpen(l.id), got = open ? bhFound(l.id) : 0, all = bhStars(l.id).every(Boolean);
    return `<button class="chip${l.id === cur ? ' acc' : all ? ' pass' : ''}" data-act="bh-open" data-lv="${l.id}"${open ? '' : ` aria-label="Səviyyə ${l.id}: bağlıdır"`}>${open ? '' : icon('lock')}${l.id} · ${esc(l.name)}${got ? ` <span class="bh-n">${got}/${Object.keys(l.bugs).length}</span>` : ''}</button>`;
  }).join('');
}
function bhLvHTML() {
  const n = BH.lv, L = BHL(n), k = Object.keys(L.bugs).length, got = bhFound(n);
  return `<div class="card bh-lv"><div class="sm-id">Səviyyə ${n} · <span lang="en">Mini Store ${L.build}</span> · kəşfiyyat sessiyası</div><h2 class="sm-t">${esc(L.name)}</h2>
    <p class="sm-p"><b>Charter:</b> ${esc(L.charter)}</p>
    <div class="bh-meta"><span class="chip">${icon('clock')}Timebox: ${L.min} dəq</span><span class="chip bh-time${bhSec() > L.min * 60 ? ' warn' : ''}" id="bh-time" title="Bu sessiyada keçən vaxt">${bhClock()}</span>
      <span class="chip${got === k ? ' pass' : ''}">${icon('bug')}${got}/${k} tapılıb</span>${bhStarsHTML(bhStars(n))}</div>
    <details class="bh-d" data-open="bh-spec"${OPEN['bh-spec'] === false ? '' : ' open'}><summary>Tələblər: build ${L.build} necə işləməlidir</summary>
      <ol class="bh-spec">${BHD.spec.concat(L.add || []).map(s => `<li>${esc(s)}</li>`).join('')}</ol><p class="muted bh-p">Bug-ı tələblə əsaslandır: hansı qaydanı pozur?</p></details>
    <details class="bh-d" data-open="bh-tips"${OPEN['bh-tips'] ? ' open' : ''}><summary>Bu səviyyənin texnikaları</summary><ul class="bh-spec">${L.tips.map(s => `<li>${esc(s)}</li>`).join('')}</ul></details>
    <div class="row bh-acts"><button class="btn sm" data-act="bh-hint"${got === k ? ' disabled' : ''}>${icon('bulb')}İpucu</button><button class="btn sm ghost" data-act="bh-reset">${icon('refresh')}Mağazanı sıfırla</button><button class="btn sm ghost" data-act="bh-restart">${icon('trash')}Sessiyanı yenidən başla</button></div></div>`;
}
function bhFormHTML() {
  const ed = BH.edit && BHL(BH.lv).bugs[BH.edit];
  return `<div class="sm-fb-h">${ed ? 'Başlığı düzəlt' : 'Tapıntını qeyd et'}</div>
    ${ed ? `<p class="bh-p"><b>${esc(ed.t)}</b></p>` : '<p class="muted bh-p">Bug-ı görəndə — ekran və ya DevTools onu göstərərkən — başlığını yaz və severity seç (12.2, 12.3).</p>'}
    <input class="field bh-in" data-bh-title value="${esc(BH.title)}" placeholder="[harada] + [nə baş verir] + [hansı şərtdə]" autocomplete="off" spellcheck="false" aria-label="Bug-ın başlığı">
    <label class="br-f"><span class="br-l">Severity</span><select class="field br-sel" data-bh-sev><option value="">— seç —</option>${BR_SEV.map(o => `<option${BH.sev === o ? ' selected' : ''}>${o}</option>`).join('')}</select></label>
    <div class="row"><button class="btn primary" data-act="bh-log">${icon(ed ? 'check' : 'bug')}${ed ? 'Yadda saxla' : 'Qeyd et'}</button>${ed ? '<button class="btn ghost" data-act="bh-noedit">Ləğv et</button>' : ''}</div>
    <div id="bh-fb" class="sm-fb" aria-live="polite">${bhFbHTML()}</div>`;
}
const bhRows = (p, b) => [['Harada', p[0]], ['Nə baş verir', p[1]]].concat(b.when ? [['Hansı şərtdə', p[2]]] : [])
  .map(([t, ok]) => `<li>${smMark(!!ok)}<div><b>${t}</b>${ok ? '' : ' — başlıqda yoxdur'}</div></li>`).join('');
function bhFbHTML() {
  const f = BH.fb; if (!f) return '';
  const n = BH.lv, L = BHL(n), b = f.k && L.bugs[f.k];
  if (f.kind === 'miss') return `<div class="sm-state off">${icon('x')}Bu başlıq build ${L.build}-in heç bir bug-ına uyğun gəlmədi.</div>
    <ul class="bh-spec"><li>Formul: [harada] + [nə baş verir] + [hansı şərtdə] (12.2).</li><li>Düymə, sahə və mesajların adını ekrandakı kimi, ingiliscə yaz; rəqəmləri də yaz.</li><li>Əmin deyilsənsə, tələblərə bax: hansı qayda pozulur?</li></ul>`;
  if (f.kind === 'gone') return `<div class="sm-state off">${icon('eye')}Başlıq bu build-in bug-larından birinə bənzəyir, amma onun sübutu indi nə ekranda, nə də DevTools-da görünür. Bug-ı yenidən təkrarla və ekran onu göstərərkən qeyd et: sübutsuz bug report qəbul olunmur (12.8).</div>`;
  if (f.kind === 'dup') return `<div class="sm-state">${icon('check')}Bu bug artıq siyahıdadır: ${esc(b.t)}</div>`;
  const rec = bhRec(n).f[f.k]; if (!rec) return '';
  const sevOk = b.sev.includes(rec.s), k = Object.keys(L.bugs).length, got = bhFound(n), next = BHL(n + 1);
  return `<div class="sm-good">${icon('check')}${f.kind === 'edit' ? 'Başlıq yeniləndi' : 'Tapıldı'}</div><p class="bh-p"><b>${esc(b.t)}</b></p>
    <div class="sm-fb-h">Başlıq: [harada] + [nə baş verir] + [hansı şərtdə]</div><ul class="sm-rows">${bhRows(rec.p, b)}</ul>
    <div class="sm-st ${sevOk ? 'ok' : 'no'}">${smMark(sevOk)}<div><b>Severity: ${esc(rec.s)}</b> — ${esc(b.sevWhy)}</div></div>
    <details class="cmp-why sm-model"><summary>${icon('eye')}Niyə bug-dır? Nümunə başlıq</summary><p>${esc(b.why)}</p><p><b>Nümunə başlıq:</b> ${esc(b.model)}</p></details>
    ${f.kind === 'found' && next && got === BHD.need ? `<div class="sm-state ok">${icon('star')}Səviyyə ${next.id} açıldı: ${esc(next.name)}. Bu build-in qalan bug-larını da tapa bilərsən.</div>` : ''}
    ${f.kind === 'found' && got === k ? `<div class="sm-state ok">${icon('check')}Build ${L.build}-in bütün bug-ları tapıldı. Sessiya vərəqini doldur${next ? `, sonra səviyyə ${next.id}-ə keç` : ''}.</div>` : ''}`;
}
function bhListHTML() {
  const n = BH.lv, L = BHL(n), r = bhRec(n), ks = Object.keys(L.bugs), next = BHL(n + 1);
  const li = ks.map((k, i) => {
    const f = r.f[k], b = L.bugs[k];
    if (!f) return `<li class="bh-q"><span class="bh-i">${i + 1}</span><div><b>Hələ tapılmayıb</b>${r.h.includes(k) ? `<span class="bh-hint">${icon('bulb')}${esc(b.hint)}</span>` : ''}</div></li>`;
    const sevOk = b.sev.includes(f.s), tOk = bhPartsOk(f.p);
    return `<li class="bh-ok"><span class="bh-i">${icon('check')}</span><div><b>${esc(b.t)}</b><span class="bh-mine">Sənin başlığın: ${esc(f.t)}</span>
      <span class="bh-tags"><span class="chip ${tOk ? 'pass' : 'warn'}">${tOk ? 'başlıq tamdır' : 'başlıq natamamdır'}</span><span class="chip ${sevOk ? 'pass' : 'warn'}">${esc(f.s)}</span>
        <button class="btn sm ghost" data-act="bh-edit" data-k="${k}">${icon('pencil')}Düzəlt</button></span></div></li>`;
  }).join('');
  return `<div class="sm-fb-h">Tapıntılar: ${bhFound(n)}/${ks.length}</div><ul class="bh-fl">${li}</ul>
    <p class="muted bh-p bh-legend">${bhStarsHTML(bhStars(n))}<span>Üç ulduz: hamısı tapılıb, hər başlıq tamdır, hər severity qəbul olunur.${r.miss ? ` Uyğun gəlməyən qeydlər: ${r.miss}.` : ''}</span></p>
    ${next && bhOpen(next.id) ? `<div class="row"><button class="btn" data-act="bh-open" data-lv="${next.id}">${icon('arrow')}Səviyyə ${next.id}: ${esc(next.name)}</button></div>` : ''}
    <div class="sm-fb-h bh-sh">Test sessiyası vərəqi <span lang="en">(test session sheet)</span></div>
    <label class="br-f"><span class="br-l">Qeydlər: nəyi yoxladın, hansı suallar yarandı, növbəti sessiya üçün ideyalar</span><textarea class="field br-ta" data-bh-notes rows="3">${esc(r.notes)}</textarea></label>
    <pre class="rel-md" id="bh-md">${esc(bhMd(n))}</pre>
    <div class="row"><button class="btn" data-act="bh-copy">${icon('copy')}Markdown kimi kopyala</button></div>`;
}
function bhRedraw() {
  [['bh-lv', bhLvHTML], ['bh-form', bhFormHTML], ['bh-list', bhListHTML], ['bh-pick', () => bhPickHTML(BH.lv)]].forEach(([id, f]) => { const el = document.getElementById(id); if (el) el.innerHTML = f(); });
}
function vHunt(v) {
  const want = +S.params.lv, n = BHL(want) ? want : BH.lv || bhDefault(), L = BHL(n);
  setHeader({ back: true, kicker: 'Bug ovu', name: `Səviyyə ${n} · ${L.name}` });
  const head = `<p class="muted sm-intro">${esc(BHD.intro)}</p><div class="sm-pick" id="bh-pick">${bhPickHTML(n)}</div>`;
  if (!bhOpen(n)) {
    const p = BHL(n - 1);
    v.innerHTML = `${head}<div class="card bh-lock">${icon('lock')}<div><b>Səviyyə ${n} hələ bağlıdır</b><span>Səviyyə ${p.id}-də (${esc(p.name)}) ən azı ${BHD.need} bug tap: indi ${bhFound(p.id)}/${Object.keys(p.bugs).length}.</span></div>
      <button class="btn sm" data-act="bh-open" data-lv="${p.id}">${icon('arrow')}Səviyyə ${p.id}</button></div>`;
    return;
  }
  if (SM.bh !== n) bhStart(n);
  v.innerHTML = `${head}<div id="bh-lv">${bhLvHTML()}</div><div class="sm-dev" id="sm-dev">${smDevHTML()}</div>${dvtBoxHTML()}
    <div class="card bh-form" id="bh-form">${bhFormHTML()}</div><div class="card bh-list" id="bh-list">${bhListHTML()}</div>`;
  bhTimer();
}
const bhLinkHTML = s => s.bh ? `<div class="sm-link"><div class="srt-k">${icon('target')}Bug ovu</div><p class="srt-hint">Bu bölmənin texnikası ilə Mini Store-un yeni build-ində gizli bug-ları tap: charter, timebox, tələblər və sübutla qeyd.</p>
  <div class="sm-links">${s.bh.map(n => `<button class="btn sm" data-act="bh-open" data-lv="${n}"><b>Səviyyə ${n}</b> ${esc(BHL(n).name)}</button>`).join('')}</div></div>` : '';
/* ---------- code tracer (trace.json): JavaScript runs line by line with its variables and console; a Playwright test runs
   against the practice store's shop, its lines coloured by role (locator, action, assertion) ---------- */
const TR = {}; // steps taken per program (session only)
const trById = {}, TR_LIST = [];
CHAPTERS.forEach(c => c.sections.forEach(s => (s.tr || []).forEach(p => { trById[p.id] = p; TR_LIST.push({ sid: s.id, p }); })));
const TR_URL = { login: '/', products: '/inventory.html', cart: '/cart.html', info: '/checkout-step-one.html', overview: '/checkout-step-two.html', complete: '/checkout-complete.html' };
const trHTML = s => (s.tr || []).map(p => `<div class="tr" data-tr="${p.id}">${trInner(p.id)}</div>`).join('');
function trRedraw(id) { const el = document.querySelector(`[data-tr="${id}"]`); if (el) el.innerHTML = trInner(id); }
function trCheck(st, c) {
  const nf = 'element(s) not found';
  if (c.expect === 'url') { const u = TR_URL[st.page]; return { ok: new RegExp(c.re).test(u), m: 'toHaveURL', exp: `/${c.re}/`, got: `"${u}"` }; }
  if (c.expect === 'error') return { ok: st.err.includes(c.text), m: 'toContainText', exp: `"${c.text}"`, got: st.err ? `"${st.err}"` : nf };
  if (c.expect === 'badge') { const n = st.page === 'login' ? 0 : st.cart.length; return { ok: String(n) === c.text, m: 'toHaveText', exp: `"${c.text}"`, got: n ? `"${n}"` : nf }; }
  const ok = c.expect === 'visible' ? SM_PAGES[st.page] === c.text : st.page === 'products' && st.cart.includes(c.item); // btn: the item's Remove button
  return { ok, m: 'toBeVisible', exp: 'visible', got: ok ? 'visible' : nf };
}
// replay the first i steps; a failed expect ends a Playwright test there, as the test runner does
function trRun(p, i) {
  const r = { vars: {}, changed: [], out: [], lines: new Set(), checks: [], st: null, stop: 0 };
  for (let k = 0; k < i; k++) {
    const s = p.steps[k]; r.lines.add(s.l); r.changed = Object.keys(s.v || {});
    (s.x || []).forEach(n => { delete r.vars[n]; });
    Object.assign(r.vars, s.v);
    if (s.o !== undefined) r.out.push(s.o);
    if (s.a) {
      if (s.a.ev === 'goto') r.st = smFresh({ page: 'login' });
      else if (s.a.ev === 'type') r.st.f[s.a.f] = s.a.v;
      else smApply(r.st, Object.assign({ where: 'products' }, s.a), {});
    }
    if (s.c) { const c = Object.assign({ l: s.l }, trCheck(r.st, s.c)); r.checks.push(c); if (!c.ok) { r.stop = k + 1; break; } }
  }
  return r;
}
const trLast = p => trRun(p, p.steps.length).stop || p.steps.length;
function trInner(id) {
  const p = trById[id], N = trLast(p), i = Math.min(TR[id] || 0, N), r = trRun(p, i), cur = i ? p.steps[i - 1] : null, pw = p.lang === 'pw';
  const lines = p.hl.map((h, k) => {
    const n = k + 1, chk = r.checks.filter(c => c.l === n).pop();
    return `<span class="tr-ln${cur && cur.l === n ? ' cur' : ''}${r.lines.has(n) ? ' run' : ''}${chk ? (chk.ok ? ' ok' : ' bad') : ''}"><span class="tr-no">${n}</span>${h || ' '}</span>`;
  }).join('');
  const btn = (d, label, on, cls) => `<button class="btn sm${cls ? ' ' + cls : ''}" data-act="tr" data-tr="${id}" data-d="${d}"${on ? '' : ' disabled'}>${label}</button>`;
  const ctl = `<div class="row tr-ctl">${btn('0', icon('refresh') + 'Başa', i, 'ghost')}${btn('-1', icon('back') + 'Geri', i)}${btn('1', (i ? 'Növbəti addım' : 'Başla') + icon('chev'), i < N, 'primary')}${btn('end', 'Sona', i < N, 'ghost')}<span class="tr-pos">${i}/${N}</span></div>`;
  const note = `<div class="tr-note">${cur ? esc(cur.n || `Sətir ${cur.l} icra olundu.`) : '“Başla” düyməsinə bas: kod sətir-sətir icra olunacaq.'}</div>`;
  let panes;
  if (pw) {
    const failed = r.checks.some(c => !c.ok);
    const checks = r.checks.map(c => `<div class="tr-chk">${smMark(c.ok)}<div>Sətir ${c.l}: <code>${c.m}</code>${c.ok ? ' — keçdi' : `<pre class="tr-err">Error: expect(${c.m === 'toHaveURL' ? 'page' : 'locator'}).${c.m}(expected)\nExpected: ${esc(c.exp)}\nReceived: ${esc(c.got)}</pre>`}</div></div>`).join('');
    panes = `<div class="tr-box"><div class="tr-h">Brauzer · Məşq mağazası modeli</div><div class="tr-url">${r.st ? TR_URL[r.st.page] : 'about:blank'}</div>
        ${r.st ? `<div class="sm-dev tr-dev" inert>${smDevHTML(r.st)}</div>` : '<div class="tr-empty tr-blank">Səhifə hələ açılmayıb</div>'}</div>
      <div class="tr-box"><div class="tr-h">Test nəticəsi</div>${checks || '<div class="tr-empty">Hələ yoxlama yoxdur.</div>'}
        ${i === N ? `<div class="tr-sum ${failed ? 'bad' : 'ok'}">${failed ? '1 failed' : '1 passed'}</div>` : ''}</div>`;
  } else {
    const names = Object.keys(r.vars);
    panes = `<div class="tr-box"><div class="tr-h">Dəyişənlər</div>${names.length ? `<table class="tr-vars">${names.map(n => `<tr${r.changed.includes(n) ? ' class="ch"' : ''}><td>${esc(n)}</td><td>${esc(r.vars[n])}</td></tr>`).join('')}</table>` : '<div class="tr-empty">Hələ yoxdur.</div>'}</div>
      <div class="tr-box"><div class="tr-h">Konsol</div><pre class="tr-out">${r.out.map(esc).join('\n')}</pre></div>`;
  }
  return `<div class="srt-k">${icon('play')}Kod izləyicisi · ${esc(p.title)}</div>
    <p class="srt-hint">${pw ? 'Testi addım-addım icra et: hər sətirdə brauzerdə nə baş verdiyini və yoxlamanın nəticəsini gör.' : 'Kodu addım-addım icra et: hər addımda işləyən sətir, dəyişənlərin dəyəri və konsol görünür.'}</p>
    ${pw ? '<div class="tr-legend"><span class="tr-loc">lokator</span> elementi tapır · <span class="tr-act">hərəkət</span> onunla nə edir · <span class="tr-as">yoxlama</span> nəticəni yoxlayır</div>' : ''}
    <pre class="code tr-code">${lines}</pre>${ctl}${note}<div class="tr-panes">${panes}</div>`;
}
/* ---------- Playwright practice (playwright.json): the reader's own locators and tests, run against the practice store.
   The code is parsed, never eval'd: a subset of Playwright's API (page, locators, actions, web-first assertions) with its
   strict mode, timeouts and error messages. The shop's DOM gets saucedemo's data-test attributes, ids and classes, so
   the book's code from 19.6 runs as written ---------- */
const PWD = BOOK.playwright;
const pwTaskById = Object.fromEntries(PWD.tasks.map(t => [t.id, t]));
const pwLocById = Object.fromEntries(PWD.locators.map(l => [l.id, l]));
const PW_HOSTS = ['www.saucedemo.com', 'saucedemo.com', 'ministore.test'];
const PW_SLUG = { backpack: 'sauce-labs-backpack', bikelight: 'sauce-labs-bike-light', bolt: 'sauce-labs-bolt-t-shirt', fleece: 'sauce-labs-fleece-jacket', onesie: 'sauce-labs-onesie', redshirt: 'test.allthethings()-t-shirt-(red)' };
const PW = { tab: 'loc', loc: PWD.locators[0].id, task: PWD.tasks[0].id, st: null, pick: false, q: '', alts: null, run: null, ti: 0, step: -1, shot: null }; // session only
const pwDoc = () => Store.doc('pw'); // the reader's code per task, done tasks and locators
const pwCode = id => { const c = pwDoc().code[id]; return typeof c === 'string' ? c : pwTaskById[id].code.join('\n'); };
// saucedemo's test hooks on the shop's elements: [selector, data-test, id]
const PW_ATTR = [['[data-sm-f="user"]', 'username', 'user-name'], ['[data-sm-f="pass"]', 'password', 'password'], ['[data-sm-f="first"]', 'firstName', 'first-name'],
  ['[data-sm-f="last"]', 'lastName', 'last-name'], ['[data-sm-f="zip"]', 'postalCode', 'postal-code'], ['[data-e="login"]', 'login-button', 'login-button'],
  ['.sm-err span', 'error'], ['.sm-err button', 'error-button'], ['.sm-title', 'title'], ['.sm-cart', 'shopping-cart-link'], ['.sm-badge', 'shopping-cart-badge'],
  ['.sm-sort', 'product-sort-container'], ['.sm-item', 'inventory-item'], ['.sm-name', 'inventory-item-name'], ['.sm-price', 'inventory-item-price'],
  ['[data-e="checkout"]', 'checkout', 'checkout'], ['.sm-acts [data-e="shop"]', 'continue-shopping', 'continue-shopping'], ['.sm-menu [data-e="shop"]', 'inventory-sidebar-link', 'inventory_sidebar_link'],
  ['[data-e="logout"]', 'logout-sidebar-link', 'logout_sidebar_link'], ['[data-e="reset"]', 'reset-sidebar-link', 'reset_sidebar_link'], ['[data-e="menu"]', '', 'react-burger-menu-btn'],
  ['[data-e="cancel"]', 'cancel', 'cancel'], ['[data-e="continue"]', 'continue', 'continue'], ['[data-e="finish"]', 'finish', 'finish'], ['[data-e="home"]', 'back-to-products', 'back-to-products'],
  ['.sm-done-h', 'complete-header'], ['.sm-done-p', 'complete-text']];
const PW_CLS = [['.sm-badge', 'shopping_cart_badge'], ['.sm-cart', 'shopping_cart_link'], ['.sm-title', 'title'], ['.sm-item', 'inventory_item'], ['.sm-name', 'inventory_item_name'],
  ['.sm-price', 'inventory_item_price'], ['.sm-err', 'error-message-container'], ['.sm-logo', 'app_logo']];
function pwDecorate(root) {
  PW_ATTR.forEach(([sel, dt, id]) => $$(sel, root).forEach(el => { if (dt) el.setAttribute('data-test', dt); if (id) el.id = id; }));
  PW_CLS.forEach(([sel, c]) => $$(sel, root).forEach(el => el.classList.add(c)));
  $$('[data-e="add"],[data-e="remove"]', root).forEach(el => { const t = (el.dataset.e === 'add' ? 'add-to-cart-' : 'remove-') + PW_SLUG[el.dataset.item]; el.setAttribute('data-test', t); el.id = t; });
  $$('.sm-done-h', root).forEach(el => { el.setAttribute('role', 'heading'); el.setAttribute('aria-level', '2'); });
  return root;
}
// the settings page (19.18, 19.19): the kinds of element the shop has none of. https://ministore.test/settings.html exists only in this model
const PW_W_URL = { settings: '/settings.html', rules: '/rules.html' };
const PW_ORDERS = [{ id: 1001, total: 45.5 }, { id: 1002, total: 120 }];
const pwW0 = () => ({ news: false, sms: true, country: 'az', tip: false, terms: false, q: '', result: '', file: 'Fayl seçilməyib', account: 'Hesab aktivdir', pay: 'Ödəniş gözləyir', orders: null });
function pwSetHTML(w) {
  const o = w.orders, ck = (id, k, l) => `<div class="pw-w-row"><input type="checkbox" id="${id}" data-w-c="${k}"${w[k] ? ' checked' : ''}><label for="${id}">${l}</label></div>`;
  const opt = (v, l) => `<option value="${v}"${w.country === v ? ' selected' : ''}>${l}</option>`;
  const alert = t => `<div class="sm-err" role="alert"><span>${esc(t)}</span></div>`;
  const orders = !o ? '' : o.k === 'wait' ? '<p class="pw-w-note">Yüklənir…</p>' : o.k === 'off' ? alert('İnternet bağlantısı yoxdur') : o.k === 'err' ? alert(`Sifarişlər yüklənmədi (${o.st})`)
    : o.k === 'empty' ? '<p data-test="orders-empty">Sifariş yoxdur</p>' : `<ul class="pw-w-list" data-test="orders-list">${o.list.map(x => `<li>Sifariş ${esc(x)}</li>`).join('')}</ul>`;
  return `<div class="sm-ph"><h2 class="sm-title" data-test="title">Ayarlar</h2></div><div class="pw-w">
    <section class="pw-w-sec">${ck('w-news', 'news', 'Xəbərlər gəlsin')}${ck('w-sms', 'sms', 'SMS bildirişləri')}
      <div class="pw-w-row"><label for="w-country">Ölkə</label><select class="sm-sort" id="w-country" data-w-s="country">${opt('az', 'Azərbaycan')}${opt('ge', 'Gürcüstan')}${opt('tr', 'Türkiyə')}</select></div>
      <div class="pw-w-row"><button class="sm-btn" data-w="tip">Kömək</button><button class="sm-btn" data-w="terms">Şərtlər</button></div>
      ${w.tip ? '<div class="pw-w-tip" role="tooltip">Bildirişləri bu səhifədə seçirsən</div>' : ''}
      ${w.terms ? '<div class="pw-w-modal" role="dialog" aria-label="Şərtlər"><p>Çatdırılma 3 iş günü çəkir.</p><button class="sm-btn" data-w="terms-x">Bağla</button></div>' : ''}
      <input class="sm-in" data-w-f="q" placeholder="Məhsul axtar" value="${esc(w.q)}" autocomplete="off">
      ${w.result ? `<p data-test="search-result">${esc(w.result)}</p>` : ''}</section>
    <section class="pw-w-sec"><div class="pw-w-row"><label for="w-cv">CV faylı</label><input type="file" id="w-cv" data-w-file="1"></div><p data-test="file-status">${esc(w.file)}</p></section>
    <section class="pw-w-sec"><div class="pw-w-row"><button class="sm-btn rm" data-w="delete">Hesabı sil</button></div><p data-test="account-status">${esc(w.account)}</p></section>
    <div class="pw-w-frame" id="pay" title="Ödəniş" src="https://pay.ministore.test/" data-frame="1"><span class="pw-w-note">iframe · pay.ministore.test</span><button class="sm-btn main" data-w="pay">Ödə</button><p data-test="pay-status">${esc(w.pay)}</p></div>
    <section class="pw-w-sec"><a href="/rules.html" target="_blank" data-w="popup">Çatdırılma qaydaları</a></section>
    <section class="pw-w-sec"><div class="pw-w-row"><button class="sm-btn" data-w="orders">Sifarişləri yüklə</button></div>${orders}</section></div>`;
}
const PW_RULES_HTML = '<div class="sm-ph"><h2 class="sm-title">Çatdırılma qaydaları</h2></div><div class="pw-w"><p data-test="rules-text">Sifariş 3 iş günündə çatdırılır.</p></div>';
function pwDom(st) {
  const root = document.createElement('div');
  if (st.w || st.page === 'rules') { root.innerHTML = st.w ? pwSetHTML(st.w) : PW_RULES_HTML; return root; }
  root.innerHTML = smDevHTML(st); return pwDecorate(root);
}
const PW_CLOSED = () => PwErr('Error: Target page, context or browser has been closed', 'Səhifə bağlanıb: bağlandıqdan sonra ona müraciət etmək olmur.');
const pwRootOf = (env, loc) => { if (loc.pg ? loc.pg.closed : env.closed) throw PW_CLOSED(); return pwDom(loc.pg ? loc.pg.st : env.st); }; // a popup is its own document
// ---- the locator engine: ARIA role and accessible name, text, placeholder, label, test id (data-test), CSS and XPath
function PwErr(msg, hint, line) { const e = new Error(msg); e.pw = 1; e.hint = hint || ''; if (line) e.line = line; return e; }
const pwNorm = s => String(s == null ? '' : s).replace(/\s+/g, ' ').trim();
const pwHidden = el => !!el.closest('[hidden],[aria-hidden="true"]');
const PW_IN = { button: 'button', submit: 'button', reset: 'button', image: 'button', file: 'button', checkbox: 'checkbox', radio: 'radio', range: 'slider', number: 'spinbutton', search: 'searchbox' };
function pwRole(el) {
  const r = el.getAttribute('role'); if (r) return r.trim().split(/\s+/)[0];
  const t = el.tagName.toLowerCase();
  if (t === 'input') return el.type === 'hidden' || el.type === 'password' ? null : PW_IN[el.type] || 'textbox'; // a password field has no role
  if (/^h[1-6]$/.test(t)) return 'heading';
  return { button: 'button', a: el.hasAttribute('href') ? 'link' : null, textarea: 'textbox', select: el.multiple || el.size > 1 ? 'listbox' : 'combobox', option: 'option',
    ul: 'list', ol: 'list', li: 'listitem', img: el.getAttribute('alt') === '' ? 'presentation' : 'img', table: 'table', tr: 'row', td: 'cell', th: 'columnheader', nav: 'navigation', p: 'paragraph' }[t] || null;
}
const PW_ROLES = ['alert', 'button', 'cell', 'checkbox', 'columnheader', 'combobox', 'dialog', 'heading', 'img', 'link', 'list', 'listbox', 'listitem', 'navigation', 'option', 'paragraph', 'radio', 'row', 'searchbox', 'slider', 'spinbutton', 'table', 'textbox', 'tooltip'];
const PW_TEXT_NAME = /^(button|link|heading|option|cell|columnheader|checkbox|radio|row|tooltip)$/;
// a frame is another document: its text is not the text of the elements around it
const pwOwnText = el => { if (el.hasAttribute('data-frame')) return ''; if (!el.querySelector('[data-frame]')) return el.textContent; const c = el.cloneNode(true); $$('[data-frame]', c).forEach(x => x.remove()); return c.textContent; };
const pwTextOf = el => el.tagName === 'INPUT' ? (/^(submit|button|reset)$/.test(el.type) ? el.value : '') : pwOwnText(el);
const pwLabelFor = el => el.id ? el.getRootNode().querySelector(`label[for="${CSS.escape(el.id)}"]`) : null;
function pwName(el) {
  const al = el.getAttribute('aria-label'); if (al && al.trim()) return pwNorm(al);
  const t = el.tagName.toLowerCase();
  if (t === 'input' && /^(submit|button|reset)$/.test(el.type)) return pwNorm(el.value);
  if (t === 'input' || t === 'textarea' || t === 'select') { const lb = pwLabelFor(el); return pwNorm(lb ? lb.textContent : el.getAttribute('placeholder') || el.getAttribute('title')); }
  if (t === 'img') return pwNorm(el.getAttribute('alt'));
  return PW_TEXT_NAME.test(pwRole(el) || '') ? pwNorm(pwTextOf(el)) : pwNorm(el.getAttribute('title'));
}
// Playwright's text matching: whitespace normalized; a case-insensitive substring, or the whole string with exact
function pwMatch(v, s, exact) { s = pwNorm(s); if (v instanceof RegExp) return v.test(s); return exact ? s === pwNorm(v) : s.toLowerCase().includes(pwNorm(v).toLowerCase()); }
function pwQuery(ctx, s) {
  const all = () => $$('*', ctx).filter(el => !pwHidden(el));
  switch (s.k) {
    case 'css': {
      if (/^(xpath=|\/\/|\.\.)/.test(s.v)) { // XPath, relative to the scope
        const xp = s.v.replace(/^xpath=/, ''), out = [];
        let r; try { r = document.evaluate(xp.startsWith('/') ? '.' + xp : xp, ctx, null, XPathResult.ORDERED_NODE_SNAPSHOT_TYPE, null); } catch (e) { throw PwErr(`Error: SyntaxError: Failed to execute 'evaluate': The string '${xp}' is not a valid XPath expression.`, 'XPath yazılışı səhvdir. Məsələn: //button[@id="login-button"]'); }
        for (let i = 0; i < r.snapshotLength; i++) if (r.snapshotItem(i).nodeType === 1) out.push(r.snapshotItem(i));
        return out;
      }
      if (/:(has-text|text|visible)\(|>>/.test(s.v)) throw PwErr(`Error: ${s.v} — bu modeldə Playwright-ın CSS genişlənmələri yoxdur`, 'Sadə CSS yaz, mətnlə seçmək üçün .filter({ hasText: … }) işlət.');
      try { return $$(s.v, ctx).filter(el => !pwHidden(el)); } catch (e) { throw PwErr(`Error: Unexpected token while parsing css selector "${s.v}"`, 'CSS selektoru səhvdir: dırnaqları və mötərizələri yoxla. Məsələn: [data-test="error"]'); }
    }
    case 'role': return all().filter(el => pwRole(el) === s.role && (s.name === undefined || pwMatch(s.name, pwName(el), s.exact))
      && (s.level === undefined || +(el.getAttribute('aria-level') || el.tagName.slice(1)) === s.level));
    case 'text': { const m = all().filter(el => !/^(SELECT|OPTION)$/.test(el.tagName) && pwTextOf(el).trim() && pwMatch(s.v, pwTextOf(el), s.exact)); return m.filter(el => !m.some(o => o !== el && el.contains(o))); }
    case 'ph': return all().filter(el => el.hasAttribute('placeholder') && pwMatch(s.v, el.getAttribute('placeholder'), s.exact));
    case 'label': return all().filter(el => { const al = el.getAttribute('aria-label'), lb = pwLabelFor(el); return (al && pwMatch(s.v, al, s.exact)) || (lb && pwMatch(s.v, lb.textContent, s.exact)); });
    case 'testid': return all().filter(el => el.hasAttribute('data-test') && (s.v instanceof RegExp ? s.v.test(el.getAttribute('data-test')) : el.getAttribute('data-test') === s.v));
  }
  return [];
}
function pwResolve(loc, root, entered) {
  let set = [root]; const frames = entered || new Set(); // the frames a {k:'frame'} step has gone into
  for (const s of loc.steps) {
    if (s.k === 'nth') { const el = set[s.i < 0 ? set.length + s.i : s.i]; set = el ? [el] : []; continue; }
    if (s.k === 'filter') {
      set = set.filter(el => (s.has === undefined || pwMatch(s.has, pwOwnText(el), false)) && (s.hasNot === undefined || !pwMatch(s.hasNot, pwOwnText(el), false)) && (!s.inner || pwResolve(s.inner, el, frames).length > 0));
      continue;
    }
    if (s.k === 'frame') { set = set.filter(el => el.hasAttribute('data-frame')); set.forEach(f => frames.add(f)); continue; }
    const out = new Set(); set.forEach(ctx => pwQuery(ctx, s).forEach(el => { const f = el.parentElement && el.parentElement.closest('[data-frame]'); if (!f || frames.has(f)) out.add(el); }));
    set = [...out].sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING) ? -1 : 1);
  }
  return set;
}
const pwLoc = (steps, desc, pg) => ({ $loc: 1, steps, desc, pg });
function pwFmt(v) { // a value as Playwright prints it in a locator
  if (v instanceof RegExp) return String(v);
  if (typeof v === 'string') return `'${v.replace(/\\/g, '\\\\').replace(/'/g, "\\'")}'`;
  if (Array.isArray(v)) return `[${v.map(pwFmt).join(', ')}]`;
  if (v && typeof v === 'object') return v.$loc ? v.desc : `{ ${Object.entries(v).map(([k, x]) => `${k}: ${pwFmt(x)}`).join(', ')} }`;
  return String(v);
}
const pwOuter = el => { const a = el.getAttribute('data-test'), t = pwNorm(pwTextOf(el)), n = el.tagName.toLowerCase(); return `<${n}${a ? ` data-test="${a}"` : el.id ? ` id="${el.id}"` : ''}>${t.length > 30 ? t.slice(0, 30) + '…' : t}</${n}>`; };
// locators that find this element and only it, best first (19.5: role, label, placeholder, text, test id, CSS)
function pwBest(el, root) {
  const role = pwRole(el), name = pwName(el), ph = el.getAttribute('placeholder'), al = el.getAttribute('aria-label'), dt = el.getAttribute('data-test'), txt = pwNorm(pwTextOf(el));
  const c = [];
  if (role && name) c.push(`page.getByRole(${pwFmt(role)}, { name: ${pwFmt(name)} })`, `page.getByRole(${pwFmt(role)}, { name: ${pwFmt(name)}, exact: true })`);
  if (ph) c.push(`page.getByPlaceholder(${pwFmt(ph)})`);
  if (al) c.push(`page.getByLabel(${pwFmt(al)})`);
  if (txt && txt.length < 60 && !/^(INPUT|SELECT|BUTTON)$/.test(el.tagName)) c.push(`page.getByText(${pwFmt(txt)})`, `page.getByText(${pwFmt(txt)}, { exact: true })`);
  if (role && !name) c.push(`page.getByRole(${pwFmt(role)})`);
  const item = el.closest('[data-test="inventory-item"]'), iname = item && item !== el && $('[data-test="inventory-item-name"]', item);
  if (iname) c.push(`page.getByTestId('inventory-item').filter({ hasText: ${pwFmt(iname.textContent)} })${role && name ? `.getByRole(${pwFmt(role)}, { name: ${pwFmt(name)} })` : dt ? `.getByTestId(${pwFmt(dt)})` : ''}`);
  if (dt) c.push(`page.getByTestId(${pwFmt(dt)})`);
  if (el.id) c.push(`page.locator(${pwFmt('#' + el.id)})`);
  const one = s => { try { const r = pwResolve(pwParseLoc(s), root); return r.length === 1 && r[0] === el; } catch (e) { return false; } };
  return [...new Set(c)].filter(one).slice(0, 3);
}
// ---- the language: tokens, a statement parser for test files, an evaluator over page / locator / expect objects
function pwLex(src) {
  const T = [], n = src.length; let i = 0, line = 1;
  const reOk = () => { const t = T[T.length - 1]; return !t || (t.t === 'p' && '(,=:[{;'.includes(t.v)) || (t.t === 'id' && /^(return|await)$/.test(t.v)); };
  while (i < n) {
    const c = src[i];
    if (c === '\n') { line++; i++; continue; }
    if (/\s/.test(c)) { i++; continue; }
    if (src.startsWith('//', i)) { while (i < n && src[i] !== '\n') i++; continue; }
    if (src.startsWith('/*', i)) { const j = src.indexOf('*/', i + 2); if (j < 0) throw PwErr('SyntaxError: şərh bağlanmayıb — */ yoxdur', '', line); line += src.slice(i, j).split('\n').length - 1; i = j + 2; continue; }
    if (c === "'" || c === '"' || c === '`') {
      const l0 = line; let j = i + 1, s = '', parts = null;
      for (; j < n && src[j] !== c; j++) {
        if (src[j] === '\\') { const x = src[++j]; s += { n: '\n', t: '\t' }[x] || x || ''; continue; }
        if (src[j] === '\n') { if (c !== '`') throw PwErr('SyntaxError: mətn (string) bağlanmayıb', `Mətn ${c} ilə açılıb: eyni sətirdə ${c} ilə bağla.`, l0); line++; }
        if (c === '`' && src[j] === '$' && src[j + 1] === '{') { // ${…}: its own tokens, parsed with the rest
          let d = 1, k = j + 2;
          for (; k < n && d; k++) { if (src[k] === '{') d++; else if (src[k] === '}') d--; }
          if (d) throw PwErr('SyntaxError: ${ bağlanmayıb', 'Hər ${ üçün bir } olmalıdır.', line);
          const l1 = line;
          (parts = parts || []).push(s, pwLex(src.slice(j + 2, k - 1)).map(t => Object.assign(t, { line: t.line + l1 - 1 })));
          s = ''; j = k - 1; continue;
        }
        s += src[j];
      }
      if (j >= n) throw PwErr('SyntaxError: mətn (string) bağlanmayıb', `${c} ilə açılan mətnin sonunda ${c} yoxdur.`, l0);
      T.push(parts ? { t: 'tpl', parts: parts.concat(s), line: l0 } : { t: 'str', v: s, line: l0 }); i = j + 1; continue;
    }
    if (c === '/' && reOk()) {
      let j = i + 1, cls = false;
      for (; j < n && (src[j] !== '/' || cls) && src[j] !== '\n'; j++) { if (src[j] === '\\') j++; else if (src[j] === '[') cls = true; else if (src[j] === ']') cls = false; }
      if (src[j] !== '/') throw PwErr('SyntaxError: regex bağlanmayıb', 'Regex /…/ kimi yazılır, məsələn: /inventory/', line);
      let k = j + 1; while (k < n && /[a-z]/.test(src[k])) k++;
      let re; try { re = new RegExp(src.slice(i + 1, j), src.slice(j + 1, k)); } catch (e) { throw PwErr('SyntaxError: regex düzgün deyil — ' + e.message, '', line); }
      T.push({ t: 're', v: re, line }); i = k; continue;
    }
    if (/[0-9]/.test(c) || (c === '-' && /[0-9]/.test(src[i + 1] || '') && reOk())) { const m = /^-?\d+(\.\d+)?/.exec(src.slice(i)); T.push({ t: 'num', v: +m[0], line }); i += m[0].length; continue; }
    if (/[A-Za-z_$]/.test(c)) { const m = /^[\w$]+/.exec(src.slice(i)); T.push({ t: 'id', v: m[0], line }); i += m[0].length; continue; }
    if (src.startsWith('=>', i)) { T.push({ t: 'p', v: '=>', line }); i += 2; continue; }
    if (src.startsWith('...', i)) { T.push({ t: 'p', v: '...', line }); i += 3; continue; }
    if ('(){}[],;.:='.includes(c)) { T.push({ t: 'p', v: c, line }); i++; continue; }
    throw PwErr(`SyntaxError: gözlənilməz simvol «${c}»`, '+-*<>!&|?%'.includes(c) ? 'Hesablama və müqayisə operatorları bu məşqin modelində yoxdur (real Playwright-da işləyir). Mətni `…${x}…` ilə birləşdir, yoxlamanı expect(…) ilə yaz.' : '', line);
  }
  return T;
}
function pwParser(T) {
  let i = 0;
  const peek = (o = 0) => T[i + o] || { t: 'eof', v: '', line: T.length ? T[T.length - 1].line : 1 };
  const is = (t, v, o) => { const k = peek(o); return k.t === t && (v === undefined || k.v === v); };
  const opt = (t, v) => { if (is(t, v)) { i++; return true; } return false; };
  const eat = (t, v, what) => {
    const k = peek();
    if (k.t !== t || (v !== undefined && k.v !== v)) throw PwErr(`SyntaxError: ${what || `«${v}»`} gözlənilirdi, ${k.t === 'eof' ? 'amma kod bitdi' : `«${k.t === 'str' ? `'${k.v}'` : k.v}» gəldi`}`,
      v === ')' || v === '}' ? 'Mötərizələri say: hər açılan mötərizənin bağlanan cütü olmalıdır.' : '', k.line);
    i++; return k;
  };
  // { a, b }: the opening brace is already behind us
  function namesIn() { const names = []; while (!is('p', '}')) { names.push(eat('id', undefined, 'dəyişənin adı').v); if (!opt('p', ',')) break; } eat('p', '}'); return names; }
  // ( a, { b, c } ): names and destructured objects
  function paramList() {
    const ps = []; eat('p', '(');
    while (!is('p', ')')) {
      ps.push(opt('p', '{') ? { names: namesIn() } : { name: eat('id', undefined, 'parametrin adı').v });
      if (!opt('p', ',')) break;
    }
    eat('p', ')'); return ps;
  }
  const arrowAhead = () => {
    if (is('id') && is('p', '=>', 1)) return true;
    if (!is('p', '(')) return false;
    let d = 0, j = i;
    for (; j < T.length; j++) { const t = T[j]; if (t.t === 'p' && t.v === '(') d++; else if (t.t === 'p' && t.v === ')' && !--d) break; }
    return !!T[j + 1] && T[j + 1].t === 'p' && T[j + 1].v === '=>';
  };
  function arrow(line) {
    const params = is('id') ? [{ name: T[i++].v }] : paramList();
    eat('p', '=>');
    return is('p', '{') ? { t: 'fn', params, body: block(), line } : { t: 'fn', params, expr: expr(), line };
  }
  function primary() {
    const k = peek();
    if (k.t === 'str' || k.t === 'num' || k.t === 're') { i++; return { t: 'lit', v: k.v, line: k.line }; }
    if (k.t === 'tpl') { i++; return { t: 'tpl', parts: k.parts.map(p => typeof p === 'string' ? p : pwParser(p).expr()), line: k.line }; }
    if (arrowAhead()) return arrow(k.line);
    if (k.t === 'id') {
      i++;
      if (k.v === 'true' || k.v === 'false') return { t: 'lit', v: k.v === 'true', line: k.line };
      if (k.v === 'null' || k.v === 'undefined') return { t: 'lit', v: k.v === 'null' ? null : undefined, line: k.line };
      if (k.v === 'new') { const c = eat('id', undefined, 'class-ın adı'); const args = []; if (opt('p', '(')) { while (!is('p', ')')) { args.push(expr()); if (!opt('p', ',')) break; } eat('p', ')'); } return { t: 'new', name: c.v, args, line: k.line }; }
      if (k.v === 'await') return { t: 'await', e: expr(), line: k.line };
      if (k.v === 'this') return { t: 'this', line: k.line };
      if (k.v === 'async') return arrow(k.line);
      if (k.v === 'function') throw PwErr('SyntaxError: function bu məşqin modelində yoxdur', 'Ox funksiyası yaz: async () => { … }', k.line);
      return { t: 'id', name: k.v, line: k.line };
    }
    if (opt('p', '(')) { const e = expr(); eat('p', ')'); return e; }
    if (opt('p', '{')) {
      const props = [];
      while (!is('p', '}')) {
        const key = peek(); if (key.t !== 'id' && key.t !== 'str') throw PwErr(`SyntaxError: obyektdə açar (məsələn, name) gözlənilirdi, «${key.v}» gəldi`, '', key.line);
        i++;
        if (key.t === 'id' && (is('p', ',') || is('p', '}'))) props.push([key.v, { t: 'id', name: key.v, line: key.line }]); // { token }
        else { eat('p', ':'); props.push([key.v, expr()]); }
        if (!opt('p', ',')) break;
      }
      eat('p', '}'); return { t: 'obj', props, line: k.line };
    }
    if (opt('p', '[')) { const items = []; while (!is('p', ']')) { items.push(opt('p', '...') ? { t: 'spread', e: expr() } : expr()); if (!opt('p', ',')) break; } eat('p', ']'); return { t: 'arr', items, line: k.line }; }
    throw PwErr(`SyntaxError: gözlənilməz «${k.v || 'son'}»`, '', k.line);
  }
  function expr() {
    let n = primary();
    for (;;) {
      if (opt('p', '.')) { const id = eat('id', undefined, 'metodun adı'); n = { t: 'mem', obj: n, name: id.v, line: id.line }; }
      else if (is('p', '(')) { const line = peek().line; i++; const args = []; while (!is('p', ')')) { args.push(expr()); if (!opt('p', ',')) break; } eat('p', ')'); n = { t: 'call', fn: n, args, line }; }
      else if (is('p', '[')) { i++; const ix = expr(); eat('p', ']'); n = { t: 'idx', obj: n, ix, line: ix.line }; }
      else return n;
    }
  }
  function stmt() {
    const k = peek();
    if (opt('p', ';')) return null;
    let s;
    if (is('id', 'const') || is('id', 'let') || is('id', 'var')) {
      i++;
      if (opt('p', '{')) { const names = namesIn(); eat('p', '='); const aw = opt('id', 'await'); s = { k: 'let', names, aw, e: expr() }; }
      else if (opt('p', '[')) {
        const arr = []; while (!is('p', ']')) { if (opt('p', ',')) { arr.push(null); continue; } arr.push(eat('id', undefined, 'dəyişənin adı').v); if (!opt('p', ',')) break; } eat('p', ']');
        eat('p', '='); const aw = opt('id', 'await'); s = { k: 'let', arr, aw, e: expr() };
      }
      else { const name = eat('id', undefined, 'dəyişənin adı'); if (opt('p', '=')) { const aw = opt('id', 'await'); s = { k: 'let', name: name.v, aw, e: expr() }; } else s = { k: 'let', name: name.v, e: { t: 'lit', v: undefined, line: name.line } }; }
    } else if (opt('id', 'return')) { const aw = opt('id', 'await'); s = { k: 'ret', aw, e: is('p', ';') || is('p', '}') ? { t: 'lit', v: undefined, line: k.line } : expr() }; }
    else if (opt('id', 'for')) {
      eat('p', '('); if (!opt('id', 'const') && !opt('id', 'let')) opt('id', 'var');
      const v = opt('p', '{') ? { names: namesIn() } : { name: eat('id', undefined, 'dəyişənin adı').v };
      eat('id', 'of', '«of»'); const e = expr(); eat('p', ')');
      s = Object.assign({ k: 'for', e, body: block() }, v);
    } else if (opt('id', 'if')) {
      eat('p', '('); const e = expr(); eat('p', ')');
      s = { k: 'if', e, then: block() };
      if (opt('id', 'else')) s.els = is('id', 'if') ? [stmt()] : block();
    } else {
      const aw = opt('id', 'await'), e = expr();
      if (opt('p', '=')) { const aw2 = opt('id', 'await'); s = { k: 'set', to: e, aw: aw2, e: expr() }; } // this.x = …
      else s = { k: 'do', aw, e };
    }
    s.line = k.line; s.end = T[i - 1].line; opt('p', ';');
    return s;
  }
  function block() { eat('p', '{'); const body = []; while (!is('p', '}')) { if (is('eof')) throw PwErr('SyntaxError: «}» gözlənilirdi, amma kod bitdi', 'Mötərizələri say: hər { üçün bir } olmalıdır.', peek().line); const s = stmt(); if (s) body.push(s); } eat('p', '}'); return body; }
  // test('ad', async ({ page, request, mənimFixture }, testInfo) => { … })
  function testFn() {
    eat('id', 'async', '«async»');
    const line = peek().line, ps = paramList();
    if (ps[0] && ps[0].name) throw PwErr(`Error: First argument must use the object destructuring pattern: ${ps[0].name}`, `Fixture-lər fiqurlu mötərizədə yazılır: async ({ ${ps[0].name} }) => { … }`, line);
    eat('p', '=>');
    return { fix: ps[0] ? ps[0].names : [], info: ps[1] && ps[1].name, body: block() };
  }
  // class LoginPage { constructor(page) { … } async login(user, pass) { … } }
  function classDecl() {
    const nm = eat('id', undefined, 'class-ın adı');
    if (is('id', 'extends')) throw PwErr('SyntaxError: extends bu məşqin modelində yoxdur', 'Hər page class-ını ayrıca yaz.', peek().line);
    eat('p', '{');
    const cls = { name: nm.v, ctor: null, m: {} };
    while (!is('p', '}')) {
      if (is('eof')) throw PwErr('SyntaxError: «}» gözlənilirdi, amma kod bitdi', 'Mötərizələri say: hər { üçün bir } olmalıdır.', peek().line);
      const isAsync = opt('id', 'async'), mn = eat('id', undefined, 'metodun adı');
      if (!is('p', '(')) throw PwErr(`SyntaxError: «(» gözlənilirdi, «${peek().v}» gəldi`, 'Sahələri constructor-da yaz: this.ad = …;', mn.line);
      const f = { t: 'fn', params: paramList(), line: mn.line }; f.body = block();
      if (mn.v === 'constructor') cls.ctor = f; else { cls.m[mn.v] = f; if (isAsync) prog.asyncM.add(mn.v); }
      opt('p', ';');
    }
    eat('p', '}'); prog.classes[nm.v] = cls;
  }
  const topVars = {}; // the file's variables: every test, hook and top-level function shares this one object during a run
  const prog = { tests: [], before: [], after: [], beforeAll: [], afterAll: [], hookFix: [], classes: {}, fixtures: {}, asyncM: new Set(), vars: topVars };
  const testNames = new Set(['test']); let inDescribe = 0;
  const topEnv = () => ({ vars: topVars, locOnly: true, classes: prog.classes });
  let use = {};
  function top(inGroup) {
    while (!is('eof') && !(inGroup && is('p', '}'))) {
      if (opt('p', ';')) continue;
      if (opt('id', 'export')) { if (opt('p', '{')) { while (!opt('p', '}')) { if (is('eof')) throw PwErr('SyntaxError: export sətri natamamdır', '', peek().line); i++; } opt('p', ';'); continue; } opt('id', 'default'); }
      const k = peek();
      if (opt('id', 'import')) {
        while (!is('str')) { if (is('eof')) throw PwErr('SyntaxError: import sətri natamamdır', "import { test, expect } from '@playwright/test';", k.line); if (is('id', 'test') && is('id', 'as', 1)) testNames.add(peek(2).v); i++; }
        i++; opt('p', ';'); continue;
      }
      if (is('id', 'const') && is('p', '{', 1)) { while (!is('p', ')')) { if (is('eof')) throw PwErr('SyntaxError: require sətri natamamdır', '', k.line); i++; } i++; opt('p', ';'); continue; }
      if (opt('id', 'class')) { classDecl(); continue; }
      if ((is('id', 'const') || is('id', 'let') || is('id', 'var')) && is('id', undefined, 1)) { // test data, or test.extend({ … })
        i++; const nm = eat('id');
        if (!opt('p', '=')) { topVars[nm.v] = undefined; opt('p', ';'); continue; } // let username;
        const e = expr(); opt('p', ';');
        if (e.t === 'call' && e.fn.t === 'mem' && e.fn.name === 'extend' && e.fn.obj.t === 'id' && testNames.has(e.fn.obj.name)) {
          if (!e.args[0] || e.args[0].t !== 'obj') throw PwErr('Error: extend: fixture-lər obyekt kimi verilir', 'Yaz: base.extend({ ad: async ({ page }, use) => { …; await use(x); } })', k.line);
          e.args[0].props.forEach(([key, v]) => {
            if (v.t !== 'fn' || !v.body) throw PwErr(`Error: fixture «${key}» funksiya olmalıdır`, 'Yaz: ad: async ({ page }, use) => { …; await use(x); }', k.line);
            prog.fixtures[key] = { deps: v.params[0] && v.params[0].names || [], use: v.params[1] && v.params[1].name || 'use', body: v.body, line: v.line };
          });
          testNames.add(nm.v);
        } else topVars[nm.v] = pwEval(e, topEnv());
        continue;
      }
      if (opt('id', 'for')) { // one test per row: the loop's body is parsed once for every row
        eat('p', '('); if (!opt('id', 'const') && !opt('id', 'let')) opt('id', 'var');
        const names = opt('p', '{') ? namesIn() : null, name = names ? null : eat('id', undefined, 'dəyişənin adı').v;
        eat('id', 'of', '«of»'); const eList = expr(), rows = pwEval(eList, topEnv()); eat('p', ')');
        if (!Array.isArray(rows)) throw PwErr(`TypeError: ${pwSrc(eList)} is not iterable`, 'for … of massiv üzərində işləyir.', k.line);
        eat('p', '{');
        const start = i;
        rows.forEach(r => { i = start; if (names) names.forEach(n => { topVars[n] = pwGet(r, n); }); else topVars[name] = r; top(true); });
        if (!rows.length) { let d = 0; while (!(d === 0 && is('p', '}'))) { if (is('eof')) break; if (is('p', '{')) d++; else if (is('p', '}')) d--; i++; } }
        eat('p', '}'); opt('p', ';'); continue;
      }
      if (is('id') && testNames.has(k.v)) {
        i++;
        const mod = opt('p', '.') ? eat('id', undefined, 'test-in metodu').v : '';
        eat('p', '(');
        if (mod === 'use') { use = Object.assign({}, use, pwEval(expr(), topEnv())); eat('p', ')'); opt('p', ';'); continue; }
        if (mod === 'beforeEach' || mod === 'afterEach') { const f = testFn(); (mod === 'beforeEach' ? prog.before : prog.after).push(...f.body); prog.hookFix.push(...f.fix); eat('p', ')'); opt('p', ';'); continue; }
        if (mod === 'beforeAll' || mod === 'afterAll') {
          if (inDescribe) throw PwErr(`Error: test.describe içində ${mod} bu məşqin modelində yoxdur`, `Real Playwright-da işləyir, qrupun testlərinə aid olur. Burada ${mod}-u faylın yuxarısına yaz.`, k.line);
          if (is('str')) { i++; eat('p', ','); }
          const f = testFn();
          if (f.fix.some(x => x === 'page' || x === 'context')) throw PwErr(`Error: "context" and "page" fixtures are not supported in "${mod}" since they are created on a per-test basis.`, 'page hər test üçün yenidən yaradılır. Burada request işlət, səhifə hazırlığını isə beforeEach-ə və ya fixture-ə yaz (19.12, 19.19).', k.line);
          const other = f.fix.find(x => x !== 'request');
          if (other) throw PwErr(`Error: ${mod}: «${other}» bu məşqin modelində yoxdur`, 'Bu məşqdə burada yalnız request işləyir.', k.line);
          prog[mod].push({ fix: f.fix, body: f.body, vars: Object.assign({}, topVars) }); eat('p', ')'); opt('p', ';'); continue;
        }
        if (mod === 'describe') { if (is('tpl')) i++; else eat('str', undefined, 'qrupun adı'); eat('p', ','); opt('id', 'async'); eat('p', '('); eat('p', ')'); eat('p', '=>'); eat('p', '{'); const use0 = use; inDescribe++; top(true); inDescribe--; use = use0; eat('p', '}'); eat('p', ')'); opt('p', ';'); continue; }
        if (mod && mod !== 'only' && mod !== 'skip') throw PwErr(`SyntaxError: test.${mod} bu məşqdə dəstəklənmir`, 'Dəstəklənir: test, test.describe, test.beforeEach, test.afterEach, test.beforeAll, test.afterAll, test.use, test.step, test.extend, test.only, test.skip.', k.line);
        const name = pwEval(is('tpl') ? primary() : { t: 'lit', v: eat('str', undefined, 'testin adı (mətn)').v }, topEnv()); eat('p', ',');
        let tag; if (is('p', '{')) { const o = pwEval(expr(), topEnv()); tag = o && o.tag; eat('p', ','); } // test('ad', { tag: '@smoke' }, async …)
        const f = testFn(); eat('p', ')'); opt('p', ';');
        prog.tests.push({ name, line: k.line, body: f.body, fix: f.fix, info: f.info, tag, vars: Object.assign({}, topVars), use: Object.assign({}, use), only: mod === 'only', skip: mod === 'skip' });
        continue;
      }
      throw PwErr(`SyntaxError: gözlənilməz «${k.v}»`, "Kod test('ad', async ({ page }) => { … }); içində olmalıdır.", k.line);
    }
  }
  return { prog, top, expr, done: () => is('eof'), rest: () => peek() };
}
const PW_SMART = /[“”„‘’]/;
const pwPlain = s => s.replace(/[“”„]/g, '"').replace(/[‘’]/g, "'"); // a phone keyboard's quotes
function pwParse(src) { const P = pwParser(pwLex(pwPlain(src))); P.top(false); return P.prog; }
// one expression on its own (the locator practice): a locator, nothing that acts
function pwParseLoc(src) {
  const P = pwParser(pwLex(pwPlain(src.trim().replace(/^await\s+/, '').replace(/;\s*$/, ''))));
  const e = P.expr(); if (!P.done()) throw PwErr(`SyntaxError: lokatordan sonra artıq «${P.rest().v}»`, '', 1);
  const v = pwEval(e, { vars: {}, locOnly: true });
  if (!v || !v.$loc) throw PwErr('Bu, lokator deyil', "Lokator page.getBy… və ya page.locator(…) ilə başlayır: page.getByRole('button', { name: 'Login' })", 1);
  return v;
}
const PW_PAGE = { $page: 1 }, PW_EXPECT = { $fn: 'expect' }, PW_SOFT = { $fn: 'expect.soft' }, PW_PROMISE = { $promise: 1 }, PW_CONSOLE = { $console: 1 }, PW_KEYS = { $keys: 1 }, PW_REQ = { $req: 1 }, PW_CTX = { $ctx: 1 }, PW_TEST = { $test: 1 };
const PW_Q = ['getByRole', 'getByText', 'getByLabel', 'getByPlaceholder', 'getByTestId', 'locator'];
const PW_PAGE_M = PW_Q.concat(['goto', 'url', 'title', 'reload', 'waitForTimeout', 'waitForURL', 'waitForLoadState', 'click', 'fill', 'screenshot', 'pause', 'context', 'frameLocator', 'on', 'once', 'route', 'waitForEvent', 'waitForResponse', 'close']);
const PW_LOC_M = PW_Q.concat(['filter', 'first', 'last', 'nth', 'click', 'dblclick', 'fill', 'clear', 'press', 'pressSequentially', 'type', 'selectOption', 'check', 'uncheck', 'setChecked', 'setInputFiles', 'hover', 'focus', 'frameLocator', 'contentFrame', 'isChecked',
  'textContent', 'innerText', 'inputValue', 'getAttribute', 'count', 'isVisible', 'isHidden', 'waitFor', 'allTextContents', 'allInnerTexts']);
const PW_MATCH_L = ['toBeVisible', 'toBeHidden', 'toHaveText', 'toContainText', 'toHaveCount', 'toHaveValue', 'toBeEnabled', 'toBeDisabled', 'toHaveAttribute', 'toBeEmpty', 'toBeChecked'];
const PW_MATCH_P = ['toHaveURL', 'toHaveTitle'];
const PW_MATCH_V = ['toBe', 'toEqual', 'toContain', 'toBeTruthy', 'toBeFalsy', 'toBeGreaterThan', 'toBeLessThan', 'toHaveLength', 'toMatch', 'toBeNull', 'toBeUndefined', 'toBeDefined', 'toHaveProperty', 'toBeGreaterThanOrEqual', 'toBeLessThanOrEqual'];
const PW_REQ_M = ['get', 'post', 'put', 'patch', 'delete'], PW_RES_M = ['ok', 'status', 'statusText', 'url', 'headers', 'json', 'text'];
const PW_ASYNC = new Set(['goto', 'reload', 'waitForTimeout', 'waitForURL', 'waitForLoadState', 'title', 'screenshot', 'pause', 'click', 'dblclick', 'fill', 'clear', 'press', 'pressSequentially', 'type',
  'selectOption', 'check', 'uncheck', 'hover', 'focus', 'textContent', 'innerText', 'inputValue', 'getAttribute', 'count', 'isVisible', 'isHidden', 'waitFor', 'allTextContents', 'allInnerTexts',
  'step', 'storageState', 'json', 'text', 'toBeOK', 'setChecked', 'setInputFiles', 'isChecked', 'route'].concat(PW_MATCH_L, PW_MATCH_P, PW_REQ_M));
const PW_NOPE = ['getByAltText', 'getByTitle', '$', '$$', 'evaluate', 'evaluateAll', 'waitForSelector', 'setViewportSize', 'mouse', 'and', 'or', 'all', 'toHaveScreenshot', 'waitForRequest', 'fetch', 'unroute', 'off', 'removeListener', 'defaultValue', 'body', 'request', 'goto', 'then'];
const PW_NOPE_HINT = { toHaveScreenshot: 'Şəkil müqayisəsi real brauzer istəyir: bu məşqdə işləmir, öz layihəndə sına (19.19).', waitForRequest: 'Bu məşqdə cavabı gözlə: page.waitForResponse (19.19). Real layihədə waitForRequest də var.', fetch: 'Bu məşqdə route.fulfill, route.abort və route.continue işləyir (19.19).', unroute: 'Bu məşqdə route testin sonuna qədər qalır.', off: 'Bu məşqdə dinləyicini silmək olmur: bir dəfəlik cavab üçün page.once yaz.', removeListener: 'Bu məşqdə dinləyicini silmək olmur: bir dəfəlik cavab üçün page.once yaz.', defaultValue: 'Bu səhifədə prompt pəncərəsi yoxdur.', body: 'response.text() və ya response.json() yaz.', request: 'Bu məşqdə cavabdan sorğuya keçmək olmur: status və gövdəni yoxla.', goto: 'Bu məşqdə yeni tabda baxmaq və yoxlamaq olur, başqa səhifəyə keçmək olmur.', then: 'await yaz.' };
// plain values: the methods a test needs on text and lists, and a few globals. Nothing else of JavaScript is reachable from the reader's code.
const PW_VAL_M = ['map', 'filter', 'find', 'some', 'every', 'forEach', 'includes', 'join', 'slice', 'sort', 'reverse', 'indexOf', 'concat', 'trim', 'toLowerCase', 'toUpperCase', 'replace', 'startsWith', 'endsWith', 'split', 'localeCompare', 'toFixed'];
const PW_GLOBALS = { Number, String, Boolean, process: { env: { SAUCE_PASSWORD: 'secret_sauce', BASE_URL: 'https://www.saucedemo.com' } }, Date: { now: Date.now }, Math: { random: Math.random, round: Math.round, floor: Math.floor, ceil: Math.ceil, abs: Math.abs, max: Math.max, min: Math.min }, JSON: { stringify: JSON.stringify, parse: s => pwJson(s) } };
const PW_NATIVE = new Set([Number, String, Boolean, Date.now, Math.random, Math.round, Math.floor, Math.ceil, Math.abs, Math.max, Math.min, JSON.stringify, PW_GLOBALS.JSON.parse]);
const pwOwn = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
const pwBadKey = k => String(k)[0] === '$' || k === '__proto__'; // the engine's own values are objects with $-keys: the reader's code cannot make one
const pwKeyErr = (k, line) => PwErr(`SyntaxError: «${k}» açarı bu məşqdə işlədilə bilməz`, 'Açarın adı $ ilə başlamasın, __proto__ da olmasın.', line);
const pwGet = (o, k) => o && typeof o === 'object' && pwOwn(o, k) && !Object.keys(o).some(x => x[0] === '$') ? o[k] : undefined; // destructuring: plain data only
const pwJson = s => JSON.parse(s, (k, v) => pwBadKey(k) ? undefined : v);
// which scope holds a variable: a function's variables sit on top of the ones it closes over
const pwVar = (vars, name) => { for (let v = vars; v && v !== Object.prototype; v = Object.getPrototypeOf(v)) if (pwOwn(v, name)) return v; return null; };
function pwLev(a, b) { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; }
function pwNear(w, list) { let best = null, bd = 3; list.forEach(x => { const d = pwLev(w.toLowerCase(), x.toLowerCase()); if (d < bd) { bd = d; best = x; } }); return best; }
const pwSrc = n => n.t === 'id' ? n.name : n.t === 'this' ? 'this' : n.t === 'mem' ? `${pwSrc(n.obj)}.${n.name}` : n.t === 'call' ? `${pwSrc(n.fn)}(…)` : '…';
function pwMember(o, name, n) {
  if (o === PW_EXPECT && name === 'soft') return PW_SOFT;
  if (o && o.$wait) throw PwErr(name === 'then' ? `Error: .then bu məşqin modelində yoxdur` : `TypeError: ${pwSrc(n.obj)}.${name} is not a function`, name === 'then' ? 'await yaz: const x = await p;' : `${pwSrc(n.obj)} hələ Promise-dir: əvvəlcə gözlə. Məsələn: const popup = await popupPromise;`, n.line);
  const list = o === PW_PAGE ? PW_PAGE_M : o === PW_PROMISE ? ['all'] : o && o.$popup ? PW_Q.concat(['url', 'title', 'close', 'waitForLoadState', 'waitForURL', 'reload', 'screenshot']) : o && o.$dialog ? ['accept', 'dismiss', 'message', 'type'] : o && o.$route ? ['fulfill', 'abort', 'continue', 'fallback', 'request'] : o && o.$rq ? ['url', 'method']
    : o && o.$frame ? PW_Q.concat(['frameLocator', 'first', 'last', 'nth']) : o && o.$loc ? PW_LOC_M : o && o.$expect ? PW_MATCH_L.concat(PW_MATCH_P, PW_MATCH_V, ['toBeOK']) : o === PW_CONSOLE ? ['log', 'info', 'error'] : o === PW_KEYS ? ['press', 'type']
    : o === PW_REQ ? PW_REQ_M : o && o.$res ? PW_RES_M : o === PW_CTX ? ['storageState'] : o === PW_TEST ? ['step'] : null;
  if (o === PW_PAGE && name === 'keyboard') return PW_KEYS;
  if (o === PW_PAGE && name === 'request') return PW_REQ;
  if (o && o.$expect && name === 'not') return Object.assign({}, o, { not: !o.not });
  if (o && o.$inst) { // a Page Object: its fields, then its methods
    if (pwOwn(o.f, name)) return o.f[name];
    if (pwOwn(o.cls.m, name)) return { $f: o.cls.m[name], self: o };
    return undefined;
  }
  if (list) {
    if (list.includes(name)) return { $m: name, self: o };
    if (PW_NOPE.includes(name)) throw PwErr(`Error: ${name} bu kitabın modelində yoxdur`, PW_NOPE_HINT[name] || 'Dəstəklənən lokatorlar: getByRole, getByText, getByLabel, getByPlaceholder, getByTestId, locator; filter, first, last, nth.', n.line);
    const near = pwNear(name, list);
    throw PwErr(`TypeError: ${pwSrc(n.obj)}.${name} is not a function`, near ? `Bəlkə ${near}?` : 'Metodun adını yoxla: böyük-kiçik hərf fərqlidir.', n.line);
  }
  if (o == null) throw PwErr(`TypeError: Cannot read properties of ${o} (reading '${name}')`, '', n.line);
  if (name === 'length' && (typeof o === 'string' || Array.isArray(o))) return o.length;
  if (typeof o === 'string' || typeof o === 'number' || Array.isArray(o)) {
    if (PW_VAL_M.includes(name)) return { $v: name, self: o };
    throw PwErr(`TypeError: ${pwSrc(n.obj)}.${name} — bu modeldə yoxdur`, (h => h ? `Bəlkə ${h}?` : '')(pwNear(name, PW_VAL_M)), n.line);
  }
  if (typeof o === 'object' && !(o instanceof RegExp) && !o.$f && !o.$m && !o.$v) return pwOwn(o, name) ? o[name] : undefined; // JSON from an API, a row of test data
  throw PwErr(`TypeError: ${pwSrc(n.obj)}.${name} — bu modeldə yoxdur`, '', n.line);
}
// a class method or an arrow function: its own variables, the file's variables under them
function pwInvoke(f, args, env, line) {
  env.depth = (env.depth || 0) + 1;
  if (env.depth > 40) { env.depth = 0; throw PwErr('RangeError: Maximum call stack size exceeded', 'Metod özü-özünü dayanmadan çağırır.', line); }
  const n = f.$f, vars0 = env.vars, self0 = env.self, ret0 = env.ret;
  env.vars = Object.create(f.vars || env.top || null); if (f.self !== undefined) env.self = f.self; env.ret = undefined;
  n.params.forEach((p, i) => { if (p.names) p.names.forEach(k => { env.vars[k] = pwGet(args[i], k); }); else env.vars[p.name] = args[i]; });
  try {
    if (n.expr) return pwEval(n.expr, env);
    pwExec(n.body, env);
    return env.ret;
  } finally { env.vars = vars0; env.self = self0; env.ret = ret0; if (env.depth) env.depth--; }
}
// await on a saved page.waitForEvent / waitForResponse: the event has happened since, or it never comes
function pwAwait(v, line) {
  if (!v || !v.$wait) return v;
  if (v.got) return v.got;
  throw Object.assign(PwErr(`Error: page.${v.$wait}: Test timeout of 30000ms exceeded.\n=========================== logs ===========================\nwaiting for ${v.what}\n============================================================`, `Gözlənilən hadisə gəlmədi. Gözləməni hərəkətdən əvvəl başlat, await-i hərəkətdən sonra yaz: const p = page.${v.$wait}(…); await …click(); const x = await p;`, line), { ms: 30000 });
}
// one statement; true means `return` ran and the caller stops
function pwStmt(s, env) {
  switch (s.k) {
    case 'do': { const v = pwEval(s.e, env); if (s.aw) pwAwait(v, s.line); return false; }
    case 'let': { let v = pwEval(s.e, env); if (s.aw) v = pwAwait(v, s.line); if (s.arr) { if (!Array.isArray(v)) throw PwErr(`TypeError: ${pwSrc(s.e)} is not iterable`, 'Bu yazılış massiv üçündür (18.13).', s.line); s.arr.forEach((k, i) => { if (k) env.vars[k] = v[i]; }); return false; } if (s.names) s.names.forEach(k => { if (v == null) throw PwErr(`TypeError: Cannot destructure property '${k}' of ${v}`, '', s.line); env.vars[k] = pwMember(v, k, { obj: s.e, line: s.line }); }); else env.vars[s.name] = v; return false; }
    case 'set': {
      let v = pwEval(s.e, env); if (s.aw) v = pwAwait(v, s.line);
      if (s.to.t === 'id') {
        const holder = pwVar(env.vars, s.to.name);
        if (!holder) throw PwErr(`ReferenceError: ${s.to.name} is not defined`, `Dəyişəni əvvəlcə let ilə yarat. Class-ın sahəsidirsə, this.${s.to.name} yaz (18.11).`, s.line);
        holder[s.to.name] = v; return false;
      }
      if (s.to.t !== 'mem') throw PwErr('SyntaxError: bu dəyərə yazmaq olmur', '', s.line);
      if (pwBadKey(s.to.name)) throw pwKeyErr(s.to.name, s.line);
      const o = pwEval(s.to.obj, env);
      if (o == null) throw PwErr(`TypeError: Cannot set properties of ${o} (setting '${s.to.name}')`, '', s.line);
      if (o.$inst) o.f[s.to.name] = v; else if (typeof o === 'object' && !Array.isArray(o) && !o.$loc && o !== PW_PAGE) o[s.to.name] = v; else throw PwErr(`TypeError: ${pwSrc(s.to)} yazıla bilməz`, '', s.line);
      return false;
    }
    case 'ret': env.ret = pwEval(s.e, env); if (s.aw) env.ret = pwAwait(env.ret, s.line); return true;
    case 'if': return pwExec(pwEval(s.e, env) ? s.then : s.els || [], env);
    case 'for': {
      const xs = pwEval(s.e, env);
      if (!Array.isArray(xs)) throw PwErr(`TypeError: ${pwSrc(s.e)} is not iterable`, 'for … of massiv üzərində işləyir.', s.line);
      for (const x of xs) {
        if (s.names) s.names.forEach(k => { env.vars[k] = pwGet(x, k); }); else env.vars[s.name] = x;
        if (pwExec(s.body, env)) return true;
      }
      return false;
    }
  }
  return false;
}
function pwExec(list, env) { for (const s of list) if (pwStmt(s, env)) return true; return false; }
function pwEval(n, env) {
  switch (n.t) {
    case 'lit': return n.v;
    case 'tpl': return n.parts.map(p => typeof p === 'string' ? p : String(pwEval(p, env))).join('');
    case 'arr': { const out = []; n.items.forEach(x => { if (x.t === 'spread') { const v = pwEval(x.e, env); if (!Array.isArray(v)) throw PwErr(`TypeError: ${pwSrc(x.e)} is not iterable`, '', n.line); out.push(...v); } else out.push(pwEval(x, env)); }); return out; }
    case 'obj': { const o = {}; n.props.forEach(([k, v]) => { if (pwBadKey(k)) throw pwKeyErr(k, n.line); o[k] = pwEval(v, env); }); return o; }
    case 'await': return pwAwait(pwEval(n.e, env), n.line);
    case 'this': if (env.self) return env.self; throw PwErr("TypeError: Cannot read properties of undefined (reading 'this')", 'this yalnız class-ın içində işləyir.', n.line);
    case 'fn': return { $f: n, vars: env.vars, self: env.self };
    case 'new': {
      const cls = env.classes && pwOwn(env.classes, n.name) ? env.classes[n.name] : null;
      if (!cls) throw PwErr(`ReferenceError: ${n.name} is not defined`, 'Bu məşqdə bir fayl var: class-ı eyni redaktorda, testdən yuxarıda yaz.', n.line);
      const inst = { $inst: 1, cls, f: {} };
      if (cls.ctor) pwInvoke({ $f: cls.ctor, self: inst }, n.args.map(a => pwEval(a, env)), env, n.line);
      return inst;
    }
    case 'id': {
      const holder = pwVar(env.vars, n.name);
      if (holder) return holder[n.name];
      if (n.name === 'page' && env.locOnly) return PW_PAGE;
      if (n.name === 'expect') return PW_EXPECT;
      if (n.name === 'console') return PW_CONSOLE;
      if (n.name === 'test' && !env.locOnly) return PW_TEST;
      if (n.name === 'Promise') return PW_PROMISE;
      if (pwOwn(PW_GLOBALS, n.name)) return PW_GLOBALS[n.name];
      throw PwErr(`ReferenceError: ${n.name} is not defined`, (h => h ? `Bəlkə ${h}?` : 'Dəyişəni əvvəlcə const ilə yarat.')(pwNear(n.name, ['page', 'request', 'expect', 'console'].concat((() => { const k = []; for (const x in env.vars) k.push(x); return k; })()))) + (n.name === 'page' || n.name === 'request' ? ` ${n.name} fixture-dir: testin başlığında istə: async ({ ${n.name} }) => { … }` : ''), n.line);
    }
    case 'mem': return pwMember(pwEval(n.obj, env), n.name, n);
    case 'idx': { const o = pwEval(n.obj, env), k = pwEval(n.ix, env); if (o == null) return undefined; return (Array.isArray(o) || typeof o === 'string') && typeof k === 'number' ? o[k] : typeof o === 'object' && pwOwn(o, k) ? o[k] : undefined; }
    case 'call': {
      const f = pwEval(n.fn, env), args = n.args.map(a => pwEval(a, env));
      if (f === PW_EXPECT || f === PW_SOFT) return { $expect: 1, v: args[0], not: false, soft: f === PW_SOFT };
      if (f && f.$m) return pwCall(f.self, f.$m, args, n, env);
      if (f && f.$f) return pwInvoke(f, args, env, n.line);
      if (f && f.$v) {
        if (typeof f.self[f.$v] !== 'function') throw PwErr(`TypeError: ${pwSrc(n.fn)} is not a function`, Array.isArray(f.self) ? 'Bu metod mətn üçündür.' : 'Bu metod massiv üçündür.', n.line);
        return f.self[f.$v](...args.map(a => a && a.$f ? (...x) => pwInvoke(a, x, env, n.line) : a));
      }
      if (typeof f === 'function' && PW_NATIVE.has(f)) return f(...args);
      throw PwErr(`TypeError: ${pwSrc(n.fn)} is not a function`, (o => o && o.$inst ? (h => h ? `Bəlkə ${h}?` : `Bu class-da belə metod yoxdur: ${Object.keys(o.cls.m).join(', ') || 'metod yazılmayıb'}.`)(pwNear(n.fn.name, Object.keys(o.cls.m).concat(Object.keys(o.f)))) : '')(n.fn.t === 'mem' ? pwEval(n.fn.obj, env) : null), n.line);
    }
  }
  return undefined;
}
// the request fixture: the practice API's own model, one server for one run of the editor
function pwApi(env, m, url, o, line) {
  const base = new URL(API.baseUrl); let u;
  try { u = new URL(String(url), env.baseURL || undefined); } catch (e) { throw PwErr(`Error: apiRequestContext.${m}: Invalid URL`, `URL tam yazılmalıdır: ${API.baseUrl}/products`, line); }
  if (u.origin !== base.origin) throw PwErr(`Error: apiRequestContext.${m}: getaddrinfo ENOTFOUND ${u.hostname}`, `Bu məşqdə yalnız Mini Store API-si açılır: ${API.baseUrl}. JSONPlaceholder-i öz kompüterində sına (19.14).`, line);
  const h = {}; Object.entries((o && o.headers) || {}).forEach(([k, v]) => { h[k.toLowerCase()] = String(v); });
  Object.entries((o && o.params) || {}).forEach(([k, v]) => u.searchParams.set(k, v));
  const keep = { srv: LAB.srv, found: LAB.found, newBug: LAB.newBug }, path = u.pathname.replace(/\/+$/, '') || '/';
  LAB.srv = env.shared.api; LAB.found = {};
  try {
    labInit(); env.shared.api = LAB.srv;
    return Object.assign({ $res: 1, url: u.href }, apiServe(m.toUpperCase(), path, u.searchParams, h, (o && o.data) === undefined ? null : o.data, false));
  } finally { Object.assign(LAB, keep); }
}
function pwResp(r, m, line) {
  switch (m) {
    case 'ok': return r.st >= 200 && r.st < 300;
    case 'status': return r.st;
    case 'statusText': return { 200: 'OK', 201: 'Created', 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 409: 'Conflict', 500: 'Internal Server Error', 502: 'Bad Gateway', 503: 'Service Unavailable' }[r.st] || '';
    case 'url': return r.url;
    case 'headers': { const o = {}; Object.entries(r.hdrs || {}).forEach(([k, v]) => { o[k.toLowerCase()] = v; }); return o; }
    case 'text': return r.raw ? (r.body === undefined ? '' : String(r.body)) : JSON.stringify(r.body);
    default:
      if (r.body === undefined) throw PwErr('SyntaxError: Unexpected end of JSON input', 'Cavabın gövdəsi yoxdur: əvvəl statusu yoxla.', line);
      if (r.raw) { try { return pwJson(String(r.body)); } catch (e) { throw PwErr(`SyntaxError: ${e.message}`, 'Cavabın gövdəsi JSON deyil: response.text() ilə bax.', line); } } // route.fulfill({ body: '…' })
      return JSON.parse(JSON.stringify(r.body));
  }
}
const PW_OPT = { getByRole: ['name', 'exact', 'level'], getByText: ['exact'], getByLabel: ['exact'], getByPlaceholder: ['exact'], locator: ['hasText', 'hasNotText'], filter: ['hasText', 'hasNotText', 'has'] };
function pwCheckOpts(m, o, line) {
  if (o === undefined) return;
  if (!o || typeof o !== 'object' || o.$loc) throw PwErr(`Error: ${m}: ikinci arqument obyekt olmalıdır`, `Məsələn: ${m}(…, { ${(PW_OPT[m] || ['exact'])[0]}: … })`, line);
  const bad = Object.keys(o).find(k => !(PW_OPT[m] || []).includes(k));
  if (bad) throw PwErr(`Error: ${m}: «${bad}» seçimi bu modeldə yoxdur`, `Dəstəklənir: ${(PW_OPT[m] || []).join(', ') || '—'}.`, line);
}
// a new locator: from the page or scoped to a locator
function pwQueryStep(m, a, line) {
  const s = a[0], o = a[1];
  if (m === 'getByRole') {
    if (typeof s !== 'string') throw PwErr("Error: getByRole: rol mətn olmalıdır, məsələn 'button'", '', line);
    pwCheckOpts(m, o, line);
    return { k: 'role', role: s, name: o && o.name, exact: o && o.exact, level: o && o.level };
  }
  if (typeof s !== 'string' && !(s instanceof RegExp)) throw PwErr(`Error: ${m}: arqument mətn və ya regex olmalıdır`, '', line);
  if (m === 'getByTestId') return { k: 'testid', v: s };
  pwCheckOpts(m, o, line);
  return { k: { getByText: 'text', getByLabel: 'label', getByPlaceholder: 'ph', locator: 'css' }[m], v: m === 'locator' && typeof s === 'string' && !/^(xpath=|\/\/|\.\.)/.test(s) ? s.replace(/\biframe\b/g, '[data-frame]') : s, exact: o && o.exact };
}
function pwChild(base, m, a, line, pg) {
  if (m === 'frameLocator' || m === 'contentFrame') { // only locators can start from a frame
    const fs = base ? base.steps.slice() : [];
    if (m === 'frameLocator') { if (typeof a[0] !== 'string') throw PwErr('Error: frameLocator: selektor mətn olmalıdır', "Məsələn: page.frameLocator('#pay')", line); fs.push({ k: 'css', v: a[0].replace(/\biframe\b/g, '[data-frame]') }); }
    fs.push({ k: 'frame' });
    return Object.assign(pwLoc(fs, (base ? base.desc + '.' : '') + (m === 'frameLocator' ? `locator(${pwFmt(a[0])}).contentFrame()` : 'contentFrame()'), base ? base.pg : pg), { $frame: 1 });
  }
  const desc = (base ? base.desc + '.' : '') + `${m}(${a.map(pwFmt).join(', ')})`, steps = base ? base.steps.slice() : [];
  if (PW_Q.includes(m)) {
    steps.push(pwQueryStep(m, a, line));
    if (m === 'locator' && a[1]) steps.push({ k: 'filter', has: a[1].hasText, hasNot: a[1].hasNotText });
  } else if (m === 'filter') {
    pwCheckOpts(m, a[0], line);
    const fo = a[0] || {};
    if (fo.has && !fo.has.$loc) throw PwErr('Error: filter: has lokator olmalıdır', '', line);
    steps.push({ k: 'filter', has: fo.hasText, hasNot: fo.hasNotText, inner: fo.has });
  } else steps.push({ k: 'nth', i: m === 'first' ? 0 : m === 'last' ? -1 : +a[0] });
  return pwLoc(steps, desc, base ? base.pg : pg);
}
function pwCall(self, m, a, n, env) {
  const line = n.line;
  if (self === PW_CONSOLE) { if (!env.locOnly) env.out.push(a.map(x => typeof x === 'string' ? x : x && x.$loc ? `locator('${x.desc}')` : JSON.stringify(x)).join(' ')); return undefined; }
  if (self === PW_REQ) return pwApi(env, m, a[0], a[1], line);
  if (self && self.$res) return pwResp(self, m, line);
  if (self === PW_TEST) { if (!a[1] || !a[1].$f) throw PwErr('Error: test.step: ikinci arqument funksiya olmalıdır', "Yaz: await test.step('ad', async () => { … });", line); return pwInvoke(a[1], [], env, line); }
  if (self === PW_CTX) { // the reader's saved login: kept for the rest of this run, under the file's name
    if (!a[0] || !a[0].path) throw PwErr('Error: storageState: path lazımdır', "Yaz: await page.context().storageState({ path: 'playwright/.auth/user.json' });", line);
    env.shared.states[a[0].path] = { user: env.st ? env.st.user : null, cart: env.st ? env.st.cart.slice() : [] };
    return undefined;
  }
  if (self === PW_PROMISE) { if (!Array.isArray(a[0])) throw PwErr('TypeError: Promise.all massiv gözləyir', '', line); return a[0].map(x => pwAwait(x, line)); }
  if (self && self.$dialog) {
    if (m === 'message') return self.text; if (m === 'type') return self.kind;
    if (self.done) throw PwErr(`Error: dialog.${m}: Cannot ${m} dialog which is already handled!`, 'Bir pəncərəyə bir cavab verilir: bir dinləyici kifayətdir.', line);
    self.done = m; return undefined;
  }
  if (self && self.$route) {
    if (m === 'request') return { $rq: 1, url: self.url };
    if (self.done) throw PwErr(`Error: route.${m}: Route is already handled!`, 'Bir sorğuya bir cavab verilir.', line);
    self.done = { k: m, o: a[0] || {} }; return undefined;
  }
  if (self && self.$rq) return m === 'url' ? self.url : 'GET';
  if (self === PW_PAGE && m === 'context') return PW_CTX;
  const isQ = PW_Q.includes(m) || ((m === 'filter' || m === 'first' || m === 'last' || m === 'nth') && self.$loc) || ((m === 'frameLocator' || m === 'contentFrame') && (self === PW_PAGE || self.$loc));
  if (isQ) return pwChild(self === PW_PAGE || self.$popup ? null : self, m, a, line, self.$popup ? self : undefined);
  if (env.locOnly) throw PwErr(`Burada yalnız lokator yaz: ${m}() hərəkət və ya yoxlamadır`, 'Hərəkəti (click, fill) və yoxlamanı «Test yaz» bölməsində et.', line);
  if (self.$expect) {
    if (!self.soft) return pwAssert(self, m, a, line, env);
    try { return pwAssert(self, m, a, line, env); } catch (e) { if (!e.pw) throw e; if (!e.line) e.line = line; env.softs.push(e); return undefined; } // noted; the test goes on and fails at its end
  }
  if (self === PW_KEYS && env.st && env.st.w) { if (m === 'press') pwWKey(env, a[0]); else if (env.focus) env.st.w[env.focus] += String(a[0]); return undefined; }
  if (self === PW_KEYS) { // the keyboard acts on the field that has the focus
    if (m === 'press' && a[0] === 'Enter' && env.focus && env.st) smApply(env.st, { ev: env.st.page === 'login' ? 'login' : 'continue' }, env.found);
    if (m === 'type' && env.focus && env.st) smFill(env.st, env.focus, (env.st.f[env.focus] || '') + String(a[0]), env.found);
    return undefined;
  }
  if (self === PW_PAGE) {
    switch (m) {
      case 'goto': return pwGoto(env, a[0], line);
      case 'url': return pwUrl(env);
      case 'title': return env.st ? 'Mini Store' : '';
      case 'reload': { if (!env.st) return null; const res = pwDocLoad(env, pwUrl(env), line, 'reload'); env.st.menu = false; env.st.err = ''; env.focus = null; if (env.st.w) env.st.w = pwW0(); return res; }
      case 'waitForTimeout': env.wait += +a[0] || 0; return undefined;
      case 'waitForURL': if (!(a[0] instanceof RegExp ? a[0].test(pwUrl(env)) : pwUrl(env) === a[0])) throw PwErr(`Error: page.waitForURL: Timeout 30000ms exceeded.\n=========================== logs ===========================\nwaiting for navigation to ${pwFmt(a[0])}`, 'Səhifə gözlənilən URL-ə keçmədi.', line); return undefined;
      case 'close': env.closed = true; return undefined;
      case 'click': case 'fill': // the old page.click(selector) form
        if (!env.st) throw PwErr(`Error: page.${m}: Test timeout of 30000ms exceeded.`, 'Səhifə hələ açılmayıb: əvvəlcə await page.goto(…) yaz.', line);
        return pwAct(env, pwChild(null, 'locator', [a[0]], line), m, a.slice(1), line);
      case 'on': case 'once':
        if (a[0] !== 'dialog') throw PwErr(`Error: page.${m}('${a[0]}') bu məşqin modelində yoxdur`, "Bu məşqdə page.on('dialog', dialog => dialog.accept()) işləyir (19.18).", line);
        if (!a[1] || !a[1].$f) throw PwErr(`Error: page.${m}: ikinci arqument funksiya olmalıdır`, "Yaz: page.on('dialog', dialog => dialog.accept());", line);
        env.dialogs.push({ f: a[1], once: m === 'once' }); return undefined;
      case 'route':
        if (!a[1] || !a[1].$f) throw PwErr('Error: page.route: ikinci arqument funksiya olmalıdır', "Yaz: await page.route('**/api/orders', route => route.fulfill({ json: [] }));", line);
        env.routes.unshift({ p: a[0], f: a[1] }); return undefined;
      case 'waitForEvent': {
        if (a[0] !== 'popup') throw PwErr(`Error: page.waitForEvent('${a[0]}') bu məşqin modelində yoxdur`, "Bu məşqdə page.waitForEvent('popup') işləyir (19.18).", line);
        const w = { $wait: 'waitForEvent', kind: 'popup', what: 'event "popup"', got: null, line }; env.waits.push(w); return w;
      }
      case 'waitForResponse': { const w = { $wait: 'waitForResponse', kind: 'response', p: a[0], what: `response ${a[0] && a[0].$f ? 'predicate' : a[0] instanceof RegExp ? String(a[0]) : JSON.stringify(a[0])}`, got: null, line }; env.waits.push(w); return w; }
      default: return undefined; // waitForLoadState, screenshot, pause, close: nothing to do in this model
    }
  }
  if (self.$popup) {
    if (m === 'close') { self.closed = true; return undefined; }
    if (m === 'waitForURL' && !(a[0] instanceof RegExp ? a[0].test(self.url) : self.url === a[0])) throw Object.assign(PwErr(`Error: page.waitForURL: Timeout 30000ms exceeded.\nwaiting for navigation to ${pwFmt(a[0])}`, 'Yeni tabın ünvanı fərqlidir.', line), { ms: 30000 });
    return m === 'url' ? self.url : m === 'title' ? 'Mini Store' : undefined;
  }
  // a locator: an action or a read
  if (!env.st) throw PwErr(`Error: locator.${m}: Test timeout of 30000ms exceeded.\nCall log:\n  - waiting for ${self.desc}`, 'Səhifə hələ açılmayıb: əvvəlcə await page.goto(…) yaz.', line);
  if (['textContent', 'innerText', 'inputValue', 'getAttribute', 'count', 'isVisible', 'isHidden', 'isChecked', 'allTextContents', 'allInnerTexts'].includes(m)) return pwRead(env, self, m, a, line);
  if (m === 'waitFor') { const st = (a[0] && a[0].state) || 'visible', k = pwResolve(self, pwRootOf(env, self)).length; if ((st === 'visible' || st === 'attached') !== (k > 0)) throw Object.assign(PwErr(`Error: locator.waitFor: Timeout 30000ms exceeded.\nCall log:\n  - waiting for ${self.desc} to be ${st}`, '', line), { ms: 30000 }); return undefined; }
  return pwAct(env, self, m, a, line);
}
const pwUrl = env => env.st ? env.origin + (PW_W_URL[env.st.page] || TR_URL[env.st.page]) : 'about:blank';
function pwGoto(env, url, line) {
  let u; try { u = new URL(String(url), env.baseURL || undefined); } catch (e) { throw PwErr('Error: page.goto: Protocol error (Page.navigate): Cannot navigate to invalid URL', 'URL tam yazılmalıdır, protokolla birlikdə: https://www.saucedemo.com/ (qısa yol üçün config-də və ya test.use-da baseURL lazımdır, 19.11)', line); }
  if (env.closed) throw PwErr('Error: page.goto: Target page, context or browser has been closed', 'Səhifə bağlanıb.', line);
  if (!PW_HOSTS.includes(u.hostname)) throw PwErr(`Error: page.goto: net::ERR_NAME_NOT_RESOLVED at ${url}`, 'Bu məşqdə yalnız Mini Store (saucedemo.com-un modeli) açılır: https://www.saucedemo.com/', line);
  const wp = u.hostname === 'ministore.test' ? Object.keys(PW_W_URL).find(k => PW_W_URL[k] === u.pathname) : null;
  const page = wp || Object.keys(TR_URL).find(k => TR_URL[k] === u.pathname);
  if (!page) throw PwErr(`Bu məşqin modelində belə səhifə yoxdur: ${u.pathname}`, `Səhifələr: ${Object.values(TR_URL).join(', ')}. Real Playwright-da goto 404 cavabında xəta vermir: səhifəni yoxlamaq sənin işindir.`, line);
  const res = pwDocLoad(env, u.href, line, 'goto');
  env.origin = u.origin; env.focus = null;
  if (!env.st) { env.st = smFresh({ page: 'login' }); if (env.auth) { env.st.user = env.auth.user; env.st.cart = env.auth.cart.slice(); } } // test.use({ storageState })
  delete env.st.w;
  if (wp) { Object.assign(env.st, { page: wp, err: '', menu: false }); if (wp === 'settings') env.st.w = pwW0(); } // these two pages need no login
  else if (page === 'login') { Object.assign(env.st, { page: 'login', err: '', menu: false }); Object.assign(env.st.f, { user: '', pass: '' }); }
  else if (!env.st.user) Object.assign(env.st, { page: 'login', err: `Epic sadface: You can only access '${u.pathname}' when you are logged in.` }); // as on saucedemo
  else Object.assign(env.st, { page, err: '', menu: false });
  return res;
}
// exactly one element, as Playwright's strict mode wants for actions and most assertions
function pwOne(loc, root, what, line, found) {
  const els = found || pwResolve(loc, root);
  if (els.length === 1) return els[0];
  if (!els.length) throw Object.assign(PwErr(`Error: ${what}: Test timeout of 30000ms exceeded.\nCall log:\n  - waiting for ${loc.desc}`,
    'Lokator heç bir element tapmadı. Bu səhifədə belə element varmı? Mətni, rolu və hərfləri yoxla — «Lokator məşqi»ndə sına.', line), { ms: 30000 });
  throw pwStrict(what, loc, els, root, line);
}
function pwStrict(what, loc, els, root, line) {
  const list = els.slice(0, 5).map((el, i) => { const b = pwBest(el, root)[0]; return `    ${i + 1}) ${pwOuter(el)}${b ? ' aka ' + b.replace(/^page\./, '') : ''}`; }).join('\n');
  return PwErr(`Error: ${what}: Error: strict mode violation: ${loc.desc} resolved to ${els.length} elements:\n${list}${els.length > 5 ? `\n    …and ${els.length - 5} more` : ''}`,
    `Lokator ${els.length} element tapdı, Playwright isə hansını götürəcəyini bilmir (strict mode). Lokatoru birmənalı et: məhsulun kartını .filter({ hasText: … }) ilə seç, dəqiq ad yaz və ya getByTestId işlət.`, line);
}
function pwAct(env, loc, m, a, line) {
  const root = pwRootOf(env, loc), els = pwResolve(loc, root);
  els.forEach(e => e.classList.add('pw-hl')); env.snap = root.innerHTML; // the trace's "before": the target, or every match in strict mode
  const el = pwOne(loc, root, 'locator.' + m, line, els), st = loc.pg ? loc.pg.st : env.st, f = el.dataset.smF;
  if (st.w) return pwWAct(env, el, m, a, line);
  if (m === 'setInputFiles') throw PwErr('Error: locator.setInputFiles: Error: Node is not an HTMLInputElement', 'setInputFiles() fayl sahəsi üçündür: input type="file".', line);
  if (m === 'click' || m === 'dblclick') {
    if (el.dataset.act === 'sm') smApply(st, Object.assign({ ev: el.dataset.e }, el.dataset.item ? { item: el.dataset.item, where: el.dataset.where } : {}), env.found);
    env.focus = f || null;
  } else if (m === 'fill' || m === 'pressSequentially' || m === 'type' || m === 'clear') {
    if (!f) throw PwErr(`Error: locator.${m}: Error: Element is not an <input>, <textarea> or [contenteditable] element`, `${m}() yalnız mətn sahəsinə yazır: lokator sahəni tapmalıdır, ${pwOuter(el)} isə sahə deyil.`, line);
    if (m !== 'clear' && typeof a[0] !== 'string') throw PwErr(`Error: locator.${m}: value: expected string, got ${a[0] === undefined ? 'undefined' : typeof a[0]}`, "Yazılacaq mətni dırnaqda ver: .fill('standard_user')", line);
    smFill(st, f, m === 'clear' ? '' : m === 'fill' ? a[0] : (st.f[f] || '') + a[0], env.found); env.focus = f;
  } else if (m === 'press') {
    if (a[0] === 'Enter' && f) smApply(st, { ev: st.page === 'login' ? 'login' : 'continue' }, env.found); // Enter submits the form, as on the site
    env.focus = f || null;
  } else if (m === 'selectOption') {
    if (el.tagName !== 'SELECT') throw PwErr('Error: locator.selectOption: Error: Element is not a <select> element', 'selectOption() açılan siyahı (select) üçündür.', line);
    smApply(st, { ev: 'sort', v: pwOption(el, a[0], line).value }, env.found);
  } else if (m === 'check' || m === 'uncheck' || m === 'setChecked') throw PwErr(`Error: locator.${m}: Error: Not a checkbox or radio button`, `${m}() yalnız checkbox və radio düymələri üçündür.`, line);
  else if (m === 'focus') env.focus = f || null;
  return undefined;
}
// the settings page's behaviour
function pwDialog(env, kind, text, line) {
  if (!env.dialogs.length) return 'dismiss'; // no listener: Playwright dismisses it itself
  const d = { $dialog: 1, kind, text, done: null };
  env.dialogs.slice().forEach(l => { if (l.once) env.dialogs.splice(env.dialogs.indexOf(l), 1); pwInvoke(l.f, [d], env, line); });
  if (!d.done) throw Object.assign(PwErr('Error: locator.click: Test timeout of 30000ms exceeded.\nCall log:\n  - performing click action', 'Dinləyici var, amma dialog.accept() və ya dialog.dismiss() çağırılmayıb: səhifə pəncərəni gözləyir və klik bitmir (19.18).', line), { ms: 30000 });
  return d.done;
}
function pwGlob(p, url, env, line) {
  if (p instanceof RegExp) return p.test(url);
  if (p && p.$f) { const u = new URL(url); return !!pwInvoke(p, [{ href: u.href, origin: u.origin, hostname: u.hostname, pathname: u.pathname, search: u.search }], env, line); }
  if (typeof p !== 'string') return false;
  let g = p; if (env.baseURL && g.startsWith('/')) { try { g = new URL(env.baseURL).origin + g; } catch (e) { /* the page gives the error */ } }
  let re = '', brace = 0;
  for (let i = 0; i < g.length; i++) {
    const c = g[i];
    if (c === '*') { if (g[i + 1] === '*') { re += '.*'; i++; } else re += '[^/]*'; }
    else if (c === '{') { re += '(?:'; brace++; }
    else if (c === '}' && brace) { re += ')'; brace--; }
    else if (c === ',' && brace) re += '|';
    else re += c.replace(/[.+^$()|[\]\\?{}]/g, '\\$&');
  }
  try { return new RegExp(`^${re}$`).test(url); } catch (e) { return false; }
}
// one request through page.route: the answer, { abort: true }, or null when a handler answers nothing and the request hangs
function pwRoute(env, url, line, st, body) {
  for (const r of env.routes) {
    if (!pwGlob(r.p, url, env, line)) continue;
    const h = { $route: 1, url, done: null };
    pwInvoke(r.f, [h], env, line);
    if (!h.done) return null;
    if (h.done.k === 'fallback') continue;
    if (h.done.k === 'abort') return { abort: true };
    if (h.done.k === 'fulfill') { const o = h.done.o; return { fake: true, st: o.status === undefined ? 200 : o.status, body: o.json !== undefined ? o.json : o.body, raw: o.json === undefined }; }
    break;
  }
  return { st, body };
}
function pwRespond(env, url, a, line) {
  const res = { $res: 1, url, st: a.st, body: a.body, raw: a.raw, hdrs: { 'Content-Type': 'application/json' } };
  env.waits.forEach(x => { if (x.kind === 'response' && !x.got && (x.p && x.p.$f ? pwInvoke(x.p, [res], env, line) : pwGlob(x.p, url, env, line))) x.got = res; });
  return res;
}
// the document of goto and reload
function pwDocLoad(env, url, line, what) {
  const a = pwRoute(env, url, line, 200, '');
  if (!a) throw Object.assign(PwErr(`Error: page.${what}: Test timeout of 30000ms exceeded.`, 'page.route bu səhifənin özünü də tutdu, handler isə cavab vermədi. Naxışı daralt.', line), { ms: 30000 });
  if (a.abort) throw PwErr(`Error: page.${what}: net::ERR_FAILED at ${url}`, 'page.route bu səhifənin özünü də kəsdi: naxışı daralt, məsələn **/api/orders.', line);
  if (a.fake) throw PwErr(`Error: page.${what}: səhifənin özünü saxta cavabla əvəz etmək bu məşqin modelində yoxdur`, "Burada saxta cavab sorğular üçündür: '**/api/orders'.", line);
  return pwRespond(env, url, { st: 200, body: '', raw: true }, line);
}
// "Sifarişləri yüklə": the request goes through page.route, then whoever waits for the response gets it
function pwWOrders(env, line) {
  const w = env.st.w, url = env.origin + '/api/orders';
  w.orders = { k: 'wait' };
  const a = pwRoute(env, url, line, 200, PW_ORDERS.map(x => Object.assign({}, x)));
  if (!a) return; // the handler answered nothing: "Yüklənir…" stays
  if (a.abort) { w.orders = { k: 'off' }; return; } // no response: waitForResponse keeps waiting
  pwRespond(env, url, a, line);
  if (!(a.st >= 200 && a.st < 300)) { w.orders = { k: 'err', st: a.st }; return; }
  // as the page's own code: r.json(), then list.length; what it cannot read lands in its catch
  let list = a.body;
  try { if (a.raw) list = pwJson(String(a.body)); if (Array.isArray(list) && list.some(x => x == null)) throw new Error('item'); } catch (e) { w.orders = { k: 'off' }; return; }
  w.orders = !list || !list.length ? { k: 'empty' } : { k: 'list', list: Array.from(list, x => (x.id !== null && typeof x.id === 'object' ? '[object Object]' : String(x.id))) };
}
const pwField = el => (el.tagName === 'LABEL' && el.htmlFor && el.parentElement && el.parentElement.querySelector('#' + CSS.escape(el.htmlFor))) || el; // a label stands for its field, as in Playwright
function pwOption(el, v, line) {
  const k = Array.isArray(v) ? v[0] : v;
  const o = [...el.options].find((x, i) => k && typeof k === 'object' ? (k.index !== undefined ? i === k.index : x.value === k.value || x.textContent === k.label) : x.value === k || x.textContent === k);
  if (!o) throw PwErr('Error: locator.selectOption: did not find some options', `Seçimlər: ${[...el.options].map(x => `'${x.value}' (${x.textContent})`).join(', ')}`, line);
  return o;
}
function pwWClick(env, act, line) {
  const w = env.st.w;
  if (act === 'terms') w.terms = true;
  else if (act === 'terms-x') w.terms = false;
  else if (act === 'pay') w.pay = 'Ödəniş qəbul olundu';
  else if (act === 'delete') w.account = pwDialog(env, 'confirm', 'Hesabı silmək istəyirsən?', line) === 'accept' ? 'Hesab silindi' : 'Ləğv edildi';
  else if (act === 'orders') pwWOrders(env, line);
  else if (act === 'popup') { const pop = { $popup: 1, st: { page: 'rules', cart: [], f: {} }, url: env.origin + PW_W_URL.rules }; env.waits.forEach(x => { if (x.kind === 'popup' && !x.got) x.got = pop; }); }
}
function pwWKey(env, key) {
  const w = env.st.w;
  if (key === 'Escape') w.terms = false;
  else if (key === 'Enter' && env.focus === 'q') {
    const q = w.q.trim().toLowerCase(), n = Object.values(prodById).filter(p => p.name.toLowerCase().includes(q)).length;
    w.result = !q ? '' : n ? `«${w.q.trim()}» üçün ${n} nəticə` : 'Nəticə tapılmadı';
  }
}
function pwWAct(env, el0, m, a, line) {
  const el = pwField(el0), w = env.st.w, fld = el.dataset.wF, ck = el.dataset.wC;
  const notCk = () => PwErr(`Error: locator.${m}: Error: Not a checkbox or radio button`, `${m}() yalnız checkbox və radio düymələri üçündür.`, line);
  switch (m) {
    case 'click': case 'dblclick':
      w.tip = el.dataset.w === 'tip'; // the pointer moves onto what it clicks
      if (ck) { if (m === 'click') w[ck] = !w[ck]; } else if (el.dataset.w) { pwWClick(env, el.dataset.w, line); if (m === 'dblclick') pwWClick(env, el.dataset.w, line); }
      env.focus = fld || null; break;
    case 'check': case 'uncheck': if (!ck) throw notCk(); w[ck] = m === 'check'; w.tip = false; break;
    case 'setChecked': if (!ck) throw notCk(); w[ck] = !!a[0]; w.tip = false; break;
    case 'hover': w.tip = el.dataset.w === 'tip'; break;
    case 'focus': env.focus = fld || null; break;
    case 'press': env.focus = fld || null; pwWKey(env, a[0]); break;
    case 'fill': case 'clear': case 'type': case 'pressSequentially':
      if (!fld) throw PwErr(`Error: locator.${m}: Error: Element is not an <input>, <textarea> or [contenteditable] element`, `${m}() yalnız mətn sahəsinə yazır: lokator sahəni tapmalıdır, ${pwOuter(el)} isə sahə deyil.`, line);
      if (m !== 'clear' && typeof a[0] !== 'string') throw PwErr(`Error: locator.${m}: value: expected string, got ${a[0] === undefined ? 'undefined' : typeof a[0]}`, "Yazılacaq mətni dırnaqda ver: .fill('bolt')", line);
      w[fld] = m === 'clear' ? '' : m === 'fill' ? a[0] : w[fld] + a[0]; env.focus = fld; break;
    case 'selectOption': {
      if (el.tagName !== 'SELECT') throw PwErr('Error: locator.selectOption: Error: Element is not a <select> element', 'selectOption() açılan siyahı (select) üçündür.', line);
      w[el.dataset.wS] = pwOption(el, a[0], line).value; break;
    }
    case 'setInputFiles': {
      if (el.type !== 'file') throw PwErr(`Error: locator.setInputFiles: Error: ${el.tagName === 'INPUT' ? 'Input of type "file" expected' : 'Node is not an HTMLInputElement'}`, 'setInputFiles() fayl sahəsi üçündür: input type="file".', line);
      const list = Array.isArray(a[0]) ? a[0] : [a[0]];
      if (list.some(x => typeof x !== 'string')) throw PwErr('Error: locator.setInputFiles: faylın yolu mətn olmalıdır', "Yaz: .setInputFiles('cv.pdf') və ya təmizləmək üçün .setInputFiles([])", line);
      if (list.length > 1) throw PwErr('Error: locator.setInputFiles: Error: Non-multiple file input can only accept single file', 'Bu sahə bir fayl qəbul edir.', line);
      const name = list.length ? list[0].split(/[\\/]/).pop() : '';
      w.file = !name ? 'Fayl seçilməyib' : /\.pdf$/i.test(name) ? `Seçildi: ${name}` : 'Yalnız PDF faylı olar'; break; // this model has no disk: every path counts as an existing file
    }
  }
  return undefined;
}
function pwRead(env, loc, m, a, line) {
  const root = pwRootOf(env, loc), els = pwResolve(loc, root);
  els.forEach(e => e.classList.add('pw-hl')); env.snap = root.innerHTML;
  if (m === 'count') return els.length;
  if (m === 'allTextContents') return els.map(pwOwnText);
  if (m === 'allInnerTexts') return els.map(e => pwNorm(pwOwnText(e)));
  if (m === 'isVisible' || m === 'isHidden') { if (els.length > 1) throw pwStrict('locator.' + m, loc, els, root, line); return m === 'isVisible' ? els.length === 1 : !els.length; }
  const el = pwOne(loc, root, 'locator.' + m, line, els);
  if (m === 'textContent') return pwOwnText(el);
  if (m === 'innerText') return pwNorm(pwOwnText(el));
  if (m === 'getAttribute') return el.getAttribute(a[0]);
  const fe = pwField(el);
  if (m === 'isChecked') { if (fe.type !== 'checkbox' && fe.type !== 'radio') throw PwErr('Error: locator.isChecked: Error: Not a checkbox or radio button', '', line); return fe.checked; }
  if (fe.dataset.smF || fe.dataset.wF || fe.dataset.wS || fe.tagName === 'SELECT') return pwVal(env, fe);
  throw PwErr('Error: locator.inputValue: Error: Node is not an <input>, <textarea> or <select> element', '', line);
}
const pwVal = (env, e0, el = pwField(e0)) => el.dataset.smF ? env.st.f[el.dataset.smF] : el.dataset.wF ? env.st.w[el.dataset.wF] : el.dataset.wS ? env.st.w[el.dataset.wS] : el.tagName === 'SELECT' ? env.st.sort : el.getAttribute('value') || '';
const pwQ = v => v instanceof RegExp ? String(v) : JSON.stringify(v);
// an element as Playwright's call log shows it: own tag and attributes, the text of a leaf, "…" for children
function pwPreview(el) {
  const c = el.cloneNode(false), tag = el.tagName.toLowerCase();
  c.classList.remove(...[...c.classList].filter(k => /^(pw|sm|w)-/.test(k))); if (!c.getAttribute('class')) c.removeAttribute('class');
  [...c.attributes].forEach(a => { if (/^data-(?!test$)|^(autocomplete|autocapitalize|spellcheck|style|tabindex)$/.test(a.name)) c.removeAttribute(a.name); });
  const open = c.outerHTML.replace(new RegExp(`</${tag}>$`), '');
  if (/^(input|img|br|hr)$/.test(tag)) return open.replace(/>$/, '/>');
  return `${open}${el.children.length ? '…' : el.textContent.trim()}</${tag}>`;
}
// an expect failure in Playwright 1.63's words, checked against real runs: plain Expected/Received align every label,
// "Expected pattern" or "Expected substring" align only that pair; a missing element says so after the timeout
function pwExpectFail(o) {
  const rows = [], nf = !!o.nf;
  if (o.loc) rows.push(['Locator', o.loc]);
  rows.push(o.exp);
  if (o.rec && !nf) rows.push(o.rec);
  rows.push(['Timeout', '5000ms']);
  const plain = o.exp[0] === 'Expected' && (!o.rec || o.rec[0] === 'Received');
  const W = Math.max(o.exp[0].length, o.rec ? o.rec[0].length : 0) + 2;
  const fmt = r => nf ? `${r[0]}: ${r[1]}` : plain ? `${(r[0] + ':').padEnd(10)}${r[1]}` : r === o.exp || r === o.rec ? `${(r[0] + ':').padEnd(W)}${r[1]}` : `${r[0]}: ${r[1]}`;
  const log = [`  - Expect "${o.mm.replace('not.', 'not ')}"${o.loc ? ' ' + o.loc : ''} with timeout 5000ms`];
  if (o.loc) log.push(`  - waiting for ${o.loc}`);
  if (o.resolved && !nf) log.push(`    14 × locator resolved to ${o.resolved}`, `       - unexpected value "${o.unexpected}"`);
  return [`expect(${o.subject}).${o.mm}(${o.args}) failed`, `${rows.map(fmt).join('\n')}${nf ? '\nError: element(s) not found' : ''}\n\nCall log:\n${log.join('\n')}`];
}
const pwLabel = s => { const i = s.indexOf(': '); return [s.slice(0, i), s.slice(i + 2)]; };
// web-first assertions: on the page, on a locator (strict for one element), plain value checks
function pwAssert(x, m, a, line, env) {
  const t = x.v, neg = x.not, mm = (neg ? 'not.' : '') + m, exp = a[0];
  const full = (v, s) => v instanceof RegExp ? v.test(s) : pwNorm(s) === pwNorm(v);
  const fail = (head, body, hint) => { throw Object.assign(PwErr(`Error: ${head}\n\n${body}`, hint, line), { ms: 5000, matcher: m }); };
  const failX = (o, hint) => { const [h, b] = pwExpectFail(o); fail(h, b, hint); };
  const ARGLESS = ['toBeVisible', 'toBeHidden', 'toBeEnabled', 'toBeDisabled', 'toBeEmpty', 'toBeChecked'];
  if (m === 'toBeOK') {
    if (!t || !t.$res) throw PwErr('Error: expect(value).toBeOK — bu yoxlama API cavabı üçündür', 'Yaz: await expect(response).toBeOK();', line);
    if ((t.st >= 200 && t.st < 300) === neg) throw Object.assign(PwErr(`Error: expect(response).${mm}()\n\nExpected: ${neg ? 'not ' : ''}OK (200–299)\nReceived: ${t.st}\nResponse: ${JSON.stringify(t.body)}`, 'Cavabın gövdəsi səbəbi deyir: token, data və ya URL səhvdir.', line), { matcher: m });
    return undefined;
  }
  if (t === PW_PAGE || (t && t.$popup)) {
    if (t.$popup ? t.closed : env.closed) throw PW_CLOSED();
    if (!PW_MATCH_P.includes(m)) throw PwErr(`Error: expect(page).${m} — page üçün bu yoxlama yoxdur`, 'page üçün: toHaveURL, toHaveTitle. Element üçün expect(lokator) yaz.', line);
    const got = m === 'toHaveURL' ? (t.$popup ? t.url : pwUrl(env)) : env.st ? 'Mini Store' : '';
    env.snap = t.$popup ? pwDom(t.st).innerHTML : env.st ? pwDom(env.st).innerHTML : null;
    if ((exp instanceof RegExp ? exp.test(got) : got === exp) === neg)
      failX({ subject: 'page', mm, args: 'expected', exp: [exp instanceof RegExp ? 'Expected pattern' : 'Expected', `${neg ? 'not ' : ''}${pwQ(exp)}`], rec: [exp instanceof RegExp ? 'Received string' : 'Received', JSON.stringify(got)], resolved: '<html>…</html>', unexpected: got },
        m === 'toHaveTitle' && exp === 'Swag Labs' ? 'Bu modelin səhifə başlığı «Mini Store»-dur (real saytda «Swag Labs»).' : m === 'toHaveURL' ? 'URL gözləniləndən fərqlidir: səhifə dəyişməyib və ya başqa səhifə açılıb. Trace-də addımın ekranına bax.' : '');
    return undefined;
  }
  if (t && t.$loc) {
    if (t.$frame) throw PwErr(`Error: ${m} can be only used with Locator object, was called with FrameLocator`, "frameLocator iframe-in özü deyil, onun içinə yoldur: içindəki elementi yoxla, məsələn expect(pay.getByTestId('pay-status')).", line);
    if (!PW_MATCH_L.includes(m)) throw PwErr(`Error: expect(locator).${m} — lokator üçün bu yoxlama yoxdur`, `Lokator üçün: ${PW_MATCH_L.join(', ')}.`, line);
    if (!env.st) failX({ subject: 'locator', mm, args: ARGLESS.includes(m) ? '' : 'expected', loc: t.desc, exp: ['Expected', ARGLESS.includes(m) ? m.replace(/^toBe/, '').toLowerCase() : pwQ(exp)], nf: 1 }, 'Səhifə hələ açılmayıb: əvvəlcə await page.goto(…) yaz.');
    const root = pwRootOf(env, t), els = pwResolve(t, root);
    els.forEach(el => el.classList.add('pw-hl')); env.snap = root.innerHTML;
    if (m !== 'toHaveCount' && !(m === 'toHaveText' && Array.isArray(exp)) && els.length > 1) throw Object.assign(pwStrict(`expect.${mm}`, t, els, root, line), { ms: 5000 });
    const el = els[0], text = el ? pwNorm(pwTextOf(el)) : null, nf = '<element(s) not found>';
    const val = el ? pwVal(env, el) : null;
    // not.* on an element that does not exist fails too, so a mistyped locator is not green. Only not.toBeVisible and a count hold
    if (!el && neg && m !== 'toBeVisible' && m !== 'toHaveCount' && !(m === 'toHaveText' && Array.isArray(exp))) failX({ subject: 'locator', mm, args: ARGLESS.includes(m) ? '' : 'expected', loc: t.desc, exp: ['Expected', `not ${ARGLESS.includes(m) ? m.replace(/^toBe/, '').toLowerCase() : pwQ(exp)}`], nf: 1 }, 'Element tapılmadı: not ilə yoxlama da elementin olmasını tələb edir. Lokatoru yoxla. Element olmamalıdırsa, not.toBeVisible() yaz.');
    let pass, e1, r1, hint = '';
    switch (m) {
      case 'toBeVisible': pass = !!el; e1 = `Expected: ${neg ? 'not visible' : 'visible'}`; r1 = `Received: ${el ? 'visible' : nf}`; hint = el ? 'Element ekranda görünür.' : 'Element ekranda yoxdur: lokatoru və səhifəni yoxla (trace addımın anındakı ekranı göstərir).'; break;
      case 'toBeHidden': pass = !el; e1 = `Expected: ${neg ? 'visible' : 'hidden'}`; r1 = `Received: ${el ? 'visible' : 'hidden'}`; hint = 'Element hələ ekrandadır.'; break;
      case 'toHaveText': case 'toContainText':
        if (Array.isArray(exp)) { const got = els.map(e => pwNorm(pwTextOf(e))); pass = got.length === exp.length && exp.every((v, i) => full(v, got[i])); e1 = `Expected: ${JSON.stringify(exp)}`; r1 = `Received: ${JSON.stringify(got)}`; break; }
        pass = !!el && (m === 'toHaveText' ? full(exp, text) : exp instanceof RegExp ? exp.test(text) : text.includes(pwNorm(exp)));
        e1 = `Expected${exp instanceof RegExp ? ' pattern' : m === 'toHaveText' ? '' : ' substring'}: ${pwQ(exp)}`; r1 = `Received${exp instanceof RegExp || m === 'toContainText' ? ' string' : ''}: "${text}"`;
        hint = !el ? 'Element tapılmadı: ya lokator səhvdir, ya da element bu səhifədə yoxdur (bəlkə bug?).' : m === 'toHaveText' ? 'toHaveText bütün mətni tutuşdurur, böyük-kiçik hərf də fərqlidir. Hissə üçün toContainText işlət, mətni ekrandan olduğu kimi köçür.' : 'Gözlənilən hissə mətndə yoxdur (böyük-kiçik hərf fərqlidir).';
        break;
      case 'toHaveCount': pass = els.length === exp; e1 = `Expected: ${exp}`; r1 = `Received: ${els.length}`; hint = 'Elementlərin sayı fərqlidir.'; break;
      case 'toHaveValue': pass = !!el && full(exp, val); e1 = `Expected${exp instanceof RegExp ? ' pattern' : ''}: ${pwQ(exp)}`; r1 = `Received${exp instanceof RegExp ? ' string' : ''}: "${val}"`; hint = 'Sahənin dəyəri fərqlidir.'; break;
      case 'toBeEnabled': case 'toBeDisabled': pass = !!el && (m === 'toBeEnabled') === !el.disabled; e1 = `Expected: ${m === 'toBeEnabled' ? 'enabled' : 'disabled'}`; r1 = `Received: ${el ? (el.disabled ? 'disabled' : 'enabled') : nf}`; break;
      case 'toHaveAttribute': pass = !!el && el.hasAttribute(exp) && (a[1] === undefined || full(a[1], el.getAttribute(exp))); e1 = `Expected: ${exp}${a[1] === undefined ? '' : '=' + pwQ(a[1])}`; r1 = `Received: ${el ? (el.hasAttribute(exp) ? pwQ(el.getAttribute(exp)) : 'no attribute') : nf}`; break;
      case 'toBeEmpty': { const inp = el && (pwField(el).dataset.smF || pwField(el).dataset.wF); pass = !!el && (inp ? !val : !text); e1 = 'Expected: empty'; r1 = `Received: ${el ? pwQ(inp ? val : text) : nf}`; break; }
      case 'toBeChecked': {
        const box = el && pwField(el);
        if (box && box.type !== 'checkbox' && box.type !== 'radio') throw PwErr('Error: Not a checkbox or radio button', 'toBeChecked() yalnız checkbox və radio düymələri üçündür.', line);
        const want = !(exp && exp.checked === false);
        pass = !!box && box.checked === want; e1 = `Expected: ${neg ? 'not ' : ''}${want ? 'checked' : 'unchecked'}`; r1 = `Received: ${box ? (box.checked ? 'checked' : 'unchecked') : nf}`; hint = 'Qutunun vəziyyəti fərqlidir: check() və uncheck() lazımi vəziyyəti özü qurur.'; break;
      }
    }
    if (pass === neg) failX({ subject: 'locator', mm, args: ARGLESS.includes(m) ? '' : 'expected', loc: t.desc, exp: pwLabel(e1), rec: pwLabel(r1), nf: !el && !neg && m !== 'toHaveCount' && !(m === 'toHaveText' && Array.isArray(exp)) && m !== 'toBeHidden',
      resolved: m === 'toHaveCount' || Array.isArray(exp) ? `${els.length} element${els.length === 1 ? '' : 's'}` : el ? pwPreview(el) : '', unexpected: pwLabel(r1)[1].replace(/^"|"$/g, '') }, neg ? 'not ilə yoxlama tərsinə işləyir: şərt doğru olmamalı idi.' : hint);
    return undefined;
  }
  if (!PW_MATCH_V.includes(m)) throw PwErr(`Error: expect(value).${m} — bu yoxlama dəyər üçün deyil`, PW_MATCH_L.includes(m) ? `${m} lokator üçündür: expect(page.getBy…(…)).${m}(…) yaz.` : '', line);
  const eq = (p, q) => JSON.stringify(p) === JSON.stringify(q);
  const pass = { toBe: () => Object.is(t, exp), toEqual: () => eq(t, exp), toContain: () => t != null && t.includes && t.includes(exp), toBeTruthy: () => !!t, toBeFalsy: () => !t,
    toBeGreaterThan: () => t > exp, toBeLessThan: () => t < exp, toHaveLength: () => t != null && t.length === exp, toMatch: () => exp instanceof RegExp ? exp.test(t) : String(t).includes(exp),
    toBeNull: () => t === null, toBeUndefined: () => t === undefined, toBeDefined: () => t !== undefined, toHaveProperty: () => t != null && typeof t === 'object' && pwOwn(t, exp) && (a.length < 2 || eq(t[exp], a[1])),
    toBeGreaterThanOrEqual: () => t >= exp, toBeLessThanOrEqual: () => t <= exp }[m]();
  if (pass === neg) throw Object.assign(PwErr(`Error: expect(received).${mm}(expected)${m === 'toBe' ? ' // Object.is equality' : ''}\n\nExpected: ${neg ? 'not ' : ''}${JSON.stringify(exp)}\nReceived: ${JSON.stringify(t)}`,
    'Bu yoxlama dəyəri bir dəfə tutuşdurur, gözləmir. Element üçün web-first yoxlama daha etibarlıdır: await expect(lokator).toHaveText(…).', line), { matcher: m });
  return undefined;
}
// ---- running: lint first (as eslint-plugin-playwright would), then each test in a fresh page; every statement is a trace step
const pwRoot = e => e.t === 'call' ? pwRoot(e.fn) : e.t === 'mem' ? pwRoot(e.obj) : e.t === 'id' ? e.name : '';
const pwLast = e => e.t === 'call' && e.fn.t === 'mem' ? e.fn.name : '';
const pwFns = e => e && e.t === 'call' ? e.args.filter(a => a.t === 'fn' && a.body).map(a => a.body) : [];
const pwKids = s => pwFns(s.e).concat(s.body ? [s.body] : [], s.then ? [s.then] : [], s.els ? [s.els] : []);
const pwHasExpect = list => list.some(s => pwRoot(s.e) === 'expect' || pwKids(s).some(pwHasExpect));
const pwIsUse = (s, name) => s.e && s.e.t === 'call' && s.e.fn.t === 'id' && s.e.fn.name === name;
function pwLint(prog, src) {
  const L = [];
  const walk = (body, useName) => body.forEach(s => {
    const m = pwLast(s.e), r = pwRoot(s.e);
    // a method of the reader's own class counts too; `return x()` hands the promise to the caller, which is fine
    if (s.k !== 'ret' && m && (PW_ASYNC.has(m) || prog.asyncM.has(m)) && !s.aw && !(r === 'expect' && PW_MATCH_V.includes(m)) && !(m === 'type' && !s.e.args.length))
      L.push({ err: 1, line: s.line, msg: `await yoxdur (playwright/missing-playwright-await)`, hint: `${m}() Promise qaytarır: await olmadan Playwright onu gözləmir və növbəti sətir hərəkət bitməmiş işləyir — test bəzən keçir, bəzən düşür (flaky, 19.9).` });
    if (useName && pwIsUse(s, useName) && !s.aw) L.push({ err: 1, line: s.line, msg: 'await yoxdur: use(…)', hint: 'await use(x) testin bitməsini gözləyir. await olmasa, təmizlik testdən əvvəl işləyər (19.12).' });
    if (m === 'waitForTimeout') L.push({ line: s.line, msg: 'Sabit gözləmə: waitForTimeout (19.8)', hint: 'Playwright elementi özü gözləyir (auto-waiting). Şərti gözləmək lazımdırsa, expect(…) işlət.' });
    pwKids(s).forEach(k => walk(k, useName));
  });
  walk(prog.before); walk(prog.after); prog.beforeAll.concat(prog.afterAll).forEach(h => walk(h.body));
  Object.values(prog.classes).forEach(c => { if (c.ctor) walk(c.ctor.body); Object.values(c.m).forEach(f => walk(f.body)); });
  Object.values(prog.fixtures).forEach(f => walk(f.body, f.use));
  const seen = new Set();
  prog.tests.forEach(t => {
    walk(t.body);
    if (seen.has(t.name)) L.push({ err: 1, line: t.line, msg: `duplicate test title "${t.name}"`, hint: 'Bir faylda iki testin adı eyni ola bilməz. Data-driven testdə dəyəri ada yaz: `giriş: ${user}` (19.13).' });
    seen.add(t.name);
    if (!pwHasExpect(t.body.concat(prog.before, prog.after))) L.push({ line: t.line, msg: 'Testdə yoxlama (expect) yoxdur', hint: 'expect olmayan test heç nəyi yoxlamır: xəta olsa da keçəcək (19.8).' });
  });
  if (!prog.tests.length) L.push({ err: 1, line: 1, msg: 'test(…) tapılmadı', hint: "Kodu test('ad', async ({ page }) => { … }); içində yaz." });
  const smart = src.split('\n').findIndex(l => PW_SMART.test(l));
  if (smart >= 0) L.push({ line: smart + 1, msg: 'Ağıllı dırnaqlar adi dırnağa çevrildi', hint: '“ ” və ‘ ’ real faylda SyntaxError verir: kodda \' və ya " işlət.' });
  return L.sort((p, q) => p.line - q.line);
}
const pwRow = (x, init) => { const r = {}; Object.keys(x.vars || {}).forEach(k => { if (x.vars[k] !== init[k]) r[k] = x.vars[k]; }); return r; };
function pwRunTest(t, prog, lines, shared, first, last) {
  const use = t.use || {}, tops = Object.assign(Object.create(prog.vars), pwRow(t, shared.init)); // a for...of row sits on top of the file's variables
  const env = { st: null, origin: '', vars: Object.create(tops), top: tops, closed: false, dialogs: [], routes: [], waits: [], softs: [], out: [], found: {}, focus: null, snap: null, wait: 0, classes: prog.classes, shared, baseURL: use.baseURL, auth: null }, steps = [];
  let err = null, ms = 0;
  const step = s => {
    const code = lines.slice(s.line - 1, s.end).map(x => x.trim()).join(' ');
    if (err) { steps.push({ line: s.line, src: code, skip: true }); return undefined; }
    env.snap = null; env.wait = 0; const urlB = pwUrl(env), soft0 = env.softs.length;
    let v;
    try { if (s.useOf) v = pwEval(s.e.args[0], env); else pwStmt(s, env); }
    catch (e) { if (!e.pw) { console.error(e); e.pw = 1; e.hint = 'Kitabın modelində daxili xəta: bu sətri sadələşdir.'; } err = e; if (!e.line) e.line = s.line; }
    const softBad = env.softs.length > soft0, m = pwLast(s.e), dur = err ? err.ms || 0 : softBad ? 5000 : m === 'goto' ? 240 : PW_MATCH_L.concat(PW_MATCH_P).includes(m) ? 6 + s.line % 9 : m && (PW_ASYNC.has(m) || prog.asyncM.has(m)) ? 30 + s.line * 7 % 50 : 0;
    steps.push({ line: s.line, src: code, ok: !err && !softBad, ms: dur + env.wait, before: env.snap, urlB, after: env.st ? pwDom(env.st).innerHTML : null, url: pwUrl(env) });
    ms += dur + env.wait;
    return v;
  };
  // beforeAll / afterAll: the hook's own variables sit on the file's, so what it writes to them reaches the tests
  const hooks = list => list.forEach(h => {
    const vars0 = env.vars; env.vars = Object.create(Object.assign(Object.create(prog.vars), pwRow(h, shared.init)));
    if (h.fix.length) env.vars.request = PW_REQ;
    h.body.forEach(step);
    env.vars = vars0;
  });
  if (first) { hooks(prog.beforeAll); if (err) shared.hookErr = err; }
  const hookFailed = !!err;
  // fixtures: everything up to `await use(x)` runs before the test, the rest after it
  const got = { page: PW_PAGE, request: PW_REQ }, tear = [];
  const fixture = name => {
    if (pwOwn(got, name)) return got[name];
    if (!pwOwn(prog.fixtures, name)) throw PwErr(`Error: Test has unknown parameter "${name}".`, 'Dəstəklənir: page, request və base.extend({ … }) ilə yazdığın fixture-lər (19.12).', t.line);
    const fx = prog.fixtures[name], own = {};
    fx.deps.forEach(d => { own[d] = fixture(d); });
    const vars0 = env.vars; env.vars = Object.assign(Object.create(env.top), own);
    let used = false;
    for (let i = 0; i < fx.body.length && !err; i++) {
      const s = fx.body[i];
      if (pwIsUse(s, fx.use)) { got[name] = step(Object.assign({}, s, { useOf: name })); tear.unshift({ body: fx.body.slice(i + 1), vars: env.vars }); used = true; break; }
      step(s);
    }
    env.vars = vars0;
    if (!used && !err) err = Object.assign(PwErr(`Error: Test timeout of 30000ms exceeded while setting up "${name}".`, 'Fixture-də await use(…) yoxdur: test heç başlamır (19.12).', fx.line), { ms: 30000 });
    return got[name];
  };
  if (typeof use.storageState === 'string') {
    if (pwOwn(shared.states, use.storageState)) env.auth = shared.states[use.storageState];
    else err = PwErr(`Error: ENOENT: no such file or directory, open '${use.storageState}'`, 'Vəziyyət faylı hələ yoxdur: əvvəlcə onu saxlayan test işləməlidir (page.context().storageState). Layihədə bunu setup layihəsi və dependencies edir (19.15).', t.line);
  }
  if (!err) { try { t.fix.concat(prog.hookFix).forEach(name => { const v = fixture(name); env.vars[name] = v; }); } catch (e) { if (!e.pw) throw e; err = e; } }
  if (t.info) env.vars[t.info] = { title: t.name, retry: 0, parallelIndex: 0, workerIndex: 0 };
  prog.before.concat(t.body).forEach(step);
  // the clean-up runs even when the test has failed. A failed beforeAll: the test never started, so its own clean-up has nothing to do
  const testErr = err; err = null;
  if (!hookFailed) prog.after.forEach(step);
  tear.forEach(x => { const v0 = env.vars; env.vars = x.vars; x.body.forEach(step); env.vars = v0; });
  err = testErr || err || env.softs[0] || null;
  const open = !err && env.waits.find(x => !x.got); // a wait nobody finished: Playwright fails the test when it ends
  if (open) err = PwErr(`Error: page.${open.$wait}: Test ended.`, 'Gözlənilən hadisə test bitənə qədər baş vermədi: hərəkəti yaz və ya gözləməni sil.', open.line);
  // afterAll: after the last test, and after a failed one, since Playwright then ends this worker and starts a new one for the next test
  if (last || err) { const e0 = err; err = null; hooks(prog.afterAll); err = e0 || err; }
  return { name: t.name, line: t.line, ok: !err, err, softs: env.softs, steps, ms, out: env.out, st: env.st, fixes: t.fix };
}
function pwRun(src) {
  const res = { lint: [], tests: [] };
  let prog; try { prog = pwParse(src); } catch (e) { if (!e.pw) throw e; res.syntax = e; return res; }
  res.lint = pwLint(prog, src);
  if (res.lint.some(l => l.err)) return res;
  const only = prog.tests.some(t => t.only), lines = pwPlain(src).split('\n'), init = Object.assign({}, prog.vars), shared = { states: {}, api: null, hookErr: null, init };
  const off = t => t.skip || (only && !t.only), ons = prog.tests.filter(t => !off(t));
  let fresh = true; // a new worker: the first test, and the one after a failed test. The file's variables and beforeAll start over
  prog.tests.forEach(t => {
    if (off(t)) { res.tests.push({ name: t.name, line: t.line, skip: true, steps: [] }); return; }
    if (shared.hookErr) { res.tests.push({ name: t.name, line: t.line, skip: true, notRun: true, steps: [] }); return; } // beforeAll failed: the others do not start
    if (fresh && t !== ons[0]) { Object.keys(prog.vars).forEach(k => { delete prog.vars[k]; }); Object.assign(prog.vars, init); }
    const r = pwRunTest(t, prog, lines, shared, fresh, t === ons[ons.length - 1]);
    res.tests.push(r); fresh = !r.ok;
  });
  return res;
}
function pwReqs(task, res, src) {
  const code = pwPlain(src).replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[^:'"])\/\/.*$/gm, '$1');
  const ran = res.tests.filter(t => !t.skip), t0 = ran[0];
  return task.reqs.map(r => {
    let ok;
    if (r.t === 'has') ok = new RegExp(r.re).test(code);
    else if (r.t === 'no') ok = !new RegExp(r.re).test(code);
    else if (!t0) ok = false;
    else if (r.t === 'pass') ok = ran.every(t => t.ok);
    else if (r.t === 'count') ok = ran.length >= r.n;
    else if (r.t === 'softs') ok = (t0.softs || []).length === r.n && t0.steps.every(x => !x.skip);
    else if (r.t === 'fail') ok = !t0.ok && new RegExp(`^(${r.m})$`).test(t0.err.matcher || '');
    else { const x = r.last ? ran[ran.length - 1] : t0; ok = !!x.st && (r.page === undefined || x.st.page === r.page) && (r.cart === undefined || x.st.cart.slice().sort().join() === r.cart.slice().sort().join()) && (r.w === undefined || (!!x.st.w && Object.keys(r.w).every(k => x.st.w[k] === r.w[k]))); }
    return { l: r.l, ok };
  });
}
// ---- the view: locator practice (a live shop, a locator, its matches) and test writing (editor, run, trace)
const pwStart = l => { const st = smFresh(l.start); if (l.start.err) st.err = l.start.err; return st; };
function pwLocHTML() {
  const l = pwLocById[PW.loc], D = pwDoc();
  const pick = PWD.locators.map((x, i) => `<button class="chip${x.id === PW.loc ? ' acc' : D.loc[x.id] ? ' pass' : ''}" data-act="pw-loc" data-id="${x.id}">${D.loc[x.id] ? icon('check') : ''}L-${i + 1}</button>`).join('');
  return `<div class="sm-pick">${pick}</div>
    <div class="card sm-case"><div class="sm-id">L-${PWD.locators.indexOf(l) + 1} · ${esc(l.title)}</div><p class="sm-p">${esc(l.goal)}</p></div>
    <div class="card pw-q"><label class="br-l" for="pw-q">Lokator</label>
      <div class="pw-qrow"><input id="pw-q" class="field pw-in" value="${esc(PW.q)}" placeholder="page.getByRole('button', { name: 'Login' })" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false"><button class="btn primary" data-act="pw-eval">${icon('check')}Yoxla</button></div>
      <div class="row"><button class="btn sm${PW.pick ? ' primary' : ''}" data-act="pw-pick" aria-pressed="${PW.pick}">${icon('target')}${PW.pick ? 'Mağazada elementə bas…' : 'Elementi seç'}</button><button class="btn sm ghost" data-act="pw-loc-reset">${icon('refresh')}Səhifəni sıfırla</button></div>
      <div id="pw-res" aria-live="polite"></div></div>
    <div class="sm-dev${PW.pick ? ' pw-picking' : ''}" id="pw-dev">${pwDom(PW.st).innerHTML}</div>`;
}
// live: the matches light up in the shop; judge: also the verdict on the exercise
function pwLocEval(judge) {
  const root = $('#pw-dev'), out = $('#pw-res'); if (!root || !out) return;
  $$('.pw-hl', root).forEach(e => e.classList.remove('pw-hl'));
  const q = PW.q.trim(), l = pwLocById[PW.loc], D = pwDoc();
  const alts = PW.alts ? `<div class="sm-fb-h">Bu elementi tapan lokatorlar</div><ul class="pw-alts">${PW.alts.map((s, i) => `<li><button class="btn sm${i ? ' ghost' : ''}" data-act="pw-use" data-q="${esc(s)}"><code>${esc(s)}</code></button></li>`).join('')}</ul>` : '';
  if (!q) { out.innerHTML = alts; return; }
  let loc; try { loc = pwParseLoc(q); } catch (e) { out.innerHTML = judge ? pwErrHTML(e, true) : alts; return; }
  const els = pwResolve(loc, root);
  els.forEach(e => e.classList.add('pw-hl'));
  const n = els.length;
  const count = `<div class="pw-count ${n === 1 ? 'ok' : n ? 'warn' : 'no'}"><b>${n}</b> element — ${n === 1 ? 'birmənalıdır: click() və fill() işləyəcək' : n ? 'strict mode: click() xəta verəcək, çünki hansını basacağı bəlli deyil' : 'heç nə tapılmadı'}</div>`;
  const list = n ? `<ul class="pw-els">${els.slice(0, 6).map(e => `<li><code>${esc(pwOuter(e))}</code></li>`).join('')}${n > 6 ? `<li class="muted">…və daha ${n - 6}</li>` : ''}</ul>` : '';
  let verdict = '';
  if (judge) {
    const tgt = pwResolve(pwParseLoc(l.target), root)[0], ok = n === 1 && els[0] === tgt;
    const best = ok ? pwBest(tgt, root) : [], css = /^\s*(await\s+)?page\.locator\(/.test(q) || /xpath|\/\//.test(q);
    const note = !tgt ? 'Hədəf element bu səhifədə yoxdur: «Səhifəni sıfırla» bas.' : ok ? (css && best[0] && !/locator\(/.test(best[0]) ? `İşləyir. 19.5-ə görə istifadəçinin gördüyünə əsaslanan lokator daha sabitdir: ${best[0]}` : '')
      : n > 1 ? (els.includes(tgt) ? 'Hədəf də bunların arasındadır, amma tək deyil: lokatoru daralt (filter, exact, test id).' : 'Bir neçə element tapıldı, hədəf isə onların arasında yoxdur.')
      : n === 1 ? 'Başqa element tapıldı — işıqlanan elementə bax.' : 'Heç nə tapılmadı: mətni, rolu və hərfləri yoxla.';
    if (ok && !D.loc[l.id]) { D.loc[l.id] = 1; Store.changed('pw'); }
    verdict = `<div class="sm-st ${ok ? 'ok' : 'no'}">${smMark(ok)}<div><b>${ok ? 'Düzdür' : 'Hələ yox'}</b>${note ? ` — ${esc(note)}` : ''}</div></div>
      <details class="cmp-why sm-model"${ok ? ' open' : ''}><summary>${icon('eye')}Niyə? Nümunə lokator</summary><p><code>${esc(l.target)}</code></p><p>${esc(l.why)}</p></details>`;
  }
  out.innerHTML = count + list + verdict + alts;
}
function pwPickAt(t) {
  const root = $('#pw-dev'), el = t.closest('button,input,select,a,[data-test],[role]');
  if (!root || !el || !root.contains(el) || el === root) return;
  PW.alts = pwBest(el, root); PW.q = PW.alts[0] || ''; PW.pick = false;
  const q = $('#pw-q'); if (q) q.value = PW.q;
  const b = $('[data-act="pw-pick"]'); if (b) { b.classList.remove('primary'); b.setAttribute('aria-pressed', 'false'); b.innerHTML = icon('target') + 'Elementi seç'; }
  root.classList.remove('pw-picking');
  pwLocEval(false);
}
function pwShopRedraw() { const root = $('#pw-dev'); if (root) root.innerHTML = pwDom(PW.st).innerHTML; pwLocEval(false); }
const pwErrHTML = (e, bare) => `<div class="pw-err-box"><pre class="pw-err">${esc(e.message)}${e.line && !bare ? `\n\n    at test.spec.js:${e.line}` : ''}</pre>${e.hint ? `<div class="pw-hint">${icon('bulb')}<span>${esc(e.hint)}</span></div>` : ''}</div>`;
function pwOutHTML() {
  const r = PW.run, t = pwTaskById[PW.task];
  if (!r) return '';
  if (r.syntax) return `<div class="sm-fb-h">Test işə salınmadı</div>${pwErrHTML(r.syntax)}`;
  const lint = r.lint.length ? `<ul class="pw-lint">${r.lint.map(x => `<li class="${x.err ? 'err' : 'warn'}"><b>Sətir ${x.line}:</b> ${esc(x.msg)}<div>${esc(x.hint)}</div></li>`).join('')}</ul>` : '';
  if (r.lint.some(x => x.err)) return `<div class="sm-fb-h">Test işə salınmadı: əvvəlcə xətaları düzəlt</div>${lint}`;
  const ran = r.tests.filter(x => !x.skip), notRun = r.tests.filter(x => x.notRun).length, fail = ran.filter(x => !x.ok).length, tot = ran.reduce((p, x) => p + x.ms, 0);
  const rep = r.tests.map((x, i) => `<button class="pw-rep ${x.skip ? 'skip' : x.ok ? 'ok' : 'bad'}${i === PW.ti ? ' cur' : ''}" data-act="pw-trace" data-i="${i}">${x.skip ? '–' : x.ok ? '✓' : '✘'} <span>${esc(x.name)}</span>${x.skip ? '' : `<i>${(x.ms / 1000).toFixed(1)}s</i>`}</button>`).join('');
  const T = r.tests[PW.ti] || ran[0];
  const sum = `<div class="tr-sum ${fail ? 'bad' : 'ok'}">${[fail ? `${fail} failed` : '', ran.length - fail ? `${ran.length - fail} passed` : '', r.tests.length - ran.length - notRun ? `${r.tests.length - ran.length - notRun} skipped` : '', notRun ? `${notRun} did not run` : ''].filter(Boolean).join(', ')} (${(tot / 1000).toFixed(1)}s)</div>`;
  let trace = '';
  if (T && !T.skip) {
    const k = PW.step >= 0 && PW.step < T.steps.length ? PW.step : T.steps.reduce((p, s, i) => s.skip ? p : i, 0), s = T.steps[k];
    const view = s && (PW.shot === 'after' && s.after ? 'after' : PW.shot === 'before' && s.before ? 'before' : s.before ? 'before' : 'after'), html = s && (view === 'before' ? s.before : s.after);
    const errs = (T.softs || []).concat(T.err && !(T.softs || []).includes(T.err) ? [T.err] : []);
    trace = `${errs.length > 1 ? `<div class="sm-fb-h">${errs.length} xəta: ${T.steps.some(x => x.skip) ? 'test dayandı' : 'test sona qədər işləyib'}</div>` : ''}${errs.map(e => pwErrHTML(e)).join('')}<div class="sm-fb-h">Trace — addıma bas, o anki ekranı gör</div>
      <ol class="pw-steps">${T.steps.map((x, i) => `<li><button class="${x.skip ? 'skip' : x.ok ? 'ok' : 'bad'}${i === k ? ' cur' : ''}" data-act="pw-step" data-i="${i}"><span class="pw-ln">${x.line}</span><code>${esc(x.src)}</code><span class="pw-ms">${x.skip ? 'skip' : x.ms + ' ms'}</span></button></li>`).join('')}</ol>
      ${s && !s.skip && html ? `<div class="tr-box"><div class="pw-shot-h"><div class="tr-h">Brauzer · addım ${k + 1}</div>${s.before && s.after ? `<div class="seg pw-ba" role="group" aria-label="Ekran">${[['before', 'Əvvəl'], ['after', 'Sonra']].map(([v, l]) => `<button data-act="pw-shot" data-v="${v}" aria-pressed="${view === v}">${l}</button>`).join('')}</div>` : ''}</div>
        <div class="tr-url">${esc(view === 'before' ? s.urlB : s.url)}</div><div class="sm-dev tr-dev pw-shot" inert>${html}</div>
        <p class="muted pw-shot-n">${view === 'before' ? (s.ok ? 'Hərəkətdən və ya yoxlamadan əvvəl: lokatorun tapdığı element işıqlanıb.' : 'Xəta anı: lokatorun tapdığı elementlər işıqlanıb (heç biri işıqlanmayıbsa, heç nə tapılmayıb).') : 'Bu addımdan sonra ekran.'}</p></div>` : ''}
      ${T.out.length ? `<div class="tr-box"><div class="tr-h">Konsol</div><pre class="tr-out">${esc(T.out.join('\n'))}</pre></div>` : ''}`;
  }
  const req = pwReqs(t, r, pwCode(t.id)), done = req.every(x => x.ok);
  return `${lint}<div class="pw-reps">${rep}</div>${sum}${trace}
    <div class="sm-fb-h">Tapşırığın tələbləri</div><ul class="sm-rows">${req.map(x => `<li>${smMark(x.ok)}<div>${esc(x.l)}</div></li>`).join('')}</ul>
    ${done ? `<div class="sm-good">${icon('check')}Tapşırıq yerinə yetirildi.</div>` : ''}`;
}
function pwTestHTML() {
  const t = pwTaskById[PW.task], D = pwDoc(), i = PWD.tasks.indexOf(t), code = pwCode(t.id);
  const pick = PWD.tasks.map((x, k) => `<button class="chip${x.id === PW.task ? ' acc' : D.done[x.id] ? ' pass' : ''}" data-act="pw-task" data-id="${x.id}">${D.done[x.id] ? icon('check') : ''}PW-${k + 1}</button>`).join('');
  return `<div class="sm-pick">${pick}</div>
    <div class="card sm-case"><div class="sm-id">PW-${i + 1} · ${esc(t.title)}</div><p class="sm-p">${esc(t.goal)}</p>
      <ul class="pw-goals">${t.reqs.map(x => `<li>${esc(x.l)}</li>`).join('')}</ul>
      <details class="cmp-why"><summary>${icon('bulb')}İpucu</summary><ul class="pw-goals">${t.hints.map(h => `<li>${esc(h)}</li>`).join('')}</ul></details>
      ${t.show ? `<details class="cmp-why"><summary>${icon('eye')}Məşq səhifəsinə bax</summary><div class="tr-url">https://ministore.test/settings.html</div><div class="sm-dev tr-dev pw-shot" inert>${pwSetHTML(pwW0())}</div></details>` : ''}</div>
    <div class="pw-ed-wrap"><pre class="pw-gut" aria-hidden="true">${code.split('\n').map((_, k) => k + 1).join('\n')}</pre><textarea class="pw-ed" id="pw-ed" spellcheck="false" autocapitalize="off" autocomplete="off" autocorrect="off" wrap="off" aria-label="Testin kodu">${esc(code)}</textarea></div>
    <div class="row pw-acts"><button class="btn primary" data-act="pw-run">${icon('play')}İşə sal</button><button class="btn ghost" data-act="pw-code-reset">${icon('refresh')}Başlanğıc kod</button><span class="muted pw-kbd">Ctrl + Enter</span></div>
    <div id="pw-out" aria-live="polite">${pwOutHTML()}</div>
    <details class="cmp-why sm-model pw-model"><summary>${icon('eye')}Nümunə həll</summary><pre class="code">${esc(t.model.join('\n'))}</pre><div class="row"><button class="btn sm" data-act="pw-use-model">${icon('pencil')}Redaktora yaz</button></div></details>`;
}
function pwEdGrow() {
  const t = $('#pw-ed'), g = $('.pw-gut'); if (!t) return;
  t.style.height = 'auto'; t.style.height = t.scrollHeight + 'px';
  if (g) g.textContent = t.value.split('\n').map((_, k) => k + 1).join('\n');
}
function pwRunNow() {
  const t = pwTaskById[PW.task], src = pwCode(t.id);
  PW.run = pwRun(src); PW.ti = Math.max(0, PW.run.tests.findIndex(x => !x.skip && !x.ok)); PW.step = -1; PW.shot = null;
  if (PW.run.tests.length && pwReqs(t, PW.run, src).every(x => x.ok) && !pwDoc().done[t.id]) { pwDoc().done[t.id] = 1; Store.changed('pw'); }
  render({ keepScroll: true });
  const o = $('#pw-out'); if (o) o.scrollIntoView({ behavior: 'smooth', block: 'start' });
}
function vPw(v) {
  if (!PW.st) PW.st = pwStart(pwLocById[PW.loc]);
  setHeader({ back: true, kicker: 'Fəsil 19 · məşq', name: PW.tab === 'loc' ? 'Lokatorlar və strict mode' : 'Playwright testi: yaz və işə sal' });
  v.innerHTML = `<p class="muted sm-intro">${esc(PWD.intro)}</p>
    <div class="seg pw-tabs" role="group" aria-label="Bölmə">${[['loc', 'Lokator məşqi'], ['test', 'Test yaz']].map(([k, l]) => `<button data-act="pw-tab" data-v="${k}" aria-pressed="${PW.tab === k}">${l}</button>`).join('')}</div>
    <div id="pw-main">${PW.tab === 'loc' ? pwLocHTML() : pwTestHTML()}</div>`;
  if (PW.tab === 'loc') pwLocEval(false); else pwEdGrow();
}
const pwLinkHTML = s => !s.pwl ? '' : s.pwl === 'loc'
  ? `<div class="sm-link"><div class="srt-k">${icon('target')}Lokator məşqi</div><p class="srt-hint">Mağazada lokator yaz və nəticəni dərhal gör: neçə element tapıldı, hansı işıqlandı, strict mode nə deyir.</p>
    <div class="sm-links">${PWD.locators.map((l, i) => `<button class="btn sm" data-act="pw-open" data-tab="loc" data-id="${l.id}"><b>${pwDoc().loc[l.id] ? '✓' : 'L-' + (i + 1)}</b> ${esc(l.title)}</button>`).join('')}</div></div>`
  : `<div class="sm-link"><div class="srt-k">${icon('play')}Test yaz və işə sal</div><p class="srt-hint">Playwright testini özün yaz: kod Məşq mağazasında işləyir, xəta mesajları və trace real Playwright-dakı kimidir.</p>
    <div class="sm-links">${PWD.tasks.map((t, i) => `<button class="btn sm" data-act="pw-open" data-tab="test" data-id="${t.id}"><b>${pwDoc().done[t.id] ? '✓' : 'PW-' + (i + 1)}</b> ${esc(t.title)}</button>`).join('')}</div></div>`;
/* ---------- SQL practice (sql.json): SQLite in the page through sql.js (its asm.js build — one script, no wasm file to
   fetch). The practice database is 16.3's code block. Every SQL block of chapter 16 gets a Run button; the console runs
   free queries and checks tasks on a fresh copy of the database ---------- */
const SQLC = BOOK.sql;
const SQL_SRC = PWA ? 'libs/sql-asm.js' : 'https://cdn.jsdelivr.net/npm/sql.js@1.14.2/dist/sql-asm.js';
const SQX = { eng: null, db: null, q: 'SELECT * FROM customers;', out: null, task: 0, done: {}, fb: null }; // session only
function sqlEngine() {
  if (!SQX.eng) SQX.eng = new Promise((ok, no) => {
    const init = () => window.initSqlJs().then(ok, no);
    if (window.initSqlJs) { init(); return; }
    const s = document.createElement('script');
    s.src = SQL_SRC; s.async = true;
    s.onload = () => window.initSqlJs ? init() : no(new Error('initSqlJs'));
    s.onerror = () => no(new Error('load'));
    document.head.appendChild(s);
  }).catch(e => { SQX.eng = null; throw e; });
  return SQX.eng;
}
async function sqlFresh(empty) { const SQL = await sqlEngine(); const db = new SQL.Database(); if (!empty) db.exec(SQLC.seed); return db; }
async function sqlDB() { if (!SQX.db) SQX.db = await sqlFresh(); return SQX.db; }
function sqlDrop() { if (SQX.db) SQX.db.close(); SQX.db = null; }
const SQL_WRITE = /^\s*(insert|update|delete|replace|create|drop|alter)\b/i;
// every statement separately: its columns and rows, or how many rows it changed
function sqlExec(db, text) {
  const res = [];
  try {
    for (const st of db.iterateStatements(text)) {
      const sql = st.getSQL().trim(), cols = st.getColumnNames();
      if (cols.length) { const rows = []; while (st.step()) rows.push(st.get()); res.push({ sql, cols, rows }); }
      else { st.step(); res.push({ sql, changed: /^\s*(insert|update|delete|replace)\b/i.test(sql) ? db.getRowsModified() : null }); }
    }
  } catch (e) { res.push({ err: String(e && e.message || e) }); }
  return res;
}
function sqlNotes(text, res) {
  const n = [];
  if (/(=|<>|!=)\s*null\b/i.test(text)) n.push('NULL “=” ilə yoxlanmır — nəticə həmişə boş olur. IS NULL və ya IS NOT NULL yaz.');
  res.filter(r => r.sql && /^\s*(update|delete)\b/i.test(r.sql) && !/\bwhere\b/i.test(r.sql))
    .forEach(r => n.push(`WHERE yoxdur: “${r.sql.split(/\s+/).slice(0, 3).join(' ')}…” bütün cədvələ təsir etdi (${r.changed} sətir). «Bazanı sıfırla» ilə əvvəlki vəziyyətə qayıt.`));
  return n;
}
function sqlHint(e) {
  let m;
  if ((m = e.match(/no such column: (\S+)/))) return `“${m[1]}” adlı sütun yoxdur. Mətndirsə, dırnağa al: '${m[1]}'. Sütunların adını «Cədvəllər» siyahısında yoxla.`;
  if ((m = e.match(/no such table: (\S+)/))) return `“${m[1]}” adlı cədvəl yoxdur. Cədvəllər: customers, orders. Silmisənsə, «Bazanı sıfırla» bas.`;
  if (/incomplete input/.test(e)) return 'Sorğu yarımçıq qalıb: dırnaq və ya mötərizə bağlanmayıb.';
  if ((m = e.match(/near "([^"]*)": syntax error/))) return `Sintaksis xətası “${m[1]}” sözünün yanındadır: vergülü, dırnağı və açar sözlərin yazılışını yoxla.`;
  if (/UNIQUE constraint failed/.test(e)) return 'Bu id artıq var: primary key təkrarlana bilməz.';
  if ((m = e.match(/NOT NULL constraint failed: (\S+)/))) return `${m[1]} boş ola bilməz (NOT NULL).`;
  if (/already exists/.test(e)) return 'Bu cədvəl artıq var. Bazanı yenidən yaratmaq üçün «Bazanı sıfırla» bas.';
  return '';
}
const sqlVerb = s => /^\s*create/i.test(s) ? 'Cədvəl yaradıldı' : /^\s*insert/i.test(s) ? 'Əlavə olundu' : /^\s*update/i.test(s) ? 'Dəyişdi'
  : /^\s*delete/i.test(s) ? 'Silindi' : /^\s*drop/i.test(s) ? 'Cədvəl silindi' : 'İcra olundu';
const sqlCell = v => v === null ? '<td class="sql-null">NULL</td>' : `<td>${esc(v)}</td>`;
function sqlTable(cols, rows) {
  return `<div class="tbl"><table><thead><tr>${cols.map(c => `<th>${esc(c)}</th>`).join('')}</tr></thead><tbody>${rows.slice(0, 200).map(r => `<tr>${r.map(sqlCell).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function sqlOutHTML(o) {
  if (!o) return '';
  if (o.loading) return '<div class="thinking"><i></i>SQLite yüklənir…</div>';
  if (o.fail) return `<div class="ai-err">SQLite yüklənmədi. ${PWA ? 'Tətbiqi yenilə.' : 'İnternet bağlantısını yoxla və yenidən cəhd et.'}</div>`;
  const blocks = o.res.map(r => r.err ? `<div class="ai-err"><b>Xəta:</b> ${esc(r.err)}${sqlHint(r.err) ? `<div class="sql-hint">${esc(sqlHint(r.err))}</div>` : ''}</div>`
    : r.cols ? `<div class="sql-res"><div class="sql-cap">${r.rows.length} sətir${r.rows.length > 200 ? ' (ilk 200-ü)' : ''}</div>${r.rows.length ? sqlTable(r.cols, r.rows) : '<p class="muted sql-empty">Nəticə boşdur — boş nəticə də nəticədir.</p>'}</div>`
    : `<div class="sql-ok">${icon('check')}${sqlVerb(r.sql)}${r.changed != null ? ` · ${r.changed} sətir` : ''}</div>`).join('');
  return `${o.notes.map(n => `<div class="sm-note sql-warn">${esc(n)}</div>`).join('')}${blocks}${o.wrote ? `<div class="row"><button class="btn sm ghost" data-act="sql-reset">${icon('refresh')}Bazanı sıfırla</button></div>` : ''}`;
}
async function sqlRun(text, seed) {
  try {
    let db;
    if (seed) { sqlDrop(); db = SQX.db = await sqlFresh(true); } else db = await sqlDB();
    const res = sqlExec(db, text);
    return { res, notes: sqlNotes(text, res), wrote: !seed && res.some(r => r.sql && SQL_WRITE.test(r.sql)) };
  } catch (e) { return { fail: true }; }
}
async function sqlRunPre(btn) {
  const box = btn.closest('.sql-run'), pre = box && box.previousElementSibling, out = box && $('.sql-out', box);
  if (!pre || !out) return;
  const seed = /create\s+table/i.test(pre.textContent);
  out.innerHTML = sqlOutHTML({ loading: true });
  const o = await sqlRun(pre.textContent, seed);
  out.innerHTML = seed && !o.fail && !o.res.some(r => r.err)
    ? `<div class="sql-ok">${icon('check')}Baza yaradıldı: customers — ${sqlCount('customers')} sətir, orders — ${sqlCount('orders')} sətir. İndi bu fəslin sorğularını işə sala bilərsən.</div>`
    : sqlOutHTML(o);
}
function sqlCount(t) { try { return SQX.db.exec(`SELECT COUNT(*) FROM ${t}`)[0].values[0][0]; } catch (e) { return 0; } }
async function sqlRunConsole() {
  SQX.out = { loading: true }; sqlRedraw('out');
  SQX.out = await sqlRun(SQX.q);
  sqlRedraw('out'); sqlRedraw('schema');
}
// task checks run on a fresh copy, so earlier experiments with the shared database do not matter
const sqlNorm = v => typeof v === 'number' ? Math.round(v * 100) / 100 : v === null ? null : String(v).trim();
const sqlRow = r => JSON.stringify(r.map(sqlNorm));
const sqlSorted = rows => rows.map(sqlRow).sort();
async function sqlCheck() {
  const t = SQLC.tasks[SQX.task], q = SQX.q.trim();
  if (!q) { toast('Sorğunu yaz.'); return; }
  let fb;
  try {
    const db = await sqlFresh(), res = sqlExec(db, q), err = res.find(r => r.err);
    const sel = res.filter(r => r.cols).pop();
    if (err) fb = { ok: false, msg: 'Sorğu xəta verdi: ' + err.err + (sqlHint(err.err) ? ' — ' + sqlHint(err.err) : '') };
    else if (t.mode === 'state') {
      const got = db.exec(t.state)[0].values, wrote = res.some(r => r.sql && /^\s*(insert|update|delete|replace)\b/i.test(r.sql));
      const e = await sqlFresh(); e.exec(t.sol[0]); const want = e.exec(t.state)[0].values; e.close();
      const diff = Math.abs(got.length - want.length) + want.filter((r, i) => !got[i] || sqlRow(r) !== sqlRow(got[i])).length;
      fb = !wrote ? { ok: false, msg: 'Bu tapşırıq cədvəli dəyişməyi tələb edir: UPDATE və ya INSERT yaz.' }
        : diff ? { ok: false, msg: `Cədvəlin son vəziyyəti gözləniləndən fərqlidir (${diff} sətir).${res.some(r => r.changed > 1) && t.sol[0].startsWith('UPDATE') ? ' WHERE çox geniş ola bilər.' : ''}` }
        : { ok: true };
    } else if (!sel) fb = { ok: false, msg: 'Sorğu nəticə qaytarmadı: SELECT yaz.' };
    else {
      const alts = [];
      for (const s of t.sol) { const e = await sqlFresh(); const r = e.exec(s)[0]; e.close(); alts.push({ cols: r.columns, rows: r.values }); }
      const w = alts[0], n = sel.rows.length;
      if (t.mode === 'value') {
        const v = sqlNorm(w.rows[0][0]);
        fb = n !== 1 ? { ok: false, msg: `Nəticədə ${n} sətir var — bir dəyər gözlənilir (COUNT, SUM kimi).` }
          : sel.rows[0].some(x => sqlNorm(x) === v) ? { ok: true } : { ok: false, msg: `Nəticə ${sel.rows[0].map(x => x === null ? 'NULL' : x).join(', ')} — gözlənilən deyil. Filtrə (WHERE) bax.` };
      } else if (t.mode === 'col') {
        const want = w.rows.map(r => JSON.stringify(sqlNorm(r[0]))).sort().join();
        fb = n !== w.rows.length ? { ok: false, msg: `Nəticədə ${n} sətir var, gözlənilən ${w.rows.length}.` }
          : sel.cols.some((c, j) => sel.rows.map(r => JSON.stringify(sqlNorm(r[j]))).sort().join() === want) ? { ok: true }
          : { ok: false, msg: 'Sətirlərin sayı düzdür, amma lazımi dəyərlər nəticədə yoxdur.' };
      } else {
        fb = null;
        for (const a of alts) {
          if (a.cols.length !== sel.cols.length) { fb = fb || { ok: false, msg: `Gözlənilən ${a.cols.length} sütun, səndə ${sel.cols.length}.` }; continue; }
          const same = sqlSorted(a.rows).join() === sqlSorted(sel.rows).join();
          if (same && (!t.ordered || a.rows.map(sqlRow).join() === sel.rows.map(sqlRow).join())) { fb = { ok: true }; break; }
          fb = same ? { ok: false, msg: 'Sətirlər düzdür, amma sıra fərqlidir — ORDER BY-a bax.' } : (fb || { ok: false, msg: 'Dəyərlər gözləniləndən fərqlidir.' });
        }
      }
    }
    db.close();
  } catch (e) { fb = { ok: false, msg: 'SQLite yüklənmədi.' }; }
  fb.notes = sqlNotes(q, []);
  SQX.fb = Object.assign(fb, { id: t.id });
  if (fb.ok) SQX.done[t.id] = 1;
  sqlRedraw('task');
}
function sqlTaskHTML() {
  const T = SQLC.tasks, t = T[SQX.task], n = T.filter(x => SQX.done[x.id]).length, fb = SQX.fb && SQX.fb.id === t.id ? SQX.fb : null;
  return `<div class="block-h" style="margin:0"><h2>Tapşırıq ${SQX.task + 1}/${T.length}</h2><span class="chip${n === T.length ? ' pass' : ''}">${n}/${T.length} həll</span></div>
    <div class="sql-t${SQX.done[t.id] ? ' ok' : ''}"><div><b>${SQX.done[t.id] ? icon('check') : ''}${esc(t.t)}</b> <span class="muted">${esc(secById[t.sec].num)}</span></div><p>${esc(t.x)}</p>
      <details class="cmp-why"><summary>${icon('bulb')}İpucu</summary><p>${esc(t.hint)}</p></details></div>
    ${fb ? `<div class="sm-st ${fb.ok ? 'ok' : 'no'}">${smMark(fb.ok)}<div>${fb.ok ? '<b>Düzdür!</b> Nəticə gözlənilənlə üst-üstə düşür.' : esc(fb.msg)}${fb.notes.map(x => `<div class="sm-note">${esc(x)}</div>`).join('')}</div></div>
      <details class="cmp-why"><summary>${icon('eye')}Nümunə həll</summary><pre class="code sql-sol">${esc(t.sol[0])}</pre></details>` : ''}
    <div class="row"><button class="btn sm ghost" data-act="sql-task" data-d="-1"${SQX.task ? '' : ' disabled'}>${icon('back')}Əvvəlki</button><button class="btn sm ghost" data-act="sql-task" data-d="1"${SQX.task < T.length - 1 ? '' : ' disabled'}>Növbəti${icon('arrow')}</button></div>`;
}
function sqlSchemaHTML() {
  if (!SQX.db) return '<div class="thinking"><i></i>SQLite yüklənir…</div>';
  return ['customers', 'orders'].map(t => {
    let cols = [];
    try { cols = SQX.db.exec(`PRAGMA table_info(${t})`)[0].values; } catch (e) { return `<div class="sql-tb"><b>${t}</b> <span class="muted">— cədvəl yoxdur</span></div>`; }
    return `<div class="sql-tb"><div><b class="mono">${t}</b> <span class="muted">${sqlCount(t)} sətir</span></div><div class="sql-cols">${cols.map(c => `<span><code>${esc(c[1])}</code> ${esc(c[2])}${c[5] ? ' · PK' : ''}${c[3] ? ' · NOT NULL' : ''}</span>`).join('')}</div></div>`;
  }).join('');
}
function sqlRedraw(part) {
  const el = $('#sql-' + part); if (!el) return;
  el.innerHTML = { task: sqlTaskHTML, out: () => sqlOutHTML(SQX.out), schema: sqlSchemaHTML }[part]();
}
function vSql(v) {
  setHeader({ back: true, kicker: 'SQL məşqi', name: 'SQLite brauzerdə · customers və orders' });
  v.innerHTML = `<p class="muted sm-intro">SQLite birbaşa brauzerdə işləyir — heç nə yükləmək lazım deyil. Baza 16.3-dəki customers və orders cədvəlləridir. Dəyişdirsən, «Bazanı sıfırla» ilk vəziyyəti qaytarır.</p>
    <div class="card lab-card" id="sql-task">${sqlTaskHTML()}</div>
    <div class="card lab-card"><textarea class="field mono sql-q" data-sqlq rows="6" spellcheck="false" autocapitalize="off" aria-label="SQL sorğusu">${esc(SQX.q)}</textarea>
      <div class="row"><button class="btn primary" data-act="sql-go">${icon('play')}İşə sal</button><button class="btn" data-act="sql-check">${icon('check')}Yoxla</button><button class="btn ghost" data-act="sql-reset">${icon('refresh')}Bazanı sıfırla</button></div>
      <div class="muted sql-kbd">Ctrl + Enter — işə sal. «Yoxla» sorğunu bazanın təmiz nüsxəsində tapşırıqla tutuşdurur.</div></div>
    <div class="card lab-card" id="sql-out" aria-live="polite">${sqlOutHTML(SQX.out) || '<p class="muted" style="margin:0">Sorğunu yaz və «İşə sal» bas — nəticə cədvəl kimi burada görünəcək.</p>'}</div>
    <details class="deep lab-card" open><summary>${icon('layers')}<span class="st">Cədvəllər<span class="sub">sütunlar, tiplər, sətirlərin sayı</span></span>${icon('chev', 'chev')}</summary><div class="dbody" id="sql-schema">${sqlSchemaHTML()}</div></details>`;
  if (!SQX.db) sqlDB().then(() => sqlRedraw('schema'), () => { const el = $('#sql-schema'); if (el) el.innerHTML = sqlOutHTML({ fail: true }); });
}
function sqlLinkHTML(s) {
  if (!s.sql) return '';
  const ts = SQLC.tasks.filter(t => t.sec === s.id);
  const txt = s.id === 'c16s3' ? 'Bu tətbiqdə heç nə yükləmək lazım deyil: SQLite brauzerdə işləyir və baza hazırdır. Kodun altındakı «Bazanı yarat» onu yenidən yaradır, hər sorğunun altında isə «İşə sal» var.'
    : ts.length ? 'Bu bölmənin tapşırıqlarını SQL konsolunda həll et — «Yoxla» nəticəni gözlənilənlə tutuşdurur.' : 'Sorğuları kodun altındakı «İşə sal» ilə işə sal və ya konsolda öz sorğunu yaz.';
  return `<div class="sm-link"><div class="srt-k">${icon('play')}SQL məşqi</div><p class="srt-hint">${txt}</p><div class="sm-links">${ts.length
    ? ts.map(t => `<button class="btn sm" data-act="sql-open" data-t="${SQLC.tasks.indexOf(t)}"><b>${SQX.done[t.id] ? '✓' : t.id.toUpperCase()}</b> ${esc(t.t)}</button>`).join('')
    : `<button class="btn sm" data-act="sql-open">${icon('play')}SQL konsolunu aç</button>`}</div></div>`;
}
// chapter 16's SQL blocks get Run / Open in console; a re-rendered section is decorated again
function sqlDecorate() {
  $$('#view pre.code[data-lang="sql"]:not([data-sqlx])').forEach(pre => {
    const sec = pre.closest('[data-sec]');
    if (!sec || secCh[sec.dataset.sec] !== 'c16') return;
    pre.dataset.sqlx = '1';
    const seed = /create\s+table/i.test(pre.textContent);
    pre.insertAdjacentHTML('afterend', `<div class="sql-run"><div class="row"><button class="btn sm" data-act="sql-pre">${icon('play')}${seed ? 'Bazanı yarat' : 'İşə sal'}</button>${seed ? '' : `<button class="btn sm ghost" data-act="sql-open" data-pre="1">${icon('ext')}Konsolda aç</button>`}</div><div class="sql-out" aria-live="polite"></div></div>`);
  });
}
new MutationObserver(sqlDecorate).observe($('#view'), { childList: true, subtree: true });
/* ---------- practice API (api.json): a REST API over the practice store's data, answered inside the page (no network, so it
   works offline and on claude.ai), and a Postman-like panel: method, URL with {{variables}}, headers, a JSON body and tests
   built from rows, shown as the pm.test code they stand for. Some endpoints have planted bugs ---------- */
const API = BOOK.api;
const API_P = STORE.products.map((p, i) => ({ id: i + 1, name: p.name, price: p.price })); // numeric ids in the shop's order
const HTTP_TXT = { 200: 'OK', 201: 'Created', 400: 'Bad Request', 401: 'Unauthorized', 403: 'Forbidden', 404: 'Not Found', 405: 'Method Not Allowed', 409: 'Conflict', 422: 'Unprocessable Content', 500: 'Internal Server Error' };
const LAB_M = ['GET', 'POST', 'PUT', 'PATCH', 'DELETE'];
const LAB_T = [['status', 'Status kodu'], ['body', 'Gövdə'], ['time', 'Cavab müddəti'], ['set', 'Dəyişənə yaz']];
const LAB_OP = { eql: ['=', 'to.eql'], include: ['daxildir', 'to.include'], type: ['tipi', 'to.be.a'], below: ['<', 'to.be.below'] };
const LAB = { srv: null, env: null, req: null, res: null, busy: false, tab: 'body', rtab: 'body', log: [], found: {}, done: {} }; // session only
const round2 = n => Math.round(n * 100) / 100;
function labInit(force) {
  if (LAB.srv && !force) return;
  LAB.srv = { tokens: {}, carts: {}, ghost: {}, next: 1002,
    orders: { 1001: { id: 1001, owner: 'visual_user', firstName: 'Vüsal', lastName: 'Quliyev', zip: '2000', items: [API_P[3]], total: 49.99, tax: 4, status: 'created' } },
    users: { standard_user: { firstName: 'Standard', lastName: 'User', email: 'standard@ministore.test', phone: null },
      problem_user: { firstName: 'Problem', lastName: 'User', email: 'problem@ministore.test', phone: null } } };
  if (!LAB.env || force) LAB.env = [['baseUrl', API.baseUrl], ['token', '']];
  if (!LAB.req) LAB.req = { m: 'GET', url: '{{baseUrl}}/products', hdrs: '', body: '', tests: [{ t: 'status', v: '200' }] };
}
const envGet = k => { const e = LAB.env.find(x => x[0] === k); return e ? e[1] : undefined; };
function envSet(k, v) { const e = LAB.env.find(x => x[0] === k); if (e) e[1] = v; else LAB.env.push([k, v]); }
function labSubst(s, miss) { return String(s || '').replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (m, k) => { const v = envGet(k); if (v === undefined) { miss.add(k); return m; } return v; }); }
function labFound(k) { if (!LAB.found[k]) LAB.newBug = k; LAB.found[k] = (LAB.found[k] || 0) + 1; }
// the server: one request in, { st, body, hdrs } out
function apiServe(m, path, q, h, body, badJson) {
  const S = LAB.srv, J = (st, b, x) => ({ st, body: b, hdrs: Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, x || {}) });
  const E = (st, msg, x) => J(st, { error: msg }, x), no = allow => E(405, 'Method Not Allowed', { Allow: allow });
  const seg = path.split('/').filter(Boolean), b = body && typeof body === 'object' && !Array.isArray(body) ? body : {};
  const who = () => {
    if (!h.authorization) return E(401, 'Authorization header is missing', { 'WWW-Authenticate': 'Bearer' });
    const u = S.tokens[h.authorization.replace(/^Bearer\s*/i, '').trim()];
    return u || E(401, 'Token is not valid', { 'WWW-Authenticate': 'Bearer' });
  };
  const cartOf = ids => { const items = ids.map(id => API_P[id - 1]); return { items, total: round2(items.reduce((a, p) => a + p.price, 0)) }; };
  const order = o => ({ id: o.id, firstName: o.firstName, lastName: o.lastName, zip: o.zip, items: o.items, total: o.total, tax: o.tax, status: o.status });
  if (badJson && m !== 'GET' && m !== 'DELETE') return E(400, 'Invalid JSON body');
  const [r0, r1] = seg, n = seg.length;
  if (r0 === 'login' && n === 1) {
    if (m !== 'POST') return no('POST');
    if (!b.username) return E(400, 'username is required');
    if (!b.password) return E(400, 'password is required');
    if (!STORE.users.includes(b.username) || b.password !== STORE.password) return E(401, 'Username and password do not match any user in this service');
    if (b.username === 'locked_out_user') return E(403, 'Sorry, this user has been locked out.');
    const tok = 'tok_' + Math.random().toString(16).slice(2, 10);
    S.tokens[tok] = b.username;
    return J(200, { token: tok, username: b.username });
  }
  if (r0 === 'products' && n <= 2) {
    if (m !== 'GET') return no('GET');
    if (n === 2) {
      if (!/^\d+$/.test(r1)) return E(400, 'id must be a number');
      const p = API_P[+r1 - 1];
      return p ? J(200, p) : E(404, 'Product not found');
    }
    const sort = q.get('sort'), lim = q.get('limit'), pg = q.get('page');
    if (sort !== null && !['az', 'za', 'lohi', 'hilo'].includes(sort)) return E(400, 'sort must be one of: az, za, lohi, hilo');
    for (const [k, v] of [['limit', lim], ['page', pg]]) if (v !== null && !/^[1-9]\d*$/.test(v)) return E(400, `${k} must be a positive number`);
    const name = (x, y) => x.name.localeCompare(y.name, 'en');
    const by = { az: name, za: (x, y) => name(y, x), lohi: (x, y) => x.price - y.price || name(x, y), hilo: (x, y) => y.price - x.price || name(x, y) };
    let list = API_P.slice().sort(by[sort || 'az']);
    if (lim !== null) {
      const page = +(pg || 1);
      if (page > 1 && +lim < list.length) labFound('page'); // planted bug: the page number is ignored
      list = list.slice(0, +lim);
    }
    return J(200, list);
  }
  if (r0 === 'cart' && n <= 2) {
    if (n === 1 && m !== 'GET' && m !== 'POST') return no('GET, POST');
    if (n === 2 && m !== 'DELETE') return no('DELETE');
    const u = who(); if (u.st) return u;
    const cart = S.carts[u] || (S.carts[u] = []);
    if (n === 2) {
      if (!/^\d+$/.test(r1)) return E(400, 'productId must be a number');
      if (!cart.includes(+r1)) return E(404, 'Product not in cart');
      if (u === 'problem_user') { (S.ghost[u] || (S.ghost[u] = [])).push(+r1); return J(200, cartOf(cart.filter(x => x !== +r1))); } // planted bug: nothing is removed
      cart.splice(cart.indexOf(+r1), 1);
      return J(200, cartOf(cart));
    }
    if (m === 'GET') { if ((S.ghost[u] || []).some(id => cart.includes(id))) labFound('ghost'); return J(200, cartOf(cart)); }
    if (!('productId' in b)) return E(400, 'productId is required');
    if (typeof b.productId !== 'number') { labFound('type500'); return E(500, 'Internal Server Error'); } // planted bug: should be 400
    if (!API_P[b.productId - 1] || !Number.isInteger(b.productId)) return E(404, 'Product not found');
    if (cart.includes(b.productId)) return E(409, 'Product already in cart');
    cart.push(b.productId);
    return J(201, cartOf(cart));
  }
  if (r0 === 'orders' && n <= 2) {
    if (n === 1 && m !== 'GET' && m !== 'POST') return no('GET, POST');
    if (n === 2 && m !== 'GET') return no('GET');
    const u = who(); if (u.st) return u;
    if (n === 2) {
      if (!/^\d+$/.test(r1)) return E(400, 'id must be a number');
      const o = S.orders[+r1];
      if (!o) return E(404, 'Order not found');
      if (o.owner !== u) labFound('idor'); // planted bug: should be 403
      return J(200, order(o));
    }
    if (m === 'GET') return J(200, Object.values(S.orders).filter(o => o.owner === u).map(order));
    for (const f of ['firstName', 'lastName', 'zip']) {
      if (b[f] === undefined || b[f] === null || b[f] === '') return E(400, `${f} is required`);
      if (typeof b[f] !== 'string') return E(400, `${f} must be a string`);
    }
    const cart = S.carts[u] || [];
    if (!cart.length) return E(422, 'Cart is empty');
    if (b.firstName.length > 50 || b.lastName.length > 50) labFound('long'); // planted bug: should be 422
    const c = cartOf(cart), id = S.next++;
    S.orders[id] = { id, owner: u, firstName: b.firstName, lastName: b.lastName, zip: b.zip, items: c.items, total: c.total, tax: round2(c.total * 0.08), status: 'created' };
    S.carts[u] = [];
    return J(201, order(S.orders[id]), { Location: '/orders/' + id });
  }
  if (r0 === 'users' && r1 === 'me' && n === 2) {
    if (!['GET', 'PUT', 'PATCH'].includes(m)) return no('GET, PUT, PATCH');
    const u = who(); if (u.st) return u;
    const prof = S.users[u] || (S.users[u] = { firstName: '', lastName: '', email: '', phone: null });
    const F = ['firstName', 'lastName', 'email', 'phone'], keys = Object.keys(b);
    if (m !== 'GET') {
      if (m === 'PUT') { const miss = F.filter(k => !(k in b)); if (miss.length) return E(400, 'PUT replaces the whole profile. Missing fields: ' + miss.join(', ')); }
      if (!keys.length) return E(400, 'Body is empty');
      const bad = keys.find(k => !F.includes(k)); if (bad) return E(400, 'Unknown field: ' + bad);
      if ('email' in b && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(String(b.email))) return E(422, 'email is not valid');
      Object.assign(prof, b);
    }
    return J(200, Object.assign({ username: u }, prof));
  }
  return E(404, 'Not Found');
}
function labPath(o, p) {
  let v = o;
  for (const k of String(p || '').replace(/\[(\d+)\]/g, '.$1').split('.').filter(Boolean)) {
    if (v == null) return undefined;
    v = k === 'length' && (Array.isArray(v) || typeof v === 'string') ? v.length : v[k];
  }
  return v;
}
const labVal = s => { try { return JSON.parse(s); } catch (e) { return s; } };
const labType = v => v === null ? 'null' : Array.isArray(v) ? 'array' : typeof v;
const labExpr = p => 'data' + (!p ? '' : p[0] === '[' ? p : '.' + p);
const labShort = v => { const s = v === undefined ? 'undefined' : JSON.stringify(v); return s.length > 48 ? s.slice(0, 47) + '…' : s; };
// a test row is used only when it is complete
const labRowOk = r => r.t === 'status' || r.t === 'time' ? /^\d+$/.test(r.v || '') : r.t === 'set' ? /^[\w.-]+$/.test(r.name || '') : r.t === 'body' && r.op && (r.v || '') !== '';
function labTestName(r) {
  if (r.t === 'status') return `Status kodu: ${r.v}`;
  if (r.t === 'time') return `Cavab müddəti < ${r.v} ms`;
  if (r.t === 'set') return `${r.name} ← ${labExpr(r.p)}`;
  return `${labExpr(r.p)} ${LAB_OP[r.op][0]} ${r.v}`;
}
function labRun(res) {
  return LAB.req.tests.filter(labRowOk).map(r => {
    const name = labTestName(r);
    if (r.t === 'status') return { name, pass: res.st === +r.v, got: res.st };
    if (r.t === 'time') return { name, pass: res.time < +r.v, got: res.time + ' ms' };
    const v = labPath(res.body, r.p);
    if (r.t === 'set') { if (v !== undefined) envSet(r.name, typeof v === 'string' ? v : JSON.stringify(v)); return { name, pass: v !== undefined, got: labShort(v), set: true }; }
    const w = labVal(r.v);
    const pass = r.op === 'eql' ? JSON.stringify(v) === JSON.stringify(w) : r.op === 'type' ? labType(v) === r.v
      : r.op === 'below' ? typeof v === 'number' && v < +r.v : typeof v === 'string' ? v.includes(String(w)) : Array.isArray(v) && v.some(x => JSON.stringify(x) === JSON.stringify(w));
    return { name, pass, got: labShort(v) };
  });
}
// the pm code a row stands for (pre-highlighted)
function labCode() {
  const S2 = s => `<span class="s2">${esc(JSON.stringify(s))}</span>`, V = s => { const v = labVal(s); return typeof v === 'string' ? S2(v) : `<span class="mi">${esc(s)}</span>`; };
  const rows = LAB.req.tests.filter(labRowOk);
  if (!rows.length) return '<span class="c1">// yoxlama yoxdur</span>';
  const t = (name, body) => `pm.<span class="nf">test</span>(${S2(name)}, <span class="kd">function</span> () {\n  ${body};\n});`;
  const out = rows.some(r => r.t === 'body' || r.t === 'set') ? ['<span class="kd">const</span> data = pm.response.<span class="nf">json</span>();'] : [];
  rows.forEach(r => {
    const name = labTestName(r);
    if (r.t === 'status') out.push(t(name, `pm.response.to.have.<span class="nf">status</span>(<span class="mi">${esc(r.v)}</span>)`));
    else if (r.t === 'time') out.push(t(name, `pm.<span class="nf">expect</span>(pm.response.responseTime).to.be.<span class="nf">below</span>(<span class="mi">${esc(r.v)}</span>)`));
    else if (r.t === 'set') out.push(`pm.environment.<span class="nf">set</span>(${S2(r.name)}, ${esc(labExpr(r.p))});`);
    else out.push(t(name, `pm.<span class="nf">expect</span>(${esc(labExpr(r.p))}).${LAB_OP[r.op][1].replace(/(\w+)$/, '<span class="nf">$1</span>')}(${r.op === 'type' ? S2(r.v) : V(r.v)})`));
  });
  return out.join('\n');
}
const JSON_TOK = /("(?:\\.|[^"\\])*")(\s*:)?|(-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)|\b(true|false|null)\b/g;
function jsonHL(t) {
  let out = '', at = 0;
  for (const m of t.matchAll(JSON_TOK)) {
    out += esc(t.slice(at, m.index)) + (m[1] ? `<span class="${m[2] ? 'nt' : 's2'}">${esc(m[1])}</span>${m[2] || ''}` : `<span class="${m[3] ? 'mi' : 'kc'}">${m[3] || m[4]}</span>`);
    at = m.index + m[0].length;
  }
  return out + esc(t.slice(at));
}
function labSend() {
  if (LAB.busy) return;
  const R = LAB.req, miss = new Set();
  const url = labSubst(R.url, miss).trim(), hdrText = labSubst(R.hdrs, miss), bodyText = labSubst(R.body, miss);
  const h = {};
  hdrText.split('\n').forEach(l => { const i = l.indexOf(':'); if (i > 0) h[l.slice(0, i).trim().toLowerCase()] = l.slice(i + 1).trim(); });
  let u = null; try { u = new URL(url); } catch (e) { }
  const base = new URL(API.baseUrl);
  let res;
  if (!u) res = { err: `Invalid URL: “${url || '(boş)'}”. Ünvan https:// ilə başlamalıdır: {{baseUrl}}/products kimi.` };
  else if (u.origin !== base.origin) res = { err: `Could not send request: getaddrinfo ENOTFOUND ${u.hostname}. Bu məşq API-si yalnız ${base.host} ünvanında işləyir ({{baseUrl}}).` };
  else {
    let body = null, bad = false;
    if (bodyText.trim()) { try { body = JSON.parse(bodyText); } catch (e) { bad = true; } }
    const path = u.pathname.replace(/\/+$/, '') || '/';
    res = Object.assign(apiServe(R.m, path, u.searchParams, h, body, bad), { m: R.m, path: path + u.search });
    res.text = JSON.stringify(res.body, null, 2);
    res.size = new TextEncoder().encode(res.text).length;
    res.time = 60 + Math.floor(Math.random() * 180);
  }
  res.miss = [...miss];
  LAB.busy = true; LAB.res = null; labRedraw('res');
  setTimeout(() => {
    LAB.busy = false;
    if (!res.err) {
      res.tests = labRun(res);
      LAB.log.unshift({ m: res.m, path: res.path.split('?')[0], full: res.path, st: res.st, tests: res.tests, req: JSON.parse(JSON.stringify(R)) });
      if (LAB.log.length > 30) LAB.log.pop();
      labCheck();
    }
    LAB.res = res;
    labRedraw('res'); labRedraw('env'); labRedraw('tasks'); labRedraw('bugs');
    if (LAB.newBug) { toast('Baq tapıldı: ' + API.bugs[LAB.newBug]); LAB.newBug = null; }
  }, res.err ? 150 : res.time);
}
const labHit = (e, r) => e.m === r.m && e.st === r.st && new RegExp(r.p).test(e.path);
function labCheck() {
  API.tasks.forEach(t => {
    if (LAB.done[t.id]) return;
    const c = t.check;
    let ok = !c.req || LAB.log.some(e => labHit(e, c.req) && (!c.tests || (e.tests.length >= c.tests && e.tests.every(x => x.pass))));
    if (ok && c.also) ok = LAB.log.some(e => labHit(e, c.also));
    if (ok && c.env) ok = !!LAB.srv.tokens[envGet(c.env)];
    if (ok && c.bug) ok = !!LAB.found[c.bug];
    if (ok) { LAB.done[t.id] = 1; if (!LAB.newBug) toast('Tapşırıq tamamlandı: ' + t.t); }
  });
}
function labTasksHTML() {
  const T = API.tasks, n = T.filter(t => LAB.done[t.id]).length, next = T.find(t => !LAB.done[t.id]);
  const item = t => `<li class="${LAB.done[t.id] ? 'ok' : ''}">${LAB.done[t.id] ? icon('check') : '<i></i>'}<div><b>${esc(t.t)}</b> <span class="muted">${esc(secById[t.sec].num)}</span><div class="lab-tx">${esc(t.x)}</div>
    ${LAB.done[t.id] ? '' : `<details class="cmp-why"><summary>${icon('bulb')}İpucu</summary><p>${esc(t.hint)}</p></details>`}</div></li>`;
  return `<div class="block-h" style="margin:0"><h2>Tapşırıqlar</h2><span class="chip${n === T.length ? ' pass' : ''}">${n}/${T.length}</span></div>
    ${next ? `<ul class="lab-tl lab-next">${item(next)}</ul>` : `<div class="sm-good">${icon('check')}Bütün tapşırıqlar tamamlandı.</div>`}
    <details class="lab-all"><summary>${icon('list')}Bütün tapşırıqlar</summary><ul class="lab-tl">${T.map(item).join('')}</ul></details>`;
}
function labTestsHTML() {
  const rows = LAB.req.tests.map((r, i) => {
    const typ = `<select class="field lab-ts" data-lt="${i}:t" aria-label="Yoxlama növü">${LAB_T.map(([v, l]) => `<option value="${v}"${r.t === v ? ' selected' : ''}>${l}</option>`).join('')}</select>`;
    const inp = (f, ph, cls) => `<input class="field lab-ti ${cls || ''}" data-lt="${i}:${f}" value="${esc(r[f] || '')}" placeholder="${esc(ph)}" autocomplete="off" spellcheck="false">`;
    let rest;
    if (r.t === 'status') rest = `<span class="lab-op">=</span>${inp('v', '200', 'n')}`;
    else if (r.t === 'time') rest = `<span class="lab-op">&lt;</span>${inp('v', '1000', 'n')}<span class="lab-op">ms</span>`;
    else if (r.t === 'set') rest = `${inp('name', 'token', 'n')}<span class="lab-op">←</span>${inp('p', 'token')}`;
    else rest = `${inp('p', 'length, name, items[0].price')}<select class="field lab-ts op" data-lt="${i}:op" aria-label="Müqayisə">${Object.entries(LAB_OP).map(([k, [l]]) => `<option value="${k}"${r.op === k ? ' selected' : ''}>${l}</option>`).join('')}</select>${inp('v', r.op === 'type' ? 'number' : '6', 'n')}`;
    return `<div class="lab-tr">${typ}<div class="lab-tr-x">${rest}</div><button class="ibtn" data-act="lab-tdel" data-i="${i}" aria-label="Yoxlamanı sil">${icon('x')}</button></div>`;
  }).join('');
  return `<div class="lab-trs">${rows}</div><button class="btn sm" data-act="lab-tadd">${icon('check')}Yoxlama əlavə et</button>
    <div class="lab-cap">Postman-da bu yoxlamalar belə yazılır (Scripts → Post-response):</div><pre class="code lab-code" id="lab-code">${labCode()}</pre>`;
}
function labReqHTML() {
  const R = LAB.req, nh = R.hdrs.split('\n').filter(l => l.includes(':')).length, nt = R.tests.filter(labRowOk).length;
  const pane = LAB.tab === 'hdrs'
    ? `<textarea class="field lab-ta mono" data-lab="hdrs" rows="3" placeholder="Authorization: Bearer {{token}}" spellcheck="false">${esc(R.hdrs)}</textarea>
      <div class="row"><button class="btn sm" data-act="lab-auth">${icon('key')}Authorization: Bearer {{token}}</button></div>`
    : LAB.tab === 'body' ? `<textarea class="field lab-ta mono" data-lab="body" rows="5" placeholder='{ "productId": 1 }' spellcheck="false">${esc(R.body)}</textarea>
      <div class="row"><span class="chip">raw · JSON</span><button class="btn sm ghost" data-act="lab-fmt">Formatla</button>${R.m === 'GET' || R.m === 'DELETE' ? '<span class="muted lab-note">GET və DELETE gövdə göndərmir</span>' : ''}</div>`
    : labTestsHTML();
  return `<div class="lab-line"><select class="field lab-m" data-lab="m" aria-label="Metod">${LAB_M.map(x => `<option${R.m === x ? ' selected' : ''}>${x}</option>`).join('')}</select>
      <input class="field lab-url mono" data-lab="url" value="${esc(R.url)}" aria-label="URL" autocomplete="off" autocapitalize="off" spellcheck="false">
      <button class="btn primary" data-act="lab-send"${LAB.busy ? ' disabled' : ''}>${icon('send')}Send</button></div>
    <div class="seg lab-tabs">${[['hdrs', `Headers${nh ? ' (' + nh + ')' : ''}`], ['body', 'Body'], ['tests', `Tests${nt ? ' (' + nt + ')' : ''}`]].map(([k, l]) => `<button data-act="lab-tab" data-v="${k}" aria-pressed="${LAB.tab === k}">${l}</button>`).join('')}</div>
    <div class="lab-pane">${pane}</div>`;
}
function labResHTML() {
  if (LAB.busy) return '<div class="thinking"><i></i>Göndərilir…</div>';
  const r = LAB.res;
  if (!r) return '<p class="muted" style="margin:0">Sorğu göndər — cavab burada görünəcək.</p>';
  const miss = r.miss.length ? `<div class="sm-note">Dəyişən tapılmadı: ${r.miss.map(k => `{{${esc(k)}}}`).join(', ')} — Environment-də yoxdur, mətn olduğu kimi getdi.</div>` : '';
  if (r.err) return `<div class="ai-err">${esc(r.err)}</div>${miss}`;
  const fam = Math.floor(r.st / 100), cls = fam === 2 ? 'pass' : fam === 4 ? 'warn' : fam === 5 ? 'fail' : '';
  const nt = r.tests.length, np = r.tests.filter(x => x.pass).length;
  const pane = LAB.rtab === 'hdrs' ? `<div class="tbl"><table><tbody>${Object.entries(r.hdrs).map(([k, v]) => `<tr><td>${esc(k)}</td><td class="mono">${esc(v)}</td></tr>`).join('')}</tbody></table></div>`
    : LAB.rtab === 'tests' ? (nt ? `<ul class="sm-rows lab-results">${r.tests.map(x => `<li>${smMark(x.pass)}<div><span class="chip ${x.pass ? 'pass' : 'fail'}">${x.pass ? 'PASS' : 'FAIL'}</span> ${esc(x.name)}${x.pass && !x.set ? '' : `<div class="muted lab-got">alındı: ${esc(String(x.got))}</div>`}</div></li>`).join('')}</ul>` : '<p class="muted" style="margin:0">Yoxlama yoxdur — Tests tabında əlavə et.</p>')
    : `<pre class="code lab-json">${jsonHL(r.text)}</pre>`;
  return `<div class="lab-st"><span class="chip ${cls}">${r.st} ${HTTP_TXT[r.st] || ''}</span><span class="muted mono">${esc(r.m)} ${esc(r.path)}</span></div>
    <div class="lab-meta mono"><span>Time: ${r.time} ms</span><span>Size: ${r.size} B</span>${nt ? `<span class="${np === nt ? 'ok' : 'no'}">Tests: ${np}/${nt}</span>` : ''}</div>${miss}
    <div class="seg lab-tabs">${[['body', 'Body'], ['hdrs', 'Headers'], ['tests', `Test Results${nt ? ` (${np}/${nt})` : ''}`]].map(([k, l]) => `<button data-act="lab-rtab" data-v="${k}" aria-pressed="${LAB.rtab === k}">${l}</button>`).join('')}</div>${pane}`;
}
function labEnvHTML() {
  return `<div class="block-h" style="margin:0"><h2 lang="en">Environment · Mini Store</h2><button class="btn sm ghost" data-act="lab-reset">${icon('refresh')}Sıfırla</button></div>
    <div class="lab-env">${LAB.env.map(([k, v], i) => `<div class="lab-er"><code>{{${esc(k)}}}</code><input class="field lab-ti mono" data-le="${i}" value="${esc(v)}" aria-label="${esc(k)}" autocomplete="off" spellcheck="false">${i > 1 ? `<button class="ibtn" data-act="lab-edel" data-i="${i}" aria-label="Sil">${icon('x')}</button>` : '<span></span>'}</div>`).join('')}</div>
    <div class="lab-er add"><input class="field lab-ti mono" id="lab-ek" placeholder="ad" autocomplete="off" spellcheck="false"><input class="field lab-ti mono" id="lab-ev" placeholder="dəyər" autocomplete="off" spellcheck="false"><button class="btn sm" data-act="lab-eadd">Əlavə et</button></div>`;
}
function labDocHTML() {
  return `<summary>${icon('book')}<span class="st">API sənədi<span class="sub">${API.doc.length} endpoint · nə gözlənilir</span></span>${icon('chev', 'chev')}</summary>
    <div class="dbody lab-doc">${API.doc.map(d => `<div class="lab-ep"><div><span class="lab-mt m-${d.m}">${d.m}</span> <code>${esc(d.p)}</code>${d.auth ? ' <span class="chip">token</span>' : ''}</div><p>${esc(d.d)}</p>
      ${d.body ? `<pre class="code lab-json">${jsonHL(d.body)}</pre>` : ''}<div class="lab-codes">${d.res.map(([s, t]) => `<span><b>${s}</b> ${esc(t)}</span>`).join('')}</div></div>`).join('')}</div>`;
}
function labBugsHTML() {
  const ids = Object.keys(API.bugs), got = ids.filter(k => LAB.found[k]);
  const hist = LAB.log.slice(0, 8).map((e, i) => `<button class="lab-h" data-act="lab-hist" data-i="${i}"><span class="lab-mt m-${e.m}">${e.m}</span><span class="mono">${esc(e.full)}</span><b class="${e.st < 300 ? 'ok' : e.st >= 500 ? 'no' : 'w'}">${e.st}</b></button>`).join('');
  return `<div class="block-h" style="margin:0"><h2>Gizli baqlar</h2><span class="chip${got.length === ids.length ? ' pass' : ''}">${got.length}/${ids.length}</span></div>
    <p class="muted lab-note">Sənədlə cavabı tutuşdur: fərq varsa, baq tapmısan. Tapşırıqlar ikisinə aparır, qalanları özün axtar.</p>
    ${got.length ? `<ul class="sm-found">${got.map(k => `<li>${icon('check')}<span>${esc(API.bugs[k])}</span></li>`).join('')}</ul>` : ''}
    ${hist ? `<div class="block-h" style="margin:14px 0 6px"><h2>Tarixçə</h2></div><div class="lab-hs">${hist}</div>` : ''}`;
}
function labRedraw(part) {
  const el = $('#lab-' + part); if (!el) return;
  el.innerHTML = { req: labReqHTML, res: labResHTML, env: labEnvHTML, tasks: labTasksHTML, bugs: labBugsHTML }[part]();
}
function vLab(v) {
  labInit();
  setHeader({ back: true, kicker: 'Məşq API-si', name: 'Mini Store API · Postman kimi' });
  v.innerHTML = `<p class="muted sm-intro">Mini Store-un REST API-si (real server deyil, cavabları kitab özü verir — internetsiz də işləyir). Sorğunu Postman-dakı kimi qur: metod, URL, başlıqlar, gövdə və yoxlamalar.</p>
    <div class="card lab-card" id="lab-tasks">${labTasksHTML()}</div>
    <div class="card lab-card" id="lab-req">${labReqHTML()}</div>
    <div class="card lab-card lab-res" id="lab-res" aria-live="polite">${labResHTML()}</div>
    <div class="card lab-card" id="lab-env">${labEnvHTML()}</div>
    <details class="deep lab-card">${labDocHTML()}</details>
    <div class="card lab-card" id="lab-bugs">${labBugsHTML()}</div>`;
}
function labLinkHTML(s) {
  if (!s.api) return '';
  const ts = API.tasks.filter(t => t.sec === s.id);
  return `<div class="sm-link"><div class="srt-k">${icon('send')}Məşq API-si</div><p class="srt-hint">${ts.length ? 'Bu bölmənin tapşırıqlarını Mini Store API-sində et — sorğu göndər, cavabı və yoxlamaları gör.' : 'Sorğunun hissələrini canlı gör: metod, URL, başlıqlar, gövdə; cavabda status, başlıqlar və JSON.'}</p>
    <div class="sm-links">${ts.length ? ts.map(t => `<button class="btn sm" data-act="lab-open"><b>${LAB.done[t.id] ? '✓' : t.id.toUpperCase()}</b> ${esc(t.t)}</button>`).join('') : `<button class="btn sm" data-act="lab-open">${icon('send')}Məşq API-sini aç</button>`}</div></div>`;
}
/* ---------- Git practice (git.json): a terminal and a repository inside the page. Commands are parsed and played on a
   small model of Git — working tree, index, commits, branches, HEAD, a remote on "GitHub" — with Git's own messages.
   Nothing runs on the reader's computer ---------- */
const GITD = BOOK.git;
const gitTaskById = Object.fromEntries(GITD.tasks.map(t => [t.id, t]));
const GIT = { task: GITD.tasks[0].id, r: null, log: [], hist: [], hi: -1, edit: null }; // session only; done marks in P().git
const gitText = k => GITD.files[k] ? GITD.files[k].join('\n') + '\n' : k;
const GIT_DIR = GITD.path.replace(/\\/g, '/'), GIT_URL0 = GITD.url.replace(/\.git$/, '');
function gitHash(s) { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; } return h.toString(16).padStart(8, '0').slice(0, 7); }
const gitLong = id => (id + [1, 2, 3, 4, 5, 6].map(k => gitHash(id + k)).join('')).slice(0, 40);
const gitDone = () => { const p = P(); return p.git || (p.git = {}); };
function gitNew(t) {
  const s = t.start, r = { init: s.init !== false, user: s.cfg === false ? null : GITD.who, cfg: {}, commits: {}, seq: 0, branches: Object.assign({}, s.branches || {}), head: s.head || 'master',
    index: {}, work: {}, remote: s.remote ? { branches: Object.assign({}, s.remote.branches) } : null, origin: s.remote && s.init !== false ? GITD.url : null,
    tracking: Object.assign({}, s.tracking || {}), upstream: {}, merging: null, stash: [], pushed: false };
  (s.commits || []).forEach(c => {
    const p = c.parents || [], tree = Object.assign({}, p[0] ? r.commits[p[0]].tree : {});
    Object.entries(c.set || {}).forEach(([f, v]) => { if (v === null) delete tree[f]; else tree[f] = gitText(v); });
    r.commits[c.id] = { id: c.id, msg: c.msg, parents: p, tree, br: c.br || 'main', seq: ++r.seq, who: c.mate ? GITD.mate : GITD.who };
  });
  (s.upstream || []).forEach(b => { r.upstream[b] = true; });
  const ht = gitTree(r);
  r.index = r.init ? Object.assign({}, ht) : {}; r.work = Object.assign({}, ht);
  Object.entries(s.index || {}).forEach(([f, v]) => { if (v === null) delete r.index[f]; else r.index[f] = gitText(v); });
  Object.entries(s.work || {}).forEach(([f, v]) => { if (v === null) delete r.work[f]; else r.work[f] = gitText(v); });
  return r;
}
// ---- the object model: trees, ancestry, refs
const gitHeadId = r => r.branches[r.head] || null;
const gitTree = (r, id) => { const c = r.commits[id === undefined ? gitHeadId(r) : id]; return c ? c.tree : {}; };
function gitAnc(r, id) { const seen = new Set(), st = id ? [id] : []; while (st.length) { const x = st.pop(); if (!seen.has(x)) { seen.add(x); r.commits[x].parents.forEach(p => st.push(p)); } } return seen; }
const gitIsAnc = (r, a, b) => !!a && !!b && gitAnc(r, b).has(a); // a is b or one of its ancestors
function gitBase(r, a, b) { const A = gitAnc(r, a); let best = null; gitAnc(r, b).forEach(x => { if (A.has(x) && (!best || r.commits[x].seq > r.commits[best].seq)) best = x; }); return best; }
const gitKnown = r => { const s = new Set(); Object.values(r.branches).concat(Object.values(r.tracking)).forEach(id => gitAnc(r, id).forEach(x => s.add(x))); return s; };
function gitRef(r, s) {
  const m = /^(.*?)((~\d*)|\^+)?$/.exec(String(s || '')), base = m[1], n = m[2] ? (m[2][0] === '~' ? +(m[2].slice(1) || 1) : m[2].length) : 0;
  let id = base === 'HEAD' || base === '@' ? gitHeadId(r) : r.branches[base] || (base.startsWith('origin/') ? r.tracking[base.slice(7)] : null) || null;
  if (!id && /^[0-9a-f]{4,40}$/.test(base)) { const hits = [...gitKnown(r)].filter(k => base.startsWith(k) || k.startsWith(base)); id = hits.length === 1 ? hits[0] : null; }
  for (let k = 0; id && k < n; k++) id = r.commits[id].parents[0] || null;
  return id;
}
// .gitignore of the working tree: name patterns at any depth, dir/ for folders, /anchored, * wildcards, !negation
function gitGlob(p, path) {
  const dir = p.endsWith('/'), q = p.replace(/^\/|\/$/g, ''), anch = p.startsWith('/') || q.includes('/'), parts = path.split('/');
  const re = new RegExp('^' + q.split('*').map(x => x.replace(/[.+?^${}()|[\]\\]/g, '\\$&')).join('[^/]*') + '$');
  if (anch) { const k = q.split('/').length; return re.test(parts.slice(0, k).join('/')) && (!dir || parts.length > k); }
  return (dir ? parts.slice(0, -1) : parts).some(x => re.test(x));
}
function gitIgnored(r, path) {
  let ig = false;
  (r.work['.gitignore'] || '').split('\n').map(x => x.trim()).filter(x => x && x[0] !== '#').forEach(p0 => { const neg = p0[0] === '!', p = neg ? p0.slice(1) : p0; if (gitGlob(p, path)) ig = !neg; });
  return ig;
}
// ---- text: lines, an LCS edit script, unified diffs, a three-way merge with conflict markers
const gitLines = s => s === undefined || s === '' ? [] : s.replace(/\n$/, '').split('\n');
function gitLcs(a, b) {
  const n = a.length, m = b.length, L = Array.from({ length: n + 1 }, () => new Int16Array(m + 1));
  for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i][j] = a[i] === b[j] ? L[i + 1][j + 1] + 1 : Math.max(L[i + 1][j], L[i][j + 1]);
  const out = []; let i = 0, j = 0;
  while (i < n && j < m) { if (a[i] === b[j]) { out.push(['=', a[i]]); i++; j++; } else if (L[i + 1][j] >= L[i][j + 1]) out.push(['-', a[i++]]); else out.push(['+', b[j++]]); }
  while (i < n) out.push(['-', a[i++]]); while (j < m) out.push(['+', b[j++]]);
  return out;
}
function gitCount(a, b) { const d = gitLcs(gitLines(a), gitLines(b)); return [d.filter(x => x[0] === '+').length, d.filter(x => x[0] === '-').length]; }
function gitUnified(path, a, b) {
  const d = gitLcs(gitLines(a), gitLines(b)); if (!d.some(x => x[0] !== '=')) return [];
  const out = [['dh', `diff --git a/${path} b/${path}`]].concat(a === undefined ? [['dh', 'new file mode 100644']] : b === undefined ? [['dh', 'deleted file mode 100644']] : [],
    [['dh', `index ${a === undefined ? '0000000' : gitHash(a)}..${b === undefined ? '0000000' : gitHash(b)}${a !== undefined && b !== undefined ? ' 100644' : ''}`], ['dh', `--- ${a === undefined ? '/dev/null' : 'a/' + path}`], ['dh', `+++ ${b === undefined ? '/dev/null' : 'b/' + path}`]]);
  let o = 0, n = 0; const L = d.map(x => ({ k: x[0], s: x[1], o: x[0] !== '+' ? ++o : o, n: x[0] !== '-' ? ++n : n })), H = [];
  L.forEach((x, i) => { if (x.k === '=') return; const lo = Math.max(0, i - 3), hi = Math.min(L.length - 1, i + 3), h = H[H.length - 1]; if (h && lo <= h.hi + 1) h.hi = hi; else H.push({ lo, hi }); });
  H.forEach(h => {
    const seg = L.slice(h.lo, h.hi + 1), oc = seg.filter(x => x.k !== '+').length, nc = seg.filter(x => x.k !== '-').length;
    const os = oc ? seg.find(x => x.k !== '+').o : seg[0].o, ns = nc ? seg.find(x => x.k !== '-').n : seg[0].n;
    out.push(['da', `@@ -${os}${oc === 1 ? '' : ',' + oc} +${ns}${nc === 1 ? '' : ',' + nc} @@`]);
    seg.forEach(x => out.push([x.k === '+' ? 'dp' : x.k === '-' ? 'dm' : 'o', (x.k === '=' ? ' ' : x.k) + x.s]));
  });
  return out;
}
// the base lines a side replaced: [{ b0, b1, lines }]
function gitHunks(B, X) {
  const H = []; let bi = 0, cur = null;
  gitLcs(B, X).forEach(([k, s]) => {
    if (k === '=') { if (cur) { cur.b1 = bi; H.push(cur); cur = null; } bi++; return; }
    if (!cur) cur = { b0: bi, b1: bi, lines: [] };
    if (k === '-') bi++; else cur.lines.push(s);
  });
  if (cur) { cur.b1 = bi; H.push(cur); }
  return H;
}
function gitMerge3(base, ours, theirs, name) {
  if (ours === theirs) return { text: ours };
  if (base === ours) return { text: theirs };
  if (base === theirs) return { text: ours };
  if (ours === undefined || theirs === undefined) return { text: ours === undefined ? theirs : ours, conflict: 'modify/delete' };
  const B = gitLines(base), sides = [gitHunks(B, gitLines(ours)), gitHunks(B, gitLines(theirs))], out = [];
  const ov = (a, b) => (a.b0 < b.b1 && b.b0 < a.b1) || a.b0 === b.b0 || (a.b0 === a.b1 && b.b0 < a.b0 && a.b0 < b.b1) || (b.b0 === b.b1 && a.b0 < b.b0 && b.b0 < a.b1);
  const take = (side, lo, hi) => { let cur = lo; const o = []; side.forEach(h => { o.push(...B.slice(cur, h.b0), ...h.lines); cur = h.b1; }); return o.concat(B.slice(cur, hi)); };
  let pos = 0, conflict = false;
  for (;;) {
    const firsts = sides.map(s => s[0]).filter(Boolean); if (!firsts.length) break;
    const g = [[], []]; let reg = { b0: Math.min(...firsts.map(h => h.b0)), b1: -1 };
    reg.b1 = reg.b0;
    for (let grew = true; grew;) {
      grew = false;
      sides.forEach((s, k) => { while (s.length && (g[0].length + g[1].length === 0 ? s[0].b0 === reg.b0 : ov(s[0], reg))) { const h = s.shift(); g[k].push(h); reg = { b0: Math.min(reg.b0, h.b0), b1: Math.max(reg.b1, h.b1) }; grew = true; } });
    }
    out.push(...B.slice(pos, reg.b0));
    const a = take(g[0], reg.b0, reg.b1), b = take(g[1], reg.b0, reg.b1);
    if (!g[1].length || (g[0].length && a.join('\n') === b.join('\n'))) out.push(...a);
    else if (!g[0].length) out.push(...b);
    else { conflict = true; out.push('<<<<<<< HEAD', ...a, '=======', ...b, '>>>>>>> ' + name); }
    pos = reg.b1;
  }
  out.push(...B.slice(pos));
  return { text: out.length ? out.join('\n') + '\n' : '', conflict: conflict && 'content' };
}
// ---- status
function gitSt(r) {
  const H = gitTree(r), I = r.index, W = r.work, con = r.merging ? r.merging.conflicts : [];
  const staged = [], unstaged = [], untracked = [];
  new Set(Object.keys(H).concat(Object.keys(I))).forEach(p => { if (!con.includes(p) && I[p] !== H[p]) staged.push([p, H[p] === undefined ? 'new file' : I[p] === undefined ? 'deleted' : 'modified']); });
  Object.keys(I).forEach(p => { if (!con.includes(p) && W[p] !== I[p]) unstaged.push([p, W[p] === undefined ? 'deleted' : 'modified']); });
  Object.keys(W).forEach(p => { if (!(p in I) && !con.includes(p) && !gitIgnored(r, p)) untracked.push(p); });
  const by = (x, y) => (x[0] || x) < (y[0] || y) ? -1 : 1;
  return { staged: staged.sort(by), unstaged: unstaged.sort(by), untracked: untracked.sort(), con };
}
function gitCollapse(r, list) { // untracked folders show as folder/, as git status does
  const tracked = Object.keys(r.index), out = new Set();
  list.forEach(p => { const parts = p.split('/'); let show = p; for (let i = 1; i < parts.length; i++) { const d = parts.slice(0, i).join('/') + '/'; if (!tracked.some(t => t.startsWith(d))) { show = d; break; } } out.add(show); });
  return [...out].sort();
}
function gitAB(r, b) {
  const L = r.branches[b], T = r.tracking[b]; if (!L || !T || !r.upstream[b]) return null;
  const A = gitAnc(r, L), B = gitAnc(r, T);
  return { ahead: [...A].filter(x => !B.has(x)).length, behind: [...B].filter(x => !A.has(x)).length };
}
const gitN = (n, w) => `${n} ${w}${n === 1 ? '' : 's'}`;
function gitStatusOut(r) {
  const st = gitSt(r), o = [`On branch ${r.head}`], ab = gitAB(r, r.head), born = !!gitHeadId(r);
  if (ab) {
    if (!ab.ahead && !ab.behind) o.push(`Your branch is up to date with 'origin/${r.head}'.`);
    else if (!ab.behind) o.push(`Your branch is ahead of 'origin/${r.head}' by ${gitN(ab.ahead, 'commit')}.`, '  (use "git push" to publish your local commits)');
    else if (!ab.ahead) o.push(`Your branch is behind 'origin/${r.head}' by ${gitN(ab.behind, 'commit')}, and can be fast-forwarded.`, '  (use "git pull" to update your local branch)');
    else o.push(`Your branch and 'origin/${r.head}' have diverged,`, `and have ${ab.ahead} and ${ab.behind} different commits each, respectively.`, '  (use "git pull" if you want to integrate the remote branch with yours)');
  }
  if (!born) o.push('', 'No commits yet');
  if (r.merging) o.push(...(st.con.length ? ['You have unmerged paths.', '  (fix conflicts and run "git commit")', '  (use "git merge --abort" to abort the merge)'] : ['All conflicts fixed but you are still merging.', '  (use "git commit" to conclude merge)']));
  // one blank line between blocks, none right under "On branch …"
  const gap = () => { if (o.length > 1 && o[o.length - 1] !== '') o.push(''); };
  const sec = (head, tips, rows) => { if (rows.length) { gap(); o.push(head, ...tips.map(x => '  ' + x), ...rows.map(x => '\t' + x), ''); } };
  sec('Changes to be committed:', [born ? '(use "git restore --staged <file>..." to unstage)' : '(use "git rm --cached <file>..." to unstage)'], st.staged.map(([p, k]) => `${(k + ':').padEnd(12)}${p}`));
  sec('Unmerged paths:', ['(use "git add <file>..." to mark resolution)'], st.con.map(p => `both modified:   ${p}`));
  sec('Changes not staged for commit:', ['(use "git add <file>..." to update what will be committed)', '(use "git restore <file>..." to discard changes in working directory)'], st.unstaged.map(([p, k]) => `${(k + ':').padEnd(12)}${p}`));
  sec('Untracked files:', ['(use "git add <file>..." to include in what will be committed)'], gitCollapse(r, st.untracked));
  const last = !st.staged.length && !st.con.length ? (st.unstaged.length ? 'no changes added to commit (use "git add" and/or "git commit -a")'
    : st.untracked.length ? 'nothing added to commit but untracked files present (use "git add" to track)'
    : r.merging ? '' : born ? 'nothing to commit, working tree clean' : 'nothing to commit (create/copy files and use "git add" to track)') : '';
  if (last) { gap(); o.push(last); } else if (o[o.length - 1] === '') o.pop();
  return o;
}
// ---- commits, checkout of a tree, merge, rebase
function gitMake(r, msg, parents, tree, who) {
  let id = gitHash(msg + parents.join() + JSON.stringify(tree) + r.seq); while (r.commits[id]) id = gitHash(id + '!');
  r.commits[id] = { id, msg, parents, tree: Object.assign({}, tree), br: r.head, seq: ++r.seq, who: who || r.user };
  r.branches[r.head] = id; return id;
}
function gitSummary(r, A, B) { // " 1 file changed, …" and create / delete mode lines
  let f = 0, ins = 0, del = 0; const modes = [];
  new Set(Object.keys(A).concat(Object.keys(B))).forEach(p => {
    if (A[p] === B[p]) return; f++; const [x, y] = gitCount(A[p], B[p]); ins += x; del += y;
    if (A[p] === undefined) modes.push(` create mode 100644 ${p}`); else if (B[p] === undefined) modes.push(` delete mode 100644 ${p}`);
  });
  return [` ${gitN(f, 'file')} changed` + (ins || !del ? `, ${ins} insertion${ins === 1 ? '' : 's'}(+)` : '') + (del || !ins ? `, ${del} deletion${del === 1 ? '' : 's'}(-)` : '')].concat(modes.sort());
}
function gitStatLines(A, B) {
  const rows = [...new Set(Object.keys(A).concat(Object.keys(B)))].filter(p => A[p] !== B[p]).sort().map(p => { const [x, y] = gitCount(A[p], B[p]); return ` ${p} | ${x + y} ${'+'.repeat(Math.min(x, 30))}${'-'.repeat(Math.min(y, 30))}`; });
  return rows.concat(gitSummary(null, A, B));
}
// paths that differ between two trees and are dirty now: a checkout or merge would overwrite them
function gitClash(r, from, to) { const W = r.work, I = r.index; return [...new Set(Object.keys(from).concat(Object.keys(to)))].filter(p => from[p] !== to[p] && (W[p] !== from[p] || (p in I ? I[p] : undefined) !== from[p]) && !(W[p] === to[p])).sort(); }
function gitCheckoutTree(r, from, to) { // move the index and the clean files from one tree to another
  new Set(Object.keys(from).concat(Object.keys(to))).forEach(p => {
    if (from[p] === to[p]) return;
    if (to[p] === undefined) { delete r.index[p]; delete r.work[p]; } else { r.index[p] = to[p]; r.work[p] = to[p]; }
  });
}
function gitMergeRef(r, theirs, name, msg, o, e) {
  const ours = gitHeadId(r);
  if (gitIsAnc(r, theirs, ours)) { o('Already up to date.'); return true; }
  const T = gitTree(r, theirs), H = gitTree(r, ours);
  if (!ours || gitIsAnc(r, ours, theirs)) { // fast-forward
    const clash = gitClash(r, H, T);
    if (clash.length) { e(['error: Your local changes to the following files would be overwritten by merge:', ...clash.map(p => '\t' + p), 'Please commit your changes or stash them before you merge.', 'Aborting']); return false; }
    o(`Updating ${ours}..${theirs}`, 'Fast-forward', ...gitStatLines(H, T)); gitCheckoutTree(r, H, T); r.branches[r.head] = theirs; return true;
  }
  const base = gitBase(r, ours, theirs), B = gitTree(r, base), M = {}, con = [];
  new Set(Object.keys(B).concat(Object.keys(H), Object.keys(T))).forEach(p => { const m = gitMerge3(B[p], H[p], T[p], name); if (m.text !== undefined) M[p] = m.text; if (m.conflict) con.push([p, m.conflict]); });
  const clash = gitClash(r, H, M);
  if (clash.length) { e(['error: Your local changes to the following files would be overwritten by merge:', ...clash.map(p => '\t' + p), 'Please commit your changes or stash them before you merge.', 'Aborting']); return false; }
  if (!con.length) {
    if (!gitWho(r, e)) return false;
    gitCheckoutTree(r, H, M); const id = gitMake(r, msg, [ours, theirs], M);
    o("Merge made by the 'ort' strategy.", ...gitStatLines(H, r.commits[id].tree)); return true;
  }
  r.merging = { theirs, name, msg, conflicts: con.map(c => c[0]), saved: { work: Object.assign({}, r.work), index: Object.assign({}, r.index) } };
  Object.keys(M).concat(Object.keys(H)).forEach(p => {
    const c = con.find(x => x[0] === p);
    if (c) { r.work[p] = M[p]; return; }
    if (M[p] !== H[p]) { if (M[p] === undefined) { delete r.work[p]; delete r.index[p]; } else { r.work[p] = M[p]; r.index[p] = M[p]; } }
  });
  con.forEach(([p, k]) => o(`Auto-merging ${p}`, `CONFLICT (${k}): Merge conflict in ${p}`));
  e(['Automatic merge failed; fix conflicts and then commit the result.']);
  return false;
}
function gitWho(r, e) {
  if (r.user && r.user.name && r.user.email) return true;
  e(['Author identity unknown', '', '*** Please tell me who you are.', '', 'Run', '', '  git config --global user.email "you@example.com"', '  git config --global user.name "Your Name"', '',
    "to set your account's default identity.", 'Omit --global to set the identity only in this repository.', '', "fatal: unable to auto-detect email address (got 'qa@DESKTOP-QA.(none)')"],
    'Git hər commit-ə müəllifin adını və emailini yazır (20.6). Əvvəlcə bu iki əmri öz adınla işə sal.');
  return false;
}
// ---- the terminal: one line in, Git's output out
function gitSplit(line) { const a = []; let m; const re = /"((?:\\.|[^"\\])*)"|'([^']*)'|(\S+)/g; while ((m = re.exec(line))) a.push(m[1] !== undefined ? m[1].replace(/\\"/g, '"') : m[2] !== undefined ? m[2] : m[3]); return a; }
const GIT_CMDS = ['init', 'status', 'add', 'restore', 'commit', 'log', 'diff', 'show', 'branch', 'switch', 'checkout', 'merge', 'push', 'pull', 'fetch', 'remote', 'revert', 'reset', 'rm', 'stash', 'config', 'help', 'version'];
function gitRun(line) {
  const r = GIT.r, out = [], o = (...s) => s.forEach(x => out.push(['o', x])), e = (s, hint) => { s.forEach(x => out.push(['e', x])); if (hint) out.push(['h', hint]); }, h = s => out.push(['h', s]);
  const a = gitSplit(line.trim()); if (!a.length) return out;
  const cmd = a[0].toLowerCase();
  if (cmd !== 'git') { gitShell(r, a, line, o, e, h); return out; }
  const sub = a[1] || '', args = a.slice(2), has = f => args.includes(f), plain = args.filter(x => !x.startsWith('-'));
  if (!sub || sub === '--help') { o('usage: git <command> [<args>]', '', 'Bu məşqdə: init, status, add, restore, commit, log, diff, show, branch, switch, checkout,', 'merge, push, pull, fetch, remote, revert, rm, stash, config.'); return out; }
  if (sub === '--version' || sub === 'version') { o('git version 2.47.1.windows.1'); return out; }
  if (!GIT_CMDS.includes(sub) && !['rebase', 'cherry-pick', 'bisect', 'clone', 'tag', 'blame'].includes(sub)) {
    const near = gitNear(sub);
    e([`git: '${sub}' is not a git command. See 'git --help'.`].concat(near ? ['', 'The most similar command is', '\t' + near] : []));
    return out;
  }
  if (['rebase', 'cherry-pick', 'bisect', 'clone', 'tag', 'blame'].includes(sub)) { h(`git ${sub} bu məşqdə yoxdur: tapşırıqlar kitabın 20.1–20.6 bölmələrindəki əmrlərlə həll olunur.`); return out; }
  if (sub === 'config') {
    const k = plain[0], v = plain[1];
    if (has('--list') || has('-l')) { o(...(r.user ? [`user.name=${r.user.name}`, `user.email=${r.user.email}`] : []).concat(Object.entries(r.cfg).map(([x, y]) => `${x}=${y}`))); return out; }
    if (!k) { e(['error: key does not contain a section: '], 'Məsələn: git config --global user.name "Ad Soyad"'); return out; }
    if (k === 'user.name' || k === 'user.email') {
      if (v === undefined) { const x = r.user && r.user[k.slice(5)]; if (x) o(x); return out; }
      r.user = Object.assign({ name: '', email: '' }, r.user || {}, { [k.slice(5)]: v }); return out;
    }
    if (v === undefined) { if (r.cfg[k] !== undefined) o(r.cfg[k]); return out; }
    r.cfg[k] = v; return out;
  }
  if (sub === 'init') {
    if (r.init) { o(`Reinitialized existing Git repository in ${GIT_DIR}/.git/`); return out; }
    Object.assign(r, { init: true, head: 'master', index: {} });
    out.push(['hint', "hint: Using 'master' as the name for the initial branch. This default branch name"], ['hint', 'hint: is subject to change. To configure the initial branch name to use in all'],
      ['hint', 'hint: of your new repositories, which will suppress this warning, call:'], ['hint', 'hint:'], ['hint', 'hint: \tgit config --global init.defaultBranch <name>'], ['hint', 'hint:'],
      ['hint', "hint: Names commonly chosen instead of 'master' are 'main', 'trunk' and"], ['hint', "hint: 'development'. The just-created branch can be renamed via this command:"], ['hint', 'hint:'], ['hint', 'hint: \tgit branch -m <name>']);
    o(`Initialized empty Git repository in ${GIT_DIR}/.git/`); return out;
  }
  if (!r.init) { e(['fatal: not a git repository (or any of the parent directories): .git'], 'Bu qovluq hələ Git repo-su deyil: əvvəlcə git init.'); return out; }
  switch (sub) {
    case 'status': (has('-s') || has('--short') ? gitShort(r) : gitStatusOut(r)).forEach(x => o(x)); break;
    case 'add': {
      if (!plain.length && !has('-A') && !has('--all')) { o('Nothing specified, nothing added.', "hint: Maybe you wanted to say 'git add .'?"); break; }
      const all = has('-A') || has('--all') || plain.includes('.'), force = has('-f') || has('--force'), paths = new Set(), ign = [];
      const known = [...new Set(Object.keys(r.work).concat(Object.keys(r.index)))];
      (all ? ['.'] : plain).forEach(spec => {
        const sp = spec.replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/$/, ''), hit = known.filter(p => spec === '.' || p === sp || p.startsWith(sp + '/'));
        if (!hit.length) { e([`fatal: pathspec '${spec}' did not match any files`]); paths.add(null); return; }
        // ignored files are skipped quietly; a path that is nothing but ignored files is named, as Git does
        const keep = hit.filter(p => p in r.index || force || !gitIgnored(r, p));
        if (spec !== '.' && !keep.length) ign.push(sp);
        keep.forEach(p => paths.add(p));
      });
      if (paths.has(null)) break;
      paths.forEach(p => { if (r.work[p] === undefined) delete r.index[p]; else r.index[p] = r.work[p]; if (r.merging) r.merging.conflicts = r.merging.conflicts.filter(x => x !== p); });
      if (ign.length) e(['The following paths are ignored by one of your .gitignore files:', ...ign, 'hint: Use -f if you really want to add them.', 'hint: Turn this message off by running', 'hint: "git config advice.addIgnoredFile false"'], '.gitignore bu faylı qəsdən kənarda saxlayır: şifrə, log və yaradılan fayllar repo-ya düşməməlidir (20.3).');
      break;
    }
    case 'restore': {
      const staged = has('--staged') || has('-S'), H = gitTree(r);
      if (!plain.length) { e(['fatal: you must specify path(s) to restore']); break; }
      for (const spec of plain) {
        const sp = spec.replace(/^\.\//, '').replace(/\/$/, ''), hit = [...new Set(Object.keys(r.index).concat(Object.keys(H), staged ? [] : Object.keys(r.work)))].filter(p => spec === '.' || p === sp || p.startsWith(sp + '/'));
        if (!hit.length || hit.every(p => !(p in r.index) && !(p in H))) { e([`error: pathspec '${spec}' did not match any file(s) known to git`]); return out; }
        hit.forEach(p => { if (staged) { if (H[p] === undefined) delete r.index[p]; else r.index[p] = H[p]; } else if (p in r.index) r.work[p] = r.index[p]; });
      }
      break;
    }
    case 'rm': {
      const cached = has('--cached');
      plain.forEach(spec => { const sp = spec.replace(/\/$/, ''), hit = Object.keys(r.index).filter(p => p === sp || p.startsWith(sp + '/'));
        if (!hit.length) { e([`fatal: pathspec '${spec}' did not match any files`]); return; }
        hit.forEach(p => { delete r.index[p]; if (!cached) delete r.work[p]; o(`rm '${p}'`); }); });
      break;
    }
    case 'commit': gitCommitCmd(r, args, o, e, h); break;
    case 'log': gitLogCmd(r, args, o, e); break;
    case 'diff': {
      const staged = has('--staged') || has('--cached'), H = gitTree(r), A = staged ? H : r.index, B = staged ? r.index : r.work;
      const paths = [...new Set(Object.keys(A).concat(Object.keys(B)))].filter(p => (staged || p in r.index) && (!plain.length || plain.some(s => p === s || p.startsWith(s.replace(/\/$/, '') + '/')))).sort();
      paths.forEach(p => gitUnified(p, A[p], B[p]).forEach(x => out.push(x)));
      break;
    }
    case 'show': {
      const id = gitRef(r, plain[0] || 'HEAD'); if (!id) { e([`fatal: ambiguous argument '${plain[0]}': unknown revision or path not in the working tree.`]); break; }
      gitLogOne(r, id, o); const c = r.commits[id], P0 = gitTree(r, c.parents[0] || null);
      [...new Set(Object.keys(P0).concat(Object.keys(c.tree)))].sort().forEach(p => gitUnified(p, P0[p], c.tree[p]).forEach(x => out.push(x)));
      break;
    }
    case 'branch': gitBranchCmd(r, args, plain, o, e); break;
    case 'switch': case 'checkout': gitSwitchCmd(r, sub, args, plain, o, e, h); break;
    case 'merge': {
      if (has('--abort')) { if (!r.merging) { e(['fatal: There is no merge to abort (MERGE_HEAD missing).']); break; } Object.assign(r, { work: r.merging.saved.work, index: r.merging.saved.index, merging: null }); break; }
      if (r.merging) { e(['error: Merging is not possible because you have unmerged files.', "hint: Fix them up in the work tree, and then use 'git add/rm <file>'", 'hint: as appropriate to mark resolution and make a commit.', 'fatal: Exiting because of an unresolved conflict.']); break; }
      const name = plain[0], id = name && gitRef(r, name);
      if (!id) { e([`merge: ${name || ''} - not something we can merge`]); break; }
      gitMergeRef(r, id, name, name.startsWith('origin/') ? `Merge remote-tracking branch '${name}'` : `Merge branch '${name}'`, o, e);
      break;
    }
    case 'remote': {
      const [act, name, url] = plain;
      if (!act || has('-v')) { if (r.origin) o(...(has('-v') ? [`origin\t${r.origin} (fetch)`, `origin\t${r.origin} (push)`] : ['origin'])); break; }
      if (act === 'add') {
        if (!name || !url) { e(['usage: git remote add <name> <url>']); break; }
        if (r.origin) { e(['error: remote origin already exists.'], 'Remote artıq var: git remote -v ilə bax (20.6).'); break; }
        if (name !== 'origin') { h('Bu məşqdə remote-un adı origin olmalıdır (20.6).'); break; }
        r.origin = url; break;
      }
      if (act === 'remove' || act === 'rm') { r.origin = null; r.tracking = {}; r.upstream = {}; break; }
      if (act === 'set-url' && url) { r.origin = url; break; }
      e([`error: Unknown subcommand: ${act}`]); break;
    }
    case 'fetch': if (gitRemoteOk(r, e)) gitFetch(r, o); break;
    case 'push': gitPushCmd(r, args, plain, o, e, h); break;
    case 'pull': gitPullCmd(r, args, plain, o, e, h); break;
    case 'revert': gitRevertCmd(r, plain, o, e); break;
    case 'reset': {
      if (has('--hard') || has('--soft') || has('--mixed') || plain.some(x => /^(HEAD[~^]|[0-9a-f]{7})/.test(x))) {
        e(['git reset: bu məşqdə bağlıdır'], 'reset --hard commit olunmamış dəyişiklikləri birdəfəlik silir, push olunmuş tarixçəni isə yenidən yazır və komanda yoldaşlarının işini pozur (20.2). Lokal dəyişikliyi geri qaytarmaq üçün git restore, push olunmuş commit üçün git revert işlət.');
        break;
      }
      const H = gitTree(r), sp = plain.filter(x => x !== 'HEAD');
      Object.keys(Object.assign({}, r.index, H)).filter(p => !sp.length || sp.some(s => p === s || p.startsWith(s.replace(/\/$/, '') + '/'))).forEach(p => { if (H[p] === undefined) delete r.index[p]; else r.index[p] = H[p]; });
      const st = gitSt(r); if (st.unstaged.length) o('Unstaged changes after reset:', ...st.unstaged.map(([p]) => `M\t${p}`));
      break;
    }
    case 'stash': gitStashCmd(r, plain, o, e); break;
    case 'help': o('Bu məşqdəki əmrlər: git init, status, add, restore [--staged], commit -m, log [--oneline], diff [--staged], show, branch, switch [-c], checkout [-b], merge, remote add, push [-u], pull [--rebase], fetch, revert, rm --cached, stash.'); break;
  }
  return out;
}
const gitNear = w => { let best = null, bd = 3; GIT_CMDS.forEach(x => { const d = gitLev(w, x); if (d < bd) { bd = d; best = x; } }); return best; };
function gitLev(a, b) { const d = Array.from({ length: a.length + 1 }, (_, i) => [i]); for (let j = 1; j <= b.length; j++) d[0][j] = j; for (let i = 1; i <= a.length; i++) for (let j = 1; j <= b.length; j++) d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); return d[a.length][b.length]; }
function gitShort(r) {
  const st = gitSt(r), H = gitTree(r), rows = {};
  st.staged.forEach(([p, k]) => { rows[p] = [k === 'new file' ? 'A' : k === 'deleted' ? 'D' : 'M', ' ']; });
  st.unstaged.forEach(([p, k]) => { rows[p] = [(rows[p] || [' '])[0], k === 'deleted' ? 'D' : 'M']; });
  st.con.forEach(p => { rows[p] = ['U', 'U']; });
  return Object.keys(rows).sort().map(p => rows[p].join('') + ' ' + p).concat(gitCollapse(r, st.untracked).map(p => '?? ' + p));
}
function gitCommitCmd(r, args, o, e, h) {
  const msgs = []; let all = false, amend = false;
  for (let i = 0; i < args.length; i++) { const x = args[i];
    if (x === '-m' || x === '--message') msgs.push(args[++i] || ''); else if (/^-[a-z]*m$/.test(x) && x.length > 2) { if (x.includes('a')) all = true; msgs.push(args[++i] || ''); }
    else if (x === '-a' || x === '--all') all = true; else if (x === '--amend') amend = true; else if (x.startsWith('-m')) msgs.push(x.slice(2)); }
  if (!gitWho(r, e)) return;
  if (r.merging && r.merging.conflicts.length) { e(['error: Committing is not possible because you have unmerged files.', "hint: Fix them up in the work tree, and then use 'git add/rm <file>'", 'hint: as appropriate to mark resolution and make a commit.', 'fatal: Exiting because of an unresolved conflict.'], 'Konflikti faylda həll et, işarələri sil, sonra git add.'); return; }
  if (!msgs.length && !r.merging && !amend) { e(['Aborting commit due to empty commit message.'], 'Bu terminalda redaktor açılmır: mesajı -m ilə yaz, məsələn git commit -m "Add cart test".'); return; }
  if (msgs.length && !msgs.join('').trim()) { e(['Aborting commit due to empty commit message.']); return; }
  if (all) Object.keys(r.index).forEach(p => { if (r.work[p] === undefined) delete r.index[p]; else r.index[p] = r.work[p]; });
  const H = gitTree(r), head = gitHeadId(r), changed = new Set(Object.keys(H).concat(Object.keys(r.index))), diff = [...changed].some(p => H[p] !== r.index[p]);
  if (amend) {
    if (!head) { e(['fatal: You have nothing to amend.']); return; }
    const old = r.commits[head], P0 = gitTree(r, old.parents[0] || null), msg = msgs.length ? msgs.join('\n\n') : old.msg;
    if (r.remote && Object.values(r.remote.branches).some(x => gitIsAnc(r, head, x))) h('Diqqət: bu commit artıq push olunub — amend tarixçəni dəyişir (20.2). Push etmək üçün --force lazım olacaq, komandada bunu etmə.');
    const tip = old.parents; r.branches[r.head] = tip[0] || null; if (!tip[0]) delete r.branches[r.head];
    const id = gitMake(r, msg, tip, r.index);
    o(`[${r.head} ${id}] ${msg.split('\n')[0]}`, ` Date: ${gitDate(r.commits[id])}`, ...gitSummary(r, P0, r.index)); return;
  }
  if (!diff && !r.merging) { gitStatusOut(r).forEach(x => o(x)); return; }
  const msg = msgs.length ? msgs.join('\n\n') : r.merging.msg, parents = head ? [head] : [];
  if (r.merging) parents.push(r.merging.theirs);
  const id = gitMake(r, msg, parents, r.index); r.merging = null;
  o(`[${r.head}${head ? '' : ' (root-commit)'} ${id}] ${msg.split('\n')[0]}`, ...gitSummary(r, H, r.index));
  if (/^(fix|update|changes?|dəyişiklik|düzəliş|asdf|test|commit|wip|\.+|final\d*)$/i.test(msg.trim())) h('Commit mesajı nəyi dəyişdiyini deməlidir: “Fix locked user error assertion”, “Add cart test” (20.4).');
}
const GIT_DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'], GIT_MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function gitDate(c) { const d = new Date(Date.UTC(2026, 9, 20, 9, 12) + c.seq * 47 * 60000); return `${GIT_DAYS[d.getUTCDay()]} ${GIT_MON[d.getUTCMonth()]} ${d.getUTCDate()} ${[d.getUTCHours(), d.getUTCMinutes(), d.getUTCSeconds()].map(pad2).join(':')} 2026 +0400`; }
function gitDeco(r, id) {
  const L = [];
  Object.keys(r.branches).sort((x, y) => (x === r.head ? -1 : y === r.head ? 1 : x < y ? -1 : 1)).forEach(b => { if (r.branches[b] === id) L.push(b === r.head ? `HEAD -> ${b}` : b); });
  Object.keys(r.tracking).sort().forEach(b => { if (r.tracking[b] === id) L.push('origin/' + b); });
  return L;
}
function gitLogOne(r, id, o, line) {
  const c = r.commits[id], d = gitDeco(r, id), dec = d.length ? ` (${d.join(', ')})` : '';
  if (line) { o(`${id}${dec} ${c.msg.split('\n')[0]}`); return; }
  o(`commit ${gitLong(id)}${dec}`); if (c.parents.length > 1) o(`Merge: ${c.parents.join(' ')}`);
  o(`Author: ${c.who.name} <${c.who.email}>`, `Date:   ${gitDate(c)}`, '', ...c.msg.split('\n').map(x => '    ' + x), '');
}
function gitLogCmd(r, args, o, e) {
  const one = args.includes('--oneline'), all = args.includes('--all'), graph = args.includes('--graph'), nArg = args.find(x => /^-\d+$/.test(x)), n = nArg ? +nArg.slice(1) : Infinity;
  const ref = args.find(x => !x.startsWith('-')), start = ref ? gitRef(r, ref) : gitHeadId(r);
  if (!gitHeadId(r) && !ref) { e([`fatal: your current branch '${r.head}' does not have any commits yet`]); return; }
  if (ref && !start) { e([`fatal: ambiguous argument '${ref}': unknown revision or path not in the working tree.`]); return; }
  const set = all ? gitKnown(r) : gitAnc(r, start);
  [...set].map(x => r.commits[x]).sort((x, y) => y.seq - x.seq).slice(0, n).forEach(c => one ? gitLogOne(r, c.id, x => o((graph ? '* ' : '') + x), true) : gitLogOne(r, c.id, o));
}
function gitBranchCmd(r, args, plain, o, e) {
  const has = f => args.includes(f);
  if (has('-M') || has('-m')) {
    const nu = plain[plain.length - 1], old = plain.length > 1 ? plain[0] : r.head;
    if (!nu) { e(['fatal: branch name required']); return; }
    if (r.branches[old]) { r.branches[nu] = r.branches[old]; if (old !== nu) delete r.branches[old]; }
    if (r.head === old) r.head = nu; return;
  }
  if (has('-d') || has('-D')) {
    const b = plain[0];
    if (!r.branches[b]) { e([`error: branch '${b}' not found`]); return; }
    if (b === r.head) { e([`error: cannot delete branch '${b}' used by worktree at '${GIT_DIR}'`]); return; }
    if (has('-d') && !gitIsAnc(r, r.branches[b], gitHeadId(r))) { e([`error: the branch '${b}' is not fully merged.`, `hint: If you are sure you want to delete it, run 'git branch -D ${b}'`], 'Budağın commit-ləri hələ heç yerə birləşdirilməyib: silsən, onlar itəcək.'); return; }
    o(`Deleted branch ${b} (was ${r.branches[b]}).`); delete r.branches[b]; return;
  }
  if (plain.length) {
    const b = plain[0], at = plain[1] ? gitRef(r, plain[1]) : gitHeadId(r);
    if (!at) { e([`fatal: not a valid object name: '${plain[1] || r.head}'`], 'Budaq commit-ə işarə edir: əvvəlcə ilk commit-i et.'); return; }
    if (r.branches[b]) { e([`fatal: a branch named '${b}' already exists`]); return; }
    r.branches[b] = at; return;
  }
  const names = Object.keys(r.branches).sort();
  if (!names.length) return;
  o(...names.map(b => (b === r.head ? '* ' : '  ') + b));
  if (has('-a') || has('-r')) o(...Object.keys(r.tracking).sort().map(b => '  remotes/origin/' + b));
}
function gitSwitchCmd(r, sub, args, plain, o, e, h) {
  const create = args.includes('-c') || args.includes('-b') || args.includes('-C'), name = plain[0];
  if (sub === 'checkout' && args.includes('--')) { const H = r.index; plain.forEach(p => { if (p in H) r.work[p] = H[p]; }); return; }
  if (!name) { e([sub === 'switch' ? 'fatal: missing branch or commit argument' : 'error: no branch name']); return; }
  if (r.merging) { e([`error: you need to resolve your current index first`, ...r.merging.conflicts.map(p => `${p}: needs merge`)]); return; }
  if (create) {
    if (r.branches[name]) { e([`fatal: a branch named '${name}' already exists`]); return; }
    const at = gitHeadId(r);
    if (at) r.branches[name] = at; r.head = name;
    o(`Switched to a new branch '${name}'`); return;
  }
  if (name === r.head) { o(`Already on '${name}'`); return; }
  let id = r.branches[name];
  if (!id && r.tracking[name]) { r.branches[name] = r.tracking[name]; r.upstream[name] = true; id = r.branches[name]; o(`branch '${name}' set up to track 'origin/${name}'.`); }
  if (!id) {
    if (sub === 'checkout' && (name in r.work || name in r.index)) { if (name in r.index) r.work[name] = r.index[name]; o(`Updated 1 path from the index`); return; }
    e([sub === 'switch' ? `fatal: invalid reference: ${name}` : `error: pathspec '${name}' did not match any file(s) known to git`], `Belə budaq yoxdur. Budaqlar: ${Object.keys(r.branches).join(', ') || '—'}. Yeni budaq: git switch -c ${name}`); return;
  }
  const H = gitTree(r), T = gitTree(r, id), clash = gitClash(r, H, T);
  if (clash.length) { e(['error: Your local changes to the following files would be overwritten by checkout:', ...clash.map(p => '\t' + p), 'Please commit your changes or stash them before you switch branches.', 'Aborting'], 'Dəyişiklikləri əvvəlcə commit et (və ya git stash).'); return; }
  gitCheckoutTree(r, H, T); r.head = name;
  o(`Switched to branch '${name}'`);
  const ab = gitAB(r, name); if (ab) o(!ab.ahead && !ab.behind ? `Your branch is up to date with 'origin/${name}'.` : ab.ahead && !ab.behind ? `Your branch is ahead of 'origin/${name}' by ${gitN(ab.ahead, 'commit')}.` : `Your branch is behind 'origin/${name}' by ${gitN(ab.behind, 'commit')}, and can be fast-forwarded.`);
}
function gitRemoteOk(r, e) {
  if (!r.origin) { e(["fatal: 'origin' does not appear to be a git repository", 'fatal: Could not read from remote repository.', '', 'Please make sure you have the correct access rights', 'and the repository exists.'], 'Əvvəlcə remote-u əlavə et: git remote add origin <URL> (20.6).'); return false; }
  if (r.origin.replace(/\.git$/, '').replace(/\/$/, '').toLowerCase() !== GIT_URL0.toLowerCase()) { e(['remote: Repository not found.', `fatal: repository '${r.origin}/' not found`], `URL-i yoxla: ${GITD.url} (git remote set-url origin <URL>).`); return false; }
  return true;
}
function gitFetch(r, o) {
  const lines = [];
  Object.entries(r.remote.branches).forEach(([b, id]) => { const old = r.tracking[b]; if (old === id) return; lines.push(old ? `   ${old}..${id}  ${b.padEnd(10)} -> origin/${b}` : ` * [new branch]      ${b.padEnd(10)} -> origin/${b}`); r.tracking[b] = id; });
  if (lines.length) o(`From ${GIT_URL0}`, ...lines);
}
function gitPushCmd(r, args, plain, o, e, h) {
  if (args.some(x => /^(--force|-f|--force-with-lease)$/.test(x))) { e(['git push --force: bu məşqdə bağlıdır'], 'push --force GitHub-dakı tarixçəni sənin lokal tarixçənlə əvəz edir: komanda yoldaşlarının commit-ləri itə bilər (20.2). Əvvəlcə git pull, sonra adi git push.'); return; }
  const setUp = args.includes('-u') || args.includes('--set-upstream');
  if (!r.origin && !plain.length) { e(['fatal: No configured push destination.', 'Either specify the URL from the command-line or configure a remote repository using', '', '    git remote add <name> <url>', '', 'and then push using the remote name', '', '    git push <name>', ''], 'Əvvəlcə remote: git remote add origin <URL> (20.6).'); return; }
  if (plain[0] && plain[0] !== 'origin') { e([`fatal: '${plain[0]}' does not appear to be a git repository`, 'fatal: Could not read from remote repository.']); return; }
  if (!gitRemoteOk(r, e)) return;
  const b = plain[1] || r.head;
  if (!plain[1] && !r.upstream[r.head] && !setUp) { e([`fatal: The current branch ${r.head} has no upstream branch.`, 'To push the current branch and set the remote as upstream, use', '', `    git push --set-upstream origin ${r.head}`, '', 'To have this happen automatically for branches without a tracking', "upstream, see 'push.autoSetupRemote' in 'git help config'.", ''], `İlk push-da: git push -u origin ${r.head}`); return; }
  const local = r.branches[b];
  if (!local) { e([`error: src refspec ${b} does not match any`, `error: failed to push some refs to '${GITD.url}'`], b === 'main' && r.branches.master ? 'Lokal budaq master adlanır: əvvəlcə git branch -M main (20.6).' : 'Bu adda lokal budaq və ya commit yoxdur: əvvəlcə commit et, git branch ilə adı yoxla.'); return; }
  if (!r.pushed) { h('Real kompüterdə ilk push-da brauzerdə GitHub girişi açılır (Git Credential Manager) — burada giriş artıq edilib.'); r.pushed = true; }
  const rem = r.remote.branches[b];
  if (rem === local) { o('Everything up-to-date'); }
  else if (rem && !gitIsAnc(r, rem, local)) {
    const fetched = r.tracking[b] === rem;
    o(`To ${GITD.url}`); e([` ! [rejected]        ${b} -> ${b} (${fetched ? 'non-fast-forward' : 'fetch first'})`, `error: failed to push some refs to '${GITD.url}'`].concat(fetched
      ? ['hint: Updates were rejected because the tip of your current branch is behind', "hint: its remote counterpart. If you want to integrate the remote changes,", "hint: use 'git pull' before pushing again.", "hint: See the 'Note about fast-forwards' in 'git push --help' for details."]
      : ['hint: Updates were rejected because the remote contains work that you do not', 'hint: have locally. This is usually caused by another repository pushing to', "hint: the same ref. If you want to integrate the remote changes, use", "hint: 'git pull' before pushing again.", "hint: See the 'Note about fast-forwards' in 'git push --help' for details."]),
      'GitHub-da sənin lokalda olmayan commit var (komanda yoldaşı push edib). Əvvəlcə onu götür: git pull --rebase və ya git pull --no-rebase, sonra yenidən push (20.6).');
    return;
  } else {
    o(`To ${GITD.url}`, rem ? `   ${rem}..${local}  ${b} -> ${b}` : ` * [new branch]      ${b} -> ${b}`);
    r.remote.branches[b] = local; r.tracking[b] = local;
  }
  if (setUp && !r.upstream[b]) { r.upstream[b] = true; r.tracking[b] = local; o(`branch '${b}' set up to track 'origin/${b}'.`); }
}
function gitPullCmd(r, args, plain, o, e, h) {
  if (plain[0] && plain[0] !== 'origin') { e([`fatal: '${plain[0]}' does not appear to be a git repository`]); return; }
  if (!gitRemoteOk(r, e)) return;
  const b = plain[1] || r.head;
  if (!plain[1] && !r.upstream[r.head]) { e(['There is no tracking information for the current branch.', 'Please specify which branch you want to merge with.', 'See git-pull(1) for details.', '', '    git pull <remote> <branch>', '', 'If you wish to set tracking information for this branch you can do so with:', '', `    git branch --set-upstream-to=origin/<branch> ${r.head}`, '']); return; }
  if (r.merging) { e(['error: You have not concluded your merge (MERGE_HEAD exists).', 'hint: Please, commit your changes before merging.', 'fatal: Exiting because of unfinished merge.']); return; }
  gitFetch(r, o);
  const theirs = r.tracking[b], ours = gitHeadId(r);
  if (!theirs) { e([`fatal: couldn't find remote ref ${b}`]); return; }
  if (gitIsAnc(r, theirs, ours)) { o('Already up to date.'); return; }
  const rebase = args.includes('--rebase') || args.includes('-r') || r.cfg['pull.rebase'] === 'true', noRebase = args.includes('--no-rebase') || args.includes('--ff') || r.cfg['pull.rebase'] === 'false';
  if (ours && !gitIsAnc(r, ours, theirs) && !rebase && !noRebase) {
    e(['hint: You have divergent branches and need to specify how to reconcile them.', 'hint: You can do so by running one of the following commands sometime before', 'hint: your next pull:', 'hint:', 'hint:   git config pull.rebase false  # merge', 'hint:   git config pull.rebase true   # rebase', 'hint:   git config pull.ff only       # fast-forward only', 'hint:', "hint: You can replace \"git config\" with \"git config --global\" to set a default", 'hint: preference for all repositories. You can also pass --rebase, --no-rebase,', 'hint: or --ff-only on the command line to override the configured default per', 'hint: invocation.', 'fatal: Need to specify how to reconcile divergent branches.'],
      'Lokal və GitHub-dakı tarixçə ayrılıb. Kitabdakı kimi: git pull --rebase origin main (öz commit-in GitHub-dakının üstünə qoyulur) və ya git pull --no-rebase (merge commit yaranır).');
    return;
  }
  if (rebase && ours && !gitIsAnc(r, ours, theirs)) { gitRebaseOnto(r, theirs, o, e); return; }
  gitMergeRef(r, theirs, `origin/${b}`, `Merge branch '${b}' of ${GIT_URL0}`, o, e);
}
// replay the local commits on top of the remote ones (each with a new id), as git pull --rebase does
function gitRebaseOnto(r, onto, o, e) {
  const ours = gitHeadId(r), T = gitAnc(r, onto), mine = [...gitAnc(r, ours)].filter(x => !T.has(x)).map(x => r.commits[x]).sort((x, y) => x.seq - y.seq);
  if (mine.some(c => c.parents.length > 1)) { e(['error: bu məşqdə merge commit-i olan tarixçə rebase olunmur'], 'git pull --no-rebase işlət.'); return; }
  if (gitSt(r).staged.length || gitSt(r).unstaged.length) { e(['error: cannot pull with rebase: You have unstaged changes.', 'error: please commit or stash them.']); return; }
  const H0 = gitTree(r); let tip = onto, tree = Object.assign({}, gitTree(r, onto));
  for (const c of mine) {
    const P0 = gitTree(r, c.parents[0]), nt = Object.assign({}, tree);
    for (const p of new Set(Object.keys(P0).concat(Object.keys(c.tree)))) {
      if (P0[p] === c.tree[p]) continue;
      const m = gitMerge3(P0[p], tree[p], c.tree[p], c.id);
      if (m.conflict) { e([`error: could not apply ${c.id}... ${c.msg}`], 'Bu məşqdə rebase konfliktləri yoxdur: git rebase --abort əvəzinə git pull --no-rebase işlət.'); return; }
      if (m.text === undefined) delete nt[p]; else nt[p] = m.text;
    }
    const id = gitHash(c.msg + tip + r.seq); r.commits[id] = { id, msg: c.msg, parents: [tip], tree: nt, br: c.br, seq: ++r.seq, who: c.who };
    tip = id; tree = nt;
  }
  r.branches[r.head] = tip; gitCheckoutTree(r, H0, tree);
  o(`Successfully rebased and updated refs/heads/${r.head}.`);
}
function gitRevertCmd(r, plain, o, e) {
  const id = gitRef(r, plain[0]);
  if (!plain[0] || !id) { e([plain[0] ? `fatal: bad revision '${plain[0]}'` : 'usage: git revert <commit>'], 'Commit-in hash-ını git log --oneline ilə tap.'); return; }
  const c = r.commits[id], st = gitSt(r);
  if (c.parents.length > 1) { e([`error: commit ${id} is a merge but no -m option was given.`, 'fatal: revert failed']); return; }
  if (st.staged.length || st.unstaged.length) { e(['error: your local changes would be overwritten by revert.', 'hint: commit your changes or stash them to proceed.', 'fatal: revert failed']); return; }
  if (!gitWho(r, e)) return;
  const P0 = gitTree(r, c.parents[0] || null), H = gitTree(r), nt = Object.assign({}, H);
  for (const p of new Set(Object.keys(P0).concat(Object.keys(c.tree)))) {
    if (P0[p] === c.tree[p]) continue;
    const m = gitMerge3(c.tree[p], H[p], P0[p], 'parent of ' + id);
    if (m.conflict) { e([`error: could not revert ${id}... ${c.msg}`, 'hint: after resolving the conflicts, mark the corrected paths'], 'Bu commit-dən sonra eyni sətirlər yenə dəyişib: bu məşqdə belə revert dəstəklənmir.'); return; }
    if (m.text === undefined) delete nt[p]; else nt[p] = m.text;
  }
  const msg = `Revert "${c.msg.split('\n')[0]}"\n\nThis reverts commit ${gitLong(id)}.`;
  gitCheckoutTree(r, H, nt); const nid = gitMake(r, msg, [gitHeadId(r)], nt);
  o(`[${r.head} ${nid}] ${msg.split('\n')[0]}`, ...gitSummary(r, H, nt));
}
function gitStashCmd(r, plain, o, e) {
  const act = plain[0] || 'push', H = gitTree(r), st = gitSt(r);
  if (act === 'list') { r.stash.forEach((s, i) => o(`stash@{${i}}: WIP on ${s.br}: ${s.base} ${r.commits[s.base].msg.split('\n')[0]}`)); return; }
  if (act === 'push' || act === 'save') {
    if (!st.staged.length && !st.unstaged.length) { o('No local changes to save'); return; }
    const head = gitHeadId(r); if (!head) { e(['You do not have the initial commit yet']); return; }
    r.stash.unshift({ base: head, br: r.head, work: Object.assign({}, r.work), index: Object.assign({}, r.index) });
    Object.keys(Object.assign({}, r.index, H)).forEach(p => { if (H[p] === undefined) { delete r.index[p]; delete r.work[p]; } else { r.index[p] = H[p]; r.work[p] = H[p]; } });
    o(`Saved working directory and index state WIP on ${r.head}: ${head} ${r.commits[head].msg.split('\n')[0]}`); return;
  }
  if (act === 'pop' || act === 'apply') {
    const s = r.stash[0]; if (!s) { e(['error: No stash entries found.']); return; }
    const B = gitTree(r, s.base);
    for (const p of new Set(Object.keys(B).concat(Object.keys(s.work)))) {
      if (gitIgnored(r, p) && !(p in s.index)) continue;
      if (B[p] === s.work[p]) continue;
      const m = gitMerge3(B[p], r.work[p], s.work[p], 'Stashed changes');
      if (m.conflict) { e([`error: Your local changes to the following files would be overwritten by merge:`, '\t' + p, 'Please commit your changes or stash them before you merge.', 'Aborting']); return; }
      if (m.text === undefined) delete r.work[p]; else r.work[p] = m.text;
    }
    gitStatusOut(r).forEach(x => o(x));
    if (act === 'pop') { o(`Dropped refs/stash@{0} (${gitLong(gitHash(JSON.stringify(s.work)))})`); r.stash.shift(); }
    return;
  }
  e([`error: unknown subcommand: ${act}`]);
}
// a few shell commands, PowerShell and bash names alike; `code <file>` opens the editor
function gitShell(r, a, line, o, e, h) {
  const cmd = a[0].toLowerCase(), args = a.slice(1), files = Object.keys(r.work).sort();
  const norm = p => String(p || '').replace(/\\/g, '/').replace(/^\.\//, '').replace(/\/$/, '');
  if (cmd === 'clear' || cmd === 'cls') { GIT.log = []; return; }
  if (cmd === 'pwd') { o(GITD.path); return; }
  if (cmd === 'help') { o('Terminal: git …, ls, cat <fayl>, code <fayl> (redaktorda aç), New-Item <fayl>, echo "mətn" > <fayl>, rm <fayl>, clear.', 'Faylı açmaq üçün aşağıdakı «Fayllar» siyahısında ona basmaq da olar.'); return; }
  if (cmd === 'ls' || cmd === 'dir' || cmd === 'get-childitem') {
    const all = args.some(x => /^-(a|force)$/i.test(x)), dir = norm(args.find(x => !x.startsWith('-')) || ''), pre = dir ? dir + '/' : '', names = new Set();
    if (!pre && all && r.init) names.add('.git/'); // hidden, as on Windows
    files.filter(p => p.startsWith(pre)).forEach(p => { const rest = p.slice(pre.length), k = rest.indexOf('/'); names.add(k < 0 ? rest : rest.slice(0, k + 1)); });
    if (dir && !names.size) { e([`ls: cannot access '${dir}': No such file or directory`]); return; }
    o(...[...names].sort()); return;
  }
  if (cmd === 'cat' || cmd === 'type' || cmd === 'get-content') { args.forEach(f => { const p = norm(f); if (r.work[p] === undefined) e([`cat: ${f}: No such file or directory`]); else gitLines(r.work[p]).forEach(x => o(x)); }); return; }
  if (cmd === 'code' || cmd === 'notepad') { const p = norm(args[0]); if (!p) { e(['code: fayl adı lazımdır']); return; } if (r.work[p] === undefined) r.work[p] = ''; GIT.edit = p; return; }
  if (cmd === 'touch' || cmd === 'new-item' || cmd === 'ni') { const p = norm(args.find(x => !x.startsWith('-'))); if (!p) { e([`${cmd}: fayl adı lazımdır`]); return; } if (r.work[p] === undefined) r.work[p] = ''; if (cmd === 'touch') h('PowerShell-də touch yoxdur, New-Item <fayl> yazılır — bu məşq hər ikisini qəbul edir.'); return; }
  if (cmd === 'rm' || cmd === 'del' || cmd === 'remove-item') { args.filter(x => !x.startsWith('-')).forEach(f => { const p = norm(f), hit = files.filter(x => x === p || x.startsWith(p + '/')); if (!hit.length) e([`rm: cannot remove '${f}': No such file or directory`]); hit.forEach(x => { delete r.work[x]; }); }); return; }
  if (cmd === 'echo' || cmd === 'write-output') {
    const m = /^\s*\S+\s+(.*?)\s*(>>?)\s*(\S+)\s*$/.exec(line);
    if (!m) { o(args.join(' ')); return; }
    const text = gitSplit(m[1]).join(' '), p = norm(m[3]); r.work[p] = (m[2] === '>>' ? r.work[p] || '' : '') + text + '\n'; return;
  }
  if (cmd === 'cd') { h('Bu məşqdə bir qovluq var: ' + GITD.path); return; }
  e([`${a[0]} : The term '${a[0]}' is not recognized as the name of a cmdlet, function, script file, or operable program.`], 'Bu terminal git əmrlərini və bir neçə sadə əmri tanıyır: help yaz.');
}
// ---- checks: what the task wants of the repository
function gitChecks(t) {
  const r = GIT.r, moved = gitHeadId(r) !== ((t.start.branches || {})[t.start.head] || null); // a "moved" check counts once there is a new commit
  return t.checks.map(c => {
    let ok = false;
    const tree = ref => { const id = gitRef(r, ref); return id ? r.commits[id].tree : null; };
    switch (c.t) {
      case 'init': ok = r.init; break;
      case 'head': ok = r.init && r.head === c.name && !!r.branches[c.name]; break;
      case 'branch': ok = !!r.branches[c.name]; break;
      case 'tree': { const T = tree(c.ref), v = T && T[c.path], hit = !!T && v !== undefined && (!c.re || new RegExp(c.re).test(v)); ok = c.not ? !!T && !hit : hit; break; }
      case 'commits': ok = !!r.branches[c.branch] && gitAnc(r, r.branches[c.branch]).size >= c.min; break;
      case 'lastOnly': { const id = r.branches.main, cm = id && r.commits[id], P0 = cm && gitTree(r, cm.parents[0] || null); ok = !!cm && [...new Set(Object.keys(P0).concat(Object.keys(cm.tree)))].filter(p => P0[p] !== cm.tree[p]).sort().join() === c.files.slice().sort().join(); break; }
      case 'untracked': ok = r.work[c.path] !== undefined && !(c.path in r.index) && !gitIgnored(r, c.path); break;
      case 'ignored': ok = r.work[c.path] !== undefined && !(c.path in r.index) && gitIgnored(r, c.path); break;
      case 'msg': { const cm = r.commits[gitHeadId(r)]; ok = !!cm && cm.seq > Math.max(0, ...Object.values(r.commits).filter(x => t.start.commits && t.start.commits.some(s => s.id === x.id)).map(x => x.seq)) && (c.re ? new RegExp(c.re).test(cm.msg) : cm.msg.trim().length >= 10 && !/^(fix|update|changes?|dəyişiklik|düzəliş|asdf|wip|final\d*)$/i.test(cm.msg.trim())); break; }
      case 'merge': { const cm = r.commits[gitHeadId(r)]; ok = !!cm && cm.parents.length === 2; break; }
      case 'pushed': ok = !!r.remote && !!r.branches[c.branch] && r.remote.branches[c.branch] === r.branches[c.branch] && (!c.re || new RegExp(c.re).test(r.commits[r.branches[c.branch]].msg)); break;
      case 'upstream': ok = !!r.upstream[c.branch]; break;
      case 'contains': ok = !!gitRef(r, c.ref) && [...gitAnc(r, gitRef(r, c.ref))].some(x => new RegExp(c.re).test(r.commits[x].msg)); break;
      case 'clean': { const st = gitSt(r); ok = r.init && !r.merging && !st.staged.length && !st.unstaged.length && !st.untracked.length; break; }
    }
    return { l: c.l, ok: ok && (!c.moved || moved) };
  });
}
// ---- the view
function gitLoad(id) { Object.assign(GIT, { task: id, r: gitNew(gitTaskById[id]), log: [], hi: -1, edit: null }); }
const GIT_PS = () => `PS ${GITD.path}${GIT.r && GIT.r.init ? ` [${GIT.r.head}]` : ''}>`;
function gitLogHTML() {
  return GIT.log.map(([k, s, ps]) => k === 'cmd' ? `<div class="git-l cmd"><span class="git-ps">${esc(ps)}</span> ${esc(s)}</div>`
    : k === 'h' ? `<div class="git-l h">${icon('bulb')}<span>${esc(s)}</span></div>` : `<div class="git-l ${k}">${esc(s) || ' '}</div>`).join('');
}
function gitCaseHTML() {
  const t = gitTaskById[GIT.task], i = GITD.tasks.indexOf(t), C = gitChecks(t), done = C.every(x => x.ok);
  if (done && !gitDone()[t.id]) { gitDone()[t.id] = 1; Store.changed('progress'); }
  return `<div class="card sm-case"><div class="sm-id">G-${i + 1} · ${esc(t.title)}</div><p class="sm-p">${esc(t.goal)}</p>
    <ul class="sm-rows git-checks">${C.map(x => `<li>${smMark(x.ok)}<div>${esc(x.l)}</div></li>`).join('')}</ul>
    ${done ? `<div class="sm-good">${icon('check')}Tapşırıq yerinə yetirildi.</div>` : ''}
    <details class="cmp-why"><summary>${icon('bulb')}İpucu</summary><ul class="pw-goals git-hints">${t.hints.map(x => `<li>${esc(x)}</li>`).join('')}</ul></details>
    <div class="row" style="margin-top:10px"><button class="btn sm ghost" data-act="git-reset">${icon('refresh')}Yenidən başla</button></div></div>`;
}
function gitFilesHTML() {
  const r = GIT.r, H = gitTree(r), st = gitSt(r), code = {};
  if (r.init) gitShort(r).forEach(x => { const p = x.slice(3); code[p] = x.slice(0, 2); });
  const paths = [...new Set(Object.keys(r.work).concat(Object.keys(r.index), Object.keys(H)))].sort();
  const row = p => {
    const c = code[p] || (code[gitCollapse(r, [p])[0]] === '??' && st.untracked.includes(p) ? '??' : r.init && r.work[p] !== undefined && !(p in r.index) && gitIgnored(r, p) ? '!!' : '  ');
    const cls = c === '??' ? 'u' : c === '!!' ? 'i' : c === 'UU' ? 'c' : c.trim() ? 'm' : '';
    return `<li><button class="git-f ${cls}" data-act="git-open" data-f="${esc(p)}"${r.work[p] === undefined ? ' disabled' : ''}><code>${esc(c)}</code><span>${esc(p)}</span></button></li>`;
  };
  return `<div class="tr-h">Fayllar · <span lang="en">git status -s</span></div><ul class="git-files">${paths.map(row).join('')}</ul>
    <p class="muted git-legend"><code>??</code> untracked · <code>A&nbsp;</code> staging-də yeni · <code>&nbsp;M</code> dəyişib · <code>M&nbsp;</code> staging-də · <code>UU</code> konflikt · <code>!!</code> .gitignore · faylı açmaq üçün ona bas</p>`;
}
function gitGraphHTML() {
  const r = GIT.r, vis = gitKnown(r), list = [...vis].map(x => r.commits[x]).sort((a, b) => b.seq - a.seq);
  if (!list.length) return `<div class="tr-h"><span lang="en">Commit</span>-lər</div><p class="tr-empty">${r.init ? 'Hələ commit yoxdur.' : 'Repo yoxdur: git init.'}</p>`;
  const order = []; ['main', 'master'].concat(list.slice().reverse().map(c => c.br)).forEach(b => { if (!order.includes(b) && list.some(c => c.br === b)) order.push(b); });
  const lane = c => order.indexOf(c.br), RH = 34, W = 12 + order.length * 16, Y = i => 17 + i * RH, X = c => 10 + lane(c) * 16, idx = Object.fromEntries(list.map((c, i) => [c.id, i]));
  const edges = list.flatMap(c => c.parents.filter(p => p in idx).map(p => { const a = list[idx[p]], x1 = X(c), y1 = Y(idx[c.id]), x2 = X(a), y2 = Y(idx[p]);
    return `<path class="git-e l${lane(x1 === x2 ? c : (c.parents[0] === p ? c : a)) % 4}" d="M${x1} ${y1} C ${x1} ${y1 + RH * .6}, ${x2} ${y2 - RH * .6}, ${x2} ${y2}"/>`; })).join('');
  const dots = list.map((c, i) => `<circle class="git-c l${lane(c) % 4}${c.id === gitHeadId(r) ? ' head' : ''}" cx="${X(c)}" cy="${Y(i)}" r="${c.parents.length > 1 ? 6 : 5}"/>`).join('');
  const rows = list.map(c => `<div class="git-row" style="height:${RH}px"><code>${c.id}</code>${gitDeco(r, c.id).map(d => `<span class="git-ref${d.startsWith('HEAD') ? ' head' : d.startsWith('origin/') ? ' rem' : ''}">${esc(d)}</span>`).join('')}<span class="git-msg">${esc(c.msg.split('\n')[0])}</span></div>`).join('');
  return `<div class="tr-h"><span lang="en">Commit</span>-lər · <span lang="en">git log --graph</span></div><div class="git-graph" style="--gw:${W}px"><svg width="${W}" height="${list.length * RH}" aria-hidden="true">${edges}${dots}</svg><div>${rows}</div></div>`;
}
function gitRemoteHTML() {
  const r = GIT.r; if (!r.remote) return '';
  const tips = Object.entries(r.remote.branches);
  const rows = tips.map(([b, id]) => { const loc = r.branches[b], st = !loc ? '' : loc === id ? 'lokal ilə eynidir' : gitIsAnc(r, id, loc) ? 'lokal irəlidədir: push lazımdır' : gitIsAnc(r, loc, id) ? 'GitHub-da yeni commit var: pull lazımdır' : 'tarixçələr ayrılıb: pull, sonra push';
    return `<li><span class="git-ref rem">${esc(b)}</span><code>${id}</code><span class="git-msg">${esc(r.commits[id].msg.split('\n')[0])}</span>${st ? `<div class="git-sync">${esc(st)}</div>` : ''}</li>`; }).join('');
  return `<div class="tr-h" lang="en">GitHub · origin</div><div class="git-url">${esc(GITD.url)}</div>
    ${r.origin ? '' : '<p class="muted git-note">Lokal repo hələ bu remote-a bağlı deyil: git remote add origin &lt;URL&gt;</p>'}
    ${rows ? `<ul class="git-rem">${rows}</ul>` : '<p class="tr-empty">Repo boşdur.</p>'}`;
}
function gitEdHTML() {
  const p = GIT.edit; if (!p || !GIT.r || GIT.r.work[p] === undefined) return '';
  return `<div class="card git-ed"><div class="git-ed-h"><b>${esc(p)}</b><span class="muted">redaktor (VS Code kimi)</span></div>
    <textarea class="field git-ta" id="git-ta" spellcheck="false" autocapitalize="off" autocomplete="off" wrap="off" aria-label="${esc(p)}">${esc(GIT.r.work[p])}</textarea>
    <div class="row"><button class="btn primary sm" data-act="git-save">${icon('save')}Saxla</button><button class="btn ghost sm" data-act="git-close">Bağla</button></div></div>`;
}
function gitPanesHTML() { return `<div class="tr-box">${gitFilesHTML()}</div><div class="tr-box">${gitGraphHTML()}</div>${GIT.r.remote ? `<div class="tr-box">${gitRemoteHTML()}</div>` : ''}`; }
function gitRedraw(term) {
  const set = (id, html) => { const el = $('#' + id); if (el) el.innerHTML = html; };
  set('git-case', gitCaseHTML()); set('git-ed', gitEdHTML()); set('git-panes', gitPanesHTML());
  const ps = $('#git-ps'); if (ps) ps.textContent = GIT_PS();
  if (term) { const out = $('#git-out'); if (out) { out.innerHTML = gitLogHTML(); out.scrollTop = out.scrollHeight; } }
  $$('#view .sm-pick .chip').forEach(b => { if (gitDone()[b.dataset.id] && b.dataset.id !== GIT.task) b.classList.add('pass'); });
}
function gitExec(line) {
  GIT.log.push(['cmd', line, GIT_PS()]);
  if (line.trim()) { GIT.hist.push(line); GIT.hi = -1; }
  const out = gitRun(line); GIT.log.push(...out);
  if (GIT.log.length > 400) GIT.log = GIT.log.slice(-400);
  gitRedraw(true);
  if (GIT.edit) { const ta = $('#git-ta'); if (ta) ta.focus(); }
}
const GIT_QUICK = ['git status', 'git log --oneline', 'git diff', 'git branch'];
function vGit(v) {
  if (!GIT.r) gitLoad(GIT.task);
  const t = gitTaskById[GIT.task];
  setHeader({ back: true, kicker: 'Fəsil 20 · məşq', name: `Git: ${t.title}` });
  v.innerHTML = `<p class="muted sm-intro">${esc(GITD.intro)}</p>
    <div class="sm-pick">${GITD.tasks.map((x, i) => `<button class="chip${x.id === GIT.task ? ' acc' : gitDone()[x.id] ? ' pass' : ''}" data-act="git-task" data-id="${x.id}">${gitDone()[x.id] ? icon('check') : ''}G-${i + 1}</button>`).join('')}</div>
    <div id="git-case">${gitCaseHTML()}</div>
    <div class="git-term"><div class="git-out" id="git-out" aria-live="polite">${gitLogHTML()}</div>
      <label class="git-in-row"><span class="git-ps" id="git-ps">${esc(GIT_PS())}</span><input id="git-in" class="git-in" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Terminal əmri" placeholder="git status"></label></div>
    <div class="git-quick">${GIT_QUICK.map(c => `<button class="btn sm ghost" data-act="git-q" data-c="${esc(c)}"><code>${esc(c)}</code></button>`).join('')}</div>
    <div id="git-ed">${gitEdHTML()}</div><div class="git-panes" id="git-panes">${gitPanesHTML()}</div>`;
  const out = $('#git-out'); if (out) out.scrollTop = out.scrollHeight;
}
const gitLinkHTML = s => s.git ? `<div class="sm-link"><div class="srt-k">${icon('steps')}Git məşqi</div><p class="srt-hint">Terminalda Git əmrlərini yaz və nəticəni gör: fayllar, staging, commit qrafiki və GitHub. Kompüterində heç nə dəyişmir.</p>
  <div class="sm-links">${GITD.tasks.map((t, i) => `<button class="btn sm" data-act="git-open-task" data-id="${t.id}"><b>${gitDone()[t.id] ? '✓' : 'G-' + (i + 1)}</b> ${esc(t.title)}</button>`).join('')}</div></div>` : '';
/* ---------- glossary term popover ---------- */
// interview.json: how to say the term in a job interview, one or two sentences
const sayHTML = g => g.say ? `<div class="say"><div class="say-k">${icon('chat')}Müsahibədə belə de</div><p>${esc(g.say)}</p></div>` : '';
function openTerm(gid) {
  const g = glById[gid]; if (!g) return;
  openSheet(sheetHead('Termin', g.en) + `<div class="sheet-body"><div class="term-az">${esc(g.az)}</div><p class="term-def">${esc(g.def)}</p>${sayHTML(g)}
    <div class="row">${g.ch.map(n => `<button class="chip" data-act="open-ch" data-ch="c${n}">Fəsil ${n}</button>`).join('')}</div>
    <div class="row" style="margin-top:14px"><button class="btn sm primary ai-only" data-act="ai-term" data-g="${g.id}">${icon('spark')}Claude ilə izah</button><button class="btn sm" data-act="search-gl" data-q="${esc(g.en)}">${icon('abc')}Lüğətdə aç</button></div></div>`, 'compact');
}
function onScroll() {
  if (S.view !== 'reader') return;
  const bar = $('#topbar .readbar i'); if (!bar) return;
  const h = document.documentElement.scrollHeight - window.innerHeight;
  bar.style.width = (h > 0 ? clamp(window.scrollY / h, 0, 1) * 100 : 0) + '%';
}

/* ---------- practice ---------- */
function vPractice(v) {
  setHeader({ kicker: 'Məşq', name: 'Testlər, kartlar, lüğət', right: [{ act: 'search', icon: 'search', label: 'Axtarış' }, { act: 'settings', icon: 'sliders', label: 'Ayarlar' }] });
  const o = overall();
  const cells = MAIN.map(c => {
    const q = P().quiz[c.num];
    const n = QUIZ[c.num] ? QUIZ[c.num].length : 0;
    const good = q && q.best / q.n >= .7;
    return `<button class="qcell${good ? ' p' : ''}" data-act="quiz" data-ch="${c.num}" title="${esc(chLabel(c))}"><span class="id">Fəsil ${pad2(c.num)}</span><span class="sc">${q ? q.best + '/' + q.n : '—'}</span><span class="muted" style="font-size:12px">${n} sual</span></button>`;
  }).join('');
  v.innerHTML = `
  <section><div class="block-h"><h2>Fleş kartlar</h2><span class="muted" style="font-size:13px">${GLOSS.length} termin</span></div>
    <div class="card">
      <div class="row" style="justify-content:space-between;align-items:flex-start">
        <div><div style="font-weight:600;font-size:17px">${o.due ? o.due + ' kart təkrar gözləyir' : (o.newCards ? 'Yeni terminlərlə başla' : 'Bu günlük hamısı təkrarlanıb')}</div>
        <div class="muted" style="font-size:13.5px;margin-top:2px">Bilmədiyin kart tez-tez, bildiyin isə getdikcə seyrək çıxır.</div></div>
      </div>
      ${boxesHTML()}
      <div class="row" style="margin-top:14px"><button class="btn primary" data-act="cards">${icon('play')}Başla</button><button class="btn ghost" data-act="glossary">${icon('abc')}Lüğət</button></div>
    </div></section>
  <section class="block"><div class="block-h"><h2>ISTQB xəritəsi</h2><span class="muted" style="font-size:13px">CTFL v4.0</span></div>
    <button class="quizcta alt" data-act="ctfl-open">${icon('layers')}<div style="flex:1;min-width:0;text-align:left"><b>Sillabus və kitab</b><span>${CTFL.length} fəsil, ${CTFL.reduce((a, c) => a + c.topics.length, 0)} mövzu — hər biri onu öyrədən bölmələrə bağlıdır</span></div>${icon('arrow')}</button></section>
  <section class="block"><div class="block-h"><h2>Sınaq imtahanı</h2><span class="muted" style="font-size:13px">${(P().exams || [])[0] ? `son: ${P().exams[0].ok}/${P().exams[0].n}` : 'ISTQB formatı'}</span></div>
    <button class="quizcta" data-act="exam-open">${icon('target')}<div style="flex:1;min-width:0;text-align:left"><b>${examRun() && !examRun().done && examLeft(examRun()) > 0 ? 'Yarımçıq imtahana davam et' : `${EXAM_N} sual · ${EXAM_MIN} dəqiqə`}</b><span>ISTQB CTFL formatı: keçid ${Math.round(EXAM_PASS * 100)}%, cavablar və izahlar sonda</span></div>${icon('arrow')}</button></section>
  <section class="block"><div class="block-h"><h2>Müsahibə məşqi</h2><span class="muted" style="font-size:13px">${IVD.questions.length} sual, ${Object.keys(RPS).length} ssenari</span></div>
    <div class="stack"><button class="quizcta" data-act="iv-open">${icon('chat')}<div style="flex:1;min-width:0;text-align:left"><b>${ivDoc().run ? 'Yarımçıq müsahibəyə davam et' : 'Müsahibə simulyatoru'}</b><span>Vaxtla suallar, nümunə cavablar, öz cavabını meyarlarla yoxlama</span></div>${icon('arrow')}</button>
    <button class="quizcta alt" data-act="rs-open">${icon('users')}<div style="flex:1;min-width:0;text-align:left"><b>Rol oyunları</b><span>Product Owner, proqramçı və komanda rəhbəri ilə söhbət: seçimlər və nəticə</span></div>${icon('arrow')}</button></div></section>
  <section class="block"><div class="block-h"><h2>İş üçün ingiliscə</h2><span class="muted" style="font-size:13px">${Object.keys(engDoc().done).filter(k => engById[k]).length}/${ENG.drills.length} məşq</span></div>
    <button class="quizcta alt" data-act="en-open">${icon('pencil')}<div style="flex:1;min-width:0;text-align:left"><b>Bug report, stand-up, çat</b><span>Cümlə qurmaq, seçmək, yazmaq; hazır ifadələr və tipik səhvlərin yoxlanması</span></div>${icon('arrow')}</button></section>
  <section class="block"><div class="block-h"><h2>Fəsil testləri</h2><span class="muted" style="font-size:13px">${o.quizDone}/21 · orta ${o.avg}%</span></div>
    <div class="qgrid">${cells}</div></section>
  <section class="block"><div class="block-h"><h2>Məşq mağazası</h2><span class="muted" style="font-size:13px">${Object.keys(SM.passed).length}/${STORE.scenarios.length} test case</span></div>
    <div class="card"><div class="muted" style="font-size:13.5px">saucedemo.com-a bənzəyən kiçik mağaza modeli. Test case-in addımlarını icra et, faktiki nəticəni yaz — kitab onu ekranda olanla tutuşdurur. problem_user-də gizli bug-lar var: tapdığın hər biri üçün tam bug report yaz.</div>
      <div class="row" style="margin-top:12px"><button class="btn primary" data-act="sm-open" data-sc="tc01">${icon('play')}Test case-lərlə başla</button><button class="btn" data-act="sm-open" data-sc="">${icon('search')}Kəşfiyyat sessiyası</button></div></div></section>
  <section class="block"><div class="block-h"><h2>Bug ovu</h2><span class="muted" style="font-size:13px">${bhTotal()}/${BH_N} bug</span></div>
    <div class="card"><div class="muted" style="font-size:13.5px">Mini Store-un dörd yeni build-i, hər birində gizli bug-lar. Test case yoxdur: charter, timebox və tələblərlə kəşfiyyat sessiyası. Bug-ı ekranda sübutu ilə qeyd et, başlığını yaz, severity seç. Növbəti səviyyə əvvəlkində ${BHD.need} bug tapanda açılır.</div>
      <div class="sm-pick bh-mini">${bhPickHTML(0)}</div>
      <div class="row"><button class="btn primary" data-act="bh-open">${icon('target')}${bhTotal() ? 'Ova davam et' : 'Ova başla'}</button></div></div></section>
  <section class="block"><div class="block-h"><h2>Reliz testi</h2><span class="muted" style="font-size:13px">${relDone().filter(Boolean).length}/4 mərhələ</span></div>
    <div class="card"><div class="muted" style="font-size:13.5px">Mini Store ${REL_D.ver} gəldi: proqramçılar üç defekti düzəltdiklərini yazıblar. Smoke testlə build-i yoxla, düzəlişləri retest et, regression üçün test case seç və komandaya fakt əsasında reliz tövsiyəsi ver.</div>
      <div class="row" style="margin-top:12px"><button class="btn primary" data-act="rel-open">${icon('layers')}Reliz panelini aç</button></div></div></section>
  <section class="block"><div class="block-h"><h2>DevTools məşqi</h2><span class="muted" style="font-size:13px">${Object.keys(DVS.done).length}/${DVD.tasks.length} tapşırıq</span></div>
    <div class="card"><div class="muted" style="font-size:13.5px">Mağazanın Network və Console panelləri, Chrome-dakı kimi: sorğular, status kodları, Payload, Response, Preserve log, Copy as cURL. İstifadəçi şikayətini təkrarla, sübut tap və defektin frontend-də, yoxsa backend-də olduğunu müəyyən et.</div>
      <div class="row" style="margin-top:12px"><button class="btn primary" data-act="dv-open">${icon('search')}DevTools-u aç</button></div></div></section>
  <section class="block"><div class="block-h"><h2>SQL məşqi</h2><span class="muted" style="font-size:13px">${SQLC.tasks.filter(t => SQX.done[t.id]).length}/${SQLC.tasks.length} tapşırıq</span></div>
    <div class="card"><div class="muted" style="font-size:13.5px">SQLite brauzerdə işləyir — heç nə yükləmək lazım deyil. 16-cı fəslin customers və orders bazası: sorğu yaz, nəticəni cədvəl kimi gör, tapşırıqları avtomatik yoxlat.</div>
      <div class="row" style="margin-top:12px"><button class="btn primary" data-act="sql-open">${icon('play')}SQL konsolunu aç</button></div></div></section>
  <section class="block"><div class="block-h"><h2>Məşq API-si</h2><span class="muted" style="font-size:13px">${API.tasks.filter(t => LAB.done[t.id]).length}/${API.tasks.length} tapşırıq</span></div>
    <div class="card"><div class="muted" style="font-size:13.5px">Mini Store-un REST API-si və Postman-a bənzər panel: metod, URL, başlıqlar, JSON gövdə, avtomatik yoxlamalar və environment. Sənədlə cavabı tutuşdur — API-də gizli baqlar var.</div>
      <div class="row" style="margin-top:12px"><button class="btn primary" data-act="lab-open">${icon('send')}Sorğu göndər</button></div></div></section>
  <section class="block"><div class="block-h"><h2>Kod izləyicisi</h2><span class="muted" style="font-size:13px">${TR_LIST.length} proqram</span></div>
    <div class="card"><div class="muted" style="font-size:13.5px">JavaScript kodunu sətir-sətir icra et və dəyişənlərin dəyərini gör. Playwright testində lokator, hərəkət və yoxlamanı ayırd et.</div>
      <div class="sm-links" style="margin-top:12px">${TR_LIST.map(({ sid, p }) => `<button class="btn sm" data-act="goto-sec" data-sec="${sid}"><b>${esc(secById[sid].num || 'Fəsil ' + chById[secCh[sid]].num)}</b> ${esc(p.title)}</button>`).join('')}</div></div></section>
  <section class="block"><div class="block-h"><h2><span lang="en">Playwright</span> məşqi</h2><span class="muted" style="font-size:13px">${Object.keys(pwDoc().loc).length}/${PWD.locators.length} lokator · ${Object.keys(pwDoc().done).length}/${PWD.tasks.length} test</span></div>
    <div class="card"><div class="muted" style="font-size:13.5px">Lokatoru mağazada sına: neçə element tapdı, strict mode nə deyir. Sonra testi özün yaz və işə sal — xəta mesajları, trace və saucedemo-dakı data-test atributları real Playwright-dakı kimidir.</div>
      <div class="row" style="margin-top:12px"><button class="btn primary" data-act="pw-open" data-tab="loc">${icon('target')}Lokator məşqi</button><button class="btn" data-act="pw-open" data-tab="test">${icon('play')}Test yaz</button></div></div></section>
  <section class="block"><div class="block-h"><h2>Git məşqi</h2><span class="muted" style="font-size:13px">${GITD.tasks.filter(t => gitDone()[t.id]).length}/${GITD.tasks.length} tapşırıq</span></div>
    <div class="card"><div class="muted" style="font-size:13.5px">Terminal və repo brauzerdədir: git init, add, commit, budaqlar, merge və konflikt, push və pull, revert. Git-in öz mesajlarını oxu, nəticəni fayllarda, commit qrafikində və GitHub-da gör.</div>
      <div class="row" style="margin-top:12px"><button class="btn primary" data-act="git-open-task" data-id="${GIT.task}">${icon('steps')}Terminalı aç</button></div></div></section>
  <section class="block"><div class="block-h"><h2>Xülasə vərəqləri</h2><span class="muted" style="font-size:13px">fəsil başına 1 səhifə</span></div>
    <div class="card"><div class="muted" style="font-size:13.5px">Əsas fikirlər, sxem, tipik səhvlər, “Özünü yoxla” sualları və terminlər bir A4 səhifəsində. Təkrar və müsahibəyə hazırlıq üçün çap et və ya PDF kimi saxla.</div>
      <div class="row" style="margin-top:12px"><button class="btn primary" data-act="sum" data-ch="all">${icon('print')}Bütün vərəqlər (${MAIN.length})</button></div>
      <div class="qgrid sum-grid">${MAIN.map(c => `<button class="qcell" data-act="sum" data-ch="${c.id}" title="${esc(chLabel(c))}"><span class="id">Fəsil ${pad2(c.num)}</span><span class="t">${esc(c.title)}</span></button>`).join('')}</div></div></section>
  <section class="block"><div class="block-h"><h2>Hazır checklist-lər</h2></div>
    <button class="chrow card" style="border-radius:14px" data-act="open-ch" data-ch="gb"><span class="id">B</span><span class="tt"><b>Şablonlar və checklist-lər</b><span class="muted" style="font-size:13px">Login, qeydiyyat, axtarış, fayl, ödəniş, mobil, API</span></span><span class="side">${icon('arrow')}</span></button></section>`;
}
function boxesHTML() {
  const cs = Store.doc('cards').c;
  const cnt = [0, 0, 0, 0, 0, 0];
  GLOSS.forEach(g => { const e = cs[g.id]; cnt[e ? clamp(e[0], 1, 5) : 0]++; });
  const names = ['yeni', '1', '2', '3', '4', '5'];
  return `<div class="boxes" aria-label="Kart qutuları">${cnt.map((n, i) => `<div><b>${n}</b><span>${i === 0 ? 'yeni' : 'qutu ' + names[i]}</span></div>`).join('')}</div>`;
}

/* ---------- quiz ---------- */
function startQuiz(num, onlyWrong) {
  let qs = QUIZ[num] || [];
  if (onlyWrong) { const w = (P().quiz[num] || {}).wrong || []; qs = qs.filter(q => w.includes(q.id)); if (!qs.length) qs = QUIZ[num]; }
  S.quiz = { num, onlyWrong: !!onlyWrong, items: qs.map(q => ({ q, perm: shuffle([0, 1, 2, 3]), pick: null })), i: 0, done: false };
}
function vQuiz(v) {
  const Z = S.quiz;
  if (!Z) { goTab('practice'); return; }
  const c = MAIN.find(x => x.num === Z.num);
  setHeader({ back: true, kicker: `Fəsil ${pad2(Z.num)} · test`, name: c.title });
  if (Z.done) { v.innerHTML = quizResultHTML(Z, c); return; }
  const it = Z.items[Z.i], q = it.q;
  const dots = Z.items.map((x, k) => `<i class="${k === Z.i ? 'cur' : x.pick == null ? '' : (x.pick === x.q.a ? 'ok' : 'no')}"></i>`).join('');
  const L = 'ABCD';
  const opts = it.perm.map((oi, k) => {
    let cls = '';
    if (it.pick != null) { if (oi === q.a) cls = ' right'; else if (oi === it.pick) cls = ' wrong'; }
    return `<button class="opt${cls}" data-act="qz-pick" data-o="${oi}"${it.pick != null ? ' disabled' : ''}><span class="l">${L[k]}</span><span>${esc(q.o[oi])}</span></button>`;
  }).join('');
  let ex = '';
  if (it.pick != null) {
    const ok = it.pick === q.a; const s = secById[q.sec];
    ex = `<div class="qz-ex"><div class="verdict ${ok ? 'ok' : 'no'}">${icon(ok ? 'check' : 'x')}${ok ? 'Düzdür' : 'Səhvdir'}</div><p>${esc(q.e)}</p>
      <div class="qz-act">${s ? `<button class="btn sm ghost" data-act="goto-sec" data-sec="${s.id}">${icon('book')}${esc(s.num || 'Bölmə')}-ə bax</button>` : ''}
      <button class="btn sm ghost ai-only" data-act="qz-ask">${icon('spark')}Claude izah etsin</button></div></div>
      <div class="qz-act" style="justify-content:flex-end"><button class="btn primary" data-act="qz-next">${Z.i + 1 < Z.items.length ? 'Növbəti sual' : 'Nəticəyə bax'}${icon('arrow')}</button></div>`;
  }
  v.innerHTML = `<div class="qz-top"><div class="qz-dots">${dots}</div><span class="kicker">${Z.i + 1}/${Z.items.length}</span></div>
    <div class="qz-q">${esc(q.q)}</div><div class="opts">${opts}</div>${ex}`;
}
function quizResultHTML(Z, c) {
  const n = Z.items.length, ok = Z.items.filter(x => x.pick === x.q.a).length;
  const wrong = Z.items.filter(x => x.pick !== x.q.a);
  const rec = P().quiz[Z.num];
  const list = wrong.map(x => { const s = secById[x.q.sec]; return `<div class="res-item"><span class="chip fail">${icon('x')}</span><div><div>${esc(x.q.q)}</div>${s ? `<button data-act="goto-sec" data-sec="${s.id}">${esc(secLabel(s))} →</button>` : ''}</div></div>`; }).join('');
  return `<div class="result card"><div class="kicker">Test run nəticəsi</div>
    <div class="big">${ok}<span class="muted" style="font-size:28px">/${n}</span></div>
    <div class="row" style="justify-content:center;margin-top:6px"><span class="chip pass">${icon('check')}${ok} keçdi</span><span class="chip ${wrong.length ? 'fail' : ''}">${wrong.length} düşdü</span>${rec ? `<span class="chip">ən yaxşı ${rec.best}/${rec.n}</span>` : ''}</div>
    <p class="muted" style="margin:12px 0 0">${ok === n ? 'Əla! Bütün suallar düzgündür.' : ok / n >= .7 ? 'Yaxşı nəticədir. Səhv olan mövzulara bir də bax.' : 'Bu fəsli bir də oxumağa dəyər — səhv olan bölmələrdən başla.'}</p></div>
    ${wrong.length ? `<button class="quizcta ai-only" style="margin-top:14px" data-act="qz-explain">${icon('spark')}<div style="flex:1;min-width:0;text-align:left"><b>Səhvlərimi izah et</b><span>Claude səhvlərini səbəblərə görə qruplaşdırır, izah edir və 2 yeni sualla yoxlayır</span></div>${icon('arrow')}</button>` : ''}
    ${wrong.length ? `<div class="block"><div class="block-h"><h2>Təkrar oxu</h2></div><div class="res-list">${list}</div></div>` : ''}
    <div class="qz-act" style="margin-top:18px">${wrong.length ? `<button class="btn primary" data-act="qz-wrong" data-ch="${Z.num}">${icon('refresh')}Yalnız səhvləri təkrarla</button>` : ''}
    <button class="btn" data-act="quiz" data-ch="${Z.num}">${icon('refresh')}Yenidən başla</button>
    <button class="btn ghost" data-act="open-ch" data-ch="c${Z.num}">${icon('book')}Fəslə qayıt</button></div>`;
}
function finishQuiz() {
  const Z = S.quiz; Z.done = true;
  const n = QUIZ[Z.num].length;
  const ok = Z.items.filter(x => x.pick === x.q.a).length;
  const p = P(); const prev = p.quiz[Z.num];
  let wrong = Z.items.filter(x => x.pick !== x.q.a).map(x => x.q.id);
  if (Z.onlyWrong && prev) {
    const fixed = Z.items.filter(x => x.pick === x.q.a).map(x => x.q.id);
    wrong = (prev.wrong || []).filter(id => !fixed.includes(id)).concat(wrong.filter(id => !(prev.wrong || []).includes(id)));
    p.quiz[Z.num] = Object.assign({}, prev, { wrong, at: Date.now(), best: Math.max(prev.best, n - wrong.length), last: n - wrong.length, n });
  } else {
    p.quiz[Z.num] = { best: Math.max(prev ? prev.best : 0, ok), last: ok, n, at: Date.now(), wrong };
  }
  Store.changed('progress');
}

/* ---------- ISTQB CTFL v4.0 map (ctfl.json): the syllabus chapters and topics, each linked to the book sections that teach
   it; a section marked as learned shows green ---------- */
const CTFL = BOOK.ctfl;
function vCtfl(v) {
  setHeader({ back: true, kicker: 'ISTQB xəritəsi', name: 'CTFL v4.0 sillabusu və kitab' });
  const L = P().learned, uniq = a => [...new Set(a)];
  const all = uniq(CTFL.flatMap(c => c.topics.flatMap(t => t.s))), done = all.filter(id => L[id]).length, per = pct(done, all.length);
  const chip = id => { const s = secById[id]; return `<button class="chip${L[id] ? ' pass' : ''}" data-act="goto-sec" data-sec="${id}" title="${esc(s.title)}">${L[id] ? icon('check') : ''}${esc(s.num || s.title)}</button>`; };
  v.innerHTML = `<div class="card"><div class="kicker">ISTQB Certified Tester Foundation Level</div>
      <h1 class="h1" style="font-size:24px">Sillabusun hər mövzusu kitabda haradadır</h1>
      <p class="muted" style="margin:8px 0 0;font-size:14px">CTFL v4.0 sillabusu 6 fəsildən ibarətdir. Hər mövzunun altında onu öyrədən bölmələr var — öyrəndiyin bölmələr yaşıl görünür. Dəqiqələr sillabusun tədris vaxtıdır: imtahanda fəslin çəkisi təxminən buna uyğundur.</p>
      <div class="herofig" style="margin-top:12px"><span class="v">${per}%</span><span class="u">${done} / ${all.length} bölmə öyrənilib</span></div>
      <div class="meter${per === 100 ? ' pass' : ''}" style="margin-top:10px;height:8px"><i style="width:${per}%"></i></div>
      <div class="row" style="margin-top:12px"><button class="btn sm" data-act="exam-open">${icon('target')}Sınaq imtahanı</button></div></div>
    ${CTFL.map(c => {
      const ids = uniq(c.topics.flatMap(t => t.s)), d = ids.filter(id => L[id]).length;
      return `<section class="block"><div class="block-h"><h2>${c.n} · ${esc(c.t)}</h2><span class="muted" style="font-size:12.5px">${c.min} dəq · ${d}/${ids.length}</span></div>
        <div class="card ctfl"><div class="ctfl-en" lang="en">${esc(c.en)}</div>${c.topics.map(t => `<div class="ctfl-t"><div><span class="mono">${esc(t.c)}</span> ${esc(t.t)}</div><div class="ctfl-s">${t.s.map(chip).join('')}</div></div>`).join('')}</div></section>`;
    }).join('')}
    <p class="muted" style="font-size:13px;margin-top:18px">Mənbə: ISTQB CTFL Syllabus v4.0. Rəsmi imtahan: 40 sual, 60 dəqiqə, keçid həddi 26 düzgün cavab.</p>`;
}
/* ---------- mock exam: the ISTQB CTFL format — 40 questions, 60 minutes, pass at 65 %, answers shown only at the end.
   Questions come from the chapter quizzes, spread over the chapters by pool size and kept in the book's order. A running
   exam is saved in progress.examRun, so a reload continues it with the clock still running ---------- */
const EXAM_N = 40, EXAM_MIN = 60, EXAM_PASS = 0.65;
const EXAM_MODES = { istqb: { label: 'ISTQB formatı', sub: 'I–IV hissə · Fəsil 1–12', ch: MAIN.filter(c => c.num <= 12).map(c => c.num) },
  all: { label: 'Bütün kitab', sub: 'Fəsil 1–21', ch: MAIN.map(c => c.num) } };
const qById = {};
Object.keys(QUIZ).forEach(n => QUIZ[n].forEach(q => { qById[q.id] = { q, ch: +n }; }));
const mmss = ms => { const s = Math.max(0, Math.round(ms / 1000)); return pad2(Math.floor(s / 60)) + ':' + pad2(s % 60); };
const examRun = () => { const r = P().examRun; return r && r.ids && r.ids.every(id => qById[id]) ? r : null; };
const examLeft = r => r.start + r.dur - Date.now();
function examNew(mode) {
  const chs = EXAM_MODES[mode].ch.filter(n => (QUIZ[n] || []).length), total = chs.reduce((a, n) => a + QUIZ[n].length, 0);
  // each chapter's share of the 40 follows its pool size (at least one), largest remainders round up
  const q = chs.map(n => { const x = EXAM_N * QUIZ[n].length / total; return { n, x, k: Math.max(1, Math.floor(x)) }; });
  let left = EXAM_N - q.reduce((a, r) => a + r.k, 0);
  q.slice().sort((a, b) => (b.x % 1) - (a.x % 1)).forEach(r => { if (left > 0 && r.k < QUIZ[r.n].length) { r.k++; left--; } });
  while (left < 0) { const r = q.filter(x => x.k > 1).sort((a, b) => b.k - a.k)[0]; r.k--; left++; }
  const ids = [];
  q.forEach(r => shuffle(QUIZ[r.n]).slice(0, r.k).forEach(x => ids.push(x.id)));
  return { mode, ids, perm: ids.map(() => shuffle([0, 1, 2, 3])), picks: ids.map(() => null), flags: ids.map(() => 0), i: 0, start: Date.now(), dur: EXAM_MIN * 60000, done: false };
}
function examScore(r) {
  const by = {};
  let ok = 0;
  r.ids.forEach((id, k) => { const { q, ch } = qById[id], hit = r.picks[k] === q.a; if (hit) ok++; const b = by[ch] || (by[ch] = [0, 0]); b[1]++; if (hit) b[0]++; });
  return { ok, n: r.ids.length, by, pass: ok >= Math.ceil(r.ids.length * EXAM_PASS) };
}
function examFinish(timeout) {
  const p = P(), r = p.examRun;
  if (!r || r.done) return;
  r.done = true; r.end = Math.min(Date.now(), r.start + r.dur);
  const s = examScore(r);
  p.exams = [{ at: r.end, mode: r.mode, ok: s.ok, n: s.n, ms: r.end - r.start }].concat(p.exams || []).slice(0, 10);
  Store.changed('progress');
  if (timeout) toast('Vaxt bitdi — imtahan avtomatik bitdi.');
}
function examTick() {
  if (S.view !== 'exam') return;
  const r = examRun(); if (!r || r.done) return;
  const left = examLeft(r);
  if (left <= 0) { examFinish(true); rerender(); return; }
  const el = $('#exam-timer'); if (el) { el.textContent = mmss(left); el.parentNode.classList.toggle('warn', left < 5 * 60000); }
}
setInterval(examTick, 1000);
function examStartHTML() {
  const r = examRun(), m = S.examMode || 'istqb', hist = P().exams || [];
  const goingOn = r && !r.done && examLeft(r) > 0;
  return `<div class="card exam-rules"><div class="kicker">ISTQB CTFL formatında</div><h1 class="h1" style="font-size:24px">Sınaq imtahanı</h1>
      <ul class="exam-list"><li><b>${EXAM_N}</b> sual, hər birinin bir düzgün cavabı var</li><li><b>${EXAM_MIN}</b> dəqiqə — vaxt bitəndə imtahan özü bitir</li>
        <li>Keçid həddi <b>${Math.round(EXAM_PASS * 100)}%</b> — ${Math.ceil(EXAM_N * EXAM_PASS)} düzgün cavab</li><li>Düzgün cavablar və izahlar yalnız sonda görünür</li>
        <li>Sualı işarələyib sonra qayıtmaq və cavabı dəyişmək olar</li></ul>
      <p class="muted" style="margin:10px 0 0;font-size:13.5px">Real CTFL imtahanı da 40 sual və 60 dəqiqədir (imtahan ana dilində deyilsə, 75 dəqiqə), keçid 26/40.</p></div>
    ${goingOn ? `<div class="block"><button class="cont" data-act="exam-go">${icon('play')}<div class="t"><div class="k">Yarımçıq imtahan</div><div class="n">Davam et · ${mmss(examLeft(r))} qalıb</div><div class="s">${r.picks.filter(x => x != null).length}/${r.ids.length} cavab</div></div>${icon('arrow')}</button></div>` : ''}
    <section class="block"><div class="block-h"><h2>Suallar haradan</h2></div>
      <div class="seg exam-mode">${Object.entries(EXAM_MODES).map(([k, x]) => `<button data-act="exam-mode" data-v="${k}" aria-pressed="${m === k}">${x.label}<small>${x.sub}</small></button>`).join('')}</div>
      <div class="row" style="margin-top:12px"><button class="btn primary" data-act="exam-start">${icon('target')}${goingOn ? 'Yenisini başla' : 'İmtahana başla'}</button>${r && r.done ? `<button class="btn" data-act="exam-res">${icon('list')}Son nəticə və səhvlər</button>` : ''}</div></section>
    ${hist.length ? `<section class="block"><div class="block-h"><h2>Əvvəlki cəhdlər</h2></div><div class="card exam-hist">${hist.map(h => {
      const pass = h.ok >= Math.ceil(h.n * EXAM_PASS), d = new Date(h.at);
      return `<div class="exam-h"><span class="mono">${pad2(d.getDate())}.${pad2(d.getMonth() + 1)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}</span><span>${esc(EXAM_MODES[h.mode] ? EXAM_MODES[h.mode].label : '')}</span><b>${h.ok}/${h.n}</b><span class="chip ${pass ? 'pass' : 'fail'}">${pass ? 'PASS' : 'FAIL'}</span></div>`;
    }).join('')}</div></section>` : ''}`;
}
function examQHTML(r) {
  const k = r.i, { q } = qById[r.ids[k]], L = 'ABCD';
  const nav = r.ids.map((_, j) => `<button class="${j === k ? 'cur ' : ''}${r.picks[j] != null ? 'ans ' : ''}${r.flags[j] ? 'flag' : ''}" data-act="exam-nav" data-i="${j}" aria-label="Sual ${j + 1}">${j + 1}</button>`).join('');
  const answered = r.picks.filter(x => x != null).length, flagged = r.flags.filter(Boolean).length;
  return `<div class="exam-top"><span class="chip exam-time${examLeft(r) < 5 * 60000 ? ' warn' : ''}">${icon('clock')}<span id="exam-timer">${mmss(examLeft(r))}</span></span>
      <span class="muted mono">${answered}/${r.ids.length} cavab${flagged ? ` · ${flagged} işarəli` : ''}</span></div>
    <div class="exam-nav">${nav}</div>
    <div class="kicker" style="margin-top:14px">Sual ${k + 1} / ${r.ids.length}${r.flags[k] ? ' · işarələnib' : ''}</div>
    <div class="qz-q">${esc(q.q)}</div>
    <div class="opts">${r.perm[k].map((oi, j) => `<button class="opt${r.picks[k] === oi ? ' sel' : ''}" data-act="exam-pick" data-o="${oi}" aria-pressed="${r.picks[k] === oi}"><span class="l">${L[j]}</span><span>${esc(q.o[oi])}</span></button>`).join('')}</div>
    <div class="exam-acts"><button class="btn" data-act="exam-step" data-d="-1"${k ? '' : ' disabled'}>${icon('back')}Əvvəlki</button>
      <button class="btn ghost${r.flags[k] ? ' on' : ''}" data-act="exam-flag" aria-pressed="${!!r.flags[k]}">${icon('save')}${r.flags[k] ? 'İşarəni götür' : 'İşarələ'}</button>
      ${k < r.ids.length - 1 ? `<button class="btn primary" data-act="exam-step" data-d="1">Növbəti${icon('arrow')}</button>` : `<button class="btn primary" data-act="exam-end">${icon('check')}Bitir</button>`}</div>
    <div class="row" style="margin-top:18px;justify-content:space-between"><span class="muted exam-kbd">Klaviatura: A–D seçir, ← → keçir, F işarələyir</span><button class="btn sm ghost" data-act="exam-end">${icon('stop')}İmtahanı bitir</button></div>`;
}
function examResHTML(r) {
  const s = examScore(r), pc = Math.round(s.ok * 100 / s.n), L = 'ABCD';
  const chs = Object.keys(s.by).map(Number).sort((a, b) => s.by[a][0] / s.by[a][1] - s.by[b][0] / s.by[b][1] || a - b);
  const rows = chs.map(n => { const [a, b] = s.by[n], c = MAIN.find(x => x.num === n), w = pct(a, b);
    return `<button class="exam-ch" data-act="quiz" data-ch="${n}"><span class="mono">F${pad2(n)}</span><span class="t">${esc(c.title)}<span class="meter${w === 100 ? ' pass' : ''}"><i style="width:${w}%"></i></span></span><b>${a}/${b}</b></button>`; }).join('');
  const only = S.examAll ? null : 'wrong';
  const items = r.ids.map((id, k) => ({ id, k })).filter(({ id, k }) => !only || r.picks[k] !== qById[id].q.a).map(({ id, k }) => {
    const { q } = qById[id], mine = r.picks[k], hit = mine === q.a, sec = secById[q.sec], pos = oi => L[r.perm[k].indexOf(oi)];
    return `<div class="exam-rev ${hit ? 'ok' : 'no'}"><div class="kicker">Sual ${k + 1}${sec ? ' · ' + esc(sec.num || '') : ''}</div><div class="exam-rq">${esc(q.q)}</div>
      ${hit ? '' : `<div class="exam-a no">${icon('x')}<span>${mine == null ? 'Cavab verilməyib' : `${pos(mine)}. ${esc(q.o[mine])}`}</span></div>`}
      <div class="exam-a ok">${icon('check')}<span>${pos(q.a)}. ${esc(q.o[q.a])}</span></div><p class="exam-e">${esc(q.e)}</p>
      ${sec ? `<button class="btn sm ghost" data-act="goto-sec" data-sec="${sec.id}">${icon('book')}${esc(sec.num || 'Bölmə')}-ə bax</button>` : ''}</div>`;
  }).join('');
  return `<div class="result card"><div class="kicker">${esc(EXAM_MODES[r.mode].label)} · ${mmss(r.end - r.start)}</div>
      <div class="big">${s.ok}<span class="muted" style="font-size:28px">/${s.n}</span></div>
      <div class="row" style="justify-content:center;margin-top:6px"><span class="chip ${s.pass ? 'pass' : 'fail'}">${s.pass ? 'PASS' : 'FAIL'} · ${pc}%</span><span class="chip">keçid ${Math.ceil(s.n * EXAM_PASS)}/${s.n}</span></div>
      <p class="muted" style="margin:12px 0 0">${s.pass ? (pc >= 80 ? 'Əla nəticə! Real imtahana hazırsan — zəif fəsilləri bir də təkrarla.' : 'Keçdin, amma ehtiyat azdır. Aşağıdakı zəif fəsillərdən başla.') : 'Hələ keçid həddinə çatmır. Zəif fəsillərin testlərini həll et və bir neçə gündən sonra yenidən cəhd et.'}</p></div>
    <section class="block"><div class="block-h"><h2>Fəsillər üzrə</h2><span class="muted" style="font-size:13px">zəifdən güclüyə · bas — fəsil testi</span></div><div class="card exam-chs">${rows}</div></section>
    <section class="block"><div class="block-h"><h2>${only ? 'Səhv cavablar' : 'Bütün suallar'}</h2><button class="btn sm ghost" data-act="exam-all">${only ? 'Hamısını göstər' : 'Yalnız səhvlər'}</button></div>
      ${items || '<div class="empty">Səhv cavab yoxdur!</div>'}</section>
    <div class="qz-act" style="margin-top:18px"><button class="btn primary" data-act="exam-new">${icon('refresh')}Yeni imtahan</button><button class="btn ghost" data-act="tab" data-tab="practice">${icon('target')}Məşqə qayıt</button></div>`;
}
function vExam(v) {
  let r = examRun();
  if (r && !r.done && examLeft(r) <= 0) { examFinish(true); r = examRun(); }
  const mode = r && (S.params.go || S.params.res) ? (r.done ? 'res' : 'run') : 'start';
  setHeader({ back: true, kicker: 'Sınaq imtahanı', name: mode === 'res' ? 'Nəticə və səhvlərin izahı' : mode === 'run' ? `${EXAM_MODES[r.mode].label} · ${EXAM_N} sual` : 'ISTQB formatında 40 sual' });
  v.innerHTML = mode === 'res' ? examResHTML(r) : mode === 'run' ? examQHTML(r) : examStartHTML();
}
function examPick(o) { const r = examRun(); if (!r || r.done) return; r.picks[r.i] = +o; Store.changed('progress'); rerender(); }
function examGo(i) { const r = examRun(); if (!r || r.done) return; r.i = clamp(i, 0, r.ids.length - 1); Store.changed('progress', 2500); render({}); }
function examEnd() {
  const r = examRun(); if (!r || r.done) return;
  const open = r.picks.filter(x => x == null).length, fl = r.flags.filter(Boolean).length;
  const done = () => { examFinish(false); render({}); };
  if (open || fl) openConfirm('İmtahanı bitirək?', `${open ? `${open} sual cavabsızdır` : ''}${open && fl ? ', ' : ''}${fl ? `${fl} sual işarəlidir` : ''}. Bitirəndən sonra cavabları dəyişmək olmur.`, 'Bitir', done);
  else done();
}
/* ---------- flashcards ---------- */
const INTERVAL = [0, 1, 2, 4, 8, 16];
function startCards() {
  const cs = Store.doc('cards').c, t = today();
  const due = shuffle(GLOSS.filter(g => cs[g.id] && cs[g.id][1] <= t));
  const fresh = GLOSS.filter(g => !cs[g.id]).slice(0, 10);
  const queue = due.concat(fresh).slice(0, 20).map(g => g.id);
  S.cards = { queue, i: 0, flip: false, again: {}, know: 0, miss: 0 };
}
function vCards(v) {
  setHeader({ back: true, kicker: 'Fleş kartlar', name: PREF().dir === 'az' ? 'Azərbaycanca → ingiliscə' : 'İngiliscə → azərbaycanca', right: [{ act: 'cards-dir', icon: 'refresh', label: 'İstiqaməti dəyiş' }] });
  const K = S.cards;
  if (!K || !K.queue.length) {
    v.innerHTML = `<div class="empty"><div style="font-weight:600;color:var(--ink);font-size:16px">Bu gün üçün kart qalmayıb</div><p style="margin:6px 0 12px">Sabah təkrar vaxtı çatan kartlar burada görünəcək.</p><button class="btn" data-act="glossary">${icon('abc')}Lüğətə bax</button></div>${boxesHTML()}`;
    return;
  }
  if (K.i >= K.queue.length) {
    v.innerHTML = `<div class="result card"><div class="kicker">Sessiya bitdi</div><div class="big">${K.know}<span class="muted" style="font-size:28px">/${K.know + K.miss}</span></div>
      <p class="muted">Bildiyin kartlar növbəti qutuya keçdi, bilmədiklərin sabah yenidən çıxacaq.</p>${boxesHTML()}
      <div class="qz-act" style="justify-content:center;margin-top:16px"><button class="btn primary" data-act="cards">${icon('refresh')}Yeni sessiya</button><button class="btn ghost" data-act="tab" data-tab="practice">Məşqə qayıt</button></div></div>`;
    return;
  }
  const g = glById[K.queue[K.i]];
  const az = PREF().dir === 'az';
  const front = az ? `<div class="kicker">Azərbaycanca</div><div class="term">${esc(g.az)}</div><div class="sub">${esc(g.def)}</div>` : `<div class="kicker">İngiliscə termin</div><div class="term">${esc(g.en)}</div><div class="sub">Fəsil ${g.ch.join(', ')}</div>`;
  const backS = az ? `<div class="kicker">İngiliscə</div><div class="term">${esc(g.en)}</div><div class="sub">${esc(g.az)} · Fəsil ${g.ch.join(', ')}</div>` : `<div class="kicker">Azərbaycanca</div><div class="term">${esc(g.az)}</div><div class="def">${esc(g.def)}</div><div class="sub mono" style="font-size:13px">${esc(g.en)} · Fəsil ${g.ch.join(', ')}</div>`;
  v.innerHTML = `<div class="qz-top"><div class="qz-dots">${K.queue.map((x, k) => `<i class="${k === K.i ? 'cur' : k < K.i ? 'ok' : ''}"></i>`).join('')}</div><span class="kicker">${K.i + 1}/${K.queue.length}</span></div>
    <div class="fc-wrap"><div class="fc${K.flip ? ' flip' : ''}" data-act="card-flip" role="button" tabindex="0" aria-label="Kartı çevir">
      <div class="fc-face fc-front">${front}<div class="hintline">Bas — cavabı gör</div></div>
      <div class="fc-face fc-back">${backS}</div></div></div>
    <div id="fcbtns">${cardBtns(g)}</div>`;
}
function cardBtns(g) {
  if (!S.cards.flip) return `<div class="fc-btns"><button class="btn primary" style="grid-column:1/-1" data-act="card-flip">Cavabı göstər</button></div>`;
  return `${sayHTML(g)}<div class="fc-btns"><button class="btn no" data-act="card-no">${icon('x')}Bilmirdim</button><button class="btn yes" data-act="card-yes">${icon('check')}Bilirdim</button></div>
    <div class="row" style="justify-content:center;margin-top:10px"><button class="btn sm ghost ai-only" data-act="ai-term" data-g="${g.id}">${icon('spark')}Claude ilə izah</button>${g.ch[0] ? `<button class="btn sm ghost" data-act="open-ch" data-ch="c${g.ch[0]}">${icon('book')}Fəsil ${g.ch[0]}</button>` : ''}</div>`;
}
function cardAnswer(know) {
  const K = S.cards; const id = K.queue[K.i];
  const cs = Store.doc('cards').c; const t = today();
  const e = cs[id] || [0, t];
  if (know) { const b = clamp((e[0] || 0) + 1, 1, 5); cs[id] = [b, t + INTERVAL[b]]; K.know++; }
  else { cs[id] = [1, t + 1]; K.miss++; if (!K.again[id]) { K.again[id] = 1; K.queue.push(id); } }
  Store.changed('cards');
  K.i++; K.flip = false; render({ keepScroll: false });
}

/* ---------- glossary ---------- */
function vGlossary(v) {
  setHeader({ back: S.stack.length > 0, kicker: 'Əlavə A', name: 'Terminlər lüğəti', right: [{ act: 'cards', icon: 'cards', label: 'Fleş kartlar' }] });
  v.innerHTML = `<div class="searchbox">${icon('search')}<input type="search" id="glq" placeholder="Termin axtar: regression, sərhəd…" value="${esc(S.glq)}" autocomplete="off"></div>
    <p class="muted" style="font-size:13.5px;margin:10px 2px 4px" id="glcount"></p><div class="card" style="padding:4px 16px" id="gllist"></div>`;
  drawGlossary();
}
function drawGlossary() {
  const q = fold(S.glq.trim());
  const list = GLOSS.filter(g => !q || fold(g.en + ' ' + g.az + ' ' + g.def).includes(q));
  $('#glcount').textContent = q ? `${list.length} nəticə` : `${GLOSS.length} termin, ingiliscə əlifba sırası ilə`;
  $('#gllist').innerHTML = list.length ? list.map(g => `<div class="gl-item"><div class="en">${esc(g.en)}</div><div class="az">${esc(g.az)}</div><div class="df">${esc(g.def)}</div>
    ${g.say ? `<details class="say-d" data-open="say:${g.id}"${OPEN['say:' + g.id] ? ' open' : ''}><summary>${icon('chat')}Müsahibədə belə de</summary><p>${esc(g.say)}</p></details>` : ''}
    <div class="row">${g.ch.map(n => `<button class="chip" data-act="open-ch" data-ch="c${n}">Fəsil ${n}</button>`).join('')}<button class="chip acc ai-only" data-act="ai-term" data-g="${g.id}">${icon('spark')}Claude ilə izah</button></div></div>`).join('')
    : `<div class="empty" style="border:0">Heç nə tapılmadı.</div>`;
}

/* ---------- tutor ---------- */
const tutorOffHTML = () => `<div class="empty"><div style="font-weight:600;color:var(--ink);font-size:16px">Claude bu görünüşdə əlçatan deyil</div><p style="margin:6px 0 0">Kitabın özü, testlər və kartlar AI olmadan da tam işləyir. Claude-u açmaq üçün səhifəni claude.ai-də öz hesabınla aç və icazə ver.</p><div class="row" style="justify-content:center;margin-top:12px"><button class="btn sm" data-act="iv-open">${icon('chat')}Müsahibə məşqi</button><button class="btn sm" data-act="rs-open">${icon('users')}Rol oyunları</button></div></div>`;
// offline app: what to do when Claude cannot answer right now
function pwaNotice() {
  if (!PWA) return '';
  const st = PWA.status();
  if (st === 'offline') return `<div class="card pwa-note"><div class="kicker"><span lang="en">Offline</span> rejim</div><p>İnternet yoxdur — Claude internet qayıdanda işləyəcək. Kitab, testlər, kartlar və qeydlər indi də işləyir.</p></div>`;
  if (st === 'no_key') return `<div class="card pwa-note"><div class="kicker">Claude — claude.ai-da</div><p>Müəllim və rol oyunları claude.ai versiyasında açılır: Claude orada öz claude.ai hesabınla işləyir, API açarı lazım deyil. Sualını göndərəndə də ora keçəcəksən.</p>
    <div class="row"><a class="btn sm primary" href="${esc(PWA.artifactLink(artHash()))}" target="_blank" rel="noopener">claude.ai-da aç${icon('ext')}</a><button class="btn sm ghost" data-act="claude-setup">${icon('key')}Öz API açarım var</button></div></div>`;
  return '';
}
const modeSwitch = () => `<div class="seg tmode" role="group" aria-label="Rejim"><button data-act="tutor-mode" data-v="chat" aria-pressed="${S.tutorMode !== 'rp'}">${icon('chat')}Söhbət</button><button data-act="tutor-mode" data-v="rp" aria-pressed="${S.tutorMode === 'rp'}">${icon('users')}Rol oyunu</button></div>`;
function vTutor(v) {
  if (S.tutorMode === 'rp') { vRoleplay(v); return; }
  setHeader({ kicker: 'Müəllim', name: 'Claude ilə söhbət', right: [{ act: 'tutor-clear', icon: 'trash', label: 'Söhbəti təmizlə' }, { act: 'settings', icon: 'sliders', label: 'Ayarlar' }] });
  const chat = Store.doc('chat');
  const lr = P().last;
  if (!chat.turns.length && lr && chById[lr.ch] && (chById[lr.ch].kind === 'chapter' || lr.ch === 'c0')) chat.ctx = lr.ch;
  if (AI.state === 'off') { v.innerHTML = tutorOffHTML(); return; }
  const opts = CHAPTERS.filter(c => c.kind === 'chapter' || c.id === 'c0').map(c => `<option value="${c.id}"${chat.ctx === c.id ? ' selected' : ''}>${esc(c.num ? 'Fəsil ' + c.num + ' — ' + c.title : c.fullTitle)}</option>`).join('') + `<option value="none"${chat.ctx === 'none' ? ' selected' : ''}>Ümumi sual (fəsilsiz)</option>`;
  const quick = ['Bu fəsli 5 cümlədə xülasə et', 'Mənə 3 qısa sual ver', 'Bu mövzudan müsahibə sualı ver', 'Ən çətin anlayışı sadə izah et'];
  v.innerHTML = `<div class="tutor">${modeSwitch()}${pwaNotice()}
    <div class="ctxbar"><span class="kicker">Kontekst</span><select id="tctx" aria-label="Söhbətin konteksti">${opts}</select></div>
    <div class="msgs" id="msgs">${chat.turns.length ? chat.turns.map(msgHTML).join('') : `<div class="card"><div style="font-weight:600">Salam! Mən Claude-am — bu kitab üzrə müəllimin.</div><p class="muted" style="margin:6px 0 0;font-size:14.5px">Seçdiyin fəsil haqqında istənilən sualı ver: anlamadığın yer, misal, müsahibə hazırlığı. ${PWA ? (PWA.hasKey() ? 'Cavablar Ayarlar → Claude bölməsində seçdiyin modellə hazırlanır; ilk söz bir az gec gələ bilər.' : 'Sualını göndərəndə claude.ai versiyası açılır və Claude orada öz hesabınla cavab verir.') : 'Cavablar Opus 5.5 ilə maksimum düşünmə rejimində hazırlanır, ona görə ilk söz bir az gec gələ bilər.'}</p></div>`}</div>
    <div class="quick" id="quick">${quick.map(q => `<button class="qp" data-act="tutor-quick" data-q="${esc(q)}">${esc(q)}</button>`).join('')}</div>
    <div class="composer"><textarea id="tin" rows="1" placeholder="Sualını yaz…" aria-label="Sual"></textarea><button class="send" id="tsend" data-act="tutor-send" aria-label="Göndər">${icon('send')}</button></div>
    <div class="ai-note" id="tnote">${esc(AI.modelNote)}</div></div>`;
  const m = $('#msgs'); if (chat.turns.length) requestAnimationFrame(() => { window.scrollTo(0, document.documentElement.scrollHeight); });
  if (S.tutorBusy) {
    $('#tsend').classList.add('stop'); $('#tsend').innerHTML = icon('stop');
    m.insertAdjacentHTML('beforeend', `<div class="msg a" id="tlive"><div class="thinking"><i></i><span>Claude yazır…</span></div></div>`);
  }
  return m;
}
function msgHTML(t) {
  if (t.role === 'user') return `<div class="msg u">${esc(t.content)}</div>`;
  return `<div class="msg a"><div class="prose">${mdToHtml(t.content)}</div></div>`;
}
function tutorInput() {
  const chat = Store.doc('chat');
  const c = chById[chat.ctx];
  let head = RULES + '\n\nSən tələbənin şəxsi müəllimisən. ';
  if (c) head += `Söhbətin konteksti — ${chLabel(c)}.\nBölmələr: ${c.sections.map(secLabel).join('; ')}\n\n<fəsil_mətni>\n${chText(c, 16000)}\n</fəsil_mətni>\n\n`;
  else head += 'Söhbət ümumi QA mövzularındadır.\n\n';
  head += 'Tələbənin suallarına cavab ver. Cavablar yığcam olsun (adətən 80–250 söz); tələbə “ətraflı” istəsə, daha geniş yaz. Tələbə “mənə sual ver” desə, sual(lar) ver və cavabını gözlə, sonra qiymətləndir.';
  let turns = chat.turns.slice(-24).map(t => ({ role: t.role, content: String(t.content).slice(0, 6000) }));
  while (turns.length && turns[0].role !== 'user') turns.shift();
  return [{ role: 'user', content: head }].concat(turns);
}
async function tutorSend(text) {
  text = (text || '').trim();
  if (!text || S.tutorBusy) return;
  if (claudeGate(() => tutorSend(text), { hash: 'muellim', copy: text, copyKind: 'question' })) { const t = $('#tin'); if (t && !t.value) { t.value = text; autoGrow(t); } return; }
  const chat = Store.doc('chat');
  chat.turns.push({ role: 'user', content: text });
  if (chat.turns.length > 40) chat.turns = chat.turns.slice(-40);
  Store.changed('chat');
  const box = $('#msgs');
  if (box) {
    if (chat.turns.length === 1) box.innerHTML = '';
    box.insertAdjacentHTML('beforeend', msgHTML({ role: 'user', content: text }));
    box.insertAdjacentHTML('beforeend', `<div class="msg a" id="tlive"><div class="thinking"><i></i><span>Claude düşünür… <b data-sec-count>0</b> s</span></div></div>`);
    window.scrollTo(0, document.documentElement.scrollHeight);
  }
  const ctl = new AbortController();
  S.tutorBusy = ctl;
  const sendBtn = $('#tsend'); if (sendBtn) { sendBtn.classList.add('stop'); sendBtn.innerHTML = icon('stop'); }
  const timer = startCounter(() => $('#tlive [data-sec-count]'));
  let raf = 0, last = '';
  const paint = () => { raf = 0; const el = $('#tlive'); if (el) el.innerHTML = `<div class="prose">${mdToHtml(last)}</div>`; };
  try {
    const res = await AI.call(tutorInput(), { cache: false, signal: ctl.signal, onText: ({ text }) => { last = text; if (!raf) raf = requestAnimationFrame(paint); } });
    last = res.text; paint();
    chat.turns.push({ role: 'assistant', content: res.text });
    Store.changed('chat');
    if (res.truncated) toast('Cavab uzun olduğu üçün qısaldıldı.');
  } catch (e) {
    const el = $('#tlive');
    const partial = e && e.text;
    if (partial && e.code !== 'refused') { chat.turns.push({ role: 'assistant', content: partial + (e.code === 'cancelled' ? '\n\n_(dayandırıldı)_' : '') }); Store.changed('chat'); }
    if (el) el.innerHTML = (partial && e.code !== 'refused' ? `<div class="prose">${mdToHtml(partial)}</div>` : '') + (e && e.code === 'cancelled' ? '<div class="ai-note">Dayandırıldı.</div>' : aiErrHTML(e));
    if (!partial && chat.turns.length && chat.turns[chat.turns.length - 1].role === 'user' && e.code !== 'cancelled') { /* keep the question so the viewer can resend */ }
  } finally {
    clearInterval(timer);
    S.tutorBusy = null;
    const el = $('#tlive'); if (el) el.removeAttribute('id');
    const b = $('#tsend'); if (b) { b.classList.remove('stop'); b.innerHTML = icon('send'); }
    const note = $('#tnote'); if (note) note.textContent = AI.modelNote;
  }
}
function startCounter(getEl) {
  const t0 = Date.now();
  return setInterval(() => { const el = getEl(); if (el) el.textContent = Math.round((Date.now() - t0) / 1000); }, 1000);
}

/* ---------- role-play ---------- */
const RP_LINKS = { 10: 'po-promo', 12: 'dev-works', 17: 'dev-call' };
const RP = [
  { id: 'po-promo', who: 'Product Owner', name: 'Lalə', title: 'Promo kod tələbini aydınlaşdır',
    brief: 'Sprint planlamasından əvvəl Product Owner yeni funksiyanı qısaca izah edir: “İstifadəçi səbətdə promo kod tətbiq edə bilər.” Tələb sənədi yoxdur — detallar yalnız onun başındadır.',
    goal: 'Suallarla ən azı 5 qeyri-müəyyənliyi üzə çıxar və söhbətin sonunda 3–5 qəbul meyarını PO ilə razılaşdır.',
    crit: ['qeyri-müəyyənlikləri tapmaq', 'konkret və açıq suallar', 'sərhəd və neqativ hallar', 'nəticəni qəbul meyarları şəklində yekunlaşdırmaq'],
    persona: 'Sən Lalə adlı Product Owner-sən, onlayn mağaza komandasında işləyirsən. Səmimisən, amma məşğulsan və uzun izah sevmirsən. Tələb: “İstifadəçi səbətdə promo kod tətbiq edə bilər.” Bundan artıq məlumatı yalnız konkret sual veriləndə və yalnız soruşulan hissə barədə qısa de. Gizli detallar (soruşulmasa, özün demə): endirim ya 10%, ya da sabit 5 AZN olur; bir sifarişdə yalnız bir kod işləyir; minimum səbət məbləği 30 AZN-dir; kodun bitmə tarixi var; böyük-kiçik hərf fərq etmir; hər istifadəçi eyni kodu yalnız bir dəfə işlədə bilər; kod silinəndə məbləğ əvvəlki halına qayıdır. Xəta mesajlarının mətnini hələ düşünməmisən — soruşulsa, “yaxşı sualdır, dizaynerlə dəqiqləşdirək” de. Çox ümumi sual gəlsə (“hər şeyi danış”), konkretləşdirməyi xahiş et. Söhbətin ortasında bir dəfə “test case-ləri sabaha qədər hazırlaya bilərsən?” deyə tələsdir.' },
  { id: 'po-avatar', who: 'Product Owner', name: 'Lalə', title: 'Profil şəkli yükləmə',
    brief: 'Yeni funksiya: istifadəçi profilinə şəkil yükləyə bilər. Product Owner dizayn maketini göstərib, amma texniki məhdudiyyətlər heç yerdə yazılmayıb.',
    goal: 'Format, ölçü, səhv halları, mobil ssenarilər və riskləri soruşaraq test üçün lazım olan qaydaları aydınlaşdır.',
    crit: ['fayl məhdudiyyətləri', 'neqativ hallar', 'mobil ssenarilər və əlçatanlıq', 'risklərin qeyd edilməsi'],
    persona: 'Sən Lalə adlı Product Owner-sən. Funksiyanı vizual tərəfdən yaxşı bilirsən, texniki detallar barədə isə yalnız soruşulanda danışırsan. Gizli detallar: icazəli formatlar JPG və PNG-dir; maksimum ölçü 5 MB; minimum 200×200 piksel; yükləmədən sonra kvadrat kəsmə (crop) pəncərəsi açılır; yeni şəkil köhnəni əvəz edir, köhnə şəkil saxlanmır; mobil tətbiqdə kamera ilə çəkmək mümkündür; şəkil silinəndə adın baş hərfləri göstərilir. Uyğunsuz məzmunun yoxlanması hələ planlaşdırılmayıb — tester bu riski soruşsa, “yaxşı fikirdir, backlog-a əlavə edək” de. GIF və HEIC barədə soruşulsa, “bilmirəm, proqramçılardan soruşaq” de.' },
  { id: 'po-forgot', who: 'Product Owner', name: 'Lalə', title: '“Şifrəni unutdum” axını',
    brief: 'Komanda “Şifrəni unutdum” funksiyasını yenidən yazır. Product Owner axını belə təsvir edir: email yazırsan → link gəlir → yeni şifrə qoyursan.',
    goal: 'Axının bütün addımlarını, təhlükəsizlik qaydalarını və səhv hallarını aydınlaşdır; ən vacib 3 riski adlandır.',
    crit: ['axının tamlığı', 'təhlükəsizlik sualları', 'səhv halları', 'risklərin prioriteti'],
    persona: 'Sən Lalə adlı Product Owner-sən. Gizli detallar (yalnız soruşulanda de): link email-ə göndərilir və 30 dəqiqə etibarlıdır; link yalnız bir dəfə işləyir; yeni şifrə əvvəlki ilə eyni ola bilməz; mövcud olmayan email yazılsa da eyni mesaj göstərilir (“Email mövcuddursa, link göndərildi”) — bu, təhlükəsizlik üçündür; bir email üçün saatda ən çox 3 sorğu göndərmək olar; şifrə dəyişəndə bütün cihazlardakı sessiyalar bağlanır; şifrə qaydaları qeydiyyatdakı kimidir (8–20 simvol, ən azı bir rəqəm).' },
  { id: 'dev-works', who: 'Proqramçı', name: 'Elvin', title: '“Məndə işləyir”',
    brief: 'Baq tapmısan: email böyük hərflərlə yazılanda (Aysel@Example.com) giriş alınmır və “Email və ya şifrə yanlışdır” mesajı çıxır. Proqramçı Elvin report-u “Cannot reproduce — məndə işləyir” ilə bağlamaq istəyir.',
    goal: 'Sakit və faktlarla baqın real olduğunu göstər, təkrarlama şərtini birlikdə dəqiqləşdir və report-un açıq qalmasına razılıq al.',
    crit: ['faktlar və sübut', 'təkrarlama şərtinin dəqiqliyi', 'peşəkar ton', 'razılaşdırılmış növbəti addım'],
    persona: 'Sən Elvin adlı backend proqramçısan; təcrübəlisən, yorğunsan, sprintin son günüdür. İlk reaksiyan: “Məndə işləyir, yəqin sən nəsə səhv yazmısan.” Özün testi kiçik hərfli email ilə etmisən və bunun fərqində deyilsən. Tester konkret addımları, test datasını (böyük hərfli email), mühiti və sübutu (video, Network cavabı) göstərdikcə tədricən razılaş. Tester “email-i necə yazmısan?” kimi dəqiqləşdirici sual versə, “kiçik hərflə” de və problemi anla. Tester emosional, ittihamçı və ya qeyri-dəqiq danışarsa, müdafiəyə keç və “sübut göstər” de. Razılaşanda düzəlişin harada olacağını qısa de (email-i müqayisədən əvvəl kiçik hərfə çevirmək).' },
  { id: 'dev-penny', who: 'Proqramçı', name: 'Elvin', title: '“1 qəpik nədir ki?”',
    brief: 'Xidmət haqqı (5%) hesablananda bəzi məbləğlər 1 qəpik az çıxır: 45,50 AZN-lik sifariş üçün 47,78 əvəzinə 47,77 AZN göstərilir, ödəniş provayderi isə 47,78 çəkir. Proqramçı bunu “kosmetik” sayır və Minor/Low vermək istəyir.',
    goal: 'Biznes riskini (həcm, hesabatlar, ödəniş sistemi ilə uyğunsuzluq, etibar) izah et, severity və priority-ni əsaslandır, düzəliş üçün razılıq al.',
    crit: ['riskin biznes dilində izahı', 'severity və priority əsaslandırması', 'texniki səbəbə işarə', 'konstruktiv nəticə'],
    persona: 'Sən Elvin adlı proqramçısan. Fikrin: “1 qəpikdir, heç kim fərq etməz, başqa vacib işlər var.” Hesablamanı kəsr ədədlərlə (float) aparırsan. Tester konkret riskləri — gündə minlərlə sifariş, maliyyə hesabatlarında uyğunsuzluq, ödəniş provayderi ilə məbləğ fərqi, müştəri şikayəti — izah etsə, razılaş. Tester səbəbi (kəsr ədəd, yuvarlaqlaşdırma) düzgün göstərsə, düzəlişi (məbləği qəpiklə tam ədəd kimi saxlamaq və ya düzgün yuvarlaqlaşdırma) qəbul et. Sadəcə “bu, səhvdir” deyilsə, razı olma.' },
  { id: 'dev-call', who: 'Proqramçı', name: 'Nihad', title: '“Cannot reproduce” — zəng zamanı',
    brief: 'Mobil tətbiqdə ödəniş ekranında zəng gələndə, zəngdən sonra səbət boş görünür (10 cəhddən 3-də). Proqramçı Nihad emulyatorda yoxlayıb və baqı təkrarlaya bilməyib.',
    goal: 'Təkrarlama şərtlərini (real cihaz, zəngin müddəti, cihaz modeli), tezliyi və sübutları izah et; birlikdə yoxlama planı qur.',
    crit: ['şərtlərin dəqiqliyi', 'tezlik və sübut', 'emulyator ilə real cihaz fərqi', 'birgə plan'],
    persona: 'Sən Nihad adlı mobil proqramçısan. Emulyatorda zəngi simulyasiya etmisən və problem görməmisən. Gizli səbəb: cihazın yaddaşı az olanda sistem fondakı tətbiqi bağlayır, səbət isə yalnız yaddaşda saxlanır (diskə yazılmır); bu, köhnə real cihazda 1 dəqiqədən uzun zəngdən sonra baş verir. Tester real cihaz, zəngin müddəti, cihaz modeli, tezlik, video və ya “Don\'t keep activities” ayarı kimi faktlar gətirdikcə maraqlan və birlikdə plan qur. Ümumi sözlərə (“bəzən olur”) şübhə ilə yanaş.' },
  { id: 'lead-release', who: 'Komanda rəhbəri', name: 'Rəşad', title: 'Relizdə 3 açıq Major',
    brief: 'Sabah səhər reliz var. 3 açıq Major baq qalıb: (1) Safari-də kataloq filtri işləmir; (2) PDF qəbz bəzən boş yüklənir; (3) “Şifrəni unutdum” email-i 10 dəqiqəyə qədər gecikir. Komanda rəhbəri Rəşad relizi təxirə salmaq istəmir.',
    goal: 'Hər baqın təsirini və riskini qısa izah et, variantlar təklif et (workaround, feature flag, hotfix planı, release notes) və qərarın yazılı qeydə alınmasına nail ol.',
    crit: ['risklərin qısa və aydın izahı', 'variantlar təklif etmək', 'prioritetləşdirmə', 'qərarın sənədləşdirilməsi'],
    persona: 'Sən Rəşad adlı komanda rəhbərisən. Biznes relizi gözləyir, marketinq kampaniyası sabah başlayır. Mövqeyin: “Major-dur, Critical deyil — buraxırıq.” Tester hər baqın konkret təsirini (neçə istifadəçi, hansı axın, pul və etibar riski) izah edib real variantlar təklif etsə, kompromisə gəl: məsələn, Safari istifadəçilərinin payı yüksəkdirsə, filtr üçün hotfix planı istə; PDF qəbz üçün workaround-u (qəbzin email ilə göndərilməsi) qəbul et. Tester sadəcə “relizi saxlayaq” desə, razı olma. Sonda qərarı yazılı qeyd etməyə (release notes və Jira-da şərh) razılaş.' }
];
const RP_WHO = ['Product Owner', 'Proqramçı', 'Komanda rəhbəri'];
const rpRec = id => { const d = Store.doc('roleplay'); return d.s[id] || (d.s[id] = { turns: [] }); };
function rpHeader(r) {
  return `Bu, QA tələbəsi üçün rol oyunudur. Sən aşağıdakı personajsan və tələbə (tester) ilə real iş söhbəti aparırsan.
<personaj>
${r.persona}
</personaj>
<vəziyyət>
${r.brief}
</vəziyyət>
Tələbənin məqsədi (bunu tələbəyə demə, sadəcə ona uyğun reaksiya ver): ${r.goal}
Qaydalar:
- Personajdan çıxma. Azərbaycan dilində, danışıq üslubunda, qısa yaz: adətən 2–5 cümlə — real həmkar kimi.
- Tələbənin işini asanlaşdırma: real müqavimət göstər, amma ədalətli ol; konkret fakta və yaxşı arqumentə razılaş.
- Dərs keçmə, məsləhət vermə və qiymət vermə — rəy sonda ayrıca istəniləcək.
- Başlıq, siyahı və digər formatlamadan istifadə etmə — adi söhbət mətni yaz.`;
}
function rpMsgHTML(t) {
  if (t.role === 'user') return `<div class="msg u">${esc(t.content)}</div>`;
  return `<div class="msg a"><div class="prose">${mdToHtml(t.content)}</div></div>`;
}
function vRoleplay(v) {
  const r = S.rp && RP.find(x => x.id === S.rp);
  setHeader({ kicker: 'Müəllim · rol oyunu', name: r ? r.title : 'Real iş söhbətləri', right: [{ act: 'settings', icon: 'sliders', label: 'Ayarlar' }] });
  if (AI.state === 'off') { v.innerHTML = tutorOffHTML(); return; }
  if (!r) {
    const D = Store.doc('roleplay').s;
    v.innerHTML = `<div class="tutor">${modeSwitch()}${pwaNotice()}
      <p class="muted" style="margin:0;font-size:14.5px">Claude real həmkarın rolunu oynayır: Product Owner, proqramçı və ya komanda rəhbəri. Söhbəti sən aparırsan; bitirəndə Claude rolundan çıxır və meyarlar üzrə rəy verir. <button class="btn sm ghost" data-act="rs-open">${icon('list')}Seçimli variant</button></p>
      ${RP_WHO.map(w => `<section><div class="block-h"><h2>${esc(w)}</h2></div><div class="rplist">${RP.filter(x => x.who === w).map(x => {
        const rec = D[x.id];
        const st = rec && rec.g ? gradeChip(rec.g) : (rec && rec.turns && rec.turns.length ? '<span class="chip acc">davam edir</span>' : '');
        return `<button class="rpcard" data-act="rp-open" data-rp="${x.id}"><span class="av">${esc(x.name[0])}</span><span class="t"><b>${esc(x.title)}</b><span>${esc(x.brief.split('. ')[0].slice(0, 120))}…</span></span><span class="side">${st}${icon('arrow')}</span></button>`;
      }).join('')}</div></section>`).join('')}</div>`;
    return;
  }
  const rec = rpRec(r.id);
  const started = rec.turns.length > 0;
  const finished = !!rec.fb;
  const fbBlock = finished ? `<div class="fb rpfb"><div class="fb-h">${gradeChip(rec.g)}<span>Claude rəyi</span></div><div class="prose">${mdToHtml(rec.fb)}</div></div>` : '';
  v.innerHTML = `<div class="tutor">${modeSwitch()}
    <div><button class="btn sm ghost" data-act="rp-list">${icon('back')}Ssenarilər</button></div>${pwaNotice()}
    <div class="card rpbrief"><div class="kicker">${esc(r.who)} · ${esc(r.name)}</div><h2 class="h2" style="margin-top:4px">${esc(r.title)}</h2>
      <p>${esc(r.brief)}</p><div class="goal"><b>Məqsədin:</b> ${esc(r.goal)}</div><div class="crit">Rəy meyarları: ${esc(r.crit.join(' · '))}</div></div>
    <div class="msgs" id="rpm">${rec.turns.map(rpMsgHTML).join('')}${fbBlock}</div>
    ${!started && !S.rpBusy ? `<button class="btn primary" data-act="rp-start">${icon('play')}Başla — ${esc(r.name)} ilk danışacaq</button>` : ''}
    ${started && !finished ? `<div class="composer"><textarea id="rpin" rows="1" placeholder="${esc(r.name)}-ə cavab yaz…" aria-label="Cavabın"></textarea><button class="send" id="rpsend" data-act="rp-send" aria-label="Göndər">${icon('send')}</button></div>` : ''}
    ${started ? `<div class="row">${!finished ? `<button class="btn sm" data-act="rp-finish"${rec.turns.filter(t => t.role === 'user').length < 2 ? ' disabled' : ''}>${icon('check')}Bitir və rəy al</button>` : ''}<button class="btn sm ghost" data-act="rp-reset">${icon('refresh')}Yenidən başla</button></div>` : ''}
    <div class="ai-note" id="rpnote">${started && !finished && rec.turns.filter(t => t.role === 'user').length < 2 ? 'Rəy almaq üçün ən azı 2 replika yaz.' : esc(AI.modelNote)}</div></div>`;
  if (S.rpBusy) {
    $('#rpm').insertAdjacentHTML('beforeend', `<div class="msg a" id="rplive"><div class="thinking"><i></i><span>${esc(r.name)} yazır…</span></div></div>`);
    const b = $('#rpsend'); if (b) { b.classList.add('stop'); b.innerHTML = icon('stop'); b.dataset.act = 'rp-stop'; }
  }
  if (started) requestAnimationFrame(() => { window.scrollTo(0, document.documentElement.scrollHeight); });
}
async function rpCall(kind, text) {
  const r = RP.find(x => x.id === S.rp); if (!r || S.rpBusy) return;
  if (claudeGate(() => rpCall(kind, text), { hash: 'rol', copy: kind === 'send' ? text || '' : '', copyKind: 'message' })) { const t = $('#rpin'); if (kind === 'send' && t && !t.value) { t.value = text || ''; autoGrow(t); } return; }
  const rec = rpRec(r.id);
  if (kind === 'send') {
    text = (text || '').trim(); if (!text) return;
    rec.turns.push({ role: 'user', content: text.slice(0, 4000) });
    Store.changed('roleplay');
  }
  const head = rpHeader(r);
  let input;
  if (kind === 'start') input = [{ role: 'user', content: head + '\n\nSöhbəti sən başla: vəziyyəti öz sözlərinlə 2–3 cümlədə təqdim et.' }];
  else {
    input = [{ role: 'user', content: head + '\n\nSöhbəti sən başladın.' }].concat(rec.turns.slice(-30).map(t => ({ role: t.role, content: t.content })));
    if (input.length > 1 && input[1].role === 'user') input.splice(1, 0, { role: 'assistant', content: '…' });
    if (kind === 'finish') input.push({ role: 'user', content: `[Rol oyunu bitdi.] İndi rolundan çıx və QA müəllimi kimi tələbənin (testerin) bu söhbətdəki çıxışını qiymətləndir.\n- Birinci sətir dəqiq bu formatda olsun: “QİYMƏT: Əla”, “QİYMƏT: Yaxşı” və ya “QİYMƏT: Yenidən cəhd et”.\n- Sonra bu bölmələr: **Yaxşı alınanlar** (konkret replikalara istinadla), **Yaxşılaşdırmaq olar** (konkret), **Daha güclü ifadə** (tələbənin deyə biləcəyi 2–3 nümunə cümlə), **Meyarlar** (hər biri üçün qısa qiymət: ${r.crit.join('; ')}).\nHəcm: 180–320 söz.` });
  }
  const ctl = new AbortController(); S.rpBusy = ctl;
  render({ keepScroll: true });
  const live = () => $('#rplive');
  let last = '', raf = 0;
  const paint = () => { raf = 0; const el = live(); if (!el) return; if (kind === 'finish') { const g = splitGrade(last); el.innerHTML = `<div class="fb-h">${gradeChip(g.grade)}<span>Claude rəyi</span></div><div class="prose">${mdToHtml(g.body)}</div>`; } else el.innerHTML = `<div class="prose">${mdToHtml(last)}</div>`; };
  try {
    const res = await AI.call(input, { cache: false, signal: ctl.signal, onText: ({ text }) => { last = text; if (!raf) raf = requestAnimationFrame(paint); } });
    if (kind === 'finish') { const g = splitGrade(res.text); rec.fb = g.body; rec.g = g.grade || 'Yaxşı'; rec.at = Date.now(); }
    else rec.turns.push({ role: 'assistant', content: res.text });
    if (rec.turns.length > 40) rec.turns = rec.turns.slice(-40);
    Store.changed('roleplay');
  } catch (e) {
    if (e && e.text && e.code !== 'refused' && kind !== 'finish') { rec.turns.push({ role: 'assistant', content: e.text }); Store.changed('roleplay'); }
    S.rpBusy = null; render({ keepScroll: true });
    const n = $('#rpnote'); if (n && (!e || e.code !== 'cancelled')) n.innerHTML = aiErrHTML(e);
    return;
  }
  S.rpBusy = null;
  if (S.view === 'tutor' && S.tutorMode === 'rp' && S.rp === r.id) render({ keepScroll: true });
}

/* ---------- interview practice and scripted role plays: everything here works without Claude ---------- */
const IVD = BOOK.ivsim, RPS = BOOK.rpscript;
const ivObj = o => !!o && typeof o === 'object' && !Array.isArray(o);
const ivCleanAns = a => { Object.keys(a).forEach(k => { if (!ivObj(a[k])) delete a[k]; else if (a[k].m !== undefined && !Array.isArray(a[k].m)) delete a[k].m; }); };
function ivDoc() {
  const D = Store.doc('iv');
  ['weak', 'seen', 'rp'].forEach(k => { if (!ivObj(D[k])) D[k] = {}; });
  if (!Array.isArray(D.hist)) D.hist = []; else if (!D.hist.every(ivObj)) D.hist = D.hist.filter(ivObj);
  const r = D.run; // a run can name questions that no longer exist
  if (r && !(ivObj(r) && Array.isArray(r.ids) && r.ids.length && r.ids.every(ivQ) && Number.isInteger(r.i) && r.ids[r.i] && ivObj(r.a))) D.run = null;
  else if (r) ivCleanAns(r.a);
  if (D.last && !(ivObj(D.last) && Array.isArray(D.last.ids) && ivObj(D.last.a))) D.last = null;
  else if (D.last) ivCleanAns(D.last.a);
  return D;
}
const ivLinkHTML = s => s.ivl ? `<div class="sm-link"><div class="srt-k">${icon('chat')}Müsahibə məşqi</div><p class="srt-hint">Bu sualları vaxtla, ucadan cavabla, sonra nümunə ilə tutuşdur və meyarlarla özünü yoxla.</p><div class="row"><button class="btn sm primary" data-act="iv-open">${icon('play')}Müsahibəyə başla</button><button class="btn sm" data-act="rs-open">${icon('users')}Rol oyunları</button></div></div>` : '';
function ivQ(id) {
  const q = IVD.questions.find(x => x.id === id);
  if (q) return q;
  const g = glById[id];
  return g ? { id, cat: 'terms', sec: 40, q: `${g.en} nədir? Müsahibədə necə izah edərsən?`, a: `<p>${esc(g.say)}</p>`, c: IVD.termCrit, s: [] } : null;
}
// a preset takes the questions asked longest ago first, in the order of a real interview
function ivPick(pid) {
  const D = ivDoc();
  if (pid === 'weak') return shuffle(Object.keys(D.weak).filter(ivQ)).slice(0, 10);
  const p = IVD.presets.find(x => x.id === pid), out = [];
  Object.entries(p.take).forEach(([cat, n]) => {
    const pool = cat === 'terms' ? GLOSS.filter(g => g.say).map(g => g.id) : IVD.questions.filter(q => q.cat === cat).map(q => q.id);
    out.push(...shuffle(pool).sort((a, b) => (D.seen[a] || 0) - (D.seen[b] || 0)).slice(0, n));
  });
  return out;
}
const ivPct = (a, q) => (a && a.m ? a.m.length : 0) / q.c.length;
function ivStart(pid) {
  const D = ivDoc(), ids = ivPick(pid);
  if (!ids.length) return;
  D.run = { p: pid, ids, i: 0, at: Date.now(), a: {} };
  S.ivOn = null; Store.changed('iv');
  go('iv', { go: 1 }, { push: false });
}
function ivSaveText() {
  const r = ivDoc().run, el = $('#iv-t'); if (!r || !el) return;
  const id = r.ids[r.i], a = r.a[id] || (r.a[id] = {});
  a.t = el.value.slice(0, 4000); Store.changed('iv', 2500);
}
function ivShow() {
  const r = ivDoc().run; if (!r) return;
  ivSaveText();
  const id = r.ids[r.i], a = r.a[id] || (r.a[id] = {});
  a.ms = (a.ms || 0) + (S.ivOn === id && S.ivT0 ? Math.min(Date.now() - S.ivT0, 2000) : 0); a.open = true; a.m = a.m || [];
  S.ivOn = null; Store.changed('iv'); render({ keepScroll: true });
}
function ivTickCrit(el) {
  const r = ivDoc().run; if (!r) return;
  const id = r.ids[r.i], q = ivQ(id), a = r.a[id] || (r.a[id] = {}), i = +el.dataset.ivc, m = a.m || (a.m = []);
  if (el.checked) { if (!m.includes(i)) m.push(i); } else a.m = m.filter(x => x !== i);
  Store.changed('iv');
  const n = $('#iv-n'); if (n) n.textContent = `${a.m.length}/${q.c.length} meyar ödənilib`;
}
function ivNext() {
  const D = ivDoc(), r = D.run; if (!r) return;
  ivSaveText();
  if (r.i < r.ids.length - 1) { r.i++; S.ivOn = null; Store.changed('iv'); render({ top: true }); return; }
  const qs = r.ids.map(ivQ), now = Date.now();
  const pct = Math.round(qs.reduce((s, q) => s + ivPct(r.a[q.id], q), 0) / qs.length * 100);
  qs.forEach(q => { D.seen[q.id] = now; if (ivPct(r.a[q.id], q) < .6) D.weak[q.id] = 1; else delete D.weak[q.id]; });
  D.last = { p: r.p, ids: r.ids, a: r.a, at: now, pct };
  D.hist = [{ at: now, p: r.p, pct, n: qs.length }].concat(D.hist).slice(0, 12);
  D.run = null; Store.changed('iv');
  go('iv', { res: 1 }, { push: false });
}
const ivTitle = pid => pid === 'weak' ? 'Zəif suallar' : (IVD.presets.find(p => p.id === pid) || {}).title || '';
function ivTick() {
  const r = ivDoc().run; if (!S.ivOn || !r) return;
  const el = $('#iv-time'), now = Date.now();
  if (!el || document.hidden) { S.ivT0 = now; return; } // away from the question: this time does not count
  const q = ivQ(S.ivOn), a = r.a[S.ivOn] || (r.a[S.ivOn] = {});
  a.ms = (a.ms || 0) + Math.min(now - S.ivT0, 2000); S.ivT0 = now;
  el.querySelector('b').textContent = mmss(a.ms);
  el.classList.toggle('warn', a.ms > q.sec * 1000);
  Store.changed('iv', 5000);
}
setInterval(ivTick, 1000);
const ivLinks = q => q.cat === 'terms' ? `<div class="iv-links"><span class="muted">Mövzuya bax:</span><button class="chip" data-act="gt" data-g="${q.id}">Lüğətdə aç</button></div>` : q.s.length ? `<div class="iv-links"><span class="muted">Mövzuya bax:</span>${q.s.map(sid => secById[sid] ? `<button class="chip" data-act="goto-sec" data-sec="${sid}"${(q.d || []).includes(sid) ? ' data-lv="deep"' : ''}>${esc(secById[sid].num || secById[sid].title)}</button>` : '').join('')}</div>` : '';
function ivStartHTML(D) {
  const weak = Object.keys(D.weak).filter(ivQ).length;
  return `<div class="card exam-rules"><div class="kicker">Claude və internet lazım deyil</div><h1 class="h1" style="font-size:24px">Müsahibə simulyatoru</h1>
      <ul class="exam-list"><li>Sual çıxır, vaxt işləyir: real müsahibədəki kimi <b>ucadan cavab ver</b> və ya qısa yaz</li><li>“Cavabımı bitirdim” ilə nümunə cavab açılır</li><li>Cavabını meyarlarla özün qiymətləndir: dürüst işarələ, nəticə bundan çıxır</li><li>Zəif çıxan suallar yadda qalır, onları ayrıca təkrar edə bilərsən</li></ul></div>
    ${D.run ? `<div class="block"><button class="cont" data-act="iv-go">${icon('play')}<div class="t"><div class="k">Yarımçıq müsahibə</div><div class="n">${esc(ivTitle(D.run.p))}</div><div class="s">Sual ${+D.run.i + 1}/${D.run.ids.length}</div></div>${icon('arrow')}</button></div>` : ''}
    <section class="block"><div class="block-h"><h2>Müsahibə növü</h2></div><div class="rplist">${IVD.presets.map(p => {
      const n = Object.values(p.take).reduce((a, b) => a + b, 0);
      return `<button class="rpcard" data-act="iv-start" data-p="${p.id}"><span class="av">${n}</span><span class="t"><b>${esc(p.title)}</b><span>${esc(p.sub)}</span></span><span class="side">${icon('arrow')}</span></button>`;
    }).join('')}${weak ? `<button class="rpcard" data-act="iv-start" data-p="weak"><span class="av">${Math.min(weak, 10)}</span><span class="t"><b>Zəif suallarım</b><span>Əvvəl aşağı qiymət verdiyin ${weak} sual</span></span><span class="side">${icon('arrow')}</span></button>` : ''}</div></section>
    <section class="block"><div class="block-h"><h2>Söhbət məşqi</h2></div><button class="quizcta alt" data-act="rs-open">${icon('users')}<div style="flex:1;min-width:0;text-align:left"><b>Rol oyunları</b><span>Product Owner, proqramçı və komanda rəhbəri ilə ${Object.keys(RPS).length} iş söhbəti</span></div>${icon('arrow')}</button></section>
    ${D.hist.length ? `<section class="block"><div class="block-h"><h2>Əvvəlki cəhdlər</h2>${D.last ? `<button class="btn sm ghost" data-act="iv-res">${icon('list')}Son nəticə</button>` : ''}</div><div class="card exam-hist">${D.hist.map(h => { const d = new Date(h.at); return `<div class="exam-h"><span class="mono">${pad2(d.getDate())}.${pad2(d.getMonth() + 1)} ${pad2(d.getHours())}:${pad2(d.getMinutes())}</span><span>${esc(ivTitle(h.p))}</span><b>${+h.pct}%</b><span class="muted">${+h.n} sual</span></div>`; }).join('')}</div></section>` : ''}`;
}
function ivRunHTML(r) {
  const id = r.ids[r.i], q = ivQ(id), a = r.a[id] || {}, last = r.i === r.ids.length - 1;
  if (!a.open && S.ivOn !== id) { S.ivOn = id; S.ivT0 = Date.now(); }
  const ms = (a.ms || 0) + (a.open ? 0 : Math.min(Date.now() - S.ivT0, 2000));
  return `<div class="exam-top"><span class="chip exam-time${ms > q.sec * 1000 ? ' warn' : ''}" id="iv-time">${icon('clock')}<b>${mmss(ms)}</b><span>/ ${mmss(q.sec * 1000)}</span></span><span class="muted">${esc(ivTitle(r.p))} · sual ${r.i + 1}/${r.ids.length}</span></div>
    <div class="meter" style="margin-top:10px"><i style="width:${Math.round(r.i / r.ids.length * 100)}%"></i></div>
    <div class="kicker" style="margin-top:18px">${esc(IVD.cats[q.cat])}</div>
    <h1 class="qz-q" id="iv-q">${esc(q.q)}</h1>
    ${a.open ? '' : '<p class="muted" style="margin:-6px 0 10px;font-size:14px">Əvvəl ucadan cavab ver, sanki qarşında müsahibə aparan var. Qısa qeyd də yaza bilərsən.</p>'}
    <textarea id="iv-t" class="field" rows="3" maxlength="4000" placeholder="Cavabın və ya qeydlərin (məcburi deyil)" aria-label="Cavabın">${esc(a.t || '')}</textarea>
    ${a.open ? `<div class="ans"><div class="ans-h">Nümunə cavab</div><div class="prose">${q.a}</div>
      <div class="ans-h">Öz cavabını yoxla</div><ul class="ans-crit">${q.c.map((x, i) => `<li><label><input type="checkbox" data-ivc="${i}"${(a.m || []).includes(i) ? ' checked' : ''}><span>${x}</span></label></li>`).join('')}</ul>
      <div class="ans-n" id="iv-n">${(a.m || []).length}/${q.c.length} meyar ödənilib</div>${ivLinks(q)}</div>` : ''}
    <div class="row" style="margin-top:14px">${a.open ? `<button class="btn primary" data-act="iv-next">${icon(last ? 'check' : 'arrow')}${last ? 'Nəticəyə bax' : 'Növbəti sual'}</button>` : `<button class="btn primary" data-act="iv-show">${icon('check')}Cavabımı bitirdim</button>`}<button class="btn ghost" data-act="iv-quit">Dayandır</button></div>`;
}
function ivResHTML(D) {
  const L = D.last, qs = L.ids.map(ivQ).filter(Boolean), cats = {};
  qs.forEach(q => { const c = cats[q.cat] || (cats[q.cat] = { s: 0, n: 0 }); c.s += ivPct(L.a[q.id], q); c.n++; });
  const verdict = L.pct >= 80 ? ['pass', 'Yaxşı hazırlıq', 'Eyni nəticəni başqa suallarla da göstərsən, real müsahibəyə hazırsan.'] : L.pct >= 60 ? ['warn', 'Az qalıb', 'Əsas fikirlər var, zəif sualları təkrar et və ucadan bir də de.'] : ['fail', 'Hələ məşq lazımdır', 'Aşağıdakı mövzuları oxu, sonra zəif suallara yenidən cavab ver.'];
  const over = qs.filter(q => ((L.a[q.id] || {}).ms || 0) > q.sec * 1000).length;
  return `<div class="card result"><div class="kicker">${esc(ivTitle(L.p))}</div><div class="big">${+L.pct}%</div><span class="chip ${verdict[0]}">${verdict[1]}</span>
      <p class="muted" style="margin:10px 0 0;font-size:14px">${verdict[2]} ${over ? `${over} sualda vaxtı keçdin: cavabı qısalt.` : 'Vaxta sığdın.'} Bal öz qiymətləndirməndir.</p></div>
    <section class="block"><div class="block-h"><h2>Mövzular üzrə</h2></div><div class="card partbars">${Object.entries(cats).map(([k, c]) => { const p = Math.round(c.s / c.n * 100); return `<div class="pb"><div class="t"><span>${esc(IVD.cats[k])}</span><span>${p}%</span></div><div class="meter${p >= 60 ? ' pass' : ''}"><i style="width:${p}%"></i></div></div>`; }).join('')}</div></section>
    <section class="block"><div class="block-h"><h2>Suallar</h2></div><div class="stack">${qs.map(q => { const a = L.a[q.id] || {}, p = Math.round(ivPct(a, q) * 100); return `<details class="iv-rev${p < 60 ? ' no' : ''}" data-open="iv:${q.id}"${OPEN['iv:' + q.id] ? ' open' : ''}><summary><span class="t">${esc(q.q)}</span><span class="chip ${p >= 60 ? 'pass' : 'fail'}">${p}%</span>${icon('chev', 'chev')}</summary>${a.t ? `<div class="iv-mine"><b>Sənin qeydin:</b> ${esc(a.t)}</div>` : ''}<div class="prose">${q.a}</div>${ivLinks(q)}</details>`; }).join('')}</div></section>
    <div class="row" style="margin-top:16px">${Object.keys(D.weak).filter(ivQ).length ? `<button class="btn primary" data-act="iv-start" data-p="weak">${icon('refresh')}Zəif sualları təkrar et</button>` : ''}<button class="btn" data-act="iv-open">${icon('list')}Başqa müsahibə</button></div>`;
}
function vInterview(v) {
  const D = ivDoc();
  const mode = S.params.res && D.last ? 'res' : S.params.go && D.run ? 'run' : 'start';
  setHeader({ back: true, kicker: 'Müsahibə məşqi', name: mode === 'res' ? 'Nəticə' : mode === 'run' ? IVD.cats[ivQ(D.run.ids[D.run.i]).cat] : 'Müsahibə simulyatoru' });
  v.innerHTML = mode === 'res' ? ivResHTML(D) : mode === 'run' ? ivRunHTML(D.run) : ivStartHTML(D);
}
/* ---------- skill map (#bacariq): the 21 chapters as a winding path in their part colours; a node fills with the sections
   learned, a finished chapter is solid, the next one pulses; the practice tools sit beside the chapter they practise. t37 ---------- */
const SK_SHORT = { c1: 'QA nədir', c2: 'Testin 7 prinsipi', c3: 'SDLC və Agile', c4: 'STLC və reliz', c5: 'Test səviyyələri', c6: 'Test növləri', c7: 'Test yanaşmaları',
  c8: 'EP və BVA', c9: 'Qərar cədvəli, vəziyyətlər', c10: 'Tələblər', c11: 'Test case və plan', c12: 'Bug report, triage', c13: 'Veb, HTTP, loglar', c14: 'Veb testi',
  c15: 'API və Postman', c16: 'SQL', c17: 'Mobil və oyun', c18: 'JavaScript, TypeScript', c19: 'Playwright', c20: 'Git, CI, Docker', c21: 'Karyera, ingiliscə' };
const SK_TOOLS = { c4: ['release'], c7: ['hunt'], c12: ['store', 'exam'], c13: ['devtools'], c15: ['lab'], c16: ['sql'], c19: ['pw'], c20: ['git'], c21: ['iv', 'en'] };
const SK_X = [24, 50, 76, 50]; // the path winds left, middle, right, middle
function skCount(id) {
  if (id === 'exam') { const e = P().exams || []; return e.length ? `${Math.max(...e.map(x => x.ok))}/${EXAM_N}` : ''; }
  if (id === 'iv') { const h = ivDoc().hist.length; return h ? `${h} cəhd` : ''; }
  const [d, t] = { store: [Object.keys(SM.passed).length, STORE.scenarios.length], hunt: [bhTotal(), BH_N], release: [relDone().filter(Boolean).length, 4], devtools: [Object.keys(DVS.done).length, DVD.tasks.length],
    sql: [SQLC.tasks.filter(x => SQX.done[x.id]).length, SQLC.tasks.length], lab: [API.tasks.filter(x => LAB.done[x.id]).length, API.tasks.length],
    pw: [PWD.tasks.filter(x => pwDoc().done[x.id]).length, PWD.tasks.length], git: [GITD.tasks.filter(x => gitDone()[x.id]).length, GITD.tasks.length],
    en: [Object.keys(engDoc().done).filter(k => engById[k]).length, ENG.drills.length] }[id];
  return `${d}/${t}`;
}
function skToolHTML(id) {
  const e = SIDE_PR.find(x => x[0] === id); if (!e) return '';
  const act = typeof e[3] === 'function' ? e[3]() : e[3], n = skCount(id);
  return `<button class="chip sk-tool" ${act}>${icon(e[1])}${esc(e[2])}${n ? ` <span class="sk-n">${n}</span>` : ''}</button>`;
}
function skNext() { return MAIN.find(c => { const st = chStats(c); return st.done < st.total; }); }
function vSkills(v) {
  setHeader({ back: true, kicker: 'İrəliləyiş', name: 'Bacarıq xəritəsi' });
  const o = overall(), next = skNext(), chDone = MAIN.filter(c => { const st = chStats(c); return st.done === st.total; }).length, per = pct(o.done, o.total);
  let y = 0, k = 0;
  const bands = [], heads = [], nodes = [], labs = [], pts = [];
  BOOK.parts.forEach(p => {
    const chs = p.chapters.map(id => chById[id]).filter(c => c.kind === 'chapter'); if (!chs.length) return;
    const top = y, pl = partLabel(p); y += 48;
    chs.forEach(c => {
      y += 52;
      const x = SK_X[k++ % 4], st = chStats(c), pc = pct(st.done, st.total), fin = st.done === st.total, nx = next === c, qok = st.q && st.q.best / st.q.n >= 0.7;
      pts.push({ x, y, fin, part: p.id });
      nodes.push(`<button class="sk-node${fin ? ' done' : ''}${nx ? ' next' : ''}" data-act="open-ch" data-ch="${c.id}" data-part="${p.id}" style="left:${x}%;top:${y}px;--p:${pc}" aria-label="Fəsil ${c.num}: ${esc(c.title)}. ${st.done}/${st.total} bölmə${nx ? '. Növbəti addım' : ''}"><span class="sk-num">${fin ? icon('check') : pad2(c.num)}</span></button>`);
      const pos = x <= 50 ? `left:calc(${x}% + 46px);max-width:calc(${100 - x}% - 56px)` : `right:calc(${100 - x}% + 46px);max-width:calc(${x}% - 56px)`;
      labs.push(`<div class="sk-lab${x > 50 ? ' l' : ''}" data-part="${p.id}" style="${pos};top:${y}px"><b>${esc(SK_SHORT[c.id] || c.title)}</b><span class="sk-sub">${st.done}/${st.total} bölmə${qok ? ' · test ✓' : ''}</span>${(SK_TOOLS[c.id] || []).map(skToolHTML).join('')}</div>`);
      y += 52;
    });
    bands.push(`<div class="sk-band" data-part="${p.id}" style="top:${top}px;height:${y - top + 6}px"></div>`);
    heads.push(`<span class="sk-band-h" data-part="${p.id}" style="top:${top + 13}px">${esc(pl.pn)} · ${esc(pl.name)}</span>`); // above the path
    y += 20;
  });
  const segs = pts.slice(1).map((b, i) => { const a = pts[i], m = (a.y + b.y) / 2; return `<path class="sk-seg${a.fin ? ' on' : ''}" data-part="${a.part}" d="M${a.x} ${a.y}C${a.x} ${m} ${b.x} ${m} ${b.x} ${b.y}"/>`; }).join('');
  v.innerHTML = `<div class="card sk-top"><div class="sk-ring" style="--p:${per}"><span>${per}%</span></div><div class="sk-sum"><b>${chDone}/${MAIN.length} fəsil bitib</b><span>${o.done}/${o.total} bölmə · ${o.quizDone}/${MAIN.length} test</span></div></div>
    ${next ? `<div class="block"><button class="cont" data-act="open-ch" data-ch="${next.id}"><div class="t"><div class="k">Növbəti addım</div><div class="n">Fəsil ${pad2(next.num)} · ${esc(SK_SHORT[next.id] || next.title)}</div><div class="s">${chStats(next).done}/${chStats(next).total} bölmə öyrənilib</div></div>${icon('arrow')}</button></div>`
      : `<div class="block empty">Bütün fəsillər bitib. Yanındakı düymələrlə praktika alətlərinə keç.</div>`}
    <p class="muted sk-legend">Dolu düyün: fəsil bitib. Yarım halqa: neçə bölmə öyrənilib. Yanındakı düymələr həmin fəslin praktika alətləridir.</p>
    <div class="sk-map" style="height:${y}px">${bands.join('')}<svg class="sk-svg" viewBox="0 0 100 ${y}" preserveAspectRatio="none" aria-hidden="true">${segs}</svg>${heads.join('')}${labs.join('')}${nodes.join('')}</div>`;
}
/* ---------- work English (#ingilisce): drills (pick, build, write), a phrase book and offline mistake rules; no Claude needed.
   The rules are a hint for typical mistakes of Azerbaijani speakers, not a grammar checker, and the page says so. t35.js ---------- */
const ENG = BOOK.english, engById = Object.fromEntries(ENG.drills.map(d => [d.id, d]));
const ENG_RULES = ENG.rules.map(r => ({ ...r, rx: new RegExp(r.re, r.cs ? 'g' : 'gi') }));
const ENGS = { tab: 'drills', set: null, i: 0, st: {}, hide: false, own: '', ownOn: false };
const engDoc = () => { const d = Store.doc('en'); ['done', 'txt'].forEach(k => { if (!ivObj(d[k])) d[k] = {}; }); return d; };
const engLinkHTML = s => s.enl ? `<div class="sm-link"><div class="srt-k">${icon('pencil')}İş üçün ingiliscə</div><p class="srt-hint">Bunu ingiliscə məşq et: cümlə qur, düzgün variantı seç, özün yaz. Tipik səhvləri kitab özü göstərir.</p><div class="row"><button class="btn sm primary" data-act="en-open">${icon('play')}Məşqi aç</button></div></div>` : '';
// text in quotes is copied from the screen, so the rules skip it
function engHits(text) {
  const clean = String(text || '').replace(/“[^”]*”|"[^"]*"/g, m => ' '.repeat(m.length));
  const out = [];
  ENG_RULES.forEach(r => { const m = clean.match(r.rx); if (m) out.push({ r, m: m[0] }); });
  return out;
}
const engHitsHTML = hits => hits.length ? `<div class="swc"><div class="swc-h">${icon('bulb')}Yoxla</div><ul>${hits.map(h => `<li><mark>${esc(h.m)}</mark><span>→ ${esc(h.r.r)}</span><span class="tip">${esc(h.r.tip)}</span></li>`).join('')}</ul></div>` : '';
// the words of a build drill in a stable mixed order, never already solved
function engMix(d) {
  const words = d.a.split(' ');
  const h = w => { let x = 7; for (const ch of d.id + w) x = (x * 31 + ch.codePointAt(0)) % 9973; return x; };
  const mixed = words.map((w, i) => ({ w, i })).sort((a, b) => h(a.w + a.i) - h(b.w + b.i));
  return mixed.map(x => x.w).join(' ') === d.a ? mixed.reverse() : mixed;
}
const engState = id => ENGS.st[id] || (ENGS.st[id] = {});
function engMark(id) { const D = engDoc(); if (!D.done[id]) { D.done[id] = 1; Store.changed('en'); } }
function engPickHTML(d, st) {
  const opts = d.o.map((o, i) => {
    const on = st.pick !== undefined, cls = on ? (o.ok ? ' right' : st.pick === i ? ' wrong' : '') : '';
    return `<button class="opt${cls}" data-act="en-pick" data-i="${i}"${on ? ' disabled' : ''}><span class="l">${'ABCD'[i]}</span><span>${esc(o.t)}</span></button>`;
  }).join('');
  if (st.pick === undefined) return `<div class="opts">${opts}</div>`;
  const c = d.o[st.pick], right = d.o.find(o => o.ok);
  return `<div class="opts">${opts}</div><div class="qz-ex"><div class="verdict ${c.ok ? 'ok' : 'no'}">${icon(c.ok ? 'check' : 'x')}${c.ok ? 'Düzgün' : 'Bu yox'}</div><p>${esc(c.why)}</p>${c.ok ? '' : `<p style="margin-top:6px"><b>${esc(right.t)}</b> — ${esc(right.why)}</p>`}</div>`;
}
function engBuildHTML(d, st) {
  const pool = engMix(d), line = st.line || (st.line = []), used = new Set(line);
  const line_ = line.map((k, n) => `<button class="srt-chip" data-act="en-word" data-k="${k}" data-from="line"${st.ok ? ' disabled' : ''} aria-label="Sil: ${esc(pool[k].w)}">${esc(pool[k].w)}</button>`).join('');
  const rest = pool.map((p, k) => used.has(k) ? '' : `<button class="srt-chip" data-act="en-word" data-k="${k}" data-from="pool">${esc(p.w)}</button>`).join('');
  const verdict = st.ok ? `<div class="qz-ex"><div class="verdict ok">${icon('check')}Düzgün</div><p>${esc(d.note)}</p></div>`
    : st.bad ? `<div class="qz-ex"><div class="verdict no">${icon('x')}Hələ düz deyil</div><p>${esc(d.note)}</p>${st.show ? `<p style="margin-top:6px"><b>${esc(d.a)}</b></p>` : ''}</div>` : '';
  const ctl = st.ok ? '' : `<div class="row" style="margin-top:10px"><button class="btn primary" data-act="en-check"${line.length === pool.length ? '' : ' disabled'}>${icon('check')}Yoxla</button><button class="btn ghost" data-act="en-clear"${line.length ? '' : ' disabled'}>${icon('refresh')}Təmizlə</button>${st.bad && !st.show ? `<button class="btn ghost" data-act="en-show">${icon('eye')}Cavabı göstər</button>` : ''}</div>`;
  return `<div class="en-line" aria-label="Cümlən">${line_ || '<span class="muted">Sözlərə sıra ilə bas</span>'}</div><div class="srt-pool en-pool">${rest || '<span class="muted">Söz qalmadı</span>'}</div>${ctl}${verdict}`;
}
function engWriteResult(d, text) {
  const need = d.need.map(n => ({ l: n.l, ok: new RegExp(n.re, 'i').test(text) })), hits = engHits(text);
  return { need, hits, ok: need.every(n => n.ok) && !hits.some(h => h.r.kind === 'err') };
}
function engWriteHTML(d, st) {
  const text = engDoc().txt[d.id] || '', res = st.checked ? engWriteResult(d, text) : null;
  const needs = res ? `<ul class="cov-br en-need">${res.need.map(n => `<li class="${n.ok ? 'hit' : 'miss'}"><span aria-hidden="true">${n.ok ? '✓' : '·'}</span> ${esc(n.l)}${n.ok ? '' : ' — tapılmadı'}</li>`).join('')}</ul>` : '';
  const model = st.model || (res && res.ok) ? `<div class="qz-ex"><div class="verdict ok">${icon('check')}${res && res.ok ? 'Yaxşı. Nümunə ilə tutuşdur' : 'Nümunə'}</div><pre class="en-model">${esc(d.model)}</pre><p class="muted" style="font-size:13px">Sənin mətnin fərqli ola bilər. Yoxlama yalnız açar sözlərə və tipik səhvlərə baxır, tam qrammatikaya yox.</p></div>` : '';
  return `<p class="ix-hint">${esc(d.hint)}</p><textarea class="field en-t" id="en-t" dir="ltr" spellcheck="false" lang="en" placeholder="İngiliscə yaz">${esc(text)}</textarea>
    <div class="row" style="margin-top:10px"><button class="btn primary" data-act="en-write">${icon('check')}Yoxla</button>${st.model ? '' : `<button class="btn ghost" data-act="en-show">${icon('eye')}Nümunəni göstər</button>`}</div>
    ${needs}${res ? engHitsHTML(res.hits) : ''}${model}`;
}
function engRunHTML() {
  const list = ENG.drills.filter(d => d.set === ENGS.set), i = Math.min(ENGS.i, list.length - 1), d = list[i], st = engState(d.id), D = engDoc();
  const body = d.type === 'pick' ? engPickHTML(d, st) : d.type === 'build' ? engBuildHTML(d, st) : engWriteHTML(d, st);
  const k = { pick: 'Düzgününü seç', build: 'Cümləni qur', write: 'Özün yaz' }[d.type];
  return `<div class="row" style="justify-content:space-between"><button class="btn sm ghost" data-act="en-sets">${icon('back')}Mövzular</button><span class="muted mono" style="font-size:12.5px">${i + 1} / ${list.length}${D.done[d.id] ? ' · edilib' : ''}</span></div>
    <div class="qz-dots" style="margin:10px 0 14px">${list.map((x, n) => `<i class="${n === i ? 'cur' : D.done[x.id] ? 'ok' : ''}"></i>`).join('')}</div>
    <div class="kicker">${k}</div><div class="qz-q" style="margin-top:6px">${esc(d.q)}</div>${body}
    <div class="qz-act" style="margin-top:16px">${i ? `<button class="btn" data-act="en-move" data-d="-1">${icon('back')}Əvvəlki</button>` : ''}${i < list.length - 1 ? `<button class="btn primary" data-act="en-move" data-d="1">Növbəti${icon('arrow')}</button>` : `<button class="btn primary" data-act="en-sets">${icon('check')}Mövzulara qayıt</button>`}</div>`;
}
function engSetsHTML() {
  const D = engDoc();
  return `<div class="muted" style="font-size:14px;margin-bottom:12px">Bug report, stand-up və çat üçün lazım olan ingiliscə. Səhv etmək normaldır: hər cavabın səbəbi izah olunur.</div>
    <div class="stack">${ENG.sets.map(s => { const l = ENG.drills.filter(d => d.set === s.id), n = l.filter(d => D.done[d.id]).length;
      return `<button class="quizcta alt" data-act="en-set" data-s="${s.id}">${icon(n === l.length ? 'check' : 'play')}<div style="flex:1;min-width:0;text-align:left"><b>${esc(s.t)}</b><span>${esc(s.s)} · ${n}/${l.length}</span></div>${icon('arrow')}</button>`; }).join('')}</div>`;
}
const engSpeech = () => { try { return 'speechSynthesis' in window && 'SpeechSynthesisUtterance' in window; } catch (e) { return false; } };
function engSay(text) { try { const u = new SpeechSynthesisUtterance(text); u.lang = 'en-US'; u.rate = 0.92; speechSynthesis.cancel(); speechSynthesis.speak(u); } catch (e) { /* no speech here */ } }
function engPhrasesHTML() {
  const say = engSpeech();
  const rows = ENG.phrases.map((g, gi) => `<section class="block"><div class="block-h"><h2>${esc(g.t)}</h2></div><div class="card en-ph">${g.items.map((it, ii) => { const k = gi + ':' + ii, hid = ENGS.hide && !(ENGS.open || {})[k];
    return `<div class="en-ph-r"><div class="en-ph-t"><div class="en-az">${esc(it.az)}</div>${hid ? `<button class="btn sm" data-act="en-reveal" data-k="${k}">${icon('eye')}Göstər</button>` : `<div class="en-en" lang="en">${esc(it.en)}</div>`}</div>${say && !hid ? `<button class="ibtn" data-act="en-say" data-t="${esc(it.en)}" aria-label="Dinlə: ${esc(it.en)}">${icon('play')}</button>` : ''}</div>`; }).join('')}</div></section>`).join('');
  return `<label class="en-hide"><input type="checkbox" id="en-hide"${ENGS.hide ? ' checked' : ''}> İngiliscəni gizlət, özümü yoxlayım</label>${rows}`;
}
function engMistakesHTML() {
  const hits = ENGS.ownOn ? engHits(ENGS.own) : null;
  return `<div class="card"><div class="lb" style="font-weight:600">Öz mətnini yoxla</div><p class="muted" style="font-size:13.5px;margin:4px 0 10px">Tipik səhvləri tapır. Bu, tam qrammatika yoxlaması deyil: burada çıxmayan səhv də ola bilər. Dırnaqdakı mətnə baxmır, çünki o, ekrandan köçürülür.</p>
      <textarea class="field en-t" id="en-own" dir="ltr" spellcheck="false" lang="en" placeholder="Məsələn: The login is not work since 2 days.">${esc(ENGS.own)}</textarea>
      <div class="row" style="margin-top:10px"><button class="btn primary" data-act="en-own">${icon('check')}Yoxla</button></div>
      ${hits ? (hits.length ? engHitsHTML(hits) : `<div class="qz-ex"><div class="verdict ok">${icon('check')}Tipik səhv tapılmadı</div></div>`) : ''}</div>
    <section class="block"><div class="block-h"><h2>Tipik səhvlər</h2><span class="muted" style="font-size:13px">${ENG.rules.length}</span></div>
      <div class="card en-ph">${ENG.rules.map(r => `<div class="en-ph-r"><div class="en-ph-t"><div><span class="en-bad">${esc(r.w)}</span> → <b>${esc(r.r)}</b></div><div class="en-az">${esc(r.tip)}</div></div></div>`).join('')}</div></section>`;
}
function vEnglish(v) {
  const run = ENGS.tab === 'drills' && ENGS.set && ENG.sets.some(s => s.id === ENGS.set);
  setHeader({ back: true, kicker: 'İş üçün ingiliscə', name: run ? ENG.sets.find(s => s.id === ENGS.set).t : 'Məşq, ifadələr, səhvlər' });
  const tabs = [['drills', 'Məşq'], ['phrases', 'İfadələr'], ['rules', 'Səhvlər']].map(([k, l]) => `<button data-act="en-tab" data-t="${k}" aria-pressed="${ENGS.tab === k}">${l}</button>`).join('');
  v.innerHTML = `<div class="seg" style="margin-bottom:16px">${tabs}</div>${ENGS.tab === 'phrases' ? engPhrasesHTML() : ENGS.tab === 'rules' ? engMistakesHTML() : run ? engRunHTML() : engSetsHTML()}`;
}
function engAction(act, d) {
  const list = ENG.drills.filter(x => x.set === ENGS.set), cur = list[Math.min(ENGS.i, list.length - 1)], st = cur ? engState(cur.id) : {};
  const again = top => render(top ? { top: true } : { keepScroll: true });
  if (act === 'en-tab') { ENGS.tab = d.t; return again(true); }
  if (act === 'en-set') { ENGS.set = d.s; const l = ENG.drills.filter(x => x.set === d.s), n = l.findIndex(x => !engDoc().done[x.id]); ENGS.i = n < 0 ? 0 : n; return again(true); }
  if (act === 'en-sets') { ENGS.set = null; return again(true); }
  if (act === 'en-move') { ENGS.i = Math.max(0, Math.min(list.length - 1, ENGS.i + +d.d)); return again(true); }
  if (act === 'en-pick') { st.pick = +d.i; if (cur.o[st.pick].ok) engMark(cur.id); return again(); }
  if (act === 'en-word') { st.bad = false; const k = +d.k; st.line = d.from === 'pool' ? [...(st.line || []), k] : (st.line || []).filter(x => x !== k); return again(); }
  if (act === 'en-clear') { st.line = []; st.bad = false; return again(); }
  if (act === 'en-check') { const p = engMix(cur), said = (st.line || []).map(k => p[k].w).join(' '); if (said === cur.a) { st.ok = true; st.bad = false; engMark(cur.id); } else st.bad = true; return again(); }
  if (act === 'en-show') { if (cur.type === 'write') st.model = true; else st.show = true; return again(); }
  if (act === 'en-write') { st.checked = true; if (engWriteResult(cur, engDoc().txt[cur.id] || '').ok) engMark(cur.id); return again(); }
  if (act === 'en-own') { ENGS.ownOn = true; return again(); }
  if (act === 'en-reveal') { (ENGS.open || (ENGS.open = {}))[d.k] = 1; return again(); }
  if (act === 'en-say') engSay(d.t);
}
// scripted role plays: the same seven situations as the Claude version, as a conversation of choices
const rsRec = id => { const d = ivDoc(); let r = d.rp[id]; if (!ivObj(r) || !Array.isArray(r.path)) r = d.rp[id] = { path: [] }; return r; };
function rsState(id) {
  const sc = RPS[id], rec = rsRec(id), steps = [], found = new Set();
  let node = sc.start, fail = false;
  rec.path.forEach(i => {
    const n = sc.nodes[node], o = n && Number.isInteger(i) && n.opts[i]; if (!o) return;
    steps.push({ n, o });
    [].concat(o.f === undefined ? [] : o.f).forEach(f => found.add(f));
    if (o.fail) fail = true;
    node = o.to || n.to;
  });
  const crit = sc.crit.map(() => ({ s: 0, n: 0 }));
  steps.forEach(({ o }) => { crit[o.k].s += o.q; crit[o.k].n += 2; });
  const total = steps.reduce((a, x) => a + x.o.q, 0), pct = steps.length ? total / (steps.length * 2) : 0;
  // a weak closing step or a dead end cannot earn the good ending, whatever the rest of the talk scored
  const last = steps[steps.length - 1], capped = steps.some(x => x.o.cap);
  const end = fail || pct < .6 ? 'bad' : pct >= .85 && last && last.o.q === 2 && !capped ? 'good' : 'mid';
  const grade = { bad: 'Yenidən cəhd et', mid: 'Yaxşı', good: 'Əla' }[end];
  return { sc, rec, steps, node, cur: node === 'end' ? null : sc.nodes[node], crit, pct, grade, end, last, found };
}
const RS_RANK = { 'Yenidən cəhd et': 0, 'Yaxşı': 1, 'Əla': 2 };
function rsPick(i) {
  const id = S.params.rp; if (!id) return;
  const st = rsState(id); if (!st.cur || !st.cur.opts[i]) return;
  st.rec.path.push(i);
  const after = rsState(id);
  if (!after.cur) { after.rec.g = after.grade; if (!after.rec.best || RS_RANK[after.grade] > RS_RANK[after.rec.best]) after.rec.best = after.grade; }
  Store.changed('iv');
  render({ keepScroll: true });
  requestAnimationFrame(() => { const el = $('#rs-last'); if (el) el.scrollIntoView({ block: 'start' }); });
}
function vScript(v) {
  const id = S.params.rp, r = id && RP.find(x => x.id === id);
  setHeader({ back: true, kicker: 'Məşq · rol oyunu', name: r ? r.title : 'Rol oyunları' });
  if (!r) {
    const D = ivDoc().rp;
    v.innerHTML = `<p class="muted" style="margin:0 0 14px;font-size:14.5px">Real iş söhbətləri: hər addımda nə deyəcəyini seçirsən, həmkarın ona görə cavab verir. Əvvəl özün fikirləş: sən nə deyərdin? Sonda nəticəni, buraxdığın qaydaları və daha güclü ifadələri görürsən.</p>
      ${RP_WHO.map(w => `<section class="block"><div class="block-h"><h2>${esc(w)}</h2></div><div class="rplist">${RP.filter(x => x.who === w && RPS[x.id]).map(x => {
        const rec = D[x.id];
        const st = rec && rec.best ? gradeChip(rec.best) : rec && rec.path && rec.path.length ? '<span class="chip acc">davam edir</span>' : '';
        return `<button class="rpcard" data-act="rs-open" data-rp="${x.id}"><span class="av">${esc(x.name[0])}</span><span class="t"><b>${esc(x.title)}</b><span>${esc(x.brief.split('. ')[0].slice(0, 120))}…</span></span><span class="side">${st}${icon('arrow')}</span></button>`;
      }).join('')}</div></section>`).join('')}`;
    return;
  }
  const st = rsState(id), sc = st.sc;
  const say = t => `<div class="msg a"><div class="kicker">${esc(r.name)}</div><div class="prose">${esc(t)}</div></div>`;
  const bubbles = st.steps.map(({ n, o }, i) => `${n.say ? say(n.say) : ''}<div class="msg u"${i === st.steps.length - 1 ? ' id="rs-last"' : ''}>${esc(o.t)}</div>${say(o.r)}<div class="rs-fb q${o.q}">${icon(o.q === 2 ? 'check' : o.q === 1 ? 'bulb' : 'x')}<span>${esc(o.fb)}</span></div>`).join('');
  const next = st.cur ? `${st.cur.say ? say(st.cur.say) : ''}<div class="rs-ask">Sən nə deyirsən?</div><div class="opts">${st.cur.opts.map((o, i) => `<button class="opt" data-act="rs-pick" data-i="${i}"><span class="l">${'ABCD'[i]}</span><span>${esc(o.t)}</span></button>`).join('')}</div>` : '';
  const end = st.cur ? '' : `<div class="card rs-end"><div class="row" style="justify-content:space-between">${gradeChip(st.grade)}<span class="muted" style="font-size:13px">${Math.round(st.pct * 100)}%</span></div>
      <p class="rs-out">${st.last && st.last.o.out ? esc(st.last.o.out) + ' ' : ''}${esc(sc.ends[st.end])}</p>
      <h3 class="sum-l">Meyarlar</h3><div class="partbars">${sc.crit.map((c, i) => { const x = st.crit[i]; if (!x.n) return ''; const p = Math.round(x.s / x.n * 100); return `<div class="pb"><div class="t"><span>${esc(c)}</span><span>${p}%</span></div><div class="meter${p >= 60 ? ' pass' : ''}"><i style="width:${p}%"></i></div></div>`; }).join('')}</div>
      ${sc.facts ? `<h3 class="sum-l">Üzə çıxan qaydalar: ${st.found.size}/${sc.facts.length}</h3><ul class="rs-facts">${sc.facts.map((f, i) => `<li class="${st.found.has(i) ? 'ok' : 'no'}">${icon(st.found.has(i) ? 'check' : 'help')}<span>${esc(f)}</span></li>`).join('')}</ul>${st.found.size < sc.facts.length ? '<p class="muted" style="margin:8px 0 0;font-size:13.5px">Sual işarəli qaydalar bu söhbətdə soruşulmadı: növbəti cəhddə onları da üzə çıxar.</p>' : ''}` : ''}
      <h3 class="sum-l">Daha güclü ifadələr</h3><ul class="rs-strong">${sc.strong.map(x => `<li>${esc(x)}</li>`).join('')}</ul></div>
    <div class="row" style="margin-top:14px"><button class="btn primary" data-act="rs-reset">${icon('refresh')}Yenidən başla</button><button class="btn" data-act="rs-open">${icon('list')}Ssenarilər</button><button class="btn ai-only" data-act="rp-open" data-rp="${r.id}">${icon('users')}Claude ilə sərbəst söhbət</button></div>`;
  v.innerHTML = `<div class="card rpbrief"><div class="kicker">${esc(r.who)} · ${esc(r.name)}</div><p>${esc(r.brief)}</p><div class="goal"><b>Məqsədin:</b> ${esc(r.goal)}</div></div>
    <div class="msgs rs-msgs">${say(sc.open)}${bubbles}${next}</div>${end}`;
}

/* ---------- progress ---------- */
function vProgress(v) {
  setHeader({ kicker: 'İrəliləyiş', name: 'Öyrənmə hesabatı', right: [{ act: 'settings', icon: 'sliders', label: 'Ayarlar' }] });
  const o = overall();
  const per = pct(o.done, o.total);
  const parts = BOOK.parts.filter(p => p.chapters.some(id => chById[id].kind === 'chapter')).map(p => {
    const ids = []; p.chapters.forEach(cid => chById[cid].sections.forEach(s => ids.push(s.id)));
    const d = ids.filter(id => P().learned[id]).length;
    const pl = partLabel(p);
    return `<div class="pb"><div class="t"><span>${esc(pl.pn + ' · ' + pl.name)}</span><span>${d}/${ids.length}</span></div><div class="meter${d === ids.length ? ' pass' : ''}"><i style="width:${pct(d, ids.length)}%"></i></div></div>`;
  }).join('');
  // weak topics from latest quiz attempts
  const weakMap = {};
  MAIN.forEach(c => { const q = P().quiz[c.num]; if (q && q.wrong) q.wrong.forEach(qid => { const item = (QUIZ[c.num] || []).find(x => x.id === qid); if (item && item.sec) weakMap[item.sec] = (weakMap[item.sec] || 0) + 1; }); });
  const weak = Object.keys(weakMap).sort((a, b) => weakMap[b] - weakMap[a]).slice(0, 12);
  const weakHTML = (weak.length ? `<div class="weak">${weak.map(sid => { const s = secById[sid], c = chById[secCh[sid]]; return `<button data-act="goto-sec" data-sec="${sid}"><span class="n">${esc(s.num || 'F' + c.num)}</span><span class="t">${esc(s.title)}<span class="muted" style="display:block;font-size:12.5px">Fəsil ${c.num} · testdə ${weakMap[sid]} səhv</span></span>${icon('arrow')}</button>`; }).join('')}</div>`
    : `<div class="empty">Fəsil testlərini həll etdikcə, səhv etdiyin mövzular burada görünəcək.</div>`) +
    (weak.length || o.retry ? `<button class="quizcta ai-only" style="margin-top:10px" data-act="weak-lesson">${icon('steps')}<div style="flex:1;min-width:0;text-align:left"><b>Zəif mövzular üzrə dərs</b><span>Claude test səhvlərinə${o.retry ? ` və “Yenidən cəhd et” alan ${o.retry} tapşırığa` : ''} görə fərdi təkrar dərsi qurur</span></div>${icon('arrow')}</button>` : '');
  const notes = [];
  CHAPTERS.forEach(c => { const n = notesDoc(c.id).n; c.sections.forEach(s => { if (n[s.id] && n[s.id].trim()) notes.push({ c, s, t: n[s.id] }); }); });
  const hls = hlAll().sort((p, q) => p.it.at - q.it.at);
  const notesHTML = notes.length ? `<div class="notes-list">${notes.map(x => `<button data-act="goto-sec" data-sec="${x.s.id}"><div class="w">${esc(x.c.num ? 'Fəsil ' + x.c.num : x.c.title)} · ${esc(x.s.num || x.s.title)}</div><div class="x">${esc(x.t.slice(0, 400))}</div></button>`).join('')}</div>`
    : `<div class="empty">Hər bölmənin altındakı “Qeyd” düyməsi ilə öz qeydlərini yaz — hamısı burada toplanacaq.</div>`;
  v.innerHTML = `
  <div class="card"><div class="lb muted" style="font-size:13px">Öyrənilən bölmələr</div>
    <div class="herofig"><span class="v">${per}%</span><span class="u">${o.done} / ${o.total} bölmə</span></div>
    <div class="meter${per === 100 ? ' pass' : ''}" style="margin-top:12px;height:8px"><i style="width:${per}%"></i></div></div>
  <div class="block" style="margin-top:12px"><button class="quizcta" data-act="skills-open">${icon('steps')}<div style="flex:1;min-width:0;text-align:left"><b>Bacarıq xəritəsi</b><span>21 fəsil bir yolda, hissə rəngləri ilə: nə bitib, növbəti addım nədir</span></div>${icon('arrow')}</button></div>
  ${lmProgressHTML()}
  <div class="tiles block" style="margin-top:12px">
    <div class="tile"><div class="lb">Fəsil testləri</div><div class="vl">${o.quizDone}<small> / 21</small></div><div class="muted" style="font-size:12.5px;margin-top:2px">orta nəticə ${o.avg}%</div></div>
    <div class="tile"><div class="lb">Tapşırıqlar</div><div class="vl">${o.answered}<small> / ${o.tasks}</small></div><div class="meter"><i style="width:${pct(o.answered, o.tasks)}%"></i></div><div class="muted" style="font-size:12px;margin-top:6px">${ALL_TASKS.length} fəsil tapşırığı + ${ALL_MINI.length} mini-nümunə</div></div>
    <div class="tile"><div class="lb">Mənimsənilən kartlar</div><div class="vl">${o.learnedCards}<small> / ${GLOSS.length}</small></div><div class="meter"><i style="width:${pct(o.learnedCards, GLOSS.length)}%"></i></div></div>
    <div class="tile"><div class="lb">Bu gün təkrar</div><div class="vl">${o.due}<small> kart</small></div><div class="muted" style="font-size:12.5px;margin-top:2px">${o.newCards} yeni kart</div></div>
  </div>
  <section class="block"><div class="block-h"><h2>Hissələr üzrə</h2></div><div class="card partbars">${parts}</div></section>
  ${(P().exams || []).length ? `<section class="block"><div class="block-h"><h2>Sınaq imtahanı</h2><span class="muted" style="font-size:13px">${P().exams.length} cəhd</span></div>
    <button class="quizcta alt" data-act="exam-open">${icon('target')}<div style="flex:1;min-width:0;text-align:left"><b>Son: ${P().exams[0].ok}/${P().exams[0].n} · ən yaxşı: ${Math.max(...P().exams.map(x => x.ok))}/${EXAM_N}</b><span>keçid həddi ${Math.ceil(EXAM_N * EXAM_PASS)} — ${P().exams[0].ok >= Math.ceil(P().exams[0].n * EXAM_PASS) ? 'son cəhd keçib' : 'son cəhd keçməyib'}</span></div>${icon('arrow')}</button></section>` : ''}
  <section class="block"><div class="block-h"><h2>Zəif mövzular</h2><span class="muted" style="font-size:13px">son test cəhdlərinə görə</span></div>${weakHTML}</section>
  <section class="block"><div class="block-h"><h2>Qeydlərim</h2><span class="muted" style="font-size:13px">${notes.length}</span></div>${notesHTML}</section>
  <section class="block"><div class="block-h"><h2>İşarələrim</h2><span class="muted" style="font-size:13px">${hls.length}</span></div>${hls.length ? `<div class="hl-list">${hls.slice(-3).reverse().map(hlItemHTML).join('')}</div>` : '<div class="empty">Kitabda söz, termin və ya cümləni seç, aşağıda çıxan rənglərdən birini bas — işarələrin burada toplanacaq.</div>'}
    <button class="quizcta alt" style="margin-top:10px" data-act="hl-open">${icon('marker')}<div style="flex:1;min-width:0;text-align:left"><b>Bütün işarələr</b><span>${hls.length ? HL_K.map(([k, l]) => `${l} ${hls.filter(x => x.it.k === k).length}`).join(' · ') : 'rəngə görə süz, kitabdakı yerinə keç, kopyala'}</span></div>${icon('arrow')}</button></section>
  <section class="block"><div class="block-h"><h2>Məlumatlar</h2></div><div class="card">
    <div style="font-size:14.5px">${PWA ? 'İrəliləyiş, qeydlər, işarələr və cavablar yalnız bu cihazda saxlanılır. Ehtiyat nüsxə üçün vaxtaşırı ixrac et — başqa cihazda “İdxal et” ilə bərpa olunur.' : Store.remote && !Store.readOnly ? 'İrəliləyişin hesabında saxlanılır və bütün cihazlarında görünür.' : 'İrəliləyiş hələlik yalnız bu brauzerdə saxlanılır.'}</div>
    <div class="row" style="margin-top:12px">${PWA ? `<button class="btn sm" data-act="data-export">${icon('download')}İxrac et</button><button class="btn sm" data-act="data-import">${icon('upload')}İdxal et</button>` : ''}<button class="btn sm" data-act="settings">${icon('sliders')}Ayarlar</button><button class="btn sm ghost" data-act="reset-ask">${icon('trash')}İrəliləyişi sıfırla</button></div></div></section>`;
}

/* ---------- lesson mode ("Dərs rejimi", notes/lessons.md). BOOK.lessons[ch] = {order, ls: {sid: {title, num, secs, cards}}} comes
   from build/lessons/cNN.txt. A chapter's path (view 'lmpath') lists its lessons, then three nodes made here from data the book
   already has: "Sənin növbən" (<ch>:t, the written tasks), "Fəsil sınağı" (<ch>:q, the chapter quiz, saved like the quiz page)
   and "Təkrar" (<ch>:r, the chapter's terms as flash cards with the same SRS as the cards page, plus "Özünü yoxla").
   The player (view 'lmplay') shows one card at a time; its bottom button follows the card: Davam, Yoxla (off until something is
   picked), Növbəti addım, Cavabı göstər. A wrong answer shows the right one and the lesson goes on. The `lm` doc keeps
   l[id] = {at, miss, done, rep}, the XP total, day[<day number>] = XP earned that day (the streak) and tx[task id] = 1 ---------- */
const LESSONS = BOOK.lessons || {};
const LM_V = /^(c\d+):(t|q|r)$/;
const LMV = {};
const lmCh = sid => { const m = LM_V.exec(sid || ''); return m ? m[1] : secCh[sid]; };
const lmOf = sid => { if (LM_V.test(sid || '')) return lmVirtual(sid); const c = secCh[sid]; return (c && LESSONS[c] && LESSONS[c].ls[sid]) || null; };
const LMD = () => { const d = Store.doc('lm'); ['l', 'day', 'tx'].forEach(k => { if (!ivObj(d[k])) d[k] = {}; }); if (typeof d.xp !== 'number') d.xp = 0; return d; }; // an imported file may hold anything
const LM_KIND = { 'öyrən': 'Öyrən', yoxla: 'Yoxla', 'nümunə': 'Nümunə', 'növbən': 'Sənin növbən', yadda: 'Yadda saxla', 'tapşırıq': 'Sənin növbən', kart: 'Təkrar', son: 'Nəticə' };
const LM_XP = { lesson: 15, clean: 5, examples: 25, replay: 5, task: 10, quiz: 2, review: 10 };
const LM_NODE_IC = { ex: 'bulb', t: 'pencil', q: 'target', r: 'cards' };
let LMS = null; // the lesson being played: { sid, i, miss, cs: per-card state, xp, fin, score }
function lmVirtual(sid) {
  if (LMV[sid]) return LMV[sid];
  const m = LM_V.exec(sid), c = chById[m[1]]; if (!c || !LESSONS[c.id]) return null;
  const kind = m[2], tasks = c.sections.find(x => x.kind === 'tasks'), self = c.sections.find(x => x.kind === 'selfcheck');
  let cards = [], title = '', secs = [];
  if (kind === 't') { if (!tasks) return null; title = 'Sənin növbən'; secs = [tasks.id]; cards = tasks.tasks.map((t, i) => ({ t: 'tapşırıq', id: t.id, n: i + 1 })); }
  else if (kind === 'q') { if (!QUIZ[c.num]) return null; title = 'Fəsil sınağı'; cards = QUIZ[c.num].map(q => ({ t: 'yoxla', x: 'variant', q: `<p>${esc(q.q)}</p>`, o: q.o.map(esc), a: [q.a], e: `<p>${esc(q.e)}</p>`, qid: q.id })); }
  else {
    title = 'Təkrar'; secs = self ? [self.id] : [];
    cards = GLOSS.filter(g => g.ch.includes(c.num)).map(g => ({ t: 'kart', gid: g.id })).concat(self ? self.items.map(q => ({ t: 'kart', sq: q.id })) : []);
    if (!cards.length) return null;
  }
  cards.push({ t: 'son' });
  return (LMV[sid] = { title, num: '', secs, cards, kind });
}
// the chapter's path: its lessons in order, then tasks, quiz and review; each opens when the one before it is done
function lmNodes(cid) {
  const L = LESSONS[cid], c = chById[cid], D = LMD(), nodes = [];
  const tagsOf = cards => [['öyrən', 'Öyrən'], ['nümunə', 'Nümunə'], ['yoxla', 'Məşq'], ['növbən', 'Praktika']].filter(([t]) => cards.some(k => k.t === t)).map(x => x[1]);
  L.order.forEach(sid => { const l = L.ls[sid]; nodes.push({ id: sid, title: l.title, num: l.num, kind: secById[sid].kind === 'example' ? 'ex' : 'ls', n: l.cards.length, tags: tagsOf(l.cards) }); });
  [['t', ['Praktika']], ['q', ['Sınaq']], ['r', ['Fleş kartlar']]].forEach(([k, tags]) => { const v = lmOf(cid + ':' + k); if (v) nodes.push({ id: cid + ':' + k, title: v.title, num: '', kind: k, n: v.cards.length, tags }); });
  const q = P().quiz[c.num];
  let cur = -1;
  nodes.forEach((n, i) => {
    const r = D.l[n.id];
    n.done = !!(r && r.done) || (n.kind === 'q' && !!q);
    n.at = r && !r.done ? r.at || 0 : 0;
    n.open = i === 0 || nodes[i - 1].done || n.done;
    if (cur < 0 && !n.done && n.open) cur = i;
    if (n.kind === 'q' && q) n.score = `${q.best}/${q.n}`;
  });
  if (cur >= 0) nodes[cur].cur = true;
  return nodes;
}
function lmStreak() { const D = LMD().day, t = today(); let d = D[t] ? t : t - 1, n = 0; while (D[d]) { n++; d--; } return { n, lit: !!D[t] }; }
const lmFire = sk => `<span class="lm-fire${sk.lit ? ' lit' : ''}" role="img" aria-label="Seriya: ${sk.n} gün${sk.lit ? '' : ', bu gün hələ dərs yoxdur'}">${icon('flame')}<b>${sk.n}</b></span>`;
// "Kitab | Dərs" on the chapter screen and on its path
const lmSwitch = (cid, on) => `<div class="lm-sw" role="group" aria-label="Fəsli necə keçmək"><button data-act="open-ch" data-ch="${cid}" aria-pressed="${on === 'book'}">${icon('book')}Kitab</button><button data-act="lm-path" data-ch="${cid}" aria-pressed="${on === 'lm'}">${icon('steps')}Dərs</button></div>`;
function lmStart(sid, restart) {
  const L = lmOf(sid); if (!L) return false;
  const r = LMD().l[sid], open = !restart && r && !r.done && r.at > 0 && r.at < L.cards.length - 1;
  LMS = { sid, i: open ? r.at : 0, miss: open ? r.miss || 0 : 0, cs: {} };
  return true;
}
function lmCS(i) {
  const k = lmOf(LMS.sid).cards[i];
  if (LMS.cs[i]) return LMS.cs[i];
  const n = (k.o || k.p || []).length, idx = [...Array(n).keys()];
  let st = {};
  if (k.x === 'variant') st = { perm: shuffle(idx), pick: null };
  else if (k.x === 'seç') st = { pick: [] };
  else if (k.x === 'düz') st = { bank: shuffle(k.w.map((t, j) => ({ t, j })).concat(k.d.map(t => ({ t, j: -1 })))), put: [] };
  else if (k.x === 'cüt') st = { l: shuffle(idx), r: shuffle(idx), sel: null, got: [], bad: null, miss: 0 };
  else if (k.t === 'nümunə') st = { n: 0 };
  else if (k.t === 'kart') st = { flip: false };
  return (LMS.cs[i] = st);
}
const lmFmt = (v, dec) => v.toFixed(dec).replace('.', ',').replace('-', '−');
// a number line drawn from the parser's placeholder: xəta | qəbul | xəta with the values on each side of both boundaries
function lmLine(lo, hi, step, dec) {
  const f = v => lmFmt(v, dec), open = hi === null;
  const pair = (a, b, x, right) => `<span class="lm-nl-v" style="left:${x}%"><b class="${right ? 'ok' : 'no'}">${f(a)}</b><i></i><b class="${right ? 'no' : 'ok'}">${f(b)}</b></span>`;
  const label = open ? `${f(lo - step)} və aşağısı: xəta; ${f(lo)} və yuxarısı: qəbul` : `${f(lo - step)} və aşağısı: xəta; ${f(lo)}–${f(hi)}: qəbul; ${f(hi + step)} və yuxarısı: xəta`;
  return `<div class="lm-nl" role="img" aria-label="${esc(label)}"><div class="lm-nl-bar${open ? ' open' : ''}"><span class="no">xəta</span><span class="ok">qəbul</span>${open ? '' : '<span class="no">xəta</span>'}</div>`
    + `<div class="lm-nl-ax">${pair(lo - step, lo, open ? 100 / 3 : 25)}${open ? '' : pair(hi, hi + step, 75, true)}</div></div>`;
}
const lmBody = h => String(h || '').replace(/<div class="lm-nl" data-lo="([^"]*)" data-hi="([^"]*)" data-step="([^"]*)" data-dec="(\d+)"><\/div>/g,
  (m, lo, hi, st, dec) => lmLine(+lo, hi === '' ? null : +hi, +st, +dec));
function lmNext(sid) { const ns = lmNodes(lmCh(sid)), i = ns.findIndex(n => n.id === sid); return i >= 0 && ns[i + 1] ? ns[i + 1].id : null; }
function lmReady(k, st) {
  if (k.x === 'variant') return st.pick !== null;
  if (k.x === 'seç') return st.pick.length > 0;
  if (k.x === 'düz') return st.put.length > 0;
  return true;
}
function lmMain() {
  const k = lmOf(LMS.sid).cards[LMS.i], st = lmCS(LMS.i);
  if (k.t === 'nümunə' && st.n < k.steps.length) return { label: 'Növbəti addım', on: true };
  if (k.t === 'kart') return { label: st.flip ? 'Bilirdim' : 'Cavabı göstər', on: true };
  if (k.x === 'cüt') return { label: 'Davam', on: !!st.done };
  if (k.x && !st.done) return { label: 'Yoxla', on: lmReady(k, st) };
  if (k.t === 'yadda' || k.t === 'son') return { label: lmNext(LMS.sid) ? 'Növbəti dərs' : 'Fəsil yoluna qayıt', on: true };
  return { label: 'Davam', on: true };
}
function lmCheck(k, st) {
  if (k.x === 'variant') st.ok = st.pick === k.a[0];
  else if (k.x === 'seç') st.ok = st.pick.length === k.a.length && k.a.every(j => st.pick.includes(j));
  else if (k.x === 'düz') st.ok = st.put.length === k.w.length && st.put.every((b, j) => st.bank[b].t === k.w[j]);
  st.done = true;
  if (!st.ok) LMS.miss++;
}
const lmHasText = (A, id) => !!(A[id] && (A[id].t || '').trim());
function lmFinish() {
  const sid = LMS.sid, L = lmOf(sid), D = LMD(), r = D.l[sid] || (D.l[sid] = {}), d = today(), c = chById[lmCh(sid)];
  const first = !r.done, replay = !first && r.rep !== d;
  let xp = 0;
  if (L.kind === 'q') {
    const items = L.cards.map((k, i) => ({ k, st: LMS.cs[i] })).filter(x => x.k.qid), prev = P().quiz[c.num], best = prev ? prev.best : 0;
    const ok = items.filter(x => x.st && x.st.ok).length;
    P().quiz[c.num] = { best: Math.max(best, ok), last: ok, n: items.length, at: Date.now(), wrong: items.filter(x => !(x.st && x.st.ok)).map(x => x.k.qid) };
    Store.changed('progress');
    xp = LM_XP.quiz * Math.max(0, ok - best);
    LMS.score = { ok, n: items.length };
  } else if (L.kind === 't') {
    const A = ansDoc(c.id).a;
    L.cards.forEach(k => { if (k.id && lmHasText(A, k.id) && !D.tx[k.id]) { D.tx[k.id] = 1; xp += LM_XP.task; } });
    LMS.score = { ok: L.cards.filter(k => k.id && lmHasText(A, k.id)).length, n: L.cards.length - 1 };
  } else if (L.kind === 'r') {
    xp = first ? LM_XP.review : replay ? LM_XP.replay : 0;
    const cards = L.cards.map((k, i) => LMS.cs[i]).filter(st => st && 'know' in st);
    LMS.score = { ok: cards.filter(st => st.know).length, n: L.cards.length - 1 };
  } else {
    xp = first ? (secById[sid].kind === 'example' ? LM_XP.examples : LM_XP.lesson + (LMS.miss ? 0 : LM_XP.clean)) : replay ? LM_XP.replay : 0;
  }
  r.rep = d; r.done = r.done || Date.now(); r.at = 0; r.miss = LMS.miss;
  if (xp) { D.xp = (D.xp || 0) + xp; D.day[d] = (D.day[d] || 0) + xp; }
  const days = Object.keys(D.day).map(Number).sort((a, b) => a - b); // the day log only needs the recent streak
  days.slice(0, Math.max(0, days.length - 400)).forEach(k => { delete D.day[k]; });
  Store.changed('lm');
  const p = P(); let ch = false;
  if (L.kind !== 't' || LMS.score.ok === LMS.score.n) L.secs.forEach(id => { if (!p.learned[id]) { p.learned[id] = Date.now(); ch = true; } });
  if (ch) Store.changed('progress');
  LMS.xp = xp; LMS.fin = true;
}
function lmSave() {
  if (/^[qr]$/.test(lmOf(LMS.sid).kind || '')) return; // quiz and review always start over: their answers live in memory only
  const r = LMD().l[LMS.sid] || (LMD().l[LMS.sid] = {});
  r.at = LMS.i; r.miss = LMS.miss; Store.changed('lm', 2500);
}
function lmAdvance() {
  const L = lmOf(LMS.sid);
  LMS.i++;
  if (/^(yadda|son)$/.test(L.cards[LMS.i].t)) lmFinish(); else lmSave();
  lmRedraw('card');
}
function lmGo() {
  const L = lmOf(LMS.sid), k = L.cards[LMS.i], st = lmCS(LMS.i), m = lmMain();
  if (!m.on) return;
  if (k.t === 'nümunə' && st.n < k.steps.length) { st.n++; lmRedraw('step'); return; }
  if (k.t === 'kart') { if (!st.flip) { st.flip = true; lmRedraw('step'); } else lmKnow(true); return; }
  if (k.x && k.x !== 'cüt' && !st.done) { lmCheck(k, st); lmRedraw('fb'); return; }
  if (k.t === 'yadda' || k.t === 'son') { const nx = lmNext(LMS.sid); if (nx) { lmStart(nx); S.params = { sid: nx }; lmRedraw('card'); } else lmClose(); return; }
  lmAdvance();
}
// a flash card: a term moves through the same boxes as on the cards page; a self-check question only counts
function lmKnow(v) {
  const k = lmOf(LMS.sid).cards[LMS.i], st = lmCS(LMS.i);
  st.know = v;
  if (k.gid) {
    const cs = Store.doc('cards').c, t = today(), e = cs[k.gid] || [0, t];
    cs[k.gid] = v ? [clamp((e[0] || 0) + 1, 1, 5), t + INTERVAL[clamp((e[0] || 0) + 1, 1, 5)]] : [1, t + 1];
    Store.changed('cards');
  }
  lmAdvance();
}
function lmClose() {
  if (LMS && !LMS.fin) lmSave();
  const cid = lmCh(S.params.sid), prev = S.stack[S.stack.length - 1];
  if (prev && (prev.view === 'lmpath' || prev.view === 'reader')) back(); else go('lmpath', { ch: cid }, { tab: 'book', push: false });
}
function lmChoiceHTML(k, st) {
  const done = !!st.done;
  if (k.x === 'variant') return `<div class="lm-opts" role="radiogroup" aria-label="Variantlar">${st.perm.map(j => {
    const cls = !done ? (st.pick === j ? ' sel' : '') : j === k.a[0] ? ' ok' : st.pick === j ? ' no' : ' dim';
    return `<button class="lm-opt${cls}" role="radio" aria-checked="${st.pick === j}" data-act="lm-opt" data-j="${j}"${done ? ' disabled' : ''}>${k.o[j]}</button>`;
  }).join('')}</div>`;
  if (k.x === 'seç') {
    const len = Math.max(...k.o.map(t => t.replace(/<[^>]+>/g, '').length)), cols = len <= 6 ? 3 : len <= 14 ? 2 : 1;
    return `<div class="lm-grid" style="--cols:${cols}" role="group" aria-label="Bir və ya bir neçəsini seç">${k.o.map((t, j) => {
      const on = st.pick.includes(j), right = k.a.includes(j);
      const cls = !done ? (on ? ' sel' : '') : right ? (on ? ' ok' : ' ok miss') : on ? ' no' : ' dim';
      return `<button class="lm-tile${cls}" aria-pressed="${on}" data-act="lm-tile" data-j="${j}"${done ? ' disabled' : ''}>${t}</button>`;
    }).join('')}</div>`;
  }
  if (k.x === 'düz') return `<div class="lm-ans${done ? (st.ok ? ' ok' : ' no') : ''}" aria-label="Cavab">${st.put.map(b => `<button class="lm-word" data-act="lm-wb" data-j="${b}"${done ? ' disabled' : ''}>${st.bank[b].t}</button>`).join('') || '<span class="lm-ans-e">Sözlərə toxun — burada sıra ilə düzülsün</span>'}</div>
    <div class="lm-bank" role="group" aria-label="Sözlər">${st.bank.map((w, b) => st.put.includes(b) ? `<span class="lm-word used" aria-hidden="true">${w.t}</span>` : `<button class="lm-word" data-act="lm-w" data-j="${b}"${done ? ' disabled' : ''}>${w.t}</button>`).join('')}</div>`;
  if (k.x === 'cüt') {
    const side = (ord, s) => ord.map(j => {
      const got = st.got.includes(j), bad = st.bad && st.bad[s] === j;
      const cls = got ? ' got' : bad ? ' no' : s === 0 && st.sel === j ? ' sel' : '';
      return `<button class="lm-pair${cls}" data-act="${s ? 'lm-pr' : 'lm-pl'}" data-j="${j}"${got ? ' disabled' : ''} aria-pressed="${s === 0 && st.sel === j}">${k.p[j][s]}</button>`;
    }).join('');
    return `<div class="lm-pairs"><div class="lm-col" role="group" aria-label="Sol sütun">${side(st.l, 0)}</div><div class="lm-col" role="group" aria-label="Sağ sütun">${side(st.r, 1)}</div></div>`;
  }
  return '';
}
const lmEndHead = (title, chips) => `<div class="lm-done"><span class="lm-badge">${icon('check')}</span><h2 class="lm-h" tabindex="-1">${title}</h2>
  <div class="lm-chips">${LMS.xp ? `<span class="lm-xp">+${LMS.xp} XP</span>` : '<span class="lm-xp off">Bu dəfə XP yoxdur</span>'}${chips}</div></div>`;
const lmRow = (act, ic, b, small) => `<button class="lm-row" ${act}>${icon(ic)}<span><b>${b}</b><small>${small}</small></span>${icon('chev')}</button>`;
function lmCardHTML(k, st) {
  const sid = LMS.sid, L = lmOf(sid), c = chById[lmCh(sid)];
  if (k.t === 'öyrən') return `<h2 class="lm-h" tabindex="-1">${k.h}</h2><div class="prose lm-prose">${lmBody(k.b)}</div>
    <button class="lm-help ai-only" data-act="ai" data-mode="simple" data-sec="${sid}">${icon('help')}Anlamadım — Claude izah etsin</button>`;
  if (k.t === 'nümunə') return `<h2 class="lm-h" tabindex="-1">${esc(secById[k.sec].kind === 'example' ? secById[k.sec].title.replace(/^Həll olunmuş nümunə\s*\d*\s*—?\s*/, 'Nümunə: ') : 'Həll olunmuş nümunə')}</h2>
    <div class="lm-task prose lm-prose">${k.task}</div>
    ${st.n ? `<ol class="lm-steps">${k.steps.slice(0, st.n).map((u, j) => `<li${j === st.n - 1 ? ' class="new"' : ''}><span class="lm-sn">${j + 1}</span><div class="prose lm-prose">${u}</div></li>`).join('')}</ol>` : `<p class="lm-think">${icon('bulb')}Əvvəlcə özün fikirləş: necə həll edərdin? Sonra həlli addım-addım aç.</p>`}`;
  if (k.t === 'yadda') {
    const s = secById[sid], ans = k.try && s.x;
    return `${lmEndHead('Dərs bitdi', LMS.miss ? `<span class="lm-chip">${LMS.miss} səhv</span>` : '<span class="lm-chip">Səhvsiz</span>')}
      <div class="lm-keys"><h3>Yadda saxla</h3><ol>${k.keys.map(x => `<li>${x}</li>`).join('')}</ol></div>
      <div class="lm-rows">
        ${lmRow(`data-act="lm-deep" data-sec="${sid}"`, 'book', 'Dərindən oxu', s.x ? 'bölmənin tam mətni və dərin qatı' : 'kitabda həll olunmuş nümunələr')}
        ${ans ? `<details class="lm-row lm-try"><summary>${icon('pencil')}<span><b>Yazılı tapşırıq</b><small>cavabını yaz, açarla və ya Claude ilə yoxla</small></span>${icon('chev', 'chev')}</summary>
          <div class="lm-try-b"><div class="prose lm-prose">${s.x.ex.try}</div>${miniAnswerHTML(c, s)}</div></details>` : ''}
        ${lmRow('data-act="lm-again"', 'refresh', 'Yenidən keç', 'dərsi başdan, kartları təzə qarışdırılmış')}
      </div>`;
  }
  if (k.t === 'tapşırıq') {
    const t = taskById[k.id].t;
    return `<h2 class="lm-h" tabindex="-1">Tapşırıq ${k.n} / ${L.cards.length - 1}</h2><div class="prose lm-prose">${t.html}</div>
      <p class="lm-hint">Cavabın avtomatik saxlanılır. Əvvəl özün yaz, sonra nümunə cavabla müqayisə et<span class="ai-only"> və ya Claude-a yoxlat</span>. Yazmadan da keçə bilərsən.</p>
      <div class="lm-task-a">${taskAnswerHTML(c, t)}</div>`;
  }
  if (k.t === 'kart') {
    const g = k.gid && glById[k.gid], q = k.sq && selfById[k.sq].q;
    const front = g ? `<div class="lm-fc-t"><b lang="en">${esc(g.en)}</b><span>${esc(g.az)}</span></div>` : `<div class="lm-fc-q prose lm-prose">${q.html}</div>`;
    const back = !st.flip ? '' : `<div class="lm-fc-b prose lm-prose" role="status">${g ? `<p>${esc(g.def)}</p>${g.say ? `<p class="lm-fc-say"><b>Müsahibədə:</b> ${esc(g.say)}</p>` : ''}` : (q.ans ? mdToHtml(q.ans.a) : '')}</div>
      <button class="lm-help" data-act="lm-know" data-v="0">${icon('x')}Bilmirdim</button>`;
    return `<p class="lm-fc-k">${g ? 'Termin' : 'Özünü yoxla'}</p><div class="lm-h lm-fc" role="heading" aria-level="2" tabindex="-1">${front}</div>${back}${st.flip ? '' : '<p class="lm-hint">Əvvəl özün xatırla, sonra cavabı aç.</p>'}`;
  }
  if (k.t === 'son') {
    const sc = LMS.score || { ok: 0, n: 0 };
    if (L.kind === 'q') {
      const pass = sc.ok / sc.n >= .7;
      return `${lmEndHead('Sınaq bitdi', `<span class="lm-chip">${sc.ok} / ${sc.n} düzgün</span>`)}
        <p class="lm-sum">${pass ? 'Fəslin əsas fikirlərini bilirsən. Nəticən fəsil testinə də yazıldı.' : 'Səhv etdiyin suallara aid dərsləri bir də keç, sonra sınağı təkrarla. Nəticən fəsil testinə yazıldı.'}</p>
        <div class="lm-rows">${lmRow('data-act="lm-again"', 'refresh', 'Yenidən keç', 'suallar və variantlar təzə qarışdırılır')}</div>`;
    }
    if (L.kind === 't') return `${lmEndHead('Tapşırıqlar bitdi', `<span class="lm-chip">${sc.ok} / ${sc.n} cavab</span>`)}
      <p class="lm-sum">${sc.ok < sc.n ? 'Cavab yazmadığın tapşırıqlara istənilən vaxt qayıda bilərsən: hər yeni cavab +10 XP.' : 'Hər tapşırığa cavab yazdın. Nümunə cavabla müqayisə etməyi unutma.'}</p>
      <div class="lm-rows">${lmRow(`data-act="goto-sec" data-sec="${L.secs[0]}"`, 'book', 'Kitabda aç', 'tapşırıqlar, cavab açarı və Claude rəyi bir səhifədə')}${lmRow('data-act="lm-again"', 'refresh', 'Yenidən keç', 'tapşırıqlara bir də bax')}</div>`;
    return `${lmEndHead('Təkrar bitdi', `<span class="lm-chip">${sc.ok} / ${sc.n} bilirdin</span>`)}
      <p class="lm-sum">${sc.ok < sc.n ? 'Bilmədiyin terminlər fleş kartlarda sabah yenə qarşına çıxacaq.' : 'Hamısını bilirdin. Terminlər fleş kartlarda getdikcə daha seyrək qarşına çıxacaq.'}</p>
      <div class="lm-rows">${lmRow('data-act="cards"', 'cards', 'Bütün fleş kartlar', 'bütün kitabın terminləri, aralıqlı təkrar')}${lmRow('data-act="lm-again"', 'refresh', 'Yenidən keç', 'kartlar başdan')}</div>`;
  }
  return `<div class="lm-q prose lm-prose" tabindex="-1">${k.q}</div>${k.x === 'seç' ? '<p class="lm-hint">Düzgün olanların hamısını seç.</p>' : k.x === 'düz' ? '<p class="lm-hint">Sözləri düzgün sıraya düz.</p>' : k.x === 'cüt' ? '<p class="lm-hint">Soldan birini, sonra sağdan cütünü seç.</p>' : ''}${lmChoiceHTML(k, st)}`;
}
function lmFbHTML(k, st) {
  if (k.x === 'cüt') return st.done ? `<div class="lm-fb ok" role="status"><b>${icon('check')}${st.miss ? `Hamısı tapıldı · ${st.miss} səhv` : 'Düzdür! Hamısı tapıldı'}</b>${k.e ? `<div class="prose lm-prose">${k.e}</div>` : ''}</div>` : '<div class="lm-fb" role="status"></div>';
  if (!k.x || !st.done) return '<div class="lm-fb" role="status"></div>';
  const right = k.x === 'düz' && !st.ok ? `<p class="lm-right"><b>Düzgün sıra:</b> ${k.w.join(' ')}</p>` : '';
  return `<div class="lm-fb ${st.ok ? 'ok' : 'no'}" role="status"><b>${icon(st.ok ? 'check' : 'refresh')}${st.ok ? 'Düzdür!' : 'Bir də bax.'}</b>${right}<div class="prose lm-prose">${k.e}</div></div>`;
}
function lmPlayHTML() {
  const L = lmOf(LMS.sid), k = L.cards[LMS.i], st = lmCS(LMS.i), n = L.cards.length, m = lmMain(), c = chById[lmCh(LMS.sid)];
  const kick = L.kind === 'q' && k.t !== 'son' ? 'Sınaq' : LM_KIND[k.t];
  return `<div class="lm lm-play" data-part="${partId(c)}" data-card="${k.t}"${k.x ? ` data-x="${k.x}"` : ''}>
    <div class="lm-top"><button class="lm-x" data-act="lm-close" aria-label="Dərsi bağla">${icon('x')}</button>
      <div class="lm-seg" role="progressbar" aria-label="Dərsin kartları" aria-valuemin="1" aria-valuemax="${n}" aria-valuenow="${LMS.i + 1}">${L.cards.map((_, j) => `<i${j < LMS.i || LMS.fin ? ' class="on"' : j === LMS.i ? ' class="cur"' : ''}></i>`).join('')}</div>${lmFire(lmStreak())}</div>
    <div class="lm-kick"><span class="lm-kt">${kick}</span><span>${L.num || kick !== L.title ? esc(L.num || L.title) + ' · ' : ''}${LMS.i + 1} / ${n}</span></div>
    <article class="lm-card" aria-live="off">${lmCardHTML(k, st)}</article>
    <div class="lm-foot">${lmFbHTML(k, st)}<button class="lm-go" data-act="lm-go"${m.on ? '' : ' disabled'}>${m.label}</button></div>
  </div>`;
}
function vLmPlay(v) {
  const sid = S.params.sid;
  if (!LMS || LMS.sid !== sid) { if (!lmStart(sid)) { S.view = 'home'; vHome(v); return; } }
  setHeader({ back: true, kicker: 'Dərs', name: lmOf(sid).title });
  v.innerHTML = lmPlayHTML();
}
function lmNodeHTML(n, i, all) {
  const st = n.done ? 'done' : n.cur ? 'cur' : n.open ? 'open' : 'lock';
  const ic = n.done ? icon('check') : !n.open ? icon('lock') : n.num ? `<span>${esc(n.num.split('.').pop())}</span>` : icon(LM_NODE_IC[n.kind]);
  const prev = i ? all[i - 1] : null, state = n.done ? 'bitib' : n.open ? (n.at ? `${n.at} / ${n.n} kart` : 'açıqdır') : `kilidli: əvvəlcə «${prev.title}»`;
  return `<li class="lm-node ${st}"><span class="lm-dot" aria-hidden="true">${ic}</span>
    <div class="lm-nb"><button class="lm-nt" data-act="lm-node" data-sec="${n.id}"${n.open ? '' : ' aria-disabled="true"'} aria-label="${esc((n.num ? n.num + ' ' : '') + n.title + ', ' + state)}"><span class="lm-nn">${esc(n.num || '')}</span><b>${esc(n.title)}</b>${n.score ? `<span class="lm-ns">${n.score}</span>` : ''}</button>
      <span class="lm-tags">${n.tags.map(t => `<span>${t}</span>`).join('')}</span>
      ${n.cur ? `<div class="lm-ncard"><div class="lm-nbar" role="img" aria-label="${n.at} / ${n.n} kart"><i style="width:${pct(n.at, n.n)}%"></i></div><span class="lm-ncount">${n.at} / ${n.n} kart</span>
        <button class="lm-go" data-act="lm-node" data-sec="${n.id}">${n.at ? 'Davam et' : 'Başla'}</button></div>` : ''}
    </div></li>`;
}
function vLmPath(v) {
  const c = chById[S.params.ch];
  if (!c || !LESSONS[c.id]) { S.view = 'reader'; S.params = { ch: c ? c.id : 'c0' }; vReader(v); return; }
  setHeader({ back: true, kicker: `Fəsil ${pad2(c.num)} · Dərs`, name: c.title });
  document.body.dataset.part = partId(c);
  const nodes = lmNodes(c.id), done = nodes.filter(n => n.done).length, D = LMD();
  v.innerHTML = `<div class="lm lm-path" data-part="${partId(c)}">${lmSwitch(c.id, 'lm')}
    <header class="lm-ph"><div class="lm-pk">Fəsil ${pad2(c.num)}</div><h1 class="lm-pt">${esc(c.title)}</h1>
      <div class="lm-pm"><div class="lm-meter" role="progressbar" aria-label="Fəslin dərsləri" aria-valuemin="0" aria-valuemax="${nodes.length}" aria-valuenow="${done}"><i style="width:${pct(done, nodes.length)}%"></i></div>
        <b class="lm-pc">${done} / ${nodes.length}</b>${lmFire(lmStreak())}<span class="lm-pxp">${D.xp || 0} XP</span></div></header>
    <ol class="lm-nodes">${nodes.map(lmNodeHTML).join('')}</ol></div>`;
}
// redraw the player in place: a new card scrolls up and moves focus to its heading; a pick keeps focus on the same control
function lmRedraw(how) {
  const v = $('#view'), a = document.activeElement, key = a && a.dataset && a.dataset.act ? `[data-act="${a.dataset.act}"]${a.dataset.j !== undefined ? `[data-j="${a.dataset.j}"]` : ''}` : null;
  v.innerHTML = lmPlayHTML();
  if (how === 'card') { window.scrollTo(0, 0); const h = $('.lm-card .lm-h, .lm-card .lm-q', v); if (h) h.focus({ preventScroll: true }); return; }
  if (how === 'fb' || how === 'step') {
    const t = how === 'fb' ? $('.lm-fb', v) : $('.lm-steps li.new, .lm-fc-b', v);
    if (t) requestAnimationFrame(() => t.scrollIntoView({ block: 'nearest', behavior: DGA_RM.matches ? 'auto' : 'smooth' }));
    const g = $('.lm-go', v); if (g && !g.disabled) g.focus({ preventScroll: true });
    return;
  }
  const back = key && $(key, v); if (back && !back.disabled) back.focus({ preventScroll: true }); else { const g = $('.lm-go', v); if (g && !g.disabled) g.focus({ preventScroll: true }); }
}
function lmAct(act, d) {
  const k = lmOf(LMS.sid).cards[LMS.i], st = lmCS(LMS.i), j = +d.j;
  if (st.done && act !== 'lm-pl' && act !== 'lm-pr') return;
  if (act === 'lm-opt') st.pick = j;
  else if (act === 'lm-tile') { const p = st.pick.indexOf(j); if (p >= 0) st.pick.splice(p, 1); else st.pick.push(j); }
  else if (act === 'lm-w') { if (!st.put.includes(j)) st.put.push(j); }
  else if (act === 'lm-wb') st.put.splice(st.put.indexOf(j), 1);
  else if (act === 'lm-pl') { if (st.done || st.got.includes(j)) return; st.sel = st.sel === j ? null : j; st.bad = null; }
  else if (act === 'lm-pr') {
    if (st.done || st.got.includes(j) || st.sel === null) { if (st.sel === null && !st.done) toast('Əvvəlcə sol sütundan birini seç.'); return; }
    if (st.sel === j) { st.got.push(j); st.sel = null; st.bad = null; if (st.got.length === k.p.length) { st.done = true; st.ok = !st.miss; LMS.miss += st.miss; } }
    else {
      st.miss++; st.bad = [st.sel, j]; st.sel = null;
      clearTimeout(lmAct.t); lmAct.t = setTimeout(() => { if (st.bad) { st.bad = null; if (S.view === 'lmplay') lmRedraw(); } }, 650);
    }
    lmRedraw(st.done ? 'fb' : null); return;
  }
  lmRedraw();
}
// the lessons on the progress page: XP, streak, finished path nodes, and the chapter to go on with
function lmProgressHTML() {
  const cs = MAIN.filter(c => LESSONS[c.id]); if (!cs.length) return '';
  const all = cs.map(c => { const ns = lmNodes(c.id); return { c, n: ns.length, d: ns.filter(x => x.done).length, on: ns.some(x => x.done || x.at) }; });
  const sum = k => all.reduce((a, x) => a + x[k], 0), sk = lmStreak(), open = all.filter(x => x.d < x.n), nx = open.find(x => x.on) || open[0];
  return `<section class="block lm-prog"><div class="block-h"><h2>Dərslər</h2><span class="muted" style="font-size:13px">${sum('d')} / ${sum('n')} addım</span></div>
    <div class="tiles">
      <div class="tile"><div class="lb">Xal</div><div class="vl">${LMD().xp}<small> XP</small></div><div class="muted" style="font-size:12.5px;margin-top:2px">dərs, tapşırıq və sınaqlardan</div></div>
      <div class="tile"><div class="lb">Seriya</div><div class="vl">${sk.n}<small> gün</small></div><div class="muted" style="font-size:12.5px;margin-top:2px">${sk.lit ? 'bu gün də dərs keçmisən' : sk.n ? 'bu gün bir dərs keç, seriya qalsın' : 'bir dərs bitir, seriya başlasın'}</div></div>
    </div>
    ${nx ? `<button class="quizcta" style="margin-top:10px" data-act="lm-path" data-ch="${nx.c.id}">${icon('steps')}<div style="flex:1;min-width:0;text-align:left"><b>${nx.on ? 'Dərslərə davam et' : 'Dərslərə başla'}</b><span>Fəsil ${nx.c.num} · ${esc(nx.c.title)} · ${nx.d} / ${nx.n}</span></div>${icon('arrow')}</button>` : ''}</section>`;
}
function lmNodeOpen(sid) {
  const cid = lmCh(sid), ns = lmNodes(cid), i = ns.findIndex(n => n.id === sid);
  if (i < 0) return;
  if (!ns[i].open) { toast(`Əvvəlcə «${ns[i - 1].title}» dərsini bitir.`); return; }
  LMS = null; go('lmplay', { sid }, { tab: 'book' });
}

/* =========================================================
   7. Sheets
   ========================================================= */
let sheetEl = null, sheetOnClose = null;
function openSheet(html, cls, onClose) {
  closeSheet();
  sheetEl = document.createElement('div');
  sheetEl.className = 'sheet' + (cls ? ' ' + cls : '');
  sheetEl.setAttribute('role', 'dialog'); sheetEl.setAttribute('aria-modal', 'true');
  sheetEl.innerHTML = `<div class="sheet-bg" data-act="sheet-close"></div><div class="sheet-panel"><div class="sheet-grab"></div>${html}</div>`;
  document.body.appendChild(sheetEl);
  document.body.style.overflow = 'hidden';
  sheetOnClose = onClose || null;
  return sheetEl;
}
function closeSheet() {
  if (!sheetEl) return;
  const cb = sheetOnClose; sheetOnClose = null;
  sheetEl.remove(); sheetEl = null; document.body.style.overflow = '';
  if (cb) cb();
}
function sheetHead(kicker, title) {
  return `<div class="sheet-head"><div class="t"><div class="kicker">${esc(kicker)}</div><h3>${esc(title)}</h3></div><button class="ibtn" data-act="sheet-close" aria-label="Bağla">${icon('x')}</button></div>`;
}

/* TOC */
function openToc() {
  const c = chById[S.params.ch]; if (!c) return;
  const L = P().learned;
  openSheet(sheetHead(c.num ? 'Fəsil ' + pad2(c.num) : 'Mündəricat', c.title) +
    `<div class="sheet-body"><div class="toc">${c.sections.map(s => `<button data-act="toc-go" data-sec="${s.id}"><span class="n">${esc(s.num || kindTag(s))}</span><span>${esc(s.title)}</span><span class="ok">${L[s.id] ? icon('check') : ''}</span></button>`).join('')}</div></div>`);
}

/* settings */
function openSettings() {
  const p = PREF();
  const seg = (name, val, label) => `<button data-act="pref" data-k="${name}" data-v="${val}" aria-pressed="${String(p[name] === val)}">${label}</button>`;
  openSheet(sheetHead('Ayarlar', PWA ? 'Oxu, Claude və məlumatlar' : 'Oxu və görünüş') + `<div class="sheet-body">
    <div class="set-row"><div class="lb">Mövzu</div><div class="seg">${seg('theme', 'system', 'Sistem')}${seg('theme', 'light', 'İşıqlı')}${seg('theme', 'dark', 'Qaranlıq')}</div></div>
    <div class="set-row"><div class="lb">Mətnin ölçüsü</div><div class="fsctl"><button class="btn sm" data-act="fs" data-d="-1" aria-label="Kiçilt">A−</button><span class="v">${p.fs}px</span><button class="btn sm" data-act="fs" data-d="1" aria-label="Böyüt">A+</button></div>
      <div class="prose" style="font-size:${p.fs}px;margin-top:4px">Test defektlərin varlığını göstərir, yoxluğunu yox.</div></div>
    <div class="set-row"><div class="lb">İzah səviyyəsi</div><div class="seg">${seg('lvl', 'short', 'Qısa')}${seg('lvl', 'std', 'Standart')}${seg('lvl', 'deep', 'Dərin')}</div>
      <div class="ds">Qısa — əsas fikirlər; Standart — kitabın mətni; Dərin — mətn, “Dərindən” qatı və mini-nümunə açıq. Hər bölmədə ayrıca da dəyişmək olar.</div></div>
    <div class="set-row"><div class="lb">Fleş kartların istiqaməti</div><div class="seg">${seg('dir', 'en', 'İngiliscə → az')}${seg('dir', 'az', 'Az → ingiliscə')}</div></div>
    ${PWA ? pwaClaudeRow() + pwaDataRow() + pwaAppRow() : `<div class="set-row"><div class="lb">Claude</div><div class="ds">${AI.state === 'on' ? 'Aktivdir: Claude Opus 5.5, maksimum düşünmə (high). Hər sorğu öz Claude limitindən istifadə edir; ilk sorğuda icazə soruşulur.' : AI.state === 'pending' ? 'Yoxlanılır…' : 'Bu görünüşdə əlçatan deyil. Kitab, testlər və kartlar AI olmadan da işləyir.'}</div></div>
    <div class="set-row"><div class="lb">Saxlama</div><div class="ds">${Store.remote && !Store.readOnly ? 'İrəliləyiş, qeydlər, işarələr və cavablar hesabında saxlanılır — telefonda və kompüterdə eyni görünür.' : 'Hazırda yalnız bu brauzerdə saxlanılır.'}</div></div>`}
  </div>`);
  if (PWA) PWA.persisted().then(ok => { const el = $('#persist-st'); if (el && ok) el.textContent = ' Brauzer bu məlumatları daimi saxlayır.'; });
}
function refreshSettings() { if (sheetEl && $('.sheet-head .kicker', sheetEl) && $('.sheet-head .kicker', sheetEl).textContent === 'Ayarlar') { openSettings(); } }

/* offline app: Claude key, backups, install/update */
const fmtN = n => String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
const keyFormHTML = () => `<div class="keyrow"><input type="password" id="apikey" placeholder="sk-ant-…" autocomplete="off" autocapitalize="off" autocorrect="off" spellcheck="false" aria-label="Anthropic API açarı"><button class="btn sm primary" data-act="key-save">Yoxla və saxla</button></div>
  <div class="ds" id="keymsg">Açarı <a href="https://platform.claude.com/settings/keys" target="_blank" rel="noopener">platform.claude.com/settings/keys</a> səhifəsində yarat (“sk-ant-” ilə başlayır). Açar yalnız bu cihazda saxlanılır və yalnız api.anthropic.com-a göndərilir. Xərc API hesabından çıxılır — claude.ai abunəliyindən ayrıdır.</div>`;
function pwaClaudeRow() {
  const c = PWA.cfg(), has = PWA.hasKey(), u = c.usage;
  const segM = PWA.MODELS.map(m => `<button data-act="ai-model" data-v="${m[0]}" aria-pressed="${String(c.model === m[0])}">${esc(m[1])}</button>`).join('');
  const segE = PWA.EFFORTS.map(m => `<button data-act="ai-effort" data-v="${m[0]}" aria-pressed="${String(c.effort === m[0])}">${esc(m[1])}</button>`).join('');
  const art = `<div class="row"><a class="btn sm${has ? ' ghost' : ''}" href="${esc(PWA.artifactLink(artHash()))}" target="_blank" rel="noopener">claude.ai versiyasını aç${icon('ext')}</a></div>`;
  const tuning = `<div class="lb2">Model</div><div class="seg">${segM}</div>
    <div class="lb2">Düşünmə dərinliyi</div><div class="seg">${segE}</div>
    <div class="ds">Opus 5.5 — ən güclü; Sonnet 5.5 — təxminən iki dəfə ucuz; Haiku 5.5 — ən sürətli və ən ucuz. “Maksimum” daha dərin düşünür, amma daha yavaş və baha olur.</div>
    <div class="ds">Bu cihazda: ${fmtN(u.n)} sorğu · ${fmtN(u.inp)} giriş + ${fmtN(u.out)} çıxış token${u.n ? ` · <button class="linkbtn" data-act="usage-reset">sıfırla</button>` : ''}</div>`;
  // no key: claude.ai is the way; the API key stays available but folded away
  if (!has) return `<div class="set-row" id="set-claude"><div class="lb">Claude</div>
    <div class="ds">Claude düymələri claude.ai versiyasını eyni bölmədə açır və eyni əməliyyatı başladır. Claude orada öz claude.ai hesabınla işləyir — API açarı lazım deyil.</div>
    ${art}
    <details class="keyopt"><summary>Əlavə: öz API açarınla bu tətbiqin içində</summary>${keyFormHTML()}${tuning}</details></div>`;
  return `<div class="set-row" id="set-claude"><div class="lb">Claude</div>
    <div class="ds">Qoşulub — açar ${esc(PWA.keyHint())}. Claude bu tətbiqin içində, internet olanda işləyir.</div>
    <div class="row"><button class="btn sm ghost" data-act="key-del">${icon('trash')}Açarı sil</button></div>
    ${tuning}
    ${art}</div>`;
}
function pwaDataRow() {
  return `<div class="set-row"><div class="lb">Məlumatlar</div>
    <div class="ds">İrəliləyiş, qeydlər, işarələr və cavablar yalnız bu cihazda saxlanılır. Telefonu dəyişməzdən və ya brauzer məlumatlarını silməzdən əvvəl ixrac et.<span id="persist-st"></span></div>
    <div class="row"><button class="btn sm" data-act="data-export">${icon('download')}İxrac et (.json)</button><button class="btn sm ghost" data-act="data-import">${icon('upload')}İdxal et</button></div></div>`;
}
function pwaAppRow() {
  const s = PWA.sw, inst = PWA.installState();
  const off = !s.supported ? 'Bu ünvanda offline rejim işləmir: tətbiqi HTTPS saytından aç (README faylına bax).'
    : s.ready ? 'Offline hazırdır: bütün kitab bu cihazda saxlanılıb.' : s.error ? 'Offline yaddaşı qurmaq alınmadı: ' + s.error : 'Offline üçün hazırlanır…';
  const instTxt = inst === 'installed' ? 'Tətbiq kimi quraşdırılıb.' : inst === 'ios' ? 'Quraşdırmaq üçün: Safari-də Paylaş düyməsi → “Ana ekrana əlavə et” (Add to Home Screen).' : 'Quraşdırmaq üçün brauzer menyusunda “Tətbiqi quraşdır” (Install app) və ya “Ana ekrana əlavə et” (Add to Home screen) seç.';
  return `<div class="set-row" id="set-app"><div class="lb">Tətbiq</div>
    <div class="ds">${esc(off)}</div>
    ${!s.supported ? '' : inst === 'prompt' ? `<div class="row"><button class="btn sm primary" data-act="pwa-install">${icon(onPC() ? 'monitor' : 'phone')}Tətbiq kimi quraşdır</button></div>` : `<div class="ds">${esc(instTxt)}</div>`}
    <div class="ds">Versiya ${esc(PWA.VERSION)}${s.reg ? ` · <button class="linkbtn" data-act="pwa-update">yeniləməni yoxla</button>` : ''}</div></div>`;
}
function refreshPwaRow(id) {
  const el = document.getElementById(id); if (!el || !PWA) return;
  el.outerHTML = id === 'set-app' ? pwaAppRow() : pwaClaudeRow();
}
function openClaudeSetup(ctx) {
  ctx = ctx || {};
  const link = PWA.artifactLink(ctx.hash || artHash());
  const kind = COPY[ctx.copyKind] ? ctx.copyKind : 'answer';
  openSheet(sheetHead('Claude', 'Claude-u necə qoşaq?') + `<div class="sheet-body">
    <p class="setup-lead">Kitab, testlər və kartlar internetsiz işləyir. Claude isə internet tələb edir — iki yol var:</p>
    <div class="card setup"><div class="kicker">1 · <span lang="en">claude.ai</span> versiyasında — açarsız</div>
      <p>Eyni interaktiv kitab claude.ai-da açılır və Claude orada öz claude.ai hesabınla işləyir. Oradakı irəliləyiş bu tətbiqdən ayrıca saxlanılır.</p>
      <div class="row">${ctx.copy ? `<button class="btn sm" data-act="copy-ans">${icon('copy')}${COPY[kind][1]} kopyala</button>` : ''}<a class="btn sm primary" href="${esc(link)}" target="_blank" rel="noopener">claude.ai-da aç${icon('ext')}</a></div></div>
    <div class="card setup"><div class="kicker">2 · Burada, öz API açarınla</div>
      <p>Cavablar bu tətbiqin içində gəlir. Açarı Anthropic Console-da yaradırsan; ödəniş claude.ai abunəliyindən ayrı, API hesabından çıxılır.</p>
      ${keyFormHTML()}</div>
  </div>`, '', () => { PENDING = null; });
  PENDING = ctx.resume || null;
  sheetEl._answer = ctx.copy || '';
  sheetEl._copyKind = kind;
}
async function saveKey(btn) {
  const inp = $('#apikey'), msg = $('#keymsg');
  const k = (inp && inp.value || '').trim();
  if (!k) { if (inp) inp.focus(); return; }
  if (!/^sk-ant-/.test(k)) { if (msg) msg.innerHTML = '<span class="bad">Bu, Anthropic API açarına oxşamır: açar “sk-ant-” ilə başlayır.</span>'; return; }
  const label = btn.innerHTML; btn.disabled = true; btn.textContent = 'Yoxlanılır…';
  const r = await PWA.testKey(k);
  btn.disabled = false; btn.innerHTML = label;
  if (!r.ok && (r.code === 'auth' || r.code === 'permission')) { if (msg) msg.innerHTML = `<span class="bad">${esc(aiErr(r))}</span>`; return; }
  PWA.setKey(k); if (inp) inp.value = '';
  AI.modelNote = PWA.modelLabel();
  toast(r.ok ? 'Claude qoşuldu.' : 'Açar saxlanıldı, amma yoxlamaq alınmadı (' + (r.code === 'offline' ? 'internet yoxdur' : 'şəbəkə xətası') + ').');
  const resume = PENDING; PENDING = null;
  if (resume) { closeSheet(); if (S.view === 'tutor' && !S.tutorBusy && !S.rpBusy) rerender(); resume(); return; }
  refreshPwaRow('set-claude');
  if (S.view === 'tutor' && !S.tutorBusy && !S.rpBusy) rerender();
}
const IMPORT_KEY = /^(progress|prefs|cards|checks|chat|roleplay|iv|pw|en|bh|lm|notes-[a-z0-9]+|ans-[a-z0-9]+|hl-[a-z0-9]+)$/;
async function exportData() {
  const docs = {};
  lsKeys().forEach(k => { if (IMPORT_KEY.test(k)) docs[k] = Store.doc(k); });
  Object.keys(Store.docs).forEach(k => { if (IMPORT_KEY.test(k)) docs[k] = Store.docs[k]; });
  const out = { app: 'qa-kitab', format: 1, exported: new Date().toISOString(), version: PWA.VERSION, docs };
  const name = 'qa-kitab-ireliles-' + new Date().toISOString().slice(0, 10) + '.json';
  const r = await PWA.saveFile(name, JSON.stringify(out, null, 1));
  if (r === 'downloaded') toast('Fayl yükləndi: ' + name);
  else if (r === 'shared') toast('Fayl paylaşıldı.');
}
async function importData() {
  const txt = await PWA.pickFile(); if (txt == null) return;
  let j = null; try { j = JSON.parse(txt); } catch (e) { j = null; }
  if (!j || j.app !== 'qa-kitab' || !j.docs || typeof j.docs !== 'object') { toast('Bu fayl QA Kitabının ixrac faylı deyil.'); return; }
  const keys = Object.keys(j.docs).filter(k => IMPORT_KEY.test(k) && j.docs[k] && typeof j.docs[k] === 'object' && !Array.isArray(j.docs[k]));
  if (!keys.length) { toast('Faylda məlumat tapılmadı.'); return; }
  openConfirm('İdxal et', `Fayldakı məlumatlar (${keys.length} bölmə${j.exported ? ', ' + String(j.exported).slice(0, 10) : ''}) bu cihazdakı irəliləyişi, qeydləri, işarələri və cavabları əvəz edəcək.`, 'İdxal et', () => {
    lsKeys().forEach(k => { try { localStorage.removeItem(LS + k); } catch (e) { } });
    Store.docs = {};
    keys.forEach(k => { const d = Object.assign(defFor(k), JSON.parse(JSON.stringify(j.docs[k]))); Store.docs[k] = d; lsSet(k, d); });
    Object.keys(LV).forEach(k => { delete LV[k]; });
    LMS = null;
    applyPrefs(); S.stack = []; render();
    toast('İdxal edildi: ' + keys.length + ' bölmə.');
  });
}

/* search */
let IDX = null;
function buildIndex() {
  IDX = [];
  CHAPTERS.forEach(c => c.sections.forEach(s => {
    const main = secText(s);
    const extra = s.x ? '\n' + htmlToText(s.x.short) + '\n' + secExtra(s) + '\n' + htmlToText(s.x.ex.task + s.x.ex.steps.join('') + s.x.ex.try) : '';
    const text = main + extra;
    IDX.push({ type: 'sec', id: s.id, c, s, text, ft: fold(s.title + ' ' + (s.num || '')), fb: fold(text), fm: fold(main) });
  }));
  GLOSS.forEach(g => IDX.push({ type: 'gl', id: g.id, g, text: g.def, ft: fold(g.en + ' ' + g.az), fb: fold(g.def) }));
}
function openSearch() {
  openSheet(sheetHead('Axtarış', 'Kitabda axtar') + `<div class="sheet-body"><div class="searchbox">${icon('search')}<input type="search" id="sq" placeholder="Məsələn: sərhəd dəyəri, 401, JOIN" autocomplete="off" aria-label="Axtarış sözü"></div><div class="sres" id="sres" style="margin-top:8px"><p class="muted" style="font-size:14px">Azərbaycan hərfləri olmadan da yaza bilərsən: “seker” → “şəkər”.</p></div></div>`);
  setTimeout(() => { const i = $('#sq'); if (i) i.focus(); }, 60);
}
function doSearch(q) {
  if (!IDX) buildIndex();
  const box = $('#sres'); if (!box) return;
  const words = fold(q).split(/\s+/).filter(w => w.length > 1);
  if (!words.length) { box.innerHTML = ''; return; }
  const hits = [];
  for (const e of IDX) {
    if (!words.every(w => e.ft.includes(w) || e.fb.includes(w))) continue;
    let score = 0; words.forEach(w => { if (e.ft.includes(w)) score += 10; let i = -1, n = 0; while ((i = e.fb.indexOf(w, i + 1)) !== -1 && n < 20) n++; score += n; });
    if (e.type === 'gl') score += 4;
    hits.push({ e, score });
  }
  hits.sort((a, b) => b.score - a.score);
  box.innerHTML = hits.length ? hits.slice(0, 40).map(({ e }) => {
    const pos = e.fb.indexOf(words[0]);
    let snip = pos >= 0 ? e.text.slice(Math.max(0, pos - 60), pos + 110) : e.text.slice(0, 160);
    snip = esc(snip.replace(/\s+/g, ' '));
    const re = new RegExp(words.map(w => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g');
    const foldedSnip = fold(snip);
    let marked = '', last = 0, m;
    while ((m = re.exec(foldedSnip)) !== null) { marked += snip.slice(last, m.index) + '<mark>' + snip.slice(m.index, m.index + m[0].length) + '</mark>'; last = m.index + m[0].length; if (!m[0].length) re.lastIndex++; }
    marked += snip.slice(last);
    if (e.type === 'gl') return `<button data-act="search-gl" data-q="${esc(e.g.en)}"><div class="w">Lüğət</div><div class="t">${esc(e.g.en)} — ${esc(e.g.az)}</div><div class="x">${marked}</div></button>`;
    const inMain = words.every(w => e.ft.includes(w) || e.fm.includes(w));
    const deepHit = !inMain && e.s.x;
    return `<button data-act="goto-sec" data-sec="${e.id}"${deepHit ? ' data-lv="deep"' : ''}><div class="w">${esc(e.c.num ? 'Fəsil ' + e.c.num : e.c.title)} · ${esc(e.s.num || kindTag(e.s))}${deepHit ? ' · dərin qat' : ''}</div><div class="t">${esc(e.s.title)}</div><div class="x">…${marked}…</div></button>`;
  }).join('') : '<p class="muted">Heç nə tapılmadı. Başqa söz yoxla.</p>';
}

/* confirm (no native dialogs) */
function openConfirm(title, text, okLabel, onOk) {
  openSheet(sheetHead('Təsdiq', title) + `<div class="sheet-body"><p style="margin:0 0 14px">${esc(text)}</p><div class="row"><button class="btn" data-act="sheet-close">Ləğv et</button><button class="btn primary" data-act="confirm-ok">${esc(okLabel)}</button></div></div>`);
  sheetEl._onOk = onOk;
}

/* AI conversation sheet */
let SH = null; // {turns, kicker, title, sid, ctl, busy}
function openAISheet(cfg) {
  if (claudeGate(() => openAISheet(cfg), { hash: cfg.art || cfg.sid || artHash(), copy: cfg.copy, copyKind: cfg.copyKind })) return;
  SH = { turns: [{ role: 'user', content: cfg.prompt }], shown: [], kicker: cfg.kicker, title: cfg.title, sid: cfg.sid || null, cache: !!cfg.cache, ctl: null, busy: false, follow: cfg.follow !== false, label: cfg.label || '' };
  openSheet(sheetHead('Claude · ' + cfg.kicker, cfg.title) + `<div class="sheet-body" id="shb">${cfg.label ? `<div class="ai-note" style="margin-bottom:10px">${esc(cfg.label)}</div>` : ''}<div class="msgs" id="shm"></div></div>
    <div class="sheet-foot"><div class="acts" id="sha"></div>${SH.follow ? `<div class="inrow"><textarea id="shin" rows="1" placeholder="${['quizme', 'lesson', 'mistakes', 'weak'].includes(cfg.mode) ? 'Cavabını yaz…' : 'Əlavə sual ver…'}" aria-label="Mesaj"></textarea><button class="send" id="shsend" data-act="sh-send" aria-label="Göndər">${icon('send')}</button></div>` : ''}<div class="ai-note" id="shnote"></div></div>`, 'ai', () => { if (SH && SH.ctl) SH.ctl.abort(); SH = null; });
  shRun(cfg.cache);
}
function shActs() {
  const a = $('#sha'); if (!a || !SH) return;
  const lastA = SH.turns.length > 1 && SH.turns[SH.turns.length - 1].role === 'assistant';
  a.innerHTML = SH.busy ? `<button class="btn sm" data-act="sh-stop">${icon('stop')}Dayandır</button>`
    : (lastA ? `${SH.sid ? `<button class="btn sm" data-act="sh-save">${icon('save')}Qeydlərə əlavə et</button>` : ''}<button class="btn sm ghost" data-act="sh-copy">${icon('copy')}Kopyala</button>${SH.turns.length === 2 ? `<button class="btn sm ghost" data-act="sh-retry">${icon('refresh')}Yenisi</button>` : ''}` : '');
  const sb = $('#shsend'); if (sb) { sb.classList.toggle('stop', SH.busy); sb.innerHTML = icon(SH.busy ? 'stop' : 'send'); sb.dataset.act = SH.busy ? 'sh-stop' : 'sh-send'; }
}
async function shRun(useCache) {
  if (!SH) return;
  const box = $('#shm'); if (!box) return;
  const live = document.createElement('div'); live.className = 'msg a';
  live.innerHTML = `<div class="thinking"><i></i><span>Claude düşünür… <b>0</b> s</span></div>`;
  box.appendChild(live);
  SH.busy = true; SH.ctl = new AbortController(); shActs();
  const timer = startCounter(() => live.querySelector('.thinking b'));
  let last = '', raf = 0;
  const paint = () => { raf = 0; live.innerHTML = `<div class="prose">${mdToHtml(last)}</div>`; };
  const mySH = SH;
  try {
    const res = await AI.call(SH.turns.slice(), { cache: useCache ? true : false, signal: SH.ctl.signal, onText: ({ text }) => { last = text; if (!raf) raf = requestAnimationFrame(paint); } });
    if (mySH !== SH) return;
    last = res.text; paint();
    SH.turns.push({ role: 'assistant', content: res.text });
    if (res.truncated) live.insertAdjacentHTML('beforeend', '<div class="ai-note">Cavab uzunluq limitinə görə kəsildi.</div>');
  } catch (e) {
    if (mySH !== SH) return;
    if (e && e.text && e.code !== 'refused') { last = e.text; paint(); SH.turns.push({ role: 'assistant', content: e.text }); }
    else live.innerHTML = '';
    if (!e || e.code !== 'cancelled') live.insertAdjacentHTML('beforeend', aiErrHTML(e));
    else live.insertAdjacentHTML('beforeend', '<div class="ai-note">Dayandırıldı.</div>');
  } finally {
    clearInterval(timer);
    if (mySH === SH) { SH.busy = false; SH.ctl = null; shActs(); const n = $('#shnote'); if (n) n.textContent = AI.modelNote; }
  }
}
function shSend() {
  if (!SH || SH.busy) return;
  const inp = $('#shin'); const text = (inp && inp.value || '').trim(); if (!text) return;
  inp.value = ''; autoGrow(inp);
  SH.turns.push({ role: 'user', content: text });
  $('#shm').insertAdjacentHTML('beforeend', `<div class="msg u">${esc(text)}</div>`);
  shRun(false);
  const b = $('#shb'); if (b) b.scrollTop = b.scrollHeight;
}
function aiForSection(mode, sid) {
  const s = secById[sid]; const M = MODES[mode];
  openAISheet({ mode, kicker: M.kicker, title: secLabel(s), sid, art: sid + '-' + mode, cache: !!M.cache, prompt: `${RULES}\n\n${secCtx(sid)}\n\nTapşırıq: ${M.ask}` });
}
function aiForSelection(text, sid) {
  const s = secById[sid];
  openAISheet({ mode: 'sel', kicker: 'Seçilmiş hissə', title: secLabel(s), sid, copy: text, copyKind: 'selection', label: '«' + (text.length > 140 ? text.slice(0, 140) + '…' : text) + '»',
    prompt: `${RULES}\n\n${secCtx(sid, 6000)}\n\nTələbə bu bölmədən aşağıdakı hissəni seçib və onu başa düşmək istəyir:\n«${text.slice(0, 1500)}»\n\nTapşırıq: seçilmiş hissəni sadə dillə izah et; lazım olsa, kiçik misal ver. Həcm: 120–250 söz.` });
}
function aiForTerm(gid) {
  const g = glById[gid];
  openAISheet({ mode: 'term', kicker: 'Termin', title: `${g.en} — ${g.az}`, art: gid + '-term', cache: true,
    prompt: `${RULES}\n\nTapşırıq: “${g.en}” (${g.az}) terminini izah et: nə deməkdir, tester üçün niyə vacibdir, bir praktik misal ver və tez-tez qarışdırılan oxşar terminlə fərqini göstər. Kitabdakı qısa izah: “${g.def}” (Fəsil ${g.ch.join(', ')}). Həcm: 150–250 söz.` });
}
function aiForQuiz() {
  const Z = S.quiz; if (!Z) return;
  const it = Z.items[Z.i], q = it.q; const L = 'ABCD';
  const optsTxt = it.perm.map((oi, k) => `${L[k]}) ${q.o[oi]}`).join('\n');
  const pickL = L[it.perm.indexOf(it.pick)], rightL = L[it.perm.indexOf(q.a)];
  const wrong = it.pick !== q.a;
  const s = secById[q.sec];
  openAISheet({ mode: 'quizwhy', kicker: 'Test sualı', title: q.q, art: s ? s.id : '', cache: true,
    prompt: `${RULES}\n\n${s ? secCtx(s.id, 5000) + '\n\n' : ''}Test sualı: ${q.q}\nVariantlar:\n${optsTxt}\nMənim seçimim: ${pickL}) ${q.o[it.pick]}\nDüzgün cavab: ${rightL}) ${q.o[q.a]}\nKitabdakı qısa izah: ${q.e}\n\nTapşırıq: ${wrong ? 'mənim seçimimin niyə səhv olduğunu və düzgün cavabın niyə doğru olduğunu' : 'düzgün cavabın niyə doğru olduğunu daha dərindən'} sadə dillə, bir misalla izah et. Həcm: 120–220 söz.` });
}

function aiForChapterLesson(cid) {
  const c = chById[cid];
  openAISheet({ mode: 'lesson', kicker: 'Fəsil üzrə dərs', title: chLabel(c), art: cid + '-lesson',
    prompt: `${RULES}\n\nKontekst — ${chLabel(c)}.\nBölmələr: ${c.sections.filter(s => s.x).map(secLabel).join('; ')}\n\n<fəsil_mətni>\n${chText(c, 15000)}\n</fəsil_mətni>\n\nTapşırıq: ${LESSON_ASK('fəsli', '6–8')}\nHər addım fəslin bir və ya iki bölməsini əhatə etsin və addımın başlığında bölmə nömrəsini göstər.` });
}
function aiForKonspekt(cid) {
  const c = chById[cid];
  openAISheet({ mode: 'quizme', kicker: 'Konspekt üzrə yoxlama', title: chLabel(c), art: cid + '-konspekt',
    prompt: `${RULES}\n\nKontekst — ${chLabel(c)}. Fəslin konspekti:\n<konspekt>\n${konspektText(c).slice(0, 9000)}\n</konspekt>\n\nTapşırıq: konspekt üzrə biliyimi sürətli yoxla. Mənə bir-bir 5 qısa sual ver (hər mesajda BİR sual; fəslin müxtəlif bölmələrindən, bir neçəsi praktik ssenari olsun). Hər cavabımdan sonra 1–2 cümlə ilə qiymətləndir və növbəti suala keç. 5 sualdan sonra nəticəni “5-dən N” formatında yaz və hansı bölmələri təkrar oxumalı olduğumu de. İndi 1-ci sualı ver.` });
}
function aiForMistakes() {
  const Z = S.quiz; if (!Z) return;
  const L = 'ABCD';
  const wrong = Z.items.filter(x => x.pick !== x.q.a);
  if (!wrong.length) return;
  const list = wrong.map((x, i) => {
    const q = x.q, s = secById[q.sec];
    return `${i + 1}) Sual: ${q.q}\nVariantlar: ${x.perm.map((oi, k) => `${L[k]}) ${q.o[oi]}`).join(' | ')}\nMənim cavabım: ${q.o[x.pick]}\nDüzgün cavab: ${q.o[q.a]}\nKitabdakı izah: ${q.e}${s ? `\nBölmə: ${secLabel(s)}` : ''}`;
  }).join('\n\n');
  const c = MAIN.find(x => x.num === Z.num);
  openAISheet({ mode: 'mistakes', kicker: 'Səhvlərimin izahı', title: `Fəsil ${Z.num} testi · ${wrong.length} səhv`,
    prompt: `${RULES}\n\nKontekst — ${chLabel(c)}.\nMən fəsil testində bu suallara səhv cavab vermişəm:\n<səhvlər>\n${list.slice(0, 9000)}\n</səhvlər>\n\nTapşırıq:\n1) Səhvləri ümumi səbəblərə görə qruplaşdır (məsələn, “sərhəd dəyərini sinifdən ayırmamışam”). Səbəbləri “Səhv düşüncə → Düzgün düşüncə” şəklində yaz.\n2) Hər qrup üçün düzgün anlayışı sadə misalla izah et.\n3) Hansı bölmələri təkrar oxumalı olduğumu qısa siyahı ilə göstər.\n4) Sonda bu səhvləri hədəfləyən 2 yeni sual ver (variantsız, qısa ssenari ilə) və cavabımı gözlə. Cavabımdan sonra qiymətləndir.\nHəcm: 250–450 söz.` });
}
function aiForWeak() {
  const items = [];
  MAIN.forEach(c => {
    const q = P().quiz[c.num];
    (q && q.wrong || []).forEach(qid => { const it = (QUIZ[c.num] || []).find(x => x.id === qid); if (it) items.push(`[Test, Fəsil ${c.num}] ${it.q}\nDüzgün cavab: ${it.o[it.a]}\nİzah: ${it.e}`); });
  });
  const tasks = [];
  MAIN.forEach(c => { const a = ansDoc(c.id).a; Object.keys(a).forEach(k => {
    const r = a[k]; if (!r || r.g !== 'Yenidən cəhd et') return;
    const tx = taskById[k] ? htmlToText(taskById[k].t.html) : MINI[k] ? htmlToText(MINI[k].s.x.ex.try) : '';
    if (tx) tasks.push(`[Tapşırıq, Fəsil ${c.num}] ${tx.slice(0, 600)}\nMənim cavabım: ${(r.t || '').slice(0, 500)}\nClaude rəyi: ${(r.fb || '').slice(0, 500)}`);
  }); });
  if (!items.length && !tasks.length) { toast('Hələ zəif mövzu yoxdur — əvvəlcə testləri və tapşırıqları həll et.'); return; }
  const data = items.slice(0, 14).concat(tasks.slice(0, 6)).join('\n\n');
  openAISheet({ mode: 'weak', kicker: 'Zəif mövzular üzrə dərs', title: 'Fərdi təkrar dərsi',
    prompt: `${RULES}\n\nAşağıda mənim zəif yerlərim var: test səhvlərim və “Yenidən cəhd et” alan tapşırıqlarım.\n<zəif_yerlər>\n${data.slice(0, 12000)}\n</zəif_yerlər>\n\nTapşırıq: mənim üçün fərdi təkrar dərsi qur.\n- Əvvəlcə 2–4 əsas boşluğu qısa siyahı ilə adlandır (hər biri bir cümlə).\n- Sonra boşluqları bir-bir keç: hər mesajda BİR boşluq — qısa izah, misal və bir yoxlama sualı. Cavabımı gözlə, qiymətləndir, sonra növbəti boşluğa keç.\n- Sonda “**Növbəti addımlar**” başlığı ilə hansı bölmələri təkrar oxumalı və hansı tapşırıqları yenidən etməli olduğumu yaz.\nİndi başla.` });
}

/* inline AI: task check / hint / self-check */
const inlineBusy = {};
async function inlineAI(kind, id) {
  if (inlineBusy[id]) { inlineBusy[id].abort(); return; }
  const mini = MINI[id];
  const isTask = kind !== 'self';
  const info = mini ? { ch: mini.ch, n: 0 } : (isTask ? taskById[id] : selfById[id]);
  if (!info) return;
  const c = chById[info.ch];
  const ta = document.querySelector(`[data-ans="${id}"]`);
  const answer = (ta && ta.value || '').trim();
  if (kind !== 'hint' && !answer) { toast('Əvvəlcə cavabını yaz.'); if (ta) ta.focus(); return; }
  if (claudeGate(() => inlineAI(kind, id), { hash: info.sec || (mini ? mini.s.id : info.ch), copy: answer, copyKind: 'answer' })) return;
  const itemText = htmlToText(mini ? mini.s.x.ex.try : (isTask ? info.t.html : info.q.html));
  let prompt;
  if (mini) {
    const s = mini.s, ex = s.x.ex;
    const worked = htmlToText(ex.task) + '\n' + ex.steps.map((u, i) => `Addım ${i + 1}: ${htmlToText(u)}`).join('\n');
    const ctx = `${RULES}\n\n${secCtx(s.id, 6000)}\n\nBölmənin həll olunmuş mini-nümunəsi (tələbə onu görüb):\n<nümunə>\n${worked}\n</nümunə>\n\n“Sənin növbən” tapşırığı (nümunəyə oxşar):\n<tapşırıq>\n${itemText}\n</tapşırıq>\n`;
    if (kind === 'check') prompt = ctx + `\nTələbənin cavabı:\n<cavab>\n${answer.slice(0, 8000)}\n</cavab>\n\nTapşırıq: tələbənin cavabını yoxla.\n- Tam, hazır həlli yazma — tələbə səhvini özü düzəltməlidir. Çatışmayan hissəyə işarə et, istiqamət ver; lazım olsa, mini-nümunədəki uyğun addıma istinad et.\n- Birinci sətir dəqiq bu formatda olsun: “QİYMƏT: Əla”, “QİYMƏT: Yaxşı” və ya “QİYMƏT: Yenidən cəhd et”.\n- Sonra üç qısa bölmə: **Düzgün olanlar**, **Düzəltmək lazımdır**, **Növbəti addım** (bir konkret ipucu).\n- Rəqəm və hesablama varsa, onları özün yoxla.\nHəcm: 100–200 söz.`;
    else prompt = ctx + (answer ? `\nTələbənin indiyə qədər yazdığı:\n<cavab>\n${answer.slice(0, 4000)}\n</cavab>\n` : '') + `\nTapşırıq: tələbə bu tapşırıqda ilişib. Həlli vermədən BİR ipucu ver (2–4 cümlə): mini-nümunədəki hansı addımı oxşar şəkildə tətbiq etməli olduğunu və haradan başlamalı olduğunu göstər.${answer ? ' Yazdığına uyğun yönləndir.' : ''}`;
  } else if (kind === 'check') {
    prompt = `${RULES}\n\nKontekst — ${chLabel(c)}.\n<fəsil_mətni>\n${chText(c, 12000)}\n</fəsil_mətni>\n\n“Sənin növbən” tapşırığı №${info.n}:\n<tapşırıq>\n${itemText}\n</tapşırıq>\n\nTələbənin cavabı:\n<cavab>\n${answer.slice(0, 8000)}\n</cavab>\n\nTapşırıq: tələbənin cavabını yoxla.\n- Tam, hazır həlli yazma — tələbə səhvini özü düzəltməlidir. Çatışmayan hissəyə işarə et, istiqamət ver.\n- Birinci sətir dəqiq bu formatda olsun: “QİYMƏT: Əla”, “QİYMƏT: Yaxşı” və ya “QİYMƏT: Yenidən cəhd et”.\n- Sonra üç qısa bölmə: **Düzgün olanlar**, **Düzəltmək lazımdır**, **Növbəti addım** (bir konkret ipucu).\n- Tapşırıq real fəaliyyət tələb edirsə (saytda yoxlama, GitHub linki, ekran şəkli), tələbənin təsvirinə görə qiymətləndir.\nHəcm: 120–220 söz.`;
  } else if (kind === 'hint') {
    prompt = `${RULES}\n\nKontekst — ${chLabel(c)}.\n<fəsil_mətni>\n${chText(c, 9000)}\n</fəsil_mətni>\n\n“Sənin növbən” tapşırığı №${info.n}:\n<tapşırıq>\n${itemText}\n</tapşırıq>\n${answer ? `\nTələbənin indiyə qədər yazdığı:\n<cavab>\n${answer.slice(0, 4000)}\n</cavab>\n` : ''}\nTapşırıq: tələbə bu tapşırıqda ilişib. Həlli vermədən BİR ipucu ver (2–4 cümlə): hansı anlayışı xatırlamalı, hansı sualı özünə verməli və ya haradan başlamalı.${answer ? ' Yazdığına uyğun yönləndir.' : ''}`;
  } else {
    prompt = `${RULES}\n\nKontekst — ${chLabel(c)}.\n<fəsil_mətni>\n${chText(c, 12000)}\n</fəsil_mətni>\n\n“Özünü yoxla” sualı: ${itemText}\nTələbənin cavabı:\n<cavab>\n${answer.slice(0, 4000)}\n</cavab>\n\nTapşırıq: cavabı qiymətləndir.\n- Birinci sətir dəqiq bu formatda olsun: “QİYMƏT: Əla”, “QİYMƏT: Yaxşı” və ya “QİYMƏT: Yenidən cəhd et”.\n- Sonra qısa izah: nə düzgündür, nə çatışmır.\n- Sonda “**Nümunə cavab:**” ilə 2–3 cümləlik düzgün cavab ver.\nHəcm: 80–160 söz.`;
  }
  const fb = document.querySelector(`[data-fb="${id}"]`);
  const btn = document.querySelector(`[data-act="${kind === 'self' ? 'self-check' : 'task-' + kind}"][data-${kind === 'self' ? 'q' : 'task'}="${id}"]`);
  const btnHTML = btn ? btn.innerHTML : '';
  fb.hidden = false;
  fb.innerHTML = `<div class="thinking"><i></i><span>${kind === 'hint' ? 'İpucu hazırlanır' : 'Cavabın yoxlanılır'}… <b>0</b> s</span></div>`;
  const ctl = new AbortController(); inlineBusy[id] = ctl;
  if (btn) btn.innerHTML = icon('stop') + 'Dayandır';
  const timer = startCounter(() => fb.querySelector('.thinking b'));
  let last = '', raf = 0;
  const paint = () => {
    raf = 0;
    if (kind === 'hint') fb.innerHTML = `<div class="fb-h">${icon('bulb')}<span>İpucu</span></div><div class="prose">${mdToHtml(last)}</div>`;
    else { const g = splitGrade(last); fb.innerHTML = `<div class="fb-h">${gradeChip(g.grade)}<span>Claude rəyi</span></div><div class="prose">${mdToHtml(g.body)}</div>`; }
  };
  try {
    const res = await AI.call(prompt, { cache: false, signal: ctl.signal, onText: ({ text }) => { last = text; if (!raf) raf = requestAnimationFrame(paint); } });
    last = res.text; paint();
    const A = ansDoc(c.id).a; const rec = A[id] || (A[id] = {});
    rec.t = answer || rec.t || '';
    if (kind === 'hint') rec.h = res.text;
    else { const g = splitGrade(res.text); rec.fb = g.body; rec.g = g.grade; rec.at = Date.now(); }
    Store.changed('ans-' + c.id);
    if (kind !== 'hint') {
      const card = document.getElementById(id);
      if (card && card.classList.contains('task')) card.classList.toggle('done', rec.g === 'Əla' || rec.g === 'Yaxşı');
      const md = document.querySelector(`[data-mini="${id}"]`);
      if (md) md.classList.toggle('done', rec.g === 'Əla' || rec.g === 'Yaxşı');
      const allA = ansDoc(c.id).a; fb.innerHTML = fbHTML(allA[id]);
    } else { fb.innerHTML = fbHTML(rec); }
  } catch (e) {
    const partial = e && e.code !== 'refused' ? e.text : '';
    if (partial) { last = partial; paint(); } else fb.innerHTML = '';
    if (!e || e.code !== 'cancelled') fb.insertAdjacentHTML('beforeend', aiErrHTML(e));
    else fb.insertAdjacentHTML('beforeend', '<div class="ai-note">Dayandırıldı.</div>');
  } finally {
    clearInterval(timer); delete inlineBusy[id];
    if (btn && btn.isConnected) btn.innerHTML = btnHTML;
  }
}

/* selection pill */
let selState = null, selTimer = null;
function hideSelPill() { const p = $('#selpill'); if (p) p.hidden = true; selState = null; }
// the bar under a selection in the reader: four highlight colours and "Qeyd" when the selection lies in one block of the book's
// text (hl*), and "İzah et" when Claude is on
function onSelection() {
  clearTimeout(selTimer);
  selTimer = setTimeout(() => {
    if (S.view !== 'reader' || sheetEl) { hideSelPill(); return; }
    const sel = window.getSelection();
    const text = sel ? sel.toString().replace(/\s+/g, ' ').trim() : '';
    if (!text || text.length < 2 || !sel.rangeCount) { setTimeout(() => { const s2 = window.getSelection(); if (!s2 || !s2.toString().trim()) hideSelPill(); }, 250); return; }
    const r = sel.getRangeAt(0), node = r.commonAncestorContainer;
    const el = node.nodeType === 1 ? node : node.parentElement;
    const sc = hlScopeOf(r), sec = (sc && sc.scope.closest('.sec')) || (el && el.closest('.sec'));
    if (!sec || (!sc && el.closest('textarea,.sec-f,.fb'))) { hideSelPill(); return; }
    let hl = null, long = false;
    if (sc) { const x = hlRangeOf(sc.scope, sc.r); if (x && x.b - x.a <= HL_MAX) hl = { sid: sec.id, s: sc.scope.dataset.hl, a: x.a, b: x.b }; else if (x) long = true; }
    if (!hl && !long && AI.state !== 'on') { hideSelPill(); return; }
    selState = { text: text.slice(0, 1500), sid: sec.id, hl };
    const p = $('#selpill'); p.classList.toggle('nohl', !hl); p.classList.toggle('long', long); p.hidden = false;
  }, 220);
}
function selPick(v) {
  const st = selState; hideSelPill(); try { window.getSelection().removeAllRanges(); } catch (e) { }
  if (!st) return;
  if (v === 'ai') { aiForSelection(st.text, st.sid); return; }
  if (!st.hl) return;
  const it = hlAdd(st.hl, v === 'note' ? null : v);
  if (it && v === 'note') hlSheet(st.sid, it.id, true);
}

/* =========================================================
   8. Events
   ========================================================= */
function autoGrow(t) { if (!t) return; t.style.height = 'auto'; t.style.height = Math.min(t.scrollHeight, 160) + 'px'; }
const noteTimers = {};
document.addEventListener('click', ev => {
  if (PW.pick && ev.target.closest('#pw-dev')) { ev.preventDefault(); pwPickAt(ev.target); return; } // Playwright practice: pick an element
  const sp = ev.target.closest('#selpill [data-sp]');
  if (sp) { selPick(sp.dataset.sp); return; }
  // a tap on a highlight opens it, also inside a glossary link (the sheet links the term); a link or another button keeps its own
  // action. The sheet waits a moment, so a double click can still select a word inside the highlight
  const mk = ev.target.closest('mark.hl[data-hid]');
  if (mk && S.view === 'reader' && !sheetEl && !mk.closest('a[href],button:not(.gt)')) {
    const s0 = window.getSelection(), sec = mk.closest('.sec');
    if (sec && (!s0 || s0.isCollapsed || ev.detail > 1)) {
      ev.preventDefault(); clearTimeout(hlTap);
      if (ev.detail <= 1) hlTap = setTimeout(() => { const s1 = window.getSelection(); if (mk.isConnected && !sheetEl && (!s1 || s1.isCollapsed)) hlSheet(sec.id, mk.dataset.hid); }, 260);
      return;
    }
  }
  const el = ev.target.closest('[data-act]');
  if (!el) return;
  const act = el.dataset.act;
  const d = el.dataset;
  switch (act) {
    case 'tab': goTab(d.tab); break;
    case 'lm-start': LMS = null; if (d.again) lmStart(d.sec, true); go('lmplay', { sid: d.sec }, { tab: 'book' }); break;
    case 'lm-go': if (LMS) lmGo(); break;
    case 'lm-opt': case 'lm-tile': case 'lm-w': case 'lm-wb': case 'lm-pl': case 'lm-pr': if (LMS) lmAct(act, d); break;
    case 'lm-close': lmClose(); break;
    case 'lm-path': closeSheet(); go('lmpath', { ch: d.ch }, { tab: 'book' }); break;
    case 'lm-node': lmNodeOpen(d.sec); break;
    case 'lm-know': if (LMS) lmKnow(d.v === '1'); break;
    case 'lm-again': lmStart(LMS.sid, true); lmRedraw('card'); break;
    case 'lm-deep': {
      const sid = d.sec, s = secById[sid];
      if (s.x) { if (lvlOf(sid) === 'short') LV[sid] = 'std'; OPEN['d:' + sid] = true; }
      go('reader', { ch: secCh[sid], sec: sid }, { tab: 'book' }); break;
    }
    case 'dga': { const f = el.closest('figure.diagram[data-anim]'); if (f) dgaAct(f, d.v, d.i); break; }
    case 'hl-open': go('hl', { ch: d.ch || null }); break;
    case 'hl-f': { const p = Object.assign({}, S.params); if (d.k !== undefined) p.k = d.k; if (d.ch !== undefined) p.ch = d.ch || null; S.params = p; render({ keepScroll: true }); break; }
    case 'hl-go': {
      closeSheet(); const g = hlGet(d.sec, d.hid); if (!g) break;
      const sid = d.sec; // open the block the highlight is in: the short text, the full text or the deep layer
      if (g.it.s === 'q') LV[sid] = 'short'; else if (g.it.s !== 'k' && secById[sid].x && lvlOf(sid) === 'short') LV[sid] = 'std';
      if (g.it.s === 'd') OPEN['d:' + sid] = true;
      HLGO = d.hid; go('reader', { ch: secCh[sid], sec: sid }); break;
    }
    case 'hl-k': case 'hl-del': case 'hl-ai': hlSheetAct(act, d); break;
    case 'hl-edit': hlSheet(d.sec, d.hid); break;
    case 'hl-rm': { const g = hlGet(d.sec, d.hid); if (g) { g.list.splice(g.list.indexOf(g.it), 1); if (!g.list.length) delete hlDoc(g.cid).h[g.sid]; Store.changed('hl-' + g.cid); rerender(); toast('İşarə silindi'); } break; }
    case 'hl-copy': {
      const t = hlCopyText(chById[S.params.ch] ? S.params.ch : null); if (!t) { toast('Hələ işarə yoxdur'); break; }
      try { navigator.clipboard.writeText(t).then(() => toast('İşarələr kopyalandı'), () => toast('Kopyalamaq alınmadı')); } catch (e) { toast('Kopyalamaq alınmadı'); }
      break;
    }
    case 'srt-pick': {
      const st = srtState(d.k); st.pick = st.pick === +d.j ? null : +d.j; srtRedraw(d.k); break;
    }
    case 'srt-put': { const st = srtState(d.k); if (st.pick != null) srtDrop(d.k, st.pick, +d.g); break; }
    case 'srt-move': { const st = srtState(d.k), p = +d.p, q = p + +d.d; if (q >= 0 && q < st.order.length) srtDrop(d.k, st.order[p], q); break; }
    case 'srt-check': {
      const st = srtState(d.k);
      if ('at' in st && st.at.some(g => g < 0)) { toast('Əvvəlcə bütün kartları qruplara yerləşdir.'); break; }
      st.checked = true; srtRedraw(d.k); break;
    }
    case 'srt-reset': delete SRT[d.k]; srtRedraw(d.k); break;
    case 'ix-set': IX[d.sid].v = +d.v; ixRedraw(d.sid); break;
    case 'ix-ev': {
      const c = secById[d.sid].ix, st = IX[d.sid], m = (c.moves[st.cur] || {})[d.e]; if (!m) break;
      st.log.push({ from: st.cur, to: m[0], ev: c.events.find(e => e.id === d.e).label, note: m[1], warn: m[2] === 'warn' });
      st.cur = m[0]; ixRedraw(d.sid); break;
    }
    case 'ix-reset': delete IX[d.sid]; ixRedraw(d.sid); break;
    case 'ix-dt': IX[d.sid].v[d.c] = d.v === '1'; ixRedraw(d.sid); break;
    case 'ix-cov': IX[d.sid].on[d.t] = !IX[d.sid].on[d.t]; ixRedraw(d.sid); break;
    case 'back': back(); break;
    case 'open-ch': closeSheet(); go('reader', { ch: d.ch }, { tab: d.ch === 'gb' && S.tab === 'practice' ? 'practice' : (S.tab === 'practice' || S.tab === 'progress' ? S.tab : 'book') }); break;
    case 'continue': { const l = P().last; if (l) go('reader', { ch: l.ch, sec: l.sec }, { tab: 'book' }); break; }
    case 'goto-sec': { closeSheet(); const sid = d.sec; if (d.lv) LV[sid] = d.lv; go('reader', { ch: secCh[sid], sec: sid, focus: d.lv === 'deep' ? 'deep' : null }); break; }
    case 'lvl': {
      LV[d.sec] = d.v;
      const nu = refreshSec(d.sec);
      if (nu && nu.getBoundingClientRect().top < 0) nu.scrollIntoView({ block: 'start' });
      break;
    }
    case 'lvl-all': { const p = PREF(); p.lvl = d.v; Store.changed('prefs'); Object.keys(LV).forEach(k => { delete LV[k]; }); rerender(); toast('İzah səviyyəsi: ' + LVLS.find(x => x[0] === d.v)[1]); break; }
    case 'gt': ev.preventDefault(); openTerm(d.g); break;
    case 'konspekt': closeSheet(); go('konspekt', { ch: d.ch }); break;
    case 'kon-copy': {
      const c = chById[S.params.ch]; if (!c) break;
      const text = konspektText(c);
      try { navigator.clipboard.writeText(text).then(() => toast('Konspekt kopyalandı'), () => toast('Kopyalamaq alınmadı')); } catch (e) { toast('Kopyalamaq alınmadı'); }
      break;
    }
    case 'sum': closeSheet(); go('summary', { ch: d.ch }, { push: !d.replace }); break;
    case 'sum-print': printSheets(); break;
    case 'sm':
      if (el.closest('#pw-dev')) { smApply(PW.st, Object.assign({ ev: d.e }, d.item ? { item: d.item, where: d.where } : {}), {}); pwShopRedraw(); break; } // the locator practice's own shop
      smEvent(Object.assign({ ev: d.e }, d.item ? { item: d.item, where: d.where } : {})); smRedraw(); break;
    case 'pw-open': {
      closeSheet(); if (d.tab) PW.tab = d.tab;
      if (d.tab === 'loc' && d.id) Object.assign(PW, { loc: d.id, st: pwStart(pwLocById[d.id]), q: '', alts: null, pick: false });
      if (d.tab === 'test' && d.id && d.id !== PW.task) Object.assign(PW, { task: d.id, run: null });
      go('pw', {}, { push: S.view !== 'pw' }); break;
    }
    case 'pw-tab': PW.tab = d.v; PW.pick = false; render({}); break;
    case 'pw-loc': Object.assign(PW, { loc: d.id, st: pwStart(pwLocById[d.id]), q: '', alts: null, pick: false }); render({ keepScroll: true }); break;
    case 'pw-loc-reset': PW.st = pwStart(pwLocById[PW.loc]); pwShopRedraw(); break;
    case 'pw-eval': pwLocEval(true); break;
    case 'pw-pick': PW.pick = !PW.pick; render({ keepScroll: true }); break;
    case 'pw-use': { PW.q = d.q; const q = $('#pw-q'); if (q) q.value = PW.q; pwLocEval(true); break; }
    case 'pw-task': Object.assign(PW, { task: d.id, run: null }); render({ keepScroll: true }); break;
    case 'pw-run': pwRunNow(); break;
    case 'pw-trace': PW.ti = +d.i; PW.step = -1; PW.shot = null; $('#pw-out').innerHTML = pwOutHTML(); break;
    case 'pw-step': PW.step = +d.i; PW.shot = null; $('#pw-out').innerHTML = pwOutHTML(); break;
    case 'pw-shot': PW.shot = d.v; $('#pw-out').innerHTML = pwOutHTML(); break;
    case 'pw-code-reset': openConfirm('Başlanğıc kod', 'Yazdığın kod silinəcək, tapşırığın başlanğıc kodu qayıdacaq.', 'Qaytar', () => { delete pwDoc().code[PW.task]; Store.changed('pw'); PW.run = null; render({ keepScroll: true }); }); break;
    case 'pw-use-model': openConfirm('Nümunə həll', 'Nümunə redaktora yazılacaq, öz kodun silinəcək.', 'Yaz', () => { pwDoc().code[PW.task] = pwTaskById[PW.task].model.join('\n'); Store.changed('pw'); PW.run = null; render({ keepScroll: true }); }); break;
    case 'sm-open': closeSheet(); go('store', { sc: d.sc || null, ver: d.ver || null }, { push: S.view !== 'store' }); break;
    case 'sm-restart': smStart(SM.id, SM.ver); render({ keepScroll: true }); break;
    case 'bh-open': closeSheet(); S.tab = 'practice'; go('hunt', { lv: +d.lv || 0 }, { push: S.view !== 'hunt' }); break;
    case 'bh-log': bhSubmit(); bhRedraw(); break;
    case 'bh-hint': bhHint(); bhRedraw(); break;
    case 'bh-reset': { const t0 = BH.t0; bhStart(BH.lv); BH.t0 = t0; render({ keepScroll: true }); toast('Mağaza ilk vəziyyətinə qayıtdı. Tapıntılar və vaxt qalır.'); break; }
    case 'bh-restart': openConfirm('Sessiyanı yenidən başla?', `Səviyyə ${BH.lv}-də tapılan bug-lar, ipucları və qeydlər silinəcək.`, 'Yenidən başla', () => { delete bhDoc().lv[BH.lv]; Store.changed('bh'); bhStart(BH.lv); render({ keepScroll: true }); }); break;
    case 'bh-edit': {
      const f = bhRec(BH.lv).f[d.k]; if (!f) break;
      Object.assign(BH, { edit: d.k, title: f.t, sev: f.s, fb: null }); bhRedraw();
      const el = $('#bh-form'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
      break;
    }
    case 'bh-noedit': Object.assign(BH, { edit: null, title: '', sev: '', fb: null }); bhRedraw(); break;
    case 'bh-copy': try { navigator.clipboard.writeText(bhMd(BH.lv)).then(() => toast('Sessiya vərəqi kopyalandı.'), () => toast('Kopyalamaq alınmadı')); } catch (e) { toast('Kopyalamaq alınmadı'); } break;
    case 'rel-open': closeSheet(); if (S.view === 'store' && S.stack.length && S.stack[S.stack.length - 1].view === 'release') back(); else go('release', {}, { push: S.view !== 'release' }); break;
    case 'rel-run': smStart(d.sc, REL_D.ver); go('store', { sc: d.sc, ver: REL_D.ver }); break;
    case 'rel-map': if (relTk.some(t => !REL.map[t.bug])) toast('Hər defekt üçün test case seç.'); else { REL.mapChk = true; rerender(); } break;
    case 'rel-verdict': REL.verdict[d.b] = d.v; rerender(); break;
    case 'rel-plan': {
      if (!relSel().length) { toast('Regression üçün ən azı bir test case seç.'); break; }
      REL.regFb = true; REL.regChk = relCand.every(id => !REL_D.regression[id].need || REL.reg[id]); rerender(); break;
    }
    case 'rel-go': REL.go = d.v; $$('[data-act="rel-go"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === d.v))); break;
    case 'rel-check': {
      if (!REL.go) { toast('Tövsiyəni seç: reliz olar və ya olmaz.'); break; }
      REL.fb = relJudge(); rerender();
      const fb = $('#rel-fb'); if (fb) fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      break;
    }
    case 'rel-copy': try { navigator.clipboard.writeText(relMd()).then(() => toast('Test hesabatı kopyalandı.'), () => toast('Kopyalamaq alınmadı')); } catch (e) { toast('Kopyalamaq alınmadı'); } break;
    case 'rel-reset': openConfirm('Yenidən başla', 'Reliz testinin bütün seçimləri və icraları silinəcək.', 'Yenidən başla', () => { Object.assign(REL, relFresh()); render({ top: true }); }); break;
    case 'sm-status': {
      SM.status = d.v;
      $$('[data-act="sm-status"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === d.v)));
      const bt = $('#sm-bt'); if (bt) bt.hidden = d.v !== 'Failed';
      break;
    }
    case 'sm-check': smCheck(); break;
    case 'dvt-open': SM.dvt.open = !SM.dvt.open; rerender(); break;
    case 'dvt-tab': SM.dvt.tab = d.v; dvtRedraw(); break;
    case 'dvt-filter': SM.dvt.filter = d.v; dvtRedraw(); break;
    case 'dvt-req': SM.dvt.sel = SM.dvt.sel === +d.n ? null : +d.n; dvtRedraw(); break;
    case 'dvt-sub': SM.dvt.sub = d.v; dvtRedraw(); break;
    case 'dvt-clear': if (SM.dvt.tab === 'net') Object.assign(SM.dvt, { net: [], sel: null }); else SM.dvt.con = []; dvtRedraw(); break;
    case 'dvt-curl': {
      const x = SM.dvt.net.find(y => y.n === +d.n); if (!x) break;
      try { navigator.clipboard.writeText(dvtCurl(x)).then(() => toast('cURL kopyalandı — bug report-a və ya terminala yapışdır.'), () => toast('Kopyalamaq alınmadı')); } catch (e) { toast('Kopyalamaq alınmadı'); }
      break;
    }
    case 'dv-open': closeSheet(); go('devtools', { dv: d.dv || DVS.id }, { push: S.view !== 'devtools' }); break;
    case 'dv-restart': { const done = DVS.done; dvStart(SM.dv); DVS.done = done; render({ keepScroll: true }); break; }
    case 'dv-side': DVS.side = d.v; $$('[data-act="dv-side"]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === d.v))); break;
    case 'dv-check': {
      dvCheck(); const fb = $('#dv-fb'); if (!fb || !DVS.fb) break;
      fb.innerHTML = dvFbHTML(); fb.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      $$('#view .sm-pick .chip').forEach(b => { if (DVS.done[b.dataset.dv] && b.dataset.dv !== DVS.id) b.classList.add('pass'); });
      break;
    }
    case 'dv-copy': { const t = dvById[DVS.id]; try { navigator.clipboard.writeText(dvEvidence(t).text).then(() => toast('Sübut kopyalandı — bug report-un “Əlavələr” sahəsinə yapışdır.'), () => toast('Kopyalamaq alınmadı')); } catch (e) { toast('Kopyalamaq alınmadı'); } break; }
    case 'git-task': if (d.id !== GIT.task) { gitLoad(d.id); render({ keepScroll: true }); } break;
    case 'git-open-task': closeSheet(); if (d.id !== GIT.task || !GIT.r) gitLoad(d.id); go('git', {}, { push: S.view !== 'git' }); break;
    case 'git-reset': openConfirm('Yenidən başla', 'Bu tapşırığın repo-su ilk vəziyyətinə qayıdacaq, terminal təmizlənəcək.', 'Yenidən başla', () => { gitLoad(GIT.task); render({ keepScroll: true }); }); break;
    case 'git-q': gitExec(d.c); break;
    case 'git-open': { GIT.edit = d.f; gitRedraw(false); const ed = $('#git-ed'); if (ed) ed.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); break; }
    case 'git-save': {
      const ta = $('#git-ta'); if (!ta || !GIT.edit) break;
      const v = ta.value.replace(/\r\n/g, '\n'); GIT.r.work[GIT.edit] = v && !v.endsWith('\n') ? v + '\n' : v;
      gitRedraw(false); toast('Saxlanıldı: ' + GIT.edit); break;
    }
    case 'git-close': GIT.edit = null; gitRedraw(false); break;
    case 'ctfl-open': closeSheet(); go('ctfl', {}, { push: S.view !== 'ctfl' }); break;
    case 'exam-open': closeSheet(); go('exam', {}, { push: S.view !== 'exam' }); break;
    case 'iv-open': closeSheet(); go('iv', {}, { push: S.view !== 'iv' }); break;
    case 'skills-open': closeSheet(); go('skills', {}, { push: S.view !== 'skills', tab: 'progress' }); break;
    case 'en-open': closeSheet(); S.tab = 'practice'; go('en', {}, { push: S.view !== 'en' }); break;
    case 'en-tab': case 'en-set': case 'en-sets': case 'en-move': case 'en-pick': case 'en-word': case 'en-clear': case 'en-check': case 'en-show': case 'en-write': case 'en-own': case 'en-reveal': case 'en-say': engAction(act, d); break;
    case 'iv-start': if (ivDoc().run) openConfirm('Yeni müsahibə?', 'Yarımçıq müsahibənin cavabları silinəcək.', 'Yenisini başla', () => ivStart(d.p)); else ivStart(d.p); break;
    case 'iv-go': go('iv', { go: 1 }, { push: false }); break;
    case 'iv-show': ivShow(); break;
    case 'iv-next': ivNext(); break;
    case 'iv-res': go('iv', { res: 1 }, { push: false }); break;
    case 'iv-quit': openConfirm('Müsahibəni dayandıraq?', 'Bu cəhdin cavabları silinəcək.', 'Dayandır', () => { ivDoc().run = null; Store.changed('iv'); go('iv', {}, { push: false }); }); break;
    case 'rs-open': closeSheet(); if (S.view === 'rs' && !d.rp && S.stack.length && S.stack[S.stack.length - 1].view === 'rs') S.stack.pop(); go('rs', { rp: d.rp || null }, { push: S.view !== 'rs' || !!d.rp }); break;
    case 'rs-pick': rsPick(+d.i); break;
    case 'rs-reset': { const dd = ivDoc(); if (dd.rp[S.params.rp]) dd.rp[S.params.rp].path = []; Store.changed('iv'); render({ top: true }); break; }
    case 'exam-mode': S.examMode = d.v; rerender(); break;
    case 'exam-start': {
      const start = () => { P().examRun = examNew(S.examMode || 'istqb'); Store.changed('progress'); S.params = { go: 1 }; render({}); };
      const r = examRun();
      if (r && !r.done && examLeft(r) > 0) openConfirm('Yeni imtahan?', 'Yarımçıq imtahan silinəcək və nəticəsi saxlanmayacaq.', 'Yenisini başla', start); else start();
      break;
    }
    case 'exam-go': S.params = { go: 1 }; render({}); break;
    case 'exam-res': S.params = { res: 1 }; render({}); break;
    case 'exam-nav': examGo(+d.i); break;
    case 'exam-step': { const r = examRun(); if (r) examGo(r.i + +d.d); break; }
    case 'exam-pick': examPick(d.o); break;
    case 'exam-flag': { const r = examRun(); if (r && !r.done) { r.flags[r.i] = r.flags[r.i] ? 0 : 1; Store.changed('progress'); rerender(); } break; }
    case 'exam-end': examEnd(); break;
    case 'exam-all': S.examAll = !S.examAll; rerender(); break;
    case 'exam-new': S.params = {}; render({}); break;
    case 'sql-pre': sqlRunPre(el); break;
    case 'sql-open': {
      if (d.pre) { const pre = el.closest('.sql-run').previousElementSibling; SQX.q = pre.textContent.trim(); SQX.out = null; }
      if (d.t !== undefined) { SQX.task = +d.t; SQX.fb = null; }
      closeSheet(); go('sql', {}, { push: S.view !== 'sql' }); break;
    }
    case 'sql-go': sqlRunConsole(); break;
    case 'sql-check': sqlCheck(); break;
    case 'sql-task': SQX.task = clamp(SQX.task + +d.d, 0, SQLC.tasks.length - 1); SQX.fb = null; sqlRedraw('task'); break;
    case 'sql-reset': {
      sqlDrop();
      sqlDB().then(() => { sqlRedraw('schema'); toast('Baza ilk vəziyyətinə qayıtdı: 5 müştəri, 7 sifariş.'); }, () => toast('SQLite yüklənmədi.'));
      const box = el.closest('.sql-out'); if (box) box.innerHTML = ''; else if (S.view === 'sql') { SQX.out = null; sqlRedraw('out'); }
      break;
    }
    case 'lab-open': closeSheet(); go('lab', {}, { push: S.view !== 'lab' }); break;
    case 'lab-send': labSend(); break;
    case 'lab-tab': LAB.tab = d.v; labRedraw('req'); break;
    case 'lab-rtab': LAB.rtab = d.v; labRedraw('res'); break;
    case 'lab-tadd': LAB.req.tests.push({ t: 'body', p: '', op: 'eql', v: '' }); labRedraw('req'); break;
    case 'lab-tdel': LAB.req.tests.splice(+d.i, 1); labRedraw('req'); break;
    case 'lab-auth': {
      const R = LAB.req;
      if (!/^authorization\s*:/im.test(R.hdrs)) R.hdrs = (R.hdrs.trim() ? R.hdrs.trim() + '\n' : '') + 'Authorization: Bearer {{token}}';
      LAB.tab = 'hdrs'; labRedraw('req'); break;
    }
    case 'lab-fmt': try { LAB.req.body = JSON.stringify(JSON.parse(LAB.req.body), null, 2); labRedraw('req'); } catch (e) { toast('JSON düzgün deyil: ' + e.message); } break;
    case 'lab-hist': { const e = LAB.log[+d.i]; if (e) { LAB.req = JSON.parse(JSON.stringify(e.req)); labRedraw('req'); $('#lab-req').scrollIntoView({ behavior: 'smooth', block: 'start' }); } break; }
    case 'lab-eadd': {
      const k = ($('#lab-ek') || {}).value || '', v = ($('#lab-ev') || {}).value || '';
      if (!/^[\w.-]+$/.test(k.trim())) { toast('Dəyişənin adı: hərf, rəqəm, _ . -'); break; }
      envSet(k.trim(), v); labRedraw('env'); break;
    }
    case 'lab-edel': LAB.env.splice(+d.i, 1); labRedraw('env'); break;
    case 'lab-reset': labInit(true); LAB.res = null; render({ keepScroll: true }); toast('Server və Environment sıfırlandı: token, səbət və sifarişlər silindi.'); break;
    case 'br-open': {
      brOpen(d.b); brRedraw();
      const fb = $('#sm-fb'); if (fb && SM.fb) fb.innerHTML = smFbHTML();
      const cs = $('#sm-case'); if (cs && !SM.sc) cs.innerHTML = smCaseHTML();
      const br = $('#br'); if (br) br.scrollIntoView({ behavior: 'smooth', block: 'start' });
      break;
    }
    case 'br-shot': if (SM.rep) { brShot(); brRedraw(); toast(SM.rep.shot.ok ? 'Ekran şəkli əlavə olundu' : 'Ekran şəkli əlavə olundu — amma baq bu ekranda görünmür'); } break;
    case 'br-check': if (SM.rep) { brCheck(); const el = $('#br-fb'); if (el) el.innerHTML = brFbHTML(); } break;
    case 'br-copy': if (SM.rep) { try { navigator.clipboard.writeText(brMd()).then(() => toast('Bug report kopyalandı — Jira-ya və ya README-yə yapışdır.'), () => toast('Kopyalamaq alınmadı')); } catch (e) { toast('Kopyalamaq alınmadı'); } } break;
    case 'br-close': {
      SM.rep = null; brRedraw();
      const fb = $('#sm-fb'); if (fb && SM.fb) fb.innerHTML = smFbHTML();
      const cs = $('#sm-case'); if (cs && !SM.sc) cs.innerHTML = smCaseHTML();
      break;
    }
    case 'tr': { const N = trLast(trById[d.tr]), i = Math.min(TR[d.tr] || 0, N); TR[d.tr] = d.d === '0' ? 0 : d.d === 'end' ? N : clamp(i + +d.d, 0, N); trRedraw(d.tr); break; }
    case 'kon-quiz': if (AI.state === 'on') aiForKonspekt(d.ch); break;
    case 'ch-lesson': if (AI.state === 'on') aiForChapterLesson(d.ch); break;
    case 'qz-explain': if (AI.state === 'on') aiForMistakes(); break;
    case 'weak-lesson': if (AI.state === 'on') aiForWeak(); break;
    case 'tutor-mode': S.tutorMode = d.v === 'rp' ? 'rp' : 'chat'; render({ top: true }); break;
    case 'rp-open': closeSheet(); S.tab = 'tutor'; S.stack = []; S.view = 'tutor'; S.params = {}; S.tutorMode = 'rp'; S.rp = d.rp; render({ top: true }); break;
    case 'rp-list': S.rp = null; render({ top: true }); break;
    case 'rp-start': rpCall('start'); break;
    case 'rp-send': { const t = $('#rpin'); const val = t ? t.value : ''; if (!val.trim()) break; if (t) { t.value = ''; autoGrow(t); } rpCall('send', val); break; }
    case 'rp-stop': if (S.rpBusy) S.rpBusy.abort(); break;
    case 'rp-finish': rpCall('finish'); break;
    case 'rp-reset': openConfirm('Yenidən başla', 'Bu ssenari üzrə söhbət və rəy silinəcək.', 'Yenidən başla', () => { const dd = Store.doc('roleplay'); delete dd.s[S.rp]; Store.changed('roleplay'); render({ top: true }); }); break;
    case 'toc': openToc(); break;
    case 'toc-go': case 'side-go': { closeSheet(); const t = document.getElementById(d.sec); if (t) t.scrollIntoView({ block: 'start', behavior: 'smooth' }); break; }
    case 'search': case 'side-search': openSearch(); break;
    case 'side-settings': openSettings(); break;
    case 'search-gl': closeSheet(); S.glq = d.q; go('glossary', {}); break;
    case 'settings': openSettings(); break;
    case 'sheet-close': closeSheet(); break;
    case 'confirm-ok': { const f = sheetEl && sheetEl._onOk; closeSheet(); if (f) f(); break; }
    case 'pref': {
      const p = PREF(); p[d.k] = d.v; Store.changed('prefs'); applyPrefs(); openSettings();
      if (S.view === 'cards') rerender();
      if (d.k === 'lvl') { Object.keys(LV).forEach(k => { delete LV[k]; }); if (S.view === 'reader') rerender(); }
      break;
    }
    case 'fs': { const p = PREF(); p.fs = clamp((p.fs || 17) + Number(d.d), 15, 21); Store.changed('prefs'); applyPrefs(); openSettings(); break; }
    case 'learn': {
      const p = P(); const sid = d.sec; const on = !p.learned[sid];
      if (on) p.learned[sid] = Date.now(); else delete p.learned[sid];
      Store.changed('progress');
      el.setAttribute('aria-pressed', String(on));
      const sec = document.getElementById(sid); if (sec) sec.classList.toggle('learned', on);
      const si = document.querySelector(`#sidectx [data-sec="${sid}"]`); if (si) si.classList.toggle('ok', on);
      const c = chById[secCh[sid]]; const st = chStats(c);
      const chip = $('.ch-stats .chip'); if (chip) { chip.className = 'chip' + (st.done === st.total ? ' pass' : ''); chip.innerHTML = icon('check') + st.done + '/' + st.total + ' bölmə'; }
      if (on && st.done === st.total) toast('Fəsil tamamlandı! İndi fəsil testini yoxla.');
      break;
    }
    case 'note': { const box = document.querySelector(`[data-notebox="${d.sec}"]`); if (box) { box.hidden = !box.hidden; if (!box.hidden) { const t = $('textarea', box); autoGrow(t); t.focus(); } } break; }
    case 'ai': if (AI.state === 'on') aiForSection(d.mode, d.sec); break;
    case 'ai-term': if (AI.state === 'on') aiForTerm(d.g); break;
    case 'ex-next': case 'ex-all': {
      const key = d.sec; const steps = stepsFor(key); const n = steps.length;
      const from = EX[key] || 0; const to = act === 'ex-all' ? n : Math.min(n, from + 1);
      EX[key] = to;
      const ol = document.querySelector(`[data-steps="${key}"]`);
      for (let i = from; i < to; i++) ol.insertAdjacentHTML('beforeend', `<li><div class="prose">${steps[i]}</div></li>`);
      document.querySelector(`[data-exctrl="${key}"]`).innerHTML = exCtrl(key, n, to);
      if (act === 'ex-next' && ol.lastElementChild) ol.lastElementChild.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      break;
    }
    case 'ex-reset': { const key = d.sec; EX[key] = 0; document.querySelector(`[data-steps="${key}"]`).innerHTML = ''; document.querySelector(`[data-exctrl="${key}"]`).innerHTML = exCtrl(key, stepsFor(key).length, 0); break; }
    case 'ans-hint': { const ui = ANSV[d.id] || (ANSV[d.id] = {}); ui.hint = !ui.hint; ansRedraw(d.ch, d.id); break; }
    case 'ans-show': ansShow(d.ch, d.id); break;
    case 'task-check': inlineAI('check', d.task); break;
    case 'task-hint': inlineAI('hint', d.task); break;
    case 'self-check': inlineAI('self', d.q); break;
    case 'chk-reset': { const s = secById[d.sec]; const K = Store.doc('checks').k; s.items.forEach(i => { delete K[i.id]; }); Store.changed('checks'); $$(`input[data-sec="${s.id}"]`).forEach(i => { i.checked = false; }); updChk(s.id); break; }
    case 'copy-tpl': {
      const sec = document.getElementById(d.sec); const pre = sec && sec.querySelector('pre');
      const text = pre ? pre.textContent : '';
      const done = () => toast('Şablon kopyalandı');
      try { navigator.clipboard.writeText(text).then(done, () => selectText(pre)); } catch (e) { selectText(pre); }
      break;
    }
    case 'quiz': startQuiz(Number(d.ch)); go('quiz', { ch: Number(d.ch) }); break;
    case 'qz-wrong': startQuiz(Number(d.ch), true); go('quiz', { ch: Number(d.ch) }, { push: false }); break;
    case 'qz-pick': { const Z = S.quiz; const it = Z.items[Z.i]; if (it.pick == null) { it.pick = Number(d.o); render({ keepScroll: true }); const ex = $('.qz-ex'); if (ex) ex.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } break; }
    case 'qz-next': { const Z = S.quiz; if (Z.i + 1 < Z.items.length) Z.i++; else finishQuiz(); render(); break; }
    case 'qz-ask': if (AI.state === 'on') aiForQuiz(); break;
    case 'cards': startCards(); go('cards', {}, { tab: 'practice' }); break;
    case 'cards-dir': { const p = PREF(); p.dir = p.dir === 'az' ? 'en' : 'az'; Store.changed('prefs'); if (S.cards) S.cards.flip = false; rerender(); break; }
    case 'card-flip': {
      const K = S.cards; if (!K || K.i >= K.queue.length) break;
      K.flip = !K.flip;
      const f = $('.fc'); if (f) f.classList.toggle('flip', K.flip);
      const b = $('#fcbtns'); if (b) b.innerHTML = cardBtns(glById[K.queue[K.i]]);
      break;
    }
    case 'card-yes': cardAnswer(true); break;
    case 'card-no': cardAnswer(false); break;
    case 'glossary': go('glossary', {}, { tab: S.tab === 'practice' ? 'practice' : 'book' }); break;
    case 'tutor-send': { const t = $('#tin'); const v = t ? t.value : ''; if (t) { t.value = ''; autoGrow(t); } tutorSend(v); break; }
    case 'tutor-quick': tutorSend(d.q); break;
    case 'tutor-clear': { if (S.tutorBusy) S.tutorBusy.abort(); openConfirm('Söhbəti təmizlə', 'Müəllimlə bütün söhbət silinəcək.', 'Təmizlə', () => { const ch = Store.doc('chat'); ch.turns = []; Store.changed('chat'); rerender(); }); break; }
    case 'sh-send': shSend(); break;
    case 'sh-stop': if (SH && SH.ctl) SH.ctl.abort(); break;
    case 'sh-retry': { if (!SH || SH.busy) return; SH.turns = SH.turns.slice(0, 1); $('#shm').innerHTML = ''; shRun(false); break; }
    case 'sh-copy': { if (!SH) return; const last = [...SH.turns].reverse().find(t => t.role === 'assistant'); if (!last) return; try { navigator.clipboard.writeText(last.content).then(() => toast('Kopyalandı'), () => toast('Kopyalamaq alınmadı — mətni seçib kopyala.')); } catch (e) { toast('Kopyalamaq alınmadı'); } break; }
    case 'sh-save': {
      if (!SH || !SH.sid) return; const last = [...SH.turns].reverse().find(t => t.role === 'assistant'); if (!last) return;
      const cid = secCh[SH.sid]; const N = notesDoc(cid).n;
      const add = `— Claude (${SH.kicker}) —\n${last.content}`;
      N[SH.sid] = ((N[SH.sid] || '').trim() ? N[SH.sid].trim() + '\n\n' : '') + add;
      if (N[SH.sid].length > 20000) N[SH.sid] = N[SH.sid].slice(-20000);
      Store.changed('notes-' + cid);
      const ta = document.querySelector(`[data-note="${SH.sid}"]`); if (ta) ta.value = N[SH.sid];
      const nb = document.querySelector(`.notebtn[data-sec="${SH.sid}"]`); if (nb) { nb.classList.add('has'); nb.innerHTML = icon('pencil') + 'Qeydim'; }
      toast('Bölmənin qeydlərinə əlavə edildi');
      break;
    }
    case 'claude-setup': if (PWA) openClaudeSetup({}); break;
    case 'key-save': if (PWA) saveKey(el); break;
    case 'key-del': if (PWA) openConfirm('Açarı sil', 'API açarı bu cihazdan silinəcək. Bundan sonra Claude düymələri claude.ai versiyasını açacaq.', 'Sil', () => { PWA.clearKey(); toast('Açar silindi.'); openSettings(); if (S.view === 'tutor' && !S.tutorBusy && !S.rpBusy) rerender(); }); break;
    case 'ai-model': case 'ai-effort': {
      if (!PWA) break;
      if (act === 'ai-model') PWA.setModel(d.v); else PWA.setEffort(d.v);
      $$(`[data-act="${act}"]`).forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === d.v)));
      AI.modelNote = PWA.modelLabel();
      break;
    }
    case 'usage-reset': if (PWA) { PWA.resetUsage(); refreshPwaRow('set-claude'); } break;
    case 'copy-ans': {
      const a = sheetEl && sheetEl._answer; if (!a) break;
      const label = (COPY[sheetEl._copyKind] || COPY.answer)[0];
      try { navigator.clipboard.writeText(a).then(() => toast(label + ' kopyalandı — claude.ai-da yapışdır.'), () => toast('Kopyalamaq alınmadı.')); } catch (e) { toast('Kopyalamaq alınmadı.'); }
      break;
    }
    case 'data-export': if (PWA) exportData(); break;
    case 'data-import': if (PWA) importData(); break;
    case 'pwa-install': if (PWA) PWA.install().then(ok => { if (ok) toast('Tətbiq quraşdırılır…'); if (S.view === 'home') rerender(); refreshPwaRow('set-app'); }); break;
    case 'pwa-hint-off': { const p = PREF(); p.pwaHint = 1; Store.changed('prefs'); rerender(); break; }
    case 'pwa-update': if (PWA) PWA.checkUpdate().then(r => toast(r === 'found' ? 'Yeni versiya yüklənir — hazır olanda xəbər verəcəyik.' : r === 'latest' ? 'Ən son versiya quraşdırılıb.' : r === 'offline' ? 'İnternet yoxdur.' : 'Yoxlamaq alınmadı.')); break;
    case 'reset-ask': openConfirm('İrəliləyişi sıfırla', '«Öyrəndim» nişanları, test nəticələri, dərslər (XP və seriya) və kartların vəziyyəti silinəcək. Qeydlər, rəngli işarələr və tapşırıq cavabları qalacaq.', 'Sıfırla', () => {
      const p = P(); p.learned = {}; p.quiz = {}; p.last = null; Store.changed('progress');
      Store.doc('cards').c = {}; Store.changed('cards'); Store.doc('checks').k = {}; Store.changed('checks');
      Object.assign(Store.doc('lm'), defFor('lm')); LMS = null; Store.changed('lm');
      toast('İrəliləyiş sıfırlandı'); rerender();
    }); break;
  }
});
document.addEventListener('pointerdown', ev => { if (ev.target.closest('#selpill')) ev.preventDefault(); }); // keeps the selection; the buttons act on click
document.addEventListener('keydown', ev => {
  if (ev.key === 'Escape' && sheetEl) { closeSheet(); return; }
  if (DGA.fig && ev.target.closest && ev.target.closest('.dga.on') && !ev.ctrlKey && !ev.metaKey && !ev.altKey) { // a playing diagram: ← → walk the steps, Esc shows the whole
    if (ev.key === 'ArrowRight' || ev.key === 'ArrowLeft') { ev.preventDefault(); dgaGo(DGA.i + (ev.key === 'ArrowRight' ? 1 : -1)); return; }
    if (ev.key === 'Escape') { dgaStop(true); return; }
  }
  // search from the keyboard, as on a PC site: Ctrl+K (⌘K) anywhere, or / when not typing
  if (!sheetEl && !ev.altKey && ((ev.key === 'k' || ev.key === 'K') && (ev.ctrlKey || ev.metaKey) && !ev.shiftKey
    || ev.key === '/' && !ev.ctrlKey && !ev.metaKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName) && !ev.target.isContentEditable)) { ev.preventDefault(); openSearch(); return; }
  if (S.view === 'exam' && S.params.go && !sheetEl && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(ev.target.tagName)) {
    const r = examRun(), k = ev.key.toLowerCase(), j = 'abcd'.indexOf(k) >= 0 ? 'abcd'.indexOf(k) : '1234'.indexOf(k);
    if (r && !r.done) {
      if (j >= 0) { ev.preventDefault(); examPick(r.perm[r.i][j]); return; }
      if (k === 'arrowright' || k === 'arrowleft') { ev.preventDefault(); examGo(r.i + (k === 'arrowright' ? 1 : -1)); return; }
      if (k === 'f') { ev.preventDefault(); r.flags[r.i] = r.flags[r.i] ? 0 : 1; Store.changed('progress'); rerender(); return; }
    }
  }
  // the lesson player: Enter presses the big bottom button unless a control or a text box has the focus
  if (S.view === 'lmplay' && ev.key === 'Enter' && !sheetEl && !ev.ctrlKey && !ev.metaKey && !ev.altKey && !ev.shiftKey
    && !(ev.target.closest && ev.target.closest('button,a[href],summary,textarea,input,select,[contenteditable="true"]'))) {
    const g = $('.lm-go'); if (g && !g.disabled) { ev.preventDefault(); g.click(); return; }
  }
  if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey) && ev.target.dataset && ev.target.dataset.sqlq !== undefined) { ev.preventDefault(); sqlRunConsole(); return; }
  if (ev.target.id === 'pw-ed') { // the test editor: Tab indents, Ctrl+Enter runs
    if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); pwRunNow(); return; }
    if (ev.key === 'Tab' && !ev.shiftKey) { ev.preventDefault(); const t = ev.target; t.setRangeText('  ', t.selectionStart, t.selectionEnd, 'end'); t.dispatchEvent(new Event('input', { bubbles: true })); return; }
    return;
  }
  if (ev.target.id === 'git-in') { // the Git terminal: Enter runs, the arrows walk the history
    if (ev.key === 'Enter') { ev.preventDefault(); const v = ev.target.value; ev.target.value = ''; gitExec(v); return; }
    if (ev.key === 'ArrowUp' || ev.key === 'ArrowDown') {
      ev.preventDefault(); const H = GIT.hist; if (!H.length) return;
      GIT.hi = ev.key === 'ArrowUp' ? (GIT.hi < 0 ? H.length - 1 : Math.max(0, GIT.hi - 1)) : GIT.hi < 0 ? -1 : GIT.hi + 1 >= H.length ? -1 : GIT.hi + 1;
      ev.target.value = GIT.hi < 0 ? '' : H[GIT.hi]; return;
    }
  }
  if (ev.target.id === 'git-ta' && ev.key === 's' && (ev.ctrlKey || ev.metaKey)) { ev.preventDefault(); $('[data-act="git-save"]').click(); return; }
  if (ev.key === 'Enter' && !ev.shiftKey) {
    if (ev.target.id === 'tin') { ev.preventDefault(); const v = ev.target.value; ev.target.value = ''; autoGrow(ev.target); tutorSend(v); }
    else if (ev.target.id === 'shin') { ev.preventDefault(); shSend(); }
    else if (ev.target.id === 'rpin') { ev.preventDefault(); const v = ev.target.value; if (!v.trim() || S.rpBusy) return; ev.target.value = ''; autoGrow(ev.target); rpCall('send', v); }
    else if (ev.target.id === 'apikey' && PWA) { ev.preventDefault(); const b = $('[data-act="key-save"]'); if (b && !b.disabled) saveKey(b); }
    else if (ev.target.dataset && ev.target.dataset.lab === 'url') { ev.preventDefault(); labSend(); }
    else if (ev.target.dataset && ev.target.dataset.smF) { // Enter submits the form, as on the site
      ev.preventDefault();
      if (ev.target.closest('#pw-dev')) { smApply(PW.st, { ev: PW.st.page === 'login' ? 'login' : 'continue' }, {}); pwShopRedraw(); }
      else { smEvent({ ev: SM.st.page === 'login' ? 'login' : 'continue' }); smRedraw(); }
    }
    else if (ev.target.id === 'pw-q') { ev.preventDefault(); pwLocEval(true); }
    else if (ev.target.dataset && ev.target.dataset.bhTitle !== undefined) { ev.preventDefault(); bhSubmit(); bhRedraw(); }
  }
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.classList && ev.target.classList.contains('fc')) { ev.preventDefault(); ev.target.click(); }
  if ((ev.key === 'Enter' || ev.key === ' ') && ev.target.matches && ev.target.matches('mark.hl[role="button"]') && !sheetEl) { // a highlight from the keyboard
    const sec = ev.target.closest('.sec'); if (sec) { ev.preventDefault(); hlSheet(sec.id, ev.target.dataset.hid); }
  }
});
function selectText(el) { if (!el) return; try { const r = document.createRange(); r.selectNodeContents(el); const s = window.getSelection(); s.removeAllRanges(); s.addRange(r); toast('Mətn seçildi — kopyala'); } catch (e) { } }
function updChk(sid) {
  const s = secById[sid]; const K = Store.doc('checks').k;
  const el = document.querySelector(`[data-chkcount="${sid}"]`);
  if (el) el.textContent = `${s.items.filter(i => K[i.id]).length}/${s.items.length} yoxlanılıb`;
}
document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.id === 'hl-n') { hlNote(t); return; }
  if (t.id === 'iv-t') { ivSaveText(); return; }
  if (t.id === 'en-t') { const D = engDoc(), l = ENG.drills.filter(x => x.set === ENGS.set), cur = l[Math.min(ENGS.i, l.length - 1)]; if (cur) { D.txt[cur.id] = t.value.slice(0, 2000); Store.changed('en', 2500); } return; }
  if (t.id === 'en-own') { ENGS.own = t.value.slice(0, 4000); return; }
  if (t.dataset.note) {
    const sid = t.dataset.note, cid = t.dataset.ch;
    notesDoc(cid).n[sid] = t.value;
    clearTimeout(noteTimers[sid]);
    const st = document.querySelector(`[data-notest="${sid}"]`); if (st) st.textContent = 'Yazılır…';
    noteTimers[sid] = setTimeout(() => {
      if (!t.value.trim()) delete notesDoc(cid).n[sid];
      Store.changed('notes-' + cid);
      if (st) st.textContent = 'Saxlanıldı';
      const nb = document.querySelector(`.notebtn[data-sec="${sid}"]`); if (nb) { const has = !!t.value.trim(); nb.classList.toggle('has', has); nb.innerHTML = icon('pencil') + (has ? 'Qeydim' : 'Qeyd'); }
    }, 700);
    autoGrow(t);
  } else if (t.dataset.ans) {
    const id = t.dataset.ans, cid = t.dataset.ch;
    const A = ansDoc(cid).a; const rec = A[id] || (A[id] = {});
    rec.t = t.value;
    swUpdate(t);
    clearTimeout(noteTimers[id]);
    const st = document.querySelector(`[data-st="${id}"]`); if (st) st.textContent = 'Yazılır…';
    noteTimers[id] = setTimeout(() => { Store.changed('ans-' + cid); if (st) st.textContent = 'Saxlanıb'; }, 700);
  } else if (t.dataset.ixRange) {
    const sid = t.dataset.ixRange; IX[sid].v = +t.value;
    const out = t.parentNode.querySelector('.bva-out'); if (out) out.innerHTML = bvaOut(sid, secById[sid].ix);
  } else if (t.dataset.smF) {
    if (t.closest('#pw-dev')) { smFill(PW.st, t.dataset.smF, t.value, {}); if (PW.st.f[t.dataset.smF] !== t.value) pwShopRedraw(); }
    else smType(t);
  }
  else if (t.id === 'pw-q') { PW.q = t.value; PW.alts = null; pwLocEval(false); }
  else if (t.id === 'pw-ed') { pwDoc().code[PW.task] = t.value; Store.changed('pw', 1500); pwEdGrow(); }
  else if (t.dataset.smAns !== undefined) SM.ans = t.value;
  else if (t.dataset.smTitle !== undefined) SM.title = t.value;
  else if (t.dataset.bhTitle !== undefined) BH.title = t.value;
  else if (t.dataset.bhSev !== undefined) BH.sev = t.value;
  else if (t.dataset.bhNotes !== undefined) { bhRec(BH.lv).notes = t.value.slice(0, 4000); Store.changed('bh', 1500); const md = $('#bh-md'); if (md) md.textContent = bhMd(BH.lv); }
  else if (t.dataset.sqlq !== undefined) SQX.q = t.value;
  else if (t.dataset.lab) { LAB.req[t.dataset.lab] = t.value; if (t.dataset.lab === 'm') labRedraw('req'); }
  else if (t.dataset.lt) {
    const [i, f] = t.dataset.lt.split(':'), r = LAB.req.tests[+i];
    if (f === 't') { LAB.req.tests[+i] = t.value === 'body' ? { t: 'body', p: '', op: 'eql', v: '' } : { t: t.value }; labRedraw('req'); }
    else { r[f] = t.value; if (f === 'op') labRedraw('req'); else { const c = $('#lab-code'); if (c) c.innerHTML = labCode(); } }
  }
  else if (t.dataset.le) LAB.env[+t.dataset.le][1] = t.value;
  else if (t.dataset.brF && SM.rep) SM.rep.f[t.dataset.brF] = t.value;
  else if (t.id === 'glq') { S.glq = t.value; drawGlossary(); }
  else if (t.id === 'sq') { doSearch(t.value); }
  else if (t.id === 'tin' || t.id === 'shin' || t.id === 'rpin') autoGrow(t);
});
document.addEventListener('toggle', ev => { const el = ev.target; if (el && el.dataset && el.dataset.open) OPEN[el.dataset.open] = el.open; }, true);
document.addEventListener('change', ev => {
  if (ev.target.dataset && ev.target.dataset.crit !== undefined) { ansTick(ev.target); return; }
  if (ev.target.dataset && ev.target.dataset.ivc !== undefined) { ivTickCrit(ev.target); return; }
  if (ev.target.id === 'en-hide') { ENGS.hide = ev.target.checked; ENGS.open = {}; rerender(); return; }
  const t = ev.target;
  if (t.dataset.ixTg) { IX[t.dataset.sid][t.dataset.ixTg] = t.checked; ixRedraw(t.dataset.sid); return; }
  if (t.dataset.smSort !== undefined) {
    if (t.closest('#pw-dev')) { smApply(PW.st, { ev: 'sort', v: t.value }, {}); pwShopRedraw(); return; }
    smEvent({ ev: 'sort', v: t.value }); smRedraw(); return;
  }
  if (t.dataset.relMap) { REL.map[t.dataset.relMap] = t.value; return; }
  if (t.dataset.relReg) { REL.reg[t.dataset.relReg] = t.checked; return; }
  if (t.dataset.relWhy) { REL.why[t.dataset.relWhy] = t.checked; return; }
  if (t.dataset.dvtKeep !== undefined) { SM.dvt.keep = t.checked; return; }
  if (t.dataset.dv) { DVS[t.dataset.dv] = t.value; return; }
  if (t.dataset.dvRow !== undefined) { DVS.row = +t.dataset.dvRow; return; }
  if (t.dataset.chk) { const K = Store.doc('checks').k; if (t.checked) K[t.dataset.chk] = 1; else delete K[t.dataset.chk]; Store.changed('checks'); updChk(t.dataset.sec); }
  else if (t.id === 'tctx') { const ch = Store.doc('chat'); ch.ctx = t.value; Store.changed('chat'); toast('Kontekst dəyişdi: ' + (t.value === 'none' ? 'ümumi' : chLabel(chById[t.value]))); }
});
document.addEventListener('selectionchange', onSelection);
window.addEventListener('scroll', () => { if (!scrollRaf) scrollRaf = requestAnimationFrame(() => { scrollRaf = 0; onScroll(); }); }, { passive: true });
let scrollRaf = 0;
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') Store.flushAll();
  else if (Store.remote) pullRemote(false);
});
window.addEventListener('pagehide', () => Store.flushAll());

/* =========================================================
   9. Boot
   ========================================================= */
// on a PC (≥1024px) this bar is the left sidebar: the brand, search and settings show there, and from 1280px the sidebar list (sideRender)
const KEY_K = /Mac|iPhone|iPad/.test(navigator.platform || '') ? '⌘K' : 'Ctrl K';
document.getElementById('tabbar').innerHTML = `<div class="side-brand"><span class="kicker">QA Kitabı</span><b>Sıfırdan Peşəkar Testerə</b></div><div class="wrap">
  <button class="tab" data-act="tab" data-tab="book">${icon('book')}<span>Kitab</span></button>
  <button class="tab" data-act="tab" data-tab="practice">${icon('target')}<span>Məşq</span></button>
  <button class="tab" data-act="tab" data-tab="tutor">${icon('spark')}<span>Müəllim</span></button>
  <button class="tab" data-act="tab" data-tab="progress">${icon('chart')}<span>İrəliləyiş</span></button></div>
  <div class="side-ctx" id="sidectx"></div>
  <div class="side-foot"><button class="side-b" data-act="side-search" title="Axtarış (${KEY_K})">${icon('search')}<span>Axtarış</span><kbd>${KEY_K}</kbd></button><button class="side-b" data-act="side-settings" title="Ayarlar">${icon('sliders')}<span>Ayarlar</span></button></div>`;
const pill = document.createElement('div');
pill.id = 'selpill'; pill.className = 'selpill'; pill.hidden = true; pill.setAttribute('role', 'toolbar'); pill.setAttribute('aria-label', 'Seçilmiş mətn');
pill.innerHTML = `<div class="hl-sw">${HL_K.map(([k, l]) => `<button class="hl-c hl-${k}" data-sp="${k}" aria-label="İşarələ: ${l}"><span>${l}</span></button>`).join('')}</div><span class="sp-long">Çox uzundur: qısa hissə seç</span><button class="sp-b" data-sp="note" aria-label="Qeydlə işarələ">${icon('pencil')}<span>Qeyd</span></button><button class="sp-b ai-only" data-sp="ai" aria-label="İzah et">${icon('spark')}<span>İzah et</span></button>`;
document.body.appendChild(pill);
applyPrefs();
AI.setState('pending');
// links from the offline app: #c3s4 opens a section; #c3s4-simple, #c3-lesson, #c3-konspekt and #g12-term also
// start that Claude action once Claude is ready. Only ids from the book are accepted, so a link cannot carry its own prompt.
// #c3-xulase and #xulase open the summary sheets (the claude.ai version links there when it cannot print);
// #magaza opens the practice store, #magaza-tc04 with that test case; #bugov the bug hunt, #bugov-2 that level; #reliz the release test, #reliz-tc06 that test case
// on build 1.1; #devtools the DevTools practice, #devtools-dv3 that task; #playwright-pw3 a Playwright task, #lokator-l5
// a locator; #git the Git practice, #git-g5 that task; #musahibe the interview practice; #ssenari the scripted role plays,
// #ssenari-dev-works that one; #ingilisce the work English practice; #bacariq the skill map; #isareler the reader's highlights.
let AUTO = null;
const own = (o, k) => Object.prototype.hasOwnProperty.call(o, k);
function routeHash() {
  AUTO = null;
  const h = (location.hash || '').replace('#', '');
  const [t, act] = h.split('-');
  if (/^c\d{1,2}$/.test(t) && chById[t]) {
    S.tab = 'book'; S.view = 'reader'; S.params = { ch: t };
    if (act === 'lesson') AUTO = () => aiForChapterLesson(t);
    else if (act === 'konspekt') AUTO = () => aiForKonspekt(t);
    else if (act === 'xulase' && chById[t].kind === 'chapter') S.view = 'summary';
  }
  else if (own(secById, t)) {
    S.tab = 'book'; S.view = 'reader'; S.params = { ch: secCh[t], sec: t };
    if (own(MODES, act) && (act !== 'lesson' || secById[t].x)) AUTO = () => aiForSection(act, t);
  }
  else if (own(glById, t) && act === 'term') { S.view = 'glossary'; S.params = {}; AUTO = () => aiForTerm(t); }
  else if (h === 'gb') { S.view = 'reader'; S.params = { ch: 'gb' }; }
  else if (h === 'ga' || h === 'luget') { S.view = 'glossary'; S.params = {}; }
  else if (h === 'mesq' || h === 'practice') { S.tab = 'practice'; S.view = 'practice'; S.params = {}; }
  else if (h === 'xulase') { S.tab = 'practice'; S.view = 'summary'; S.params = { ch: 'all' }; }
  else if (h === 'isareler') { S.tab = 'progress'; S.view = 'hl'; S.params = {}; }
  else if (t === 'ders' && act && LESSONS[act]) { S.tab = 'book'; S.view = 'lmpath'; S.params = { ch: act }; }
  else if (t === 'ders' && act && lmOf(act)) { S.tab = 'book'; S.view = 'lmplay'; S.params = { sid: act }; }
  else if (t === 'magaza') { S.tab = 'practice'; S.view = 'store'; S.params = { sc: own(scById, act) ? act : null }; }
  else if (t === 'bugov') { S.tab = 'practice'; S.view = 'hunt'; S.params = { lv: /^[1-9]$/.test(act || '') && BHL(+act) ? +act : 0 }; }
  else if (t === 'reliz') { S.tab = 'practice'; if (own(scById, act)) { S.view = 'store'; S.params = { sc: act, ver: REL_D.ver }; } else { S.view = 'release'; S.params = {}; } }
  else if (t === 'devtools') { S.tab = 'practice'; S.view = 'devtools'; S.params = { dv: own(dvById, act) ? act : null }; }
  else if (t === 'playwright' || t === 'lokator') {
    S.tab = 'practice'; S.view = 'pw'; S.params = {}; PW.tab = t === 'lokator' ? 'loc' : 'test';
    if (t === 'playwright' && own(pwTaskById, act)) Object.assign(PW, { task: act, run: null });
    if (t === 'lokator' && own(pwLocById, act)) Object.assign(PW, { loc: act, st: pwStart(pwLocById[act]), q: '', alts: null });
  }
  else if (t === 'git') { S.tab = 'practice'; S.view = 'git'; S.params = {}; if (own(gitTaskById, act) && act !== GIT.task) gitLoad(act); }
  else if (h === 'istqb') { S.tab = 'practice'; S.view = 'ctfl'; S.params = {}; }
  else if (h === 'imtahan') { S.tab = 'practice'; S.view = 'exam'; S.params = {}; }
  else if (h === 'musahibe') { S.tab = 'practice'; S.view = 'iv'; S.params = {}; }
  else if (h === 'bacariq') { S.tab = 'progress'; S.view = 'skills'; S.params = {}; }
  else if (h === 'ingilisce') { S.tab = 'practice'; S.view = 'en'; S.params = {}; }
  else if (t === 'ssenari') { const id = h.slice(8); S.tab = 'practice'; S.view = 'rs'; S.params = { rp: own(RPS, id) ? id : null }; }
  else if (h === 'sql') { S.tab = 'practice'; S.view = 'sql'; S.params = {}; }
  else if (h === 'api') { S.tab = 'practice'; S.view = 'lab'; S.params = {}; }
  else if (h === 'muellim' || h === 'tutor') { S.tab = 'tutor'; S.view = 'tutor'; S.params = {}; S.tutorMode = 'chat'; }
  else if (h === 'rol' || h === 'roleplay') { S.tab = 'tutor'; S.view = 'tutor'; S.params = {}; S.tutorMode = 'rp'; }
  else if (h === 'progress' || h === 'ireliles') { S.tab = 'progress'; S.view = 'progress'; S.params = {}; }
  else return false;
  S.stack = [];
  return true;
}
// claude.ai version only: the offline app has no Claude without a key and would bounce the action straight back
function runAuto() {
  const f = AUTO; AUTO = null;
  if (!f || PWA) return;
  if (AI.state !== 'on') { toast('Claude bu görünüşdə əlçatan deyil: icazə verilməyib və ya hesabda söndürülüb.'); return; }
  try { history.replaceState(null, '', '#' + location.hash.slice(1).split('-')[0]); } catch (e) { } // a reload must not repeat it
  f();
}
(function boot() { routeHash(); render(); })();
// links like #c5 or #mesq (app shortcuts) also work while the page is already open
window.addEventListener('hashchange', () => { if (routeHash()) { closeSheet(); render(); AI.ready.then(runAuto); } });
AI.ready = AI.init();
AI.ready.then(() => { if (S.view === 'tutor' && !S.tutorBusy) rerender(); refreshSettings(); runAuto(); });
if (PWA) {
  PWA.on('net', () => {
    toast(PWA.online() ? 'İnternet bərpa olundu — Claude yenə əlçatandır.' : 'İnternet yoxdur — kitab offline işləyir, Claude isə yox.');
    if (S.view === 'tutor' && !S.tutorBusy && !S.rpBusy) rerender();
  });
  PWA.on('sw', () => refreshPwaRow('set-app'));
  PWA.on('install', () => { refreshPwaRow('set-app'); if (S.view === 'home') rerender(); });
  PWA.on('key', () => { AI.modelNote = PWA.modelLabel(); });
} else initRemote().catch(() => { });
})();
