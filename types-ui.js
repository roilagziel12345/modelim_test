/* types-ui.js — "📋 סוגי שאלות": every exam question grouped by the way it is solved.
   ?view=types       the map: learning plan, one card per type (cues, recipe, trap, practice, progress)
   ?view=typedrill   recognition drill: see a real exam question, name its type (no solving)
   ?view=cheatsheet  every recipe on one printable page
   Practice of a single type is the regular practice screen with ?qtype=<id>. Data: qtypes.js. */
(function () {
  'use strict';
  const { esc, fm, BANK, QBY, statOf, store, shuffle } = window;
  const TYPES = window.QTYPES || [], FAMS = window.QFAMILIES || [], PLAN = window.QPLAN || [];
  const TBY = Object.fromEntries(TYPES.map(t => [t.id, t]));
  const FBY = Object.fromEntries(FAMS.map(f => [f.id, f]));
  const typeOf = Object.fromEntries(TYPES.flatMap(t => t.ids.map(id => [id, t])));
  const shuf = shuffle || (a => a.map(x => [Math.random(), x]).sort((p, q) => p[0] - q[0]).map(x => x[1]));
  const examsOf = t => new Set(t.ids.map(id => (QBY[id] || {}).exam)).size;
  const openOf = t => t.ids.filter(id => (QBY[id] || {}).kind === 'open').length;
  const nExam = TYPES.reduce((a, t) => a + t.ids.length, 0);

  /* progress: practice = last answer correct, per question; recognition = drill answers per type */
  const known = () => store.get('types_known', {});
  const recog = () => store.get('types_recog', {});
  function practice(t) {
    const mc = t.ids.filter(id => (QBY[id] || {}).kind === 'mc');
    const ok = mc.filter(id => (statOf(id) || {}).last === 'ok').length;
    return { ok, total: mc.length };
  }
  function recogPct(t) { const r = recog()[t.id]; return r && r.n ? Math.round(r.ok / r.n * 100) : null; }

  const list = (arr, tag) => `<${tag}>${arr.map(x => `<li>${fm(x)}</li>`).join('')}</${tag}>`;

  function card(t, rank) {
    const f = FBY[t.fam], p = practice(t), rp = recogPct(t), isKnown = !!known()[t.id];
    const open = openOf(t);
    return `<details class="tcard2 ${isKnown ? 'known' : ''}" id="t-${t.id}">
      <summary>
        <span class="trank">${rank}</span>
        <span class="tmain"><span class="tname">${fm(t.name)}</span>
          <span class="tmeta">${f.icon} ${esc(f.name)} · ${t.ids.length} שאלות ב-${examsOf(t)} מבחנים${open ? ` · ${open === t.ids.length ? 'פתוחה' : open + ' פתוחות'}` : ''}</span>
          <span class="tprog" title="שאלות אמריקאיות מהסוג שעניתם עליהן נכון בפעם האחרונה">${p.total ? `<span class="prog"><i style="width:${p.ok / p.total * 100}%"></i></span><span class="tnum">${p.ok}/${p.total}</span>` : '<span class="tnum">רק פתוחות</span>'}${rp != null ? `<span class="tnum">· זיהוי ${rp}%</span>` : ''}</span>
        </span>
        <span class="tknown">${isKnown ? '✓' : ''}</span>
      </summary>
      <div class="tbody">
        <h4>🔎 איך מזהים</h4>${list(t.cues, 'ul')}
        <h4>🧭 מתכון</h4>${list(t.recipe, 'ol')}
        ${t.trap ? `<div class="callout warn"><b>המלכודת:</b> ${fm(t.trap)}</div>` : ''}
        <div class="row">
          <a class="btn" href="?view=practice&qtype=${t.id}">🎯 לתרגל רק את הסוג הזה</a>
          <a class="btn ghost" href="?q=${t.ids[0]}">שאלת מבחן לדוגמה</a>
          ${t.learn.map(l => `<a class="btn ghost" href="${l.href}">📖 ${esc(l.label)}</a>`).join('')}
          <button type="button" class="btn ghost tk" data-t="${t.id}">${isKnown ? '↺ לבטל "אני יודע"' : '✓ אני יודע את הסוג הזה'}</button>
        </div>
      </div></details>`;
  }

  function viewIndex(el) {
    const k = known(), nKnown = TYPES.filter(t => k[t.id]).length;
    const top10 = [...TYPES].sort((a, b) => b.ids.length - a.ids.length).slice(0, 10).reduce((a, t) => a + t.ids.length, 0);
    let rank = 0;
    el.innerHTML = `<div class="eyebrow">📋 סוגי שאלות</div>
      <h1>${TYPES.length} סוגים, לא ${nExam} שאלות</h1>
      <p class="lead">כל ${nExam} שאלות המבחן מ-15 המבחנים מתחלקות ל-${TYPES.length} סוגים לפי <b>דרך הפתרון</b>. לא צריך לזכור שאלות, צריך לזהות את הסוג ולהפעיל את המתכון שלו. 10 הסוגים הנפוצים מכסים ${top10} מתוך ${nExam} שאלות (${Math.round(top10 / nExam * 100)}%).</p>
      <div class="row" style="margin:14px 0">
        <a class="btn big" href="?view=typedrill">🎯 תרגול זיהוי: איזה סוג זה?</a>
        <a class="btn ghost" href="?view=cheatsheet">🖨️ כל המתכונים בדף אחד</a>
        <span class="counter">${nKnown}/${TYPES.length} סוגים סימנתם "אני יודע"</span>
      </div>
      <div class="callout idea"><b>איך לומדים את זה בלי להתבלבל:</b>
        <ol>
          <li><b>סוג אחד בכל פעם, לפי הסדר למטה.</b> לא עוברים לסוג הבא עד שהנוכחי יושב.</li>
          <li><b>לכל סוג:</b> קוראים "איך מזהים" ו"מתכון" ‹ פותרים את שאלת הדוגמה ‹ "לתרגל רק את הסוג הזה" עד שרוב התשובות נכונות ‹ מסמנים ✓.</li>
          <li><b>כל יום 5 דקות של "תרגול זיהוי":</b> רואים שאלת מבחן ובוחרים רק את הסוג שלה, בלי לפתור. ככה הזיהוי נהיה אוטומטי, וזה בדיוק מה שצריך במבחן.</li>
          <li><b>בבוקר המבחן:</b> עוברים על "כל המתכונים בדף אחד".</li>
        </ol></div>
      <div class="famrow">${FAMS.map(f => { const ts = TYPES.filter(t => t.fam === f.id); return `<span class="chip">${f.icon} ${esc(f.name)} · ${ts.reduce((a, t) => a + t.ids.length, 0)}</span>`; }).join('')}</div>
      ${PLAN.map(st => `<h2>${esc(st.title)}</h2><p>${esc(st.note)}</p>
        ${st.types.map(id => card(TBY[id], ++rank)).join('')}`).join('')}`;
    el.querySelectorAll('.tk').forEach(b => b.onclick = () => {
      const kk = known(); kk[b.dataset.t] = !kk[b.dataset.t]; store.set('types_known', kk);
      const open = [...el.querySelectorAll('details[open]')].map(d => d.id);
      viewIndex(el); open.forEach(id => { const d = el.querySelector('#' + id); if (d) d.open = true; });
    });
    if (location.hash) { const d = el.querySelector(location.hash); if (d && d.tagName === 'DETAILS') { d.open = true; d.scrollIntoView(); } }
  }

  /* -------- recognition drill -------- */
  function viewDrill(el) {
    const pool = shuf(BANK.questions.filter(q => typeOf[q.id] && !q.dupOf));
    let idx = 0, right = 0, done = 0, answered = false, cur = null;
    el.innerHTML = `<div class="eyebrow"><a href="?view=types">📋 סוגי שאלות</a> · תרגול זיהוי</div>
      <h1>איזה סוג זה?</h1>
      <p class="lead">לא פותרים, רק מזהים: קראו את השאלה ובחרו את הסוג שלה. מקשים: <kbd>1</kbd>–<kbd>4</kbd> לבחירה, <kbd>Enter</kbd> לשאלה הבאה.</p>
      <div class="drillbar"><span class="counter" id="ctr"></span><span class="counter" id="score"></span></div>
      <div id="slot"></div>
      <div class="drillbar bottom"><a class="btn ghost" href="?view=types">→ לכל הסוגים</a><button type="button" class="btn" id="next" disabled>הבאה ←</button></div>`;
    const slot = el.querySelector('#slot'), next = el.querySelector('#next');
    function distractors(t) {
      const same = shuf(TYPES.filter(x => x.fam === t.fam && x !== t));
      const other = shuf(TYPES.filter(x => x.fam !== t.fam));
      return [...same.slice(0, 2), ...other].slice(0, 3);
    }
    function show() {
      answered = false; next.disabled = true;
      const q = pool[idx % pool.length], t = typeOf[q.id];
      const choices = shuf([t, ...distractors(t)]);
      cur = { q, t, choices };
      el.querySelector('#ctr').textContent = `שאלה ${done + 1}`;
      slot.innerHTML = `<div class="q"><div class="qhead"><span class="tag">${esc(window.examName ? window.examName(q.exam) : q.exam)}</span>${q.kind === 'open' ? '<span class="tag open">פתוחה</span>' : ''}</div>
        <div class="qtext">${fm(q.q)}</div>
        ${q.kind === 'mc' ? `<ul class="drillopts">${q.options.map(o => `<li>${fm(o)}</li>`).join('')}</ul>` : ''}</div>
        <h3 style="margin-top:18px">מה הסוג?</h3>
        <div class="opts" role="group">${choices.map((c, i) => `<button type="button" class="opt" data-i="${i}"><span class="k">${i + 1}.</span><span>${fm(c.name)}</span></button>`).join('')}</div>
        <div id="fb"></div>`;
      slot.querySelectorAll('.opt').forEach(b => b.onclick = () => choose(Number(b.dataset.i)));
    }
    function choose(i) {
      if (answered) return; answered = true;
      const { q, t, choices } = cur, ok = choices[i] === t;
      done++; if (ok) right++;
      const r = recog(); const s = r[t.id] || { n: 0, ok: 0 }; s.n++; if (ok) s.ok++; r[t.id] = s; store.set('types_recog', r);
      slot.querySelectorAll('.opt').forEach((b, j) => { b.disabled = true; if (choices[j] === t) b.classList.add('ok'); else if (j === i) b.classList.add('bad'); });
      slot.querySelector('#fb').innerHTML = `<div class="expl ${ok ? 'ok' : 'bad'}"><b>${ok ? '✓ נכון!' : '✗ לא בדיוק.'}</b> זו שאלה מסוג <b>${fm(t.name)}</b>.
        <h4>🔎 הרמזים</h4>${list(t.cues, 'ul')}
        <h4>🧭 המתכון</h4>${list(t.recipe, 'ol')}
        <div class="row"><a class="btn ghost" href="?q=${q.id}">לפתור את השאלה עכשיו</a><a class="btn ghost" href="?view=types#t-${t.id}">לכרטיס של הסוג</a></div></div>`;
      el.querySelector('#score').textContent = `זיהיתם ${right} מתוך ${done}`;
      next.disabled = false; next.focus();
    }
    next.onclick = () => { if (!answered) return; idx++; show(); window.scrollTo(0, 0); };
    document.onkeydown = e => {
      if (e.target.closest && e.target.closest('input,textarea,select')) return;
      if (/^[1-4]$/.test(e.key) && !answered) { choose(Number(e.key) - 1); e.preventDefault(); }
      else if (e.key === 'Enter' && answered) { next.click(); e.preventDefault(); }
    };
    show();
  }

  /* -------- cheat sheet -------- */
  function viewCheatsheet(el) {
    el.innerHTML = `<div class="eyebrow noprint"><a href="?view=types">📋 סוגי שאלות</a></div>
      <h1>כל המתכונים בדף אחד</h1>
      <p class="lead noprint">לחזרה מהירה לפני המבחן. <button type="button" class="btn ghost" id="print">🖨️ הדפסה / PDF</button></p>
      ${FAMS.map(f => `<h2>${f.icon} ${esc(f.name)}</h2>
        ${TYPES.filter(t => t.fam === f.id).map(t => `<div class="cheat"><h3>${fm(t.name)} <small>(${t.ids.length})</small></h3>
          <p class="cues"><b>מזהים:</b> ${t.cues.map(fm).join(' · ')}</p>
          ${list(t.recipe, 'ol')}
          ${t.trap ? `<p class="trap"><b>⚠️</b> ${fm(t.trap)}</p>` : ''}</div>`).join('')}`).join('')}`;
    el.querySelector('#print').onclick = () => window.print();
  }

  window.TypesUI = { viewIndex, viewDrill, viewCheatsheet, typeOf, TBY };
})();
