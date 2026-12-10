// t41: lesson mode ("Dərs rejimi") — the player with every card type, resume, the end card, contrast in both themes and
// no overflow on any card of chapter 8 at 360px (light) and 390px (dark); `node t41.js all` walks every chapter's lessons
const { setup } = require('./harness');
const ERRORS = [], out = {}, ALL = process.argv.includes('all');
const want = (name, ok, got) => { out[name] = ok ? 'ok' : got; if (!ok) ERRORS.push(name + ': ' + JSON.stringify(got)); };

const lessonsOf = page => page.evaluate(() => JSON.parse(document.getElementById('book-data').textContent).lessons);
const start = (page, sid, again) => page.evaluate(([sid, again]) => {
  const b = document.createElement('button'); b.dataset.act = 'lm-start'; b.dataset.sec = sid; if (again) b.dataset.again = '1';
  document.body.appendChild(b); b.click(); b.remove();
}, [sid, again]);
const state = page => page.evaluate(() => {
  const p = document.querySelector('.lm-play'), g = document.querySelector('.lm-go'), seg = document.querySelector('.lm-seg');
  return p ? { card: p.dataset.card, x: p.dataset.x || '', go: g.textContent.trim(), on: !g.disabled, i: +seg.getAttribute('aria-valuenow'), n: +seg.getAttribute('aria-valuemax'),
    fb: (document.querySelector('.lm-fb') || {}).className || '', sw: document.documentElement.scrollWidth, iw: window.innerWidth } : null;
});
// answer the current card right (or with one wrong pick first when `wrong`), then move on to the next card
async function finishCard(page, k, wrong) {
  if (k.x === 'variant') {
    const j = wrong ? [0, 1, 2, 3].find(x => x !== k.a[0] && x < k.o.length) : k.a[0];
    await page.click(`.lm-opt[data-j="${j}"]`); await page.click('.lm-go');
  } else if (k.x === 'seç') {
    for (const j of k.a) await page.click(`.lm-tile[data-j="${j}"]`);
    await page.click('.lm-go');
  } else if (k.x === 'düz') {
    const words = wrong ? k.w.slice().reverse() : k.w;
    for (const w of words) {
      const j = await page.evaluate(w => { const x = document.createElement('div'); x.innerHTML = w; const b = [...document.querySelectorAll('.lm-bank button.lm-word')].find(e => e.textContent === x.textContent); return b ? b.dataset.j : null; }, w);
      await page.click(`.lm-bank [data-act="lm-w"][data-j="${j}"]`);
    }
    await page.click('.lm-go');
  } else if (k.x === 'cüt') {
    for (let j = 0; j < k.p.length; j++) { await page.click(`.lm-pair[data-act="lm-pl"][data-j="${j}"]`); await page.click(`.lm-pair[data-act="lm-pr"][data-j="${j}"]`); }
  } else if (k.t === 'nümunə') {
    for (let j = 0; j < k.steps.length; j++) await page.click('.lm-go');
  }
}

