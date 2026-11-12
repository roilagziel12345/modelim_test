/* core.js — shared helpers, storage, router (deep links), theme, and the question card. */
(function () {
  'use strict';
  const W = window;

  /* Video course entry points (header, home promo, lesson buttons) show only once a video is actually
     available (YouTube id in videos/youtube.json or a rendered local MP4). ?view=videos still works directly. */
  const videoReady = v => !!(v && (v.youtube || v.local));
  W.videoReady = videoReady;
  W.VIDEOS_ON = !!(W.VIDEO_COURSE && W.VIDEO_COURSE.courses.some(c => c.videos.some(videoReady)));
  if (!W.VIDEOS_ON) document.querySelectorAll('[data-nav="videos"]').forEach(a => { a.hidden = true; });

  /* ---------- text / math rendering ---------- */
  const esc = s => String(s == null ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  function mx(x) {
    return esc(x)
      .replace(/!\{([^}]*)\}/g, '<span class="ov">$1</span>')
      .replace(/\^\{([^}]*)\}/g, '<sup>$1</sup>')
      .replace(/_\{([^}]*)\}/g, '<sub>$1</sub>')
      .replace(/\^([A-Za-z0-9*+])/g, '<sup>$1</sup>')
      .replace(/_([A-Za-z0-9])/g, '<sub>$1</sub>');
  }
  /* «…» marks math: rendered LTR in mono */
  const fm = s => String(s == null ? '' : s).replace(/«([^»]*)»/g, (m, x) => '<span class="m' + (x.length > 34 ? ' wrapok' : '') + '" dir="ltr">' + mx(x) + '</span>');
  /* plain text version (for prompts / search) */
  const plain = s => String(s == null ? '' : s)
    .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|li|h\d|div|tr)>/gi, '\n').replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&').replace(/&quot;/g, '"')
    .replace(/!\{([^}]*)\}/g, 'משלים($1)').replace(/[ \t]+/g, ' ').replace(/\n\s*\n+/g, '\n').trim();
  const sl = s => (s === '' ? 'ε' : s);
  const cnt = (w, c) => w.split(c).length - 1;
  function wordsUpTo(al, L) { const out = ['']; let layer = ['']; for (let k = 1; k <= L; k++) { const nx = []; for (const w of layer) for (const c of al) nx.push(w + c); out.push(...nx); layer = nx; } return out; }
  /* Fisher–Yates */
  function shuffle(a) { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

  /* ---------- storage: one prefix per course site ---------- */
  const PREFIX = 'modelim_';
  const store = {
    get(k, d) { try { const v = localStorage.getItem(PREFIX + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem(PREFIX + k, JSON.stringify(v)); } catch (e) { /* private mode / quota */ } },
    del(k) { try { localStorage.removeItem(PREFIX + k); } catch (e) { /* ignore */ } },
  };

  /* ---------- question bank ---------- */
  const BANK = W.QBANK;
  const QBY = Object.fromEntries(BANK.questions.map(q => [q.id, q]));
  const TOPIC_LABEL = Object.fromEntries(BANK.topics);
  const EXAM_BY = Object.fromEntries(BANK.exams.map(e => [e.id, e]));
  const topicLabel = id => TOPIC_LABEL[id] || id;
  const examName = id => (EXAM_BY[id] ? EXAM_BY[id].name : (id || ''));

  /* per-question stats: { id: { n, ok, bad, last: 'ok'|'bad', t } } */
  let stats = store.get('stats', null);
  if (!stats) {
    stats = {};
    try { /* migrate progress from the old single-page site */
      const old = JSON.parse(localStorage.getItem('modelim-progress') || '{}') || {};
      for (const [id, v] of Object.entries(old)) if (QBY[id]) stats[id] = { n: 1, ok: v === 'ok' ? 1 : 0, bad: v === 'bad' ? 1 : 0, last: v, t: Date.now() };
    } catch (e) { /* ignore */ }
    store.set('stats', stats);
  }
  function record(id, right) {
    const s = stats[id] || { n: 0, ok: 0, bad: 0 };
    s.n++; if (right) s.ok++; else s.bad++;
    s.last = right ? 'ok' : 'bad'; s.t = Date.now();
    stats[id] = s; store.set('stats', stats);
  }
  const statOf = id => stats[id];
  function resetStats() { stats = {}; store.set('stats', stats); }

  /* ---------- router: URL query <-> screen ---------- */
  const routes = [];
  let current = null;
  const app = () => document.getElementById('app');
  function params() { return Object.fromEntries(new URLSearchParams(location.search)); }
  function href(p) {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(p || {})) if (v !== undefined && v !== null && v !== '') qs.set(k, v);
    const s = qs.toString();
    return s ? '?' + s : location.pathname;
  }
  function render() {
    const p = params();
    if (current && current.leave) { try { current.leave(); } catch (e) { console.error(e); } }
    current = null;
    document.onkeydown = null;
    const r = routes.find(r => r.test(p)) || routes[routes.length - 1];
    const el = app();
    el.innerHTML = '';
    current = r.render(el, p) || null;
    const nav = r.nav || '';
    document.querySelectorAll('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === nav && nav !== 'home'));
    if (r.title) document.title = (typeof r.title === 'function' ? r.title(p) : r.title) + ' · מודלים חישוביים';
  }
  function go(p, opts) {
    const url = typeof p === 'string' ? p : href(p);
    try {
      if (opts && opts.replace) history.replaceState(null, '', url); else history.pushState(null, '', url);
    } catch (e) { location.href = url; return; }
    render();
    if (!(opts && opts.keepScroll)) window.scrollTo(0, 0);
  }
  /* same-page links: <a href="?view=..."> */
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a[href]');
    if (!a || a.target === '_blank' || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return;
    const h = a.getAttribute('href');
    if (h.startsWith('?') || h === './' || h === 'index.html') { e.preventDefault(); go(h.startsWith('?') ? h : location.pathname); }
  });
  window.addEventListener('popstate', () => render());
  const route = (test, renderFn, extra) => routes.push(Object.assign({ test, render: renderFn }, extra || {}));

  /* ---------- theme: saved choice, default = system ---------- */
  function effectiveTheme() {
    const t = document.documentElement.dataset.theme;
    if (t === 'light' || t === 'dark') return t;
    return W.matchMedia && W.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }
  function initTheme() {
    const b = document.getElementById('themeBtn');
    if (!b) return;
    const paint = () => { const d = effectiveTheme() === 'dark'; b.textContent = d ? '☀️' : '🌙'; b.title = d ? 'מעבר למצב בהיר' : 'מעבר למצב כהה'; };
    b.onclick = () => {
      const next = effectiveTheme() === 'dark' ? 'light' : 'dark';
      const sys = W.matchMedia && W.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      if (next === sys) { delete document.documentElement.dataset.theme; store.del('theme'); }
      else { document.documentElement.dataset.theme = next; try { localStorage.setItem(PREFIX + 'theme', next); } catch (e) { /* ignore */ } }
      paint();
    };
    paint();
  }

  /* ---------- small DOM helper ---------- */
  function h(tag, attrs, html) {
    const el = document.createElement(tag);
    for (const [k, v] of Object.entries(attrs || {})) {
      if (k === 'class') el.className = v;
      else if (k.startsWith('on')) el[k] = v;
      else if (v !== false && v != null) el.setAttribute(k, v === true ? '' : v);
    }
    if (html != null) el.innerHTML = html;
    return el;
  }

  /* ---------- badges ---------- */
  function srcBadge(q) {
    if (q.src === 'official') return '<span class="tag src-off" title="התשובה מאומתת מול הפתרון הרשמי">✓ תשובה רשמית</span>';
    if (q.src === 'derived') return `<span class="tag src-der" title="${esc(plain(fm(q.srcNote || 'התשובה לא אומתה מול פתרון רשמי')))}">תשובה לא רשמית</span>`;
    return '<span class="tag prac">שאלת תרגול של האתר</span>';
  }
  function qTags(q, extra) {
    let t = '<div class="qhead">';
    t += q.src === 'site' ? '' : `<span class="tag">${esc(examName(q.exam))}${q.label ? ' · ' + esc(q.label) : ''}</span>`;
    t += `<span class="tag">${esc(topicLabel(q.topic))}</span>`;
    if (q.kind === 'open') t += '<span class="tag open">שאלה פתוחה</span>';
    if (q.rep && BANK.rep[q.rep]) t += `<span class="tag rep" title="נושא שחוזר במבחנים">חוזרת: ${fm(BANK.rep[q.rep])}</span>`;
    t += srcBadge(q);
    if (extra) t += extra;
    return t + '</div>';
  }
  const LETTERS = ['א', 'ב', 'ג', 'ד', 'ה', 'ו'];

  /* ---------- "ask the model about this" ---------- */
  function askAbout(ctx) {
    try { sessionStorage.setItem(PREFIX + 'askctx', JSON.stringify(ctx)); } catch (e) { /* ignore */ }
    go({ view: 'ask' });
  }
  function questionContext(q, extra) {
    const lines = [`שאלה (${q.src === 'site' ? 'שאלת תרגול' : examName(q.exam) + (q.label ? ', ' + q.label : '')}, נושא: ${topicLabel(q.topic)}):`, plain(q.q)];
    if (q.kind === 'mc') {
      q.options.forEach((o, i) => lines.push(`${i + 1}. ${plain(o)}${i === q.correctIndex ? '   ← התשובה הנכונה' : ''}`));
      if (q.explanation) lines.push('הסבר באתר: ' + plain(q.explanation));
    } else if (q.solution) lines.push('פתרון באתר: ' + plain(q.solution));
    if (extra) lines.push(extra);
    return lines.join('\n');
  }
  function askBtn(getCtx, label) {
    return h('button', { type: 'button', class: 'btn ghost askq', onclick: () => askAbout(getCtx()) }, label || '🤖 לא הבנתי? שאל את המודל');
  }

  /* ---------- multiple-choice / open question card ----------
     opts: { feedback: true|false, onAnswer(right, chosenOrigIdx), selected (orig idx), extraTags, allowAsk } */
  function questionCard(q, opts) {
    opts = opts || {};
    const el = h('div', { class: 'q', 'data-qid': q.id });
    el.innerHTML = qTags(q, opts.extraTags) + `<div class="qtext">${fm(q.q)}</div>`;
    if (q.kind === 'mc') {
      const order = shuffle(q.options.map((_, i) => i));
      const box = h('div', { class: 'opts', role: 'group' });
      let answered = false;
      const btns = order.map((oi, pos) => {
        const b = h('button', { type: 'button', class: 'opt', 'data-orig': oi },
          `<span class="k">${LETTERS[pos]}.</span><span>${fm(q.options[oi])}</span>`);
        b.onclick = () => choose(pos);
        box.appendChild(b);
        return b;
      });
      function choose(pos, silent) {
        const oi = order[pos];
        if (opts.feedback === false) {
          btns.forEach((bb, p) => bb.classList.toggle('sel', p === pos && !bb.classList.contains('sel')));
          const sel = btns.findIndex(bb => bb.classList.contains('sel'));
          if (opts.onAnswer) opts.onAnswer(null, sel < 0 ? null : order[sel]);
          return;
        }
        if (answered) return;
        answered = true;
        const right = oi === q.correctIndex;
        btns.forEach((bb, p) => { bb.disabled = true; if (order[p] === q.correctIndex) bb.classList.add('ok'); });
        if (!right) btns[pos].classList.add('bad');
        const ex = h('div', { class: 'expl' }, `<b class="${right ? 'v-ok' : 'v-bad'}">${right ? '✓ נכון!' : '✗ לא נכון.'}</b> ${fm(q.explanation)}`);
        if (opts.recap) ex.insertAdjacentHTML('beforeend', `<div class="recap">💡 ${fm(opts.recap)}</div>`);
        el.appendChild(ex);
        if (opts.allowAsk !== false) {
          const row = h('div', { class: 'row', style: 'margin-top:10px' });
          row.appendChild(askBtn(() => ({ title: q.src === 'site' ? 'שאלת תרגול · ' + topicLabel(q.topic) : examName(q.exam) + (q.label ? ' · ' + q.label : ''), text: questionContext(q, `בחרתי: ${plain(q.options[oi])} (${right ? 'נכון' : 'לא נכון'}).`), topic: q.topic, qid: q.id })));
          el.appendChild(row);
        }
        if (opts.onAnswer && !silent) opts.onAnswer(right, oi);
      }
      if (opts.selected != null && opts.feedback === false) { const p = order.indexOf(opts.selected); if (p >= 0) btns[p].classList.add('sel'); }
      el.appendChild(box);
      if (opts.replay != null && opts.feedback !== false) { const p = order.indexOf(opts.replay); if (p >= 0) choose(p, true); }
      el.choose = pos => { if (pos < btns.length) choose(pos); };
      el.isAnswered = () => answered;
    } else {
      el.isAnswered = () => true;
      if (opts.feedback === false) return el;
      const row = h('div', { class: 'row' });
      const show = h('button', { type: 'button', class: 'btn ghost' }, 'הצג פתרון');
      row.appendChild(show);
      el.appendChild(row);
      show.onclick = () => {
        row.remove();
        el.appendChild(h('div', { class: 'sol' }, `<b>פתרון:</b><br>${fm(q.solution)}`));
        if (q.rubric) el.appendChild(rubricBox(q.rubric));
        const r2 = h('div', { class: 'row', style: 'margin-top:10px' });
        const ok = h('button', { type: 'button', class: 'btn okb' }, 'ידעתי');
        const bad = h('button', { type: 'button', class: 'btn badb' }, 'לא ידעתי, לחזור');
        const done = right => { r2.innerHTML = `<span class="counter">נשמר: ${right ? '"ידעתי"' : '"לחזור"'}.</span>`; r2.appendChild(askBtn(() => ({ title: 'שאלה פתוחה · ' + examName(q.exam), text: questionContext(q), topic: q.topic, qid: q.id }))); if (opts.onAnswer) opts.onAnswer(right, null); };
        ok.onclick = () => done(true);
        bad.onclick = () => done(false);
        r2.append(ok, bad);
        el.appendChild(r2);
        el.shown = true;
      };
      el.reveal = () => show.onclick && row.isConnected && show.onclick();
    }
    return el;
  }

  function rubricBox(rb, opts) {
    opts = opts || {};
    const box = h('div', { class: 'rubric' });
    box.innerHTML = `<div class="rb-h"><b>מחוון ניקוד</b><span class="counter">${opts.checkable ? '<span class="rb-sum">0</span> / ' : ''}${rb.points} נק׳</span></div>` +
      rb.criteria.map((c, i) => opts.checkable
        ? `<label class="rb-c"><input type="checkbox" data-i="${i}" data-p="${c[1]}"><span>${fm(c[0])}</span><b>${c[1]}</b></label>`
        : `<div class="rb-c"><span>•</span><span>${fm(c[0])}</span><b>${c[1]}</b></div>`).join('');
    if (opts.checkable) {
      const upd = () => {
        const sum = [...box.querySelectorAll('input:checked')].reduce((a, i) => a + Number(i.dataset.p), 0);
        box.querySelector('.rb-sum').textContent = sum;
        if (opts.onChange) opts.onChange(sum, [...box.querySelectorAll('input')].map(i => i.checked));
      };
      box.querySelectorAll('input').forEach((inp, i) => { if (opts.checked && opts.checked[i]) inp.checked = true; inp.onchange = upd; });
      setTimeout(upd);
    }
    return box;
  }

  function fmtTime(sec) {
    sec = Math.max(0, Math.round(sec));
    const hh = Math.floor(sec / 3600), mm = Math.floor((sec % 3600) / 60), ss = sec % 60;
    return (hh ? hh + ':' + String(mm).padStart(2, '0') : mm) + ':' + String(ss).padStart(2, '0');
  }

  Object.assign(W, {
    esc, mx, fm, plain, sl, cnt, wordsUpTo, shuffle, store, BANK, QBY, EXAM_BY, topicLabel, examName,
    record, statOf, resetStats, h, srcBadge, qTags, questionCard, rubricBox, askAbout, askBtn, questionContext, fmtTime, LETTERS,
    Router: { route, go, href, params, render, get current() { return current; } },
  });
  W.Router.initTheme = initTheme;
})();
