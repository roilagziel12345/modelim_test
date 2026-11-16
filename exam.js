/* exam.js — complete test: a past exam in full (original order) or a random exam; timed, no feedback
   until submission; results with per-question breakdown, rubric self-grading and "grade me with AI". */
(function () {
  'use strict';
  const { esc, fm, h, plain, BANK, QBY, EXAM_BY, examName, topicLabel, store, questionCard, rubricBox, fmtTime, Router, LETTERS } = window;
  const { go } = Router;

  const RANDOM_MC_POINTS = 10;
  const pastExams = BANK.exams.filter(e => !e.practice).slice().reverse();

  function pointsFor(run, q) {
    if (q.kind === 'open') return q.rubric ? q.rubric.points : (run.examId ? openPointsInExam(run.examId, q.id) : 20);
    return run.examId ? EXAM_BY[run.examId].mc : RANDOM_MC_POINTS;
  }
  function openPointsInExam(examId, qid) {
    const e = EXAM_BY[examId];
    const opens = e.order.filter(id => QBY[id].kind === 'open');
    return (e.open || [])[opens.indexOf(qid)] || 20;
  }

  /* ------------------------------------------------------------- setup */
  function viewSetup(el) {
    const hist = store.get('exam_hist', []);
    const best = id => { const r = hist.filter(x => x.examId === id); return r.length ? Math.max(...r.map(x => x.pct)) : null; };
    const run = store.get('exam_run', null);
    el.innerHTML = `<div class="eyebrow">⏱️ מבחן מלא</div><h1>סימולציית מבחן</h1>
      <p class="lead">בלי משוב עד ההגשה, עם שעון. בסוף: ציון, פירוט לכל שאלה עם הסבר, ובשאלות הפתוחות פתרון רשמי + מחוון לבדיקה עצמית או בדיקה עם AI.</p>
      ${run && !run.submitted ? `<div class="callout idea"><b>יש מבחן פתוח:</b> ${esc(run.title)}. <a href="?exam=${esc(run.key)}">להמשיך מאיפה שהפסקתם ←</a></div>` : ''}
      <h2>מבחן אקראי מהבנק</h2>
      <div class="box tool">
        <div class="fields">
          <div><label for="rn">מספר שאלות אמריקאיות</label><input type="number" id="rn" min="2" max="30" value="8"></div>
          <div><label for="ro">שאלות פתוחות</label><select id="ro"><option value="0">בלי</option><option value="1">1</option><option value="2" selected>2</option></select></div>
          <div><label for="rm">זמן (דקות, 0 = בלי הגבלה)</label><input type="number" id="rm" min="0" max="300" value="90"></div>
        </div>
        <div class="chips" id="rtopics"><span class="flabel">נושאים:</span>${BANK.topics.map(([id, l]) => `<button type="button" class="chip on" data-t="${id}">${esc(l)}</button>`).join('')}</div>
        <div class="row" style="margin-top:12px"><button type="button" class="btn" id="rgo">התחל מבחן אקראי ←</button><span class="counter">שאלות ממבחני עבר בלבד, ${RANDOM_MC_POINTS} נק׳ לאמריקאית.</span></div>
      </div>
      <h2>מבחני עבר מלאים</h2>
      <p>בסדר המקורי. שאלות שנשענו על ציור שלא ניתן לשחזר הושמטו (ולכן בכמה מבחנים הניקוד המקסימלי נמוך מ-100).</p>
      <div class="exlist">${pastExams.map(e => {
        const b = best(e.id);
        return `<a class="exrow" href="?exam=${e.id}"><span class="en">${esc(e.name)}</span><span class="ef">${esc(e.fmt)}</span>
          <span class="eq">${e.order.length} שאלות · ${e.total} נק׳</span><span class="eb">${b == null ? '' : 'הכי טוב: ' + b + '%'}</span><span class="eg">התחל ←</span></a>`;
      }).join('')}</div>
      ${hist.length ? `<h2>היסטוריה</h2><div class="tscroll"><table><tr><th>תאריך</th><th>מבחן</th><th>ציון</th></tr>${hist.slice(-15).reverse().map(x => `<tr><td>${new Date(x.date).toLocaleString('he-IL', { dateStyle: 'short', timeStyle: 'short' })}</td><td>${esc(x.title)}</td><td>${x.pct}%${x.openPending ? ' <span class="counter">(פתוחות לא נבדקו)</span>' : ''}</td></tr>`).join('')}</table></div>` : ''}`;
    el.querySelectorAll('#rtopics .chip').forEach(c => c.onclick = () => c.classList.toggle('on'));
    el.querySelector('#rgo').onclick = () => {
      const topics = [...el.querySelectorAll('#rtopics .chip.on')].map(c => c.dataset.t);
      if (!topics.length) return alert('בחרו לפחות נושא אחד.');
      const n = Math.max(1, Math.min(30, Number(el.querySelector('#rn').value) || 8));
      const no = Number(el.querySelector('#ro').value) || 0;
      const minutes = Math.max(0, Number(el.querySelector('#rm').value) || 0);
      const pool = BANK.questions.filter(q => q.src !== 'site' && !q.dupOf && topics.includes(q.topic));
      const mc = window.shuffle(pool.filter(q => q.kind === 'mc')).slice(0, n);
      const open = window.shuffle(pool.filter(q => q.kind === 'open')).slice(0, no);
      if (!mc.length && !open.length) return alert('אין מספיק שאלות בנושאים שנבחרו.');
      startRun({ key: 'random', examId: null, title: `מבחן אקראי (${mc.length + open.length} שאלות)`, qids: mc.concat(open).map(q => q.id), minutes });
    };
  }

  function startRun(r) {
    const now = Date.now();
    const run = Object.assign({ answers: {}, startedAt: now, deadline: r.minutes ? now + r.minutes * 60000 : null, submitted: false }, r);
    store.set('exam_run', run);
    go({ exam: run.key }, { replace: false });
  }

  /* ------------------------------------------------------------- run */
  function viewRun(el, p) {
    if (p.result) return viewResult(el, p);
    const run = store.get('exam_run', null);
    if (run && run.key === p.exam && !run.submitted) return runExam(el, run);
    if (p.exam === 'random') { go({ view: 'exam' }, { replace: true }); return; }
    const e = EXAM_BY[p.exam];
    if (!e || e.practice) { go({ view: 'exam' }, { replace: true }); return; }
    const open = e.order.filter(id => QBY[id].kind === 'open').length;
    el.innerHTML = `<div class="eyebrow"><a href="?view=exam">⏱️ מבחן מלא</a></div><h1>${esc(e.name)}</h1>
      <p class="lead">${esc(e.fmt)}. ${e.order.length} שאלות בסדר המקורי (${e.order.length - open} אמריקאיות, ${open} פתוחות), ${e.total} נקודות.</p>
      <div class="box tool"><div class="fields"><div><label for="mins">זמן (דקות, 0 = בלי הגבלה)</label><input type="number" id="mins" min="0" max="300" value="${e.minutes || 180}"></div></div>
      <ul><li>אין משוב עד ההגשה. אפשר לשנות תשובות עד הסוף.</li><li>בשאלות הפתוחות כותבים בתיבה (או על דף, ומסמנים בתיבה "כתבתי על דף").</li><li>אם תסגרו את הדף, המבחן יישמר ותוכלו להמשיך. כשהזמן נגמר המבחן מוגש אוטומטית.</li></ul>
      <button type="button" class="btn big" id="start">התחל את המבחן ←</button></div>
      ${run && !run.submitted ? `<p class="counter">שימו לב: התחלת מבחן חדש תחליף את המבחן הפתוח (${esc(run.title)}).</p>` : ''}`;
    el.querySelector('#start').onclick = () => startRun({ key: e.id, examId: e.id, title: e.name, qids: e.order.slice(), minutes: Math.max(0, Number(el.querySelector('#mins').value) || 0) });
  }

  function runExam(el, run) {
    const qs = run.qids.map(id => QBY[id]).filter(Boolean);
    const save = () => store.set('exam_run', run);
    el.innerHTML = `<div class="examtop"><div class="et-l"><b>${esc(run.title)}</b><span class="counter" id="ansc"></span></div>
        <div class="et-r"><span class="timer" id="timer" aria-live="off"></span><button type="button" class="btn" id="submit">הגשה</button></div></div>
      <nav class="qnav" id="qnav" aria-label="מעבר לשאלה"></nav>
      <div class="stack" id="eqs"></div>
      <div class="row" style="margin-top:24px;justify-content:space-between"><button type="button" class="btn ghost" id="quit">ביטול המבחן</button><button type="button" class="btn big" id="submit2">הגשת המבחן ←</button></div>`;
    const list = el.querySelector('#eqs'), nav = el.querySelector('#qnav');
    const answered = q => { const a = run.answers[q.id]; return q.kind === 'mc' ? a != null : !!(a && String(a).trim()); };
    const paintNav = () => {
      nav.innerHTML = qs.map((q, i) => `<a href="#eq${i}" class="${answered(q) ? 'done' : ''}" data-i="${i}">${i + 1}</a>`).join('');
      nav.querySelectorAll('a').forEach(a => a.onclick = ev => { ev.preventDefault(); ev.stopPropagation(); const t = document.getElementById('eq' + a.dataset.i); window.scrollTo({ top: t.getBoundingClientRect().top + window.scrollY - 120, behavior: 'smooth' }); });
      el.querySelector('#ansc').textContent = `ענית על ${qs.filter(answered).length} מתוך ${qs.length}`;
    };
    qs.forEach((q, i) => {
      const wrap = h('section', { class: 'eqwrap', id: 'eq' + i });
      wrap.appendChild(h('div', { class: 'eqh' }, `<b>שאלה ${i + 1}</b><span class="counter">${pointsFor(run, q)} נק׳</span>`));
      const card = questionCard(q, { feedback: false, selected: run.answers[q.id], allowAsk: false, extraTags: '' });
      card.querySelectorAll('.tag.src-off,.tag.src-der,.tag.rep').forEach(t => t.remove());
      if (q.kind === 'mc') {
        card.querySelector('.opts').addEventListener('click', () => setTimeout(() => {
          const sel = card.querySelector('.opt.sel');
          run.answers[q.id] = sel ? Number(sel.dataset.orig) : null;
          save(); paintNav();
        }));
      } else {
        const ta = h('textarea', { class: 'ans', rows: 7, placeholder: 'כתבו כאן את התשובה (דקדוק, הוכחה, ביטוי…)', 'aria-label': 'תשובה לשאלה ' + (i + 1) });
        ta.value = run.answers[q.id] || '';
        ta.oninput = () => { run.answers[q.id] = ta.value; save(); paintNav(); };
        const paper = h('label', { class: 'paper' }, '<input type="checkbox"> כתבתי את התשובה על דף');
        paper.querySelector('input').checked = run.answers[q.id] === '[על דף]';
        paper.querySelector('input').onchange = ev => { if (ev.target.checked) { ta.value = '[על דף]'; } else if (ta.value === '[על דף]') ta.value = ''; ta.oninput(); };
        card.append(ta, paper);
      }
      wrap.appendChild(card);
      list.appendChild(wrap);
    });
    paintNav();
    const timerEl = el.querySelector('#timer');
    let iv = null;
    const tick = () => {
      if (!run.deadline) { timerEl.textContent = '⏱ ' + fmtTime((Date.now() - run.startedAt) / 1000); return; }
      const left = (run.deadline - Date.now()) / 1000;
      timerEl.textContent = '⏳ ' + fmtTime(left);
      timerEl.classList.toggle('low', left < 300);
      if (left <= 0) { clearInterval(iv); alert('הזמן נגמר. המבחן מוגש.'); submit(true); }
    };
    tick();
    iv = setInterval(tick, 1000);
    function submit(force) {
      const missing = qs.filter(q => !answered(q)).length;
      if (!force && missing && !confirm(`לא ענית על ${missing} שאלות. להגיש בכל זאת?`)) return;
      clearInterval(iv);
      finish(run, qs);
    }
    el.querySelector('#submit').onclick = () => submit(false);
    el.querySelector('#submit2').onclick = () => submit(false);
    el.querySelector('#quit').onclick = () => { if (confirm('לבטל את המבחן? התשובות יימחקו.')) { clearInterval(iv); store.del('exam_run'); go({ view: 'exam' }); } };
    return { leave: () => clearInterval(iv) };
  }

  function finish(run, qs) {
    run.submitted = true;
    run.endedAt = Date.now();
    const res = { key: run.key, examId: run.examId, title: run.title, qids: run.qids, answers: run.answers, endedAt: run.endedAt, startedAt: run.startedAt, self: {} };
    qs.forEach(q => { if (q.kind === 'mc' && run.answers[q.id] != null) window.record(q.id, run.answers[q.id] === q.correctIndex); });
    store.set('exam_last', res);
    store.del('exam_run');
    const sc = score(res);
    const hist = store.get('exam_hist', []);
    hist.push({ id: run.endedAt, key: run.key, examId: run.examId, title: run.title, date: run.endedAt, pct: sc.pct, openPending: sc.openTotal > 0 });
    store.set('exam_hist', hist.slice(-50));
    go({ exam: run.key, result: 1 }, { replace: true });
  }

  function score(res) {
    const qs = res.qids.map(id => QBY[id]).filter(Boolean);
    let mc = 0, mcTotal = 0, open = 0, openTotal = 0, nRight = 0, nMc = 0;
    qs.forEach(q => {
      const pts = pointsFor(res, q);
      if (q.kind === 'mc') { mcTotal += pts; nMc++; if (res.answers[q.id] === q.correctIndex) { mc += pts; nRight++; } }
      else { openTotal += pts; open += (res.self[q.id] && res.self[q.id].sum) || 0; }
    });
    const total = mcTotal + openTotal;
    return { mc, mcTotal, open, openTotal, total, got: mc + open, pct: total ? Math.round((mc + open) / total * 100) : 0, nRight, nMc };
  }

  /* ------------------------------------------------------------- results */
  function viewResult(el, p) {
    const res = store.get('exam_last', null);
    if (!res || res.key !== p.exam) {
      el.innerHTML = '<div class="box"><p>אין תוצאות שמורות למבחן הזה.</p><a class="btn" href="?view=exam">למבחנים ←</a></div>';
      return;
    }
    const qs = res.qids.map(id => QBY[id]).filter(Boolean);
    const dur = Math.round((res.endedAt - res.startedAt) / 60000);
    el.innerHTML = `<div class="eyebrow"><a href="?view=exam">⏱️ מבחן מלא</a> · תוצאות</div><h1>${esc(res.title)}</h1>
      <div class="scorecard" id="sc"></div>
      <p class="counter">משך: ${dur} דקות. ציון הפתוחות נקבע לפי הבדיקה העצמית שלכם במחוון (סמנו את מה שהופיע בתשובה שלכם).</p>
      <div class="row noprint" style="margin:10px 0 4px">
        ${res.examId ? `<a class="btn ghost" href="?exam=${res.examId}">לנסות שוב את המבחן הזה</a>` : ''}
        <a class="btn ghost" href="?view=exam">מבחן אחר</a>
        <a class="btn ghost" href="?view=practice&only=wrong">🎯 לתרגל את מה שטעיתי</a>
      </div>
      <h2>פירוט לפי שאלה</h2><div class="stack" id="rq"></div>`;
    const sc = el.querySelector('#sc');
    const paintScore = () => {
      const s = score(res);
      sc.innerHTML = `<div class="big">${s.pct}<small>%</small></div><div><div><b>${s.got}</b> מתוך <b>${s.total}</b> נקודות</div>
        <div class="counter">אמריקאיות: ${s.nRight}/${s.nMc} נכונות (${s.mc}/${s.mcTotal} נק׳)${s.openTotal ? ` · פתוחות (בדיקה עצמית): ${s.open}/${s.openTotal} נק׳` : ''}</div></div>`;
      const hist = store.get('exam_hist', []);
      const last = hist.find(x => x.id === res.endedAt);
      if (last) { last.pct = s.pct; last.openPending = s.openTotal > 0 && !Object.keys(res.self).length; store.set('exam_hist', hist); }
    };
    paintScore();
    const list = el.querySelector('#rq');
    qs.forEach((q, i) => {
      const pts = pointsFor(res, q);
      const a = res.answers[q.id];
      const card = h('div', { class: 'q review' });
      if (q.kind === 'mc') {
        const right = a === q.correctIndex;
        card.classList.add(a == null ? 'skip' : right ? 'good' : 'wrong');
        card.innerHTML = `<div class="eqh"><b>שאלה ${i + 1}</b><span class="verdict ${right ? 'y' : 'n'}">${a == null ? 'לא נענתה' : right ? `✓ נכון (+${pts})` : '✗ לא נכון'}</span></div>` +
          window.qTags(q) + `<div class="qtext">${fm(q.q)}</div>
          <div class="opts">${q.options.map((o, k) => `<div class="opt static ${k === q.correctIndex ? 'ok' : ''} ${k === a && !right ? 'bad' : ''}"><span class="k">${LETTERS[k]}.</span><span>${fm(o)}</span>${k === a ? '<span class="you">הבחירה שלך</span>' : ''}</div>`).join('')}</div>
          <div class="expl">${fm(q.explanation)}</div>`;
        const row = h('div', { class: 'row', style: 'margin-top:10px' });
        row.appendChild(window.askBtn(() => ({ title: `${res.title} · שאלה ${i + 1}`, text: window.questionContext(q, a == null ? 'לא עניתי על השאלה.' : `בחרתי: ${plain(q.options[a])} (${right ? 'נכון' : 'לא נכון'}).`), topic: q.topic, qid: q.id })));
        card.appendChild(row);
      } else {
        card.innerHTML = `<div class="eqh"><b>שאלה ${i + 1}</b><span class="counter">${pts} נק׳ · שאלה פתוחה</span></div>` + window.qTags(q) + `<div class="qtext">${fm(q.q)}</div>
          <div class="yours"><b>התשובה שלך:</b><pre>${esc(a && String(a).trim() ? a : '(לא נכתבה תשובה)')}</pre></div>
          <div class="sol"><b>פתרון${q.src === 'official' ? ' רשמי' : ''}:</b><br>${fm(q.solution)}</div>`;
        const rb = q.rubric || { points: pts, criteria: [['התשובה נכונה ומלאה, עם הסבר לכל חלק', pts]] };
        const saved = res.self[q.id] || {};
        card.appendChild(rubricBox(rb, {
          checkable: true, checked: saved.checks,
          onChange: (sum, checks) => { res.self[q.id] = { sum, checks }; store.set('exam_last', res); paintScore(); },
        }));
        card.appendChild(window.AI.gradeWidget(q, () => res.answers[q.id] || '', rb));
      }
      list.appendChild(card);
    });
  }

  /* short timed test on one topic (learning path, last step): exam questions only, no repeats */
  function startTopicTest(topic, nMc, nOpen, minutes) {
    const pool = BANK.questions.filter(q => q.src !== 'site' && !q.dupOf && q.topic === topic);
    const mc = window.shuffle(pool.filter(q => q.kind === 'mc')).slice(0, nMc);
    const open = window.shuffle(pool.filter(q => q.kind === 'open')).slice(0, nOpen);
    const label = (BANK.topics.find(t => t[0] === topic) || [, topic])[1];
    startRun({ key: 'random', examId: null, title: `מבחן בנושא: ${label} (${mc.length + open.length} שאלות)`, qids: mc.concat(open).map(q => q.id), minutes });
  }

  window.ExamUI = { viewSetup, viewRun, startTopicTest };
})();