(async () => {
  // ---------- 1. lesson 8.3 at 390px, light: every step of the flow ----------
  {
    const { browser, page, errors } = await setup({ hash: '#ders-c8s3', w: 390, h: 844, mobile: true });
    const L = await lessonsOf(page), cards = L.c8.ls.c8s3.cards;
    let s = await state(page);
    want('8.3 opens on its first card', s && s.card === 'öyrən' && s.i === 1 && s.n === 7, s);
    want('topbar and tab bar hidden', await page.evaluate(() => getComputedStyle(document.getElementById('topbar')).display === 'none' && getComputedStyle(document.getElementById('tabbar')).display === 'none'), 'visible');
    want('Nunito in lesson mode', await page.evaluate(() => getComputedStyle(document.querySelector('.lm-h')).fontFamily.startsWith('Nunito') && document.fonts.check('800 24px Nunito')), 'no Nunito');
    want('kicker chip', await page.evaluate(() => document.querySelector('.lm-kick').textContent.replace(/\s+/g, ' ').trim()), 'Öyrən 8.3 · 1 / 7');
    // Enter presses the big button
    await page.evaluate(() => document.activeElement && document.activeElement.blur());
    await page.keyboard.press('Enter');
    s = await state(page);
    want('Enter goes on', s.i === 2, s);
    want('focus on the new card heading', await page.evaluate(() => document.activeElement && document.activeElement.classList.contains('lm-h')), 'focus elsewhere');
    want('number line 17 | 18 … 60 | 61', await page.evaluate(() => { const v = [...document.querySelectorAll('.lm-nl-v')].map(e => e.textContent.replace(/\s/g, '')); return v.join(' '); }), '17|18 60|61');
    await page.click('.lm-go'); await page.click('.lm-go');
    s = await state(page);
    want('check card: Yoxla is off until a pick', s.card === 'yoxla' && s.go === 'Yoxla' && !s.on, s);
    await finishCard(page, cards[3], true);
    s = await state(page);
    const marks = await page.evaluate(() => ({ ok: document.querySelectorAll('.lm-opt.ok').length, no: document.querySelectorAll('.lm-opt.no').length, dim: document.querySelectorAll('.lm-opt.dim').length }));
    want('wrong pick: orange, right one green, others dimmed', marks.ok === 1 && marks.no === 1 && marks.dim === 2 && /no/.test(s.fb) && s.go === 'Davam', { marks, s });
    want('feedback text', await page.evaluate(() => document.querySelector('.lm-fb b').textContent.trim()), 'Bir də bax.');
    await page.click('.lm-go');
    s = await state(page);
    want('worked example starts with Növbəti addım', s.card === 'nümunə' && s.go === 'Növbəti addım', s);
    await page.click('.lm-go'); await page.click('.lm-go');
    want('steps open one by one, the newest outlined', await page.evaluate(() => document.querySelectorAll('.lm-steps li').length === 2 && document.querySelector('.lm-steps li:last-child').classList.contains('new')), 'steps');
    await page.click('.lm-go'); await page.click('.lm-go'); await page.click('.lm-go');
    s = await state(page);
    want('after the last step: Davam', s.go === 'Davam' && (await page.$$('.lm-steps li')).length === cards[4].steps.length, s);
    await page.click('.lm-go');
    s = await state(page);
    want('seç card', s.x === 'seç' && !s.on, s);
    await page.click('.lm-tile[data-j="0"]'); await page.click('.lm-tile[data-j="0"]'); // on and off again
    want('a tile toggles', !(await state(page)).on, 'still on');
    await finishCard(page, cards[5]);
    s = await state(page);
    want('seç right answer', /ok/.test(s.fb) && (await page.$$('.lm-tile.ok')).length === 2, s);
    await page.click('.lm-go');
    s = await state(page);
    const end = await page.evaluate(() => ({ xp: (document.querySelector('.lm-xp') || {}).textContent, keys: document.querySelectorAll('.lm-keys li').length, rows: document.querySelectorAll('.lm-row').length, segs: document.querySelectorAll('.lm-seg i.on').length }));
    want('end card: +15 XP (one mistake), 3 keys, 3 rows, full bar', s.card === 'yadda' && end.xp === '+15 XP' && end.keys === 3 && end.rows === 3 && end.segs === 7 && s.go === 'Növbəti dərs', { s, end });
    const saved = await page.evaluate(() => ({ lm: JSON.parse(localStorage.getItem('qa-kitab:v1:lm')), p: JSON.parse(localStorage.getItem('qa-kitab:v1:progress')) }));
    want('lm doc: done, xp 15, day log', saved.lm.l.c8s3.done > 0 && saved.lm.xp === 15 && Object.values(saved.lm.day).reduce((a, b) => a + b, 0) === 15, saved.lm);
    want('section marked learned', !!saved.p.learned.c8s3, saved.p.learned);
    await page.click('.lm-try summary');
    want('written task opens with its answer box', await page.evaluate(() => !!document.querySelector('.lm-try textarea[data-ans="c8s3m"]')), 'no textarea');
    await page.fill('.lm-try textarea', 'Addım 0,01: 499,99, 500,00, 500,01');
    await page.waitForTimeout(900);
    want('written answer saved in ans-c8', await page.evaluate(() => (JSON.parse(localStorage.getItem('qa-kitab:v1:ans-c8')) || { a: {} }).a.c8s3m.t.startsWith('Addım')), 'not saved');
    await page.click('.lm-go');
    s = await state(page);
    want('Növbəti dərs opens 8.4', s.card === 'öyrən' && await page.evaluate(() => document.querySelector('.lm-kick').textContent.includes('8.4')), s);
    // resume: two cards into 8.4, reload, the lesson continues there
    await page.click('.lm-go'); await page.click('.lm-go');
    await page.evaluate(() => { location.hash = '#ders-c8s4'; });
    await page.reload(); await page.waitForTimeout(700);
    s = await state(page);
    want('resume where the reader stopped', s && s.i === 3, s);
    // replay of a finished lesson gives no XP on the same day
    await start(page, 'c8s3', true);
    for (const k of cards) { await finishCard(page, k); if (k.t !== 'yadda') await page.click('.lm-go'); }
    want('same-day replay: no XP', await page.evaluate(() => document.querySelector('.lm-xp').textContent.trim()), 'Bu gün XP artıq alınıb');
    // the deep link opens the reader at the section; the close button goes back
    await page.click('[data-act="lm-deep"]'); await page.waitForTimeout(300);
    want('Dərindən oxu opens the reader with the deep layer open', await page.evaluate(() => document.body.dataset.view === 'reader' && !!document.querySelector('#c8s3 details.deep[open]')), 'not in reader');
    await start(page, 'c8s1');
    await page.click('.lm-help'); await page.waitForTimeout(300);
    want('Anlamadım opens Claude\'s simple explanation', await page.evaluate(() => !!document.querySelector('.sheet .sheet-head') && document.querySelector('.sheet').textContent.includes('Sadə izah')), 'no sheet');
    await page.click('.sheet-head [data-act="sheet-close"]'); await page.waitForTimeout(200);
    await page.click('.lm-x'); await page.waitForTimeout(200);
    want('close returns to the reader', await page.evaluate(() => document.body.dataset.view), 'reader');
    out.errors1 = errors;
    if (errors.length) ERRORS.push('page errors (1): ' + errors.join(' | '));
    await browser.close();
  }
  // ---------- 2. düz and cüt in their lessons ----------
  {
    const { browser, page, errors } = await setup({ hash: '#ders-c8s5', w: 390, h: 844, mobile: true });
    const L = await lessonsOf(page), k5 = L.c8.ls.c8s5.cards;
    for (let i = 0; i < 4; i++) { await finishCard(page, k5[i]); await page.click('.lm-go'); }
    let s = await state(page);
    want('düz card', s.x === 'düz' && !s.on, s);
    const w0 = await page.evaluate(() => document.querySelector('.lm-bank button.lm-word').getBoundingClientRect().width);
    await page.click('.lm-bank button.lm-word');
    const ph = await page.evaluate(() => { const u = document.querySelector('.lm-bank .lm-word.used'); return u ? u.getBoundingClientRect().width : 0; });
    want('a used word leaves a placeholder of the same size', Math.abs(ph - w0) < 1.5, { w0, ph });
    await page.click('.lm-ans .lm-word');
    want('a word in the answer goes back', await page.evaluate(() => !document.querySelector('.lm-ans .lm-word') && !document.querySelector('.lm-bank .used')), 'still placed');
    await finishCard(page, k5[4], true);
    s = await state(page);
    want('düz wrong order: orange and the right order shown', /no/.test(s.fb) && await page.evaluate(() => !!document.querySelector('.lm-ans.no') && !!document.querySelector('.lm-right')), s);
    await start(page, 'c8s2');
    const k2 = L.c8.ls.c8s2.cards;
    for (let i = 0; i < 5; i++) { await finishCard(page, k2[i]); await page.click('.lm-go'); }
    s = await state(page);
    want('cüt card: Davam off', s.x === 'cüt' && !s.on, s);
    await page.click('.lm-pair[data-act="lm-pl"][data-j="0"]'); await page.click('.lm-pair[data-act="lm-pr"][data-j="1"]');
    want('a wrong pair flashes orange', (await page.$$('.lm-pair.no')).length === 2, 'no flash');
    await page.waitForTimeout(800);
    want('the flash goes away', (await page.$$('.lm-pair.no')).length === 0, 'still orange');
    await finishCard(page, k2[5]);
    s = await state(page);
    want('all pairs: feedback with the mistake count, Davam on', s.on && /ok/.test(s.fb) && await page.evaluate(() => document.querySelector('.lm-fb b').textContent.includes('1 səhv')) && (await page.$$('.lm-pair.got')).length === 10, s);
    await page.click('.lm-go');
    want('one mistake: no clean bonus', await page.evaluate(() => document.querySelector('.lm-xp').textContent.trim()), '+15 XP');
    // a clean lesson gets the bonus; the worked-examples lesson gives 25 and marks both example sections
    await start(page, 'c8s1');
    for (const k of L.c8.ls.c8s1.cards) { await finishCard(page, k); if (k.t !== 'yadda') await page.click('.lm-go'); }
    want('clean lesson: +20 XP', await page.evaluate(() => document.querySelector('.lm-xp').textContent.trim()), '+20 XP');
    await start(page, 'c8s7');
    for (const k of L.c8.ls.c8s7.cards) { await finishCard(page, k); if (k.t !== 'yadda') await page.click('.lm-go'); }
    want('worked examples: +25 XP, both sections learned, no written task row', await page.evaluate(() => { const p = JSON.parse(localStorage.getItem('qa-kitab:v1:progress')); return document.querySelector('.lm-xp').textContent.trim() === '+25 XP' && !!p.learned.c8s7 && !!p.learned.c8s8 && !document.querySelector('.lm-try'); }), 'wrong');
    out.errors2 = errors;
    if (errors.length) ERRORS.push('page errors (2): ' + errors.join(' | '));
    await browser.close();
  }
  // ---------- 3. contrast and overflow: every card of every lesson, 360px light and 390px dark ----------
  for (const [w, dark] of [[360, false], [390, true]]) {
    const { browser, page, errors } = await setup({ hash: '#ders-c8s1', w, h: 800, mobile: true, dark });
    const L = await lessonsOf(page), over = [], low = [];
    const contrast = () => page.evaluate(() => {
      const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (m) return m[1].split(',').map(Number); const n = c.match(/color\(srgb ([^)]+)\)/); return n ? n[1].split(' ').map(x => x === '/' ? NaN : +x * 255).filter(x => !isNaN(x)) : null; };
      const lum = c => { const a = c.slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * a[0] + .7152 * a[1] + .0722 * a[2]; };
      const bgOf = el => { for (let e = el; e; e = e.parentElement) { const b = parse(getComputedStyle(e).backgroundColor); if (b && (b[3] === undefined || b[3] > .5)) return b; } return [255, 255, 255]; };
      const res = [];
      document.querySelectorAll('.lm-h,.lm-kick>span:last-child,.lm-kt,.lm-go,.lm-fb>b,.lm-opt,.lm-tile,.lm-word:not(.used),.lm-pair,.lm-hint,.lm-help,.lm-xp,.lm-nl-v b,.lm-nl-bar span,.lm-row small,.lm-sn,.lm-prose').forEach(el => {
        const fg = parse(getComputedStyle(el).color), bg = bgOf(el); if (!fg) return;
        const a = lum(fg), b = lum(bg), r = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
        if (r < 4.5) res.push(el.className + ' ' + r.toFixed(2));
      });
      return res;
    });
    const chs = ALL ? Object.keys(L) : ['c8'];
    for (const [ch, sid] of chs.flatMap(ch => L[ch].order.map(sid => [ch, sid]))) {
      await start(page, sid, true);
      for (const k of L[ch].ls[sid].cards) {
        let s = await state(page);
        if (s.sw > s.iw) over.push(`${sid} ${s.i} ${s.card}`);
        low.push(...(await contrast()).map(x => `${sid} ${s.i} ${x}`));
        await finishCard(page, k, k.x && k.x !== 'cüt');
        s = await state(page);
        if (s.sw > s.iw) over.push(`${sid} ${s.i} ${s.card} answered`);
        low.push(...(await contrast()).map(x => `${sid} ${s.i} answered ${x}`));
        if (k.t !== 'yadda') await page.click('.lm-go');
      }
    }
    // the path's own nodes (tasks, quiz, review), driven from the screen, and the path itself
    for (const sid of chs.flatMap(ch => [ch + ':t', ch + ':q', ch + ':r'])) {
      await start(page, sid, true);
      for (let guard = 0; guard < 40; guard++) {
        let s = await state(page);
        if (s.sw > s.iw) over.push(`${sid} ${s.i} ${s.card}`);
        low.push(...(await contrast()).map(x => `${sid} ${s.i} ${x}`));
        if (s.card === 'son') break;
        if (s.x === 'variant') { await page.click('.lm-opt'); await page.click('.lm-go'); }
        else if (s.card === 'kart') { await page.click('.lm-go'); }
        s = await state(page);
        if (s.sw > s.iw) over.push(`${sid} ${s.i} ${s.card} answered`);
        low.push(...(await contrast()).map(x => `${sid} ${s.i} answered ${x}`));
        await page.click('.lm-go');
      }
    }
    await page.evaluate(() => { const b = document.createElement('button'); b.dataset.act = 'lm-path'; b.dataset.ch = 'c8'; document.body.appendChild(b); b.click(); b.remove(); });
    await page.waitForTimeout(200);
    if (await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)) over.push('path');
    low.push(...(await page.evaluate(() => {
      const parse = c => { const m = c.match(/rgba?\(([^)]+)\)/); if (m) return m[1].split(',').map(Number); const n = c.match(/color\(srgb ([^)]+)\)/); return n ? n[1].split(' ').map(x => x === '/' ? NaN : +x * 255).filter(x => !isNaN(x)) : null; };
      const lum = c => { const a = c.slice(0, 3).map(v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }); return .2126 * a[0] + .7152 * a[1] + .0722 * a[2]; };
      const bgOf = el => { for (let e = el; e; e = e.parentElement) { const b = parse(getComputedStyle(e).backgroundColor); if (b && (b[3] === undefined || b[3] > .5)) return b; } return [255, 255, 255]; };
      return [...document.querySelectorAll('.lm-sw button,.lm-pk,.lm-pt,.lm-pc,.lm-pxp,.lm-fire b,.lm-nt,.lm-nn,.lm-tags span,.lm-ncount,.lm-ns,.lm-dot,.lm-go')].map(el => {
        const fg = parse(getComputedStyle(el).color), bg = bgOf(el), a = lum(fg), b = lum(bg), r = (Math.max(a, b) + .05) / (Math.min(a, b) + .05);
        return r < 4.5 ? 'path ' + el.className + ' ' + r.toFixed(2) : null;
      }).filter(Boolean);
    })));
    const tag = `${w}${dark ? ' dark' : ''}`;
    want(`no overflow ${tag}`, !over.length, over.slice(0, 5));
    want(`contrast ≥ 4.5 ${tag}`, !low.length, [...new Set(low)].slice(0, 8));
    if (errors.length) ERRORS.push(`page errors (${tag}): ` + errors.join(' | '));
    await browser.close();
  }
  // ---------- 4. the chapter path: nodes, lock, switch, quiz saved like the quiz page, tasks XP, review cards, streak ----------
  {
    const d = new Date(), today = Math.floor((d.getTime() - d.getTimezoneOffset() * 60000) / 86400000);
    const { browser, page, errors } = await setup({ hash: '#ders-c8', w: 390, h: 844, mobile: true });
    let r = await page.evaluate(() => ({ view: document.body.dataset.view, nodes: [...document.querySelectorAll('.lm-node')].map(n => n.className.replace('lm-node ', '')), count: document.querySelector('.lm-pc').textContent }));
    want('path: 10 nodes, the first current, the rest locked', r.view === 'lmpath' && r.nodes.length === 10 && r.nodes[0] === 'cur' && r.nodes.slice(1).every(x => x === 'lock') && r.count === '0 / 10', r);
    want('path: node titles and tags', await page.evaluate(() => [...document.querySelectorAll('.lm-nt b')].map(b => b.textContent).slice(6).join('|')), 'Həll olunmuş nümunələr|Sənin növbən|Fəsil sınağı|Təkrar');
    await page.click('.lm-node:nth-child(3) .lm-nt', { force: true }); await page.waitForTimeout(150); // aria-disabled, still tappable
    want('a locked node explains what comes first', await page.evaluate(() => document.body.dataset.view === 'lmpath' && /Əvvəlcə «Ekvivalent/.test((document.querySelector('.toast') || {}).textContent || '')), 'no toast');
    await page.click('.lm-ncard .lm-go');
    want('Başla opens the first lesson', await page.evaluate(() => document.body.dataset.view === 'lmplay' && document.querySelector('.lm-kick').textContent.includes('8.1')), 'not 8.1');
    await page.click('.lm-go');
    await page.click('.lm-x'); await page.waitForTimeout(200);
    r = await page.evaluate(() => ({ view: document.body.dataset.view, card: (document.querySelector('.lm-ncount') || {}).textContent, btn: (document.querySelector('.lm-ncard .lm-go') || {}).textContent }));
    want('close goes back to the path, which shows 1 / 6 kart and Davam et', r.view === 'lmpath' && r.card === '1 / 6 kart' && r.btn === 'Davam et', r);
    await page.click('.lm-sw [data-act="open-ch"]'); await page.waitForTimeout(200);
    want('Kitab opens the reader, which has the same switch', await page.evaluate(() => document.body.dataset.view === 'reader' && !!document.querySelector('.ch-hero .lm-sw [aria-pressed="true"][data-act="open-ch"]')), 'no switch');
    await page.click('.ch-hero .lm-sw [data-act="lm-path"]'); await page.waitForTimeout(200);
    want('Dərs goes back to the path', await page.evaluate(() => document.body.dataset.view), 'lmpath');
    // tasks: one answer → +10 XP once
    await start(page, 'c8:t');
    await page.fill('.lm-task-a textarea', 'Siniflər: 3–15 simvol, 2 simvoldan qısa, 15-dən uzun. BVA: 2, 3, 15, 16.');
    await page.waitForTimeout(800);
    for (let i = 0; i < 4; i++) await page.click('.lm-go');
    r = await page.evaluate(() => ({ xp: document.querySelector('.lm-xp').textContent.trim(), chip: document.querySelector('.lm-chip').textContent.trim(), tx: JSON.parse(localStorage.getItem('qa-kitab:v1:lm')).tx }));
    want('tasks: +10 XP for one answer, 1 / 4', r.xp === '+10 XP' && r.chip === '1 / 4 cavab' && Object.keys(r.tx).length === 1, r);
    want('tasks not all answered: the section is not marked done', await page.evaluate(() => !JSON.parse(localStorage.getItem('qa-kitab:v1:progress')).learned.c8s9), 'marked');
    want('the streak shows 1 lit day', await page.evaluate(() => document.querySelector('.lm-fire.lit b').textContent), '1');
    // quiz: all right but the first → 12 / 13, +24 XP, saved for the reader's quiz chip
    await start(page, 'c8:q'); await page.click('.lm-opt'); await page.click('.lm-go'); await page.click('.lm-go'); await page.click('.lm-x'); await page.waitForTimeout(150);
    const Q = await page.evaluate(() => JSON.parse(document.getElementById('book-data').textContent).quizzes['8']);
    await start(page, 'c8:q');
    want('a quiz that was left starts over', (await state(page)).i === 1, await state(page));
    for (let i = 0; i < Q.length; i++) {
      const j = i === 0 ? (Q[i].a + 1) % 4 : Q[i].a;
      await page.click(`.lm-opt[data-j="${j}"]`); await page.click('.lm-go'); await page.click('.lm-go');
    }
    r = await page.evaluate(() => ({ xp: document.querySelector('.lm-xp').textContent.trim(), chip: document.querySelector('.lm-chip').textContent.trim(), q: JSON.parse(localStorage.getItem('qa-kitab:v1:progress')).quiz['8'] }));
    want('quiz: 12 / 13, +24 XP, saved like the quiz page', r.xp === '+24 XP' && r.chip === '12 / 13 düzgün' && r.q.best === 12 && r.q.n === 13 && r.q.wrong.length === 1 && r.q.wrong[0] === 'q8-1', r);
    // review: terms move into the cards doc, "Bilmirdim" counts as not known
    await start(page, 'c8:r');
    let n = 0;
    for (let guard = 0; guard < 20; guard++) {
      const s = await state(page); if (s.card === 'son') break;
      await page.click('.lm-go'); // Cavabı göstər
      if (n++ === 0) await page.click('[data-act="lm-know"]'); else await page.click('.lm-go');
    }
    r = await page.evaluate(() => ({ chip: document.querySelector('.lm-chip').textContent.trim(), xp: document.querySelector('.lm-xp').textContent.trim(), cards: Object.keys(JSON.parse(localStorage.getItem('qa-kitab:v1:cards')).c).length }));
    want('review: 7 cards, 6 known, +10 XP, 3 terms in the cards doc', r.chip === '6 / 7 bilirdin' && r.xp === '+10 XP' && r.cards === 3, r);
    await page.click('.lm-go'); await page.waitForTimeout(200);
    r = await page.evaluate(() => ({ view: document.body.dataset.view, score: (document.querySelector('.lm-ns') || {}).textContent, xp: document.querySelector('.lm-pxp').textContent, done: document.querySelectorAll('.lm-node.done').length }));
    want('back on the path: quiz score shown, XP total, three nodes done', r.view === 'lmpath' && r.score === '12/13' && r.xp === '44 XP' && r.done === 3, r);
    const dayXp = await page.evaluate(t => JSON.parse(localStorage.getItem('qa-kitab:v1:lm')).day[t], today);
    want('day log: 44 XP today', dayXp === 44, dayXp);
    // the progress page shows XP, streak and path nodes; the reset clears them
    await page.click('[data-act="tab"][data-tab="progress"]'); await page.waitForTimeout(200);
    r = await page.evaluate(() => [...document.querySelectorAll('.lm-prog .vl')].map(e => e.textContent.trim()).join('|') + '|' + document.querySelector('.lm-prog .quizcta b').textContent);
    want('progress page: 44 XP, 1 day, go on', r === '44 XP|1 gün|Dərslərə davam et', r);
    await page.click('[data-act="reset-ask"]'); await page.click('[data-act="confirm-ok"]'); await page.waitForTimeout(300);
    r = await page.evaluate(() => ({ lm: JSON.parse(localStorage.getItem('qa-kitab:v1:lm')), vl: document.querySelector('.lm-prog .vl').textContent.trim() }));
    want('reset clears the lessons', r.vl === '0 XP' && r.lm.xp === 0 && !Object.keys(r.lm.l).length && !Object.keys(r.lm.day).length, r);
    if (errors.length) ERRORS.push('page errors (4): ' + errors.join(' | '));
    await browser.close();
    // the streak: yesterday and the day before count but the flame is out; a gap ends it; a broken doc does not break the path
    for (const [name, lm, n, lit] of [['two days, none today', { l: {}, xp: 30, day: { [today - 1]: 15, [today - 2]: 15 } }, '2', false],
      ['a gap', { l: {}, xp: 30, day: { [today - 2]: 15, [today - 3]: 15 } }, '0', false], ['a broken doc', { l: null, xp: 'x', day: [] }, '0', false]]) {
      const b = await setup({ hash: '#ders-c8', w: 390, h: 844, mobile: true, initDB: { 'data/users/u_test123/lm': Object.assign({ _ts: Date.now() }, lm) } });
      await b.page.waitForTimeout(400);
      const f = await b.page.evaluate(() => ({ n: (document.querySelector('.lm-fire b') || {}).textContent, lit: !!document.querySelector('.lm-fire.lit'), nodes: document.querySelectorAll('.lm-node').length }));
      want('streak: ' + name, f.n === n && f.lit === lit && f.nodes === 10 && !b.errors.length, { f, e: b.errors });
      await b.browser.close();
    }
  }
  console.log(JSON.stringify(out, null, 1));
  console.log('ERRORS', JSON.stringify(ERRORS));
  if (ERRORS.length) process.exitCode = 1;
})();
