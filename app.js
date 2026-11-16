/* app.js — home, practice, practice by subject, study mode; route table. Loaded last. */
(function () {
  'use strict';
  const { esc, fm, h, BANK, QBY, topicLabel, statOf, questionCard, shuffle, store, Router } = window;
  const { route, go } = Router;
  const TOPICS = window.TOPICS || [];
  const COURSES = window.COURSES || [];

  const examQs = BANK.questions.filter(q => q.src !== 'site');
  const uniq = qs => qs.filter(q => !q.dupOf);
  const topicQs = id => uniq(BANK.questions.filter(q => q.topic === id));
  const okCount = qs => qs.filter(q => (statOf(q.id) || {}).last === 'ok').length;

  /* =================================================================== HOME */
  function viewHome(el) {
    const examTopics = BANK.topics.map(([id, label]) => {
      const r = examQs.filter(q => q.topic === id);
      return { id, label, n: r.length, exams: new Set(r.map(q => q.exam)).size };
    }).sort((a, b) => b.n - a.n);
    const max = examTopics[0].n;
    const answered = BANK.questions.filter(q => statOf(q.id)).length;
    const cprog = window.CourseUI ? window.CourseUI.progressSummary() : null;
    el.innerHTML = `
    <section class="hero">
      <div class="eyebrow">ניתוח 15 מבחנים, 2017–2026</div>
      <h1>מודלים חישוביים, מאפס עד 100.</h1>
      <p class="lead">תרגול שאלה-שאלה עם הסבר מיידי, מבחנים מלאים בזמן, קורסים מודרכים לנושאים הקשים, ומודל AI שעונה על השאלות שלכם על סמך כל חומר הקורס.</p>
      <div class="stats">
        <div class="stat"><b>${examQs.length}</b><span>שאלות מבחן עם פתרון</span></div>
        <div class="stat"><b>${BANK.questions.length - examQs.length}</b><span>שאלות תרגול נוספות</span></div>
        <div class="stat"><b>${answered}</b><span>שאלות שניסיתם</span></div>
        ${cprog ? `<div class="stat"><b>${cprog.passed}/${cprog.total}</b><span>שלבים בקורסים המודרכים</span></div>` : ''}
      </div>
    </section>

    <h2 class="h2plain">🧭 צריך עזרה?</h2>
    <div class="promos">
      ${COURSES.map(c => {
        const pr = window.CourseUI ? window.CourseUI.courseProgress(c) : { passed: 0, total: c.levels.length };
        return `<a class="promo" href="?course=${c.id}">
          <div class="pi">${c.icon}</div><div class="pt">${esc(c.promo)}</div>
          <div class="ps">${fm(c.blurb)}</div>
          <div class="pm">${pr.total ? `${pr.passed}/${pr.total} שלבים` : 'בקרוב'}</div>
          <div class="prog"><i style="width:${pr.total ? pr.passed / pr.total * 100 : 0}%"></i></div></a>`;
      }).join('')}
      ${window.VIDEOS_ON ? `<a class="promo video" href="?view=videos"><div class="pi">🎬</div><div class="pt">קורס וידאו</div><div class="ps">סרטון קצר לכל שלב בקורסים המודרכים: לוח, כתוביות, וקריין, ובסוף שאלת מבחן שנפתרת על המסך.</div><div class="pm">לכל הסרטונים ←</div></a>` : ''}
      <a class="promo ask" href="?view=ask"><div class="pi">🤖</div><div class="pt">לא הבנתי משהו</div><div class="ps">שאלו את המודל כל שאלה. הוא מקבל את הקטעים הרלוונטיים מהשיעורים, מהשאלות ומהפתרונות הרשמיים, ועונה על סמך החומר.</div><div class="pm">לשאול שאלה ←</div></a>
    </div>

    ${window.QTYPES ? `<a class="typesban" href="?view=types"><span class="pi">📋</span><span><b>לא יודעים מאיפה להתחיל? ${window.QTYPES.length} סוגי שאלות, לא ${examQs.length} שאלות.</b>
      <span>כל שאלות המבחן מחולקות לסוגים לפי דרך הפתרון: איך מזהים כל סוג, מתכון קצר, סדר לימוד, תרגול של סוג אחד ותרגול זיהוי.</span></span><span class="pm">לסוגי השאלות ←</span></a>` : ''}

    <h2 class="h2plain">בחרו מצב תרגול</h2>
    <div class="modes">
      <a class="mode" href="?view=practice"><div class="mi">🎯</div><div><div class="mt">תרגול חופשי</div><div class="ms">שאלה אחרי שאלה מכל הבנק, משוב מיידי והסבר. בלי הגבלת זמן. סינון לשאלות עם תשובה רשמית או לשאלות שטעיתם בהן.</div></div></a>
      <a class="mode" href="?view=exam"><div class="mi">⏱️</div><div><div class="mt">מבחן מלא</div><div class="ms">מבחן עבר שלם בסדר המקורי, או מבחן אקראי מהבנק. בזמן, בלי משוב עד ההגשה, ואז ציון, פירוט, מחוון ובדיקה עם AI.</div></div></a>
      <a class="mode" href="?view=subjects"><div class="mi">🗂️</div><div><div class="mt">תרגול לפי נושא</div><div class="ms">בוחרים נושא אחד או כמה ומתרגלים רק אותם. שאלות שחוזרות בכמה מבחנים מופיעות פעם אחת.</div></div></a>
      <a class="mode" href="?view=learn"><div class="mi">🗺️</div><div><div class="mt">מסלול לימוד</div><div class="ms">טאב לכל נושא, צעד אחרי צעד: מה זה, מושגים, הסבר עם דוגמאות פתורות, מה שואלים במבחן, שאלות מבחן לפי סוג, ומבחן על הנושא.</div></div></a>
    </div>

    <h2>מה שואלים, לפי תדירות</h2>
    <p>מספר השאלות מכל נושא בכל 15 המבחנים יחד. לחיצה פותחת תרגול בנושא.</p>
    <div class="box"><div class="freq">
      ${examTopics.map(s => `<a class="frow" href="?topic=${s.id}"><span class="fname">${esc(s.label)}</span><span class="ftrack"><span class="ffill" style="width:${(s.n / max * 100).toFixed(1)}%"></span></span><span class="fnum">${s.n}</span></a>`).join('')}
    </div></div>
    <div class="callout"><b>מבנה המבחן בשנים האחרונות (2024–2026):</b> 2 שאלות פתוחות × 30 נקודות + 4 אמריקאיות × 10 נקודות, 3 שעות, בלי חומר עזר.<br>
    השאלות הפתוחות כמעט תמיד מתוך: <mark>כתבו דקדוק ח״ה</mark> · <mark>הוכיחו בנרוד</mark> · <mark>תנו דוגמה לשפות</mark> · כתבו ביטוי רגולרי · הוכיחו או הפריכו.</div>

    <h2>איך מגיעים ל-100</h2>
    <p>מי שמבין את החומר מאבד בדרך כלל נקודות על ניסוח, ולא על ידע. אלה הדברים שבודקים בכל סוג של שאלה פתוחה:</p>
    <div class="tscroll"><table>
    <tr><th>סוג השאלה</th><th>מה חייב להופיע בתשובה</th><th>איפה מאבדים נקודות</th></tr>
    <tr><td>הוכחה בנרוד</td><td>קבוצה אינסופית מפורשת, z לכל זוג «i≠j», הסבר <b>למה</b> «w_jz∉L», ומשפט סיכום שמזכיר את מייהיל–נרוד</td><td>z שעובד רק לחלק מהזוגות. "ברור ש-…∉L" בלי נימוק</td></tr>
    <tr><td>הוכחה בלמת הניפוח</td><td>"נניח בשלילה", n כללי, «z∈L» עם «|z|≥n», שימוש ב-«|uv|≤n» כדי לקבוע ממה v מורכבת, i מפורש, וסתירה</td><td>בחירת הפירוק בעצמכם. שכחת מקרה של v. z שאינה בשפה</td></tr>
    <tr><td>כתיבת דקדוק</td><td>כללים מלאים + משפט הסבר לכל משתנה ("X מייצר…")</td><td>שכחת מקרה הבסיס, «ε» מיותרת (כמו «m≥1»), אי-שוויון חזק מול חלש</td></tr>
    <tr><td>ביטוי רגולרי</td><td>הביטוי + בדיקה על 3–4 מילים (בפנים ובחוץ)</td><td>קצוות: «ε», מילים באורך 1, ההתחלה והסוף</td></tr>
    <tr><td>"תנו דוגמה"</td><td>להציג במפורש את השפות <b>ואת התוצאה</b> (למשל "האיחוד הוא «a^*»")</td><td>לא לציין מה יוצא. דוגמה זהה בשני סעיפים כשנדרשו שונות</td></tr>
    <tr><td>הוכיחו או הפריכו</td><td>להכריע במשפט הראשון. בהפרכה: דוגמה נגדית מפורשת ובדיקה שהיא מקיימת את ההנחות ומפרה את המסקנה</td><td>דוגמה נגדית שלא מקיימת את ההנחות (למשל A ו-B לא שונות)</td></tr>
    </table></div>
    <div class="callout idea"><b>באמריקאיות:</b> לפני שבוחרים תשובה, מנסים להפריך כל אחת מהאחרות עם «∅», «Σ^*», שפה סופית או «a^nb^n». אם תשובה אחת שורדת, היא הנכונה.</div>
    <p class="foot">ההתקדמות נשמרת בדפדפן הזה בלבד. <button type="button" class="linkbtn" id="resetAll">איפוס סטטיסטיקת התרגול</button></p>`;
    el.querySelector('#resetAll').onclick = () => {
      if (confirm('לאפס את סטטיסטיקת התרגול (נכון/לא נכון לכל שאלה)? ההתקדמות בקורסים המודרכים לא תימחק.')) { window.resetStats(); viewHome(el); }
    };
  }

  /* =================================================================== PRACTICE */
  function viewPractice(el, p) {
    const topics = (p.topic || '').split(',').filter(t => t && BANK.topics.some(x => x[0] === t));
    const f = { src: p.src || 'all', kind: p.kind || 'all', only: p.only || '' };
    const qtype = p.qtype && (window.QTYPES || []).find(t => t.id === p.qtype);
    const inType = qtype ? new Set(qtype.ids) : null;
    let qs = uniq(BANK.questions).filter(q =>
      (!inType || inType.has(q.id)) &&
      (!topics.length || topics.includes(q.topic)) &&
      (f.src === 'all' || (f.src === 'exam' ? q.src !== 'site' : q.src === 'site')) &&
      (f.kind === 'all' || q.kind === f.kind) &&
      (f.only !== 'official' || q.src === 'official') &&
      (f.only !== 'wrong' || (statOf(q.id) || {}).last === 'bad'));
    const deck = shuffle(qs);
    let idx = 0;
    const results = {}, choices = {};
    const P = Object.assign({}, p);
    const link = (k, v) => { const n = Object.assign({}, P, { [k]: v }); if (n.view === undefined && !n.topic) n.view = 'practice'; return Router.href(n); };
    const chip = (k, v, label) => `<a class="chip ${f[k] === v ? 'on' : ''}" href="${link(k, v)}" data-replace="1">${label}</a>`;
    const title = qtype ? fm(qtype.name) : topics.length ? 'תרגול לפי נושא' : 'תרגול חופשי';
    el.innerHTML = `
      <div class="eyebrow">${qtype ? `<a href="?view=types#t-${qtype.id}">📋 סוגי שאלות</a> · תרגול של סוג אחד` : topics.length ? '🗂️ ' + topics.map(topicLabel).map(esc).join(' · ') : '🎯 כל הבנק'}</div>
      <h1>${title}</h1>
      ${qtype ? `<details class="wex" style="margin-top:12px"><summary><span class="wl">המתכון</span><span class="wq">תזכורת: איך מזהים ואיך פותרים</span></summary><div><ul>${qtype.cues.map(c => `<li>${fm(c)}</li>`).join('')}</ul><ol>${qtype.recipe.map(c => `<li>${fm(c)}</li>`).join('')}</ol></div></details>` : ''}
      <p class="lead">שאלה אחת בכל פעם, בסדר אקראי, עם משוב מיידי. מקשים: <kbd>1</kbd>–<kbd>4</kbd> לבחירה, <kbd>Enter</kbd> לשאלה הבאה, <kbd>←</kbd>/<kbd>→</kbd> קדימה/אחורה.</p>
      <div class="filters">
        ${topics.length ? `<div class="chips"><span class="flabel">נושאים:</span>${topics.map(t => `<span class="chip on">${esc(topicLabel(t))}</span>`).join('')}<a class="chip" href="?view=subjects">שינוי נושאים</a></div>` : ''}
        <div class="chips"><span class="flabel">מקור:</span>${chip('src', 'all', 'הכל')}${chip('src', 'exam', 'רק מבחנים')}${chip('src', 'site', 'רק תרגול של האתר')}</div>
        <div class="chips"><span class="flabel">סוג:</span>${chip('kind', 'all', 'הכל')}${chip('kind', 'mc', 'אמריקאיות')}${chip('kind', 'open', 'פתוחות')}</div>
        <div class="chips"><span class="flabel">סינון:</span>${chip('only', '', 'כל השאלות')}${chip('only', 'official', '✓ רק עם תשובה רשמית')}${chip('only', 'wrong', '✗ רק שטעיתי בהן')}</div>
      </div>
      <div class="drillbar"><span class="counter" id="ctr"></span><span class="counter" id="score"></span></div>
      <div id="slot"></div>
      <div class="drillbar bottom">
        <button type="button" class="btn ghost" id="prev">→ הקודמת</button>
        <button type="button" class="btn ghost" id="reshuf">ערבוב מחדש</button>
        <button type="button" class="btn" id="next">הבאה ←</button>
      </div>`;
    el.querySelectorAll('a[data-replace]').forEach(a => a.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); go(a.getAttribute('href'), { replace: true, keepScroll: true }); }));
    const slot = el.querySelector('#slot'), ctr = el.querySelector('#ctr'), score = el.querySelector('#score');
    const prev = el.querySelector('#prev'), next = el.querySelector('#next');
    let card = null;
    function paintScore() {
      const vals = Object.values(results);
      score.textContent = vals.length ? `בסבב הזה: ${vals.filter(Boolean).length} נכונות מתוך ${vals.length}` : '';
    }
    function show() {
      slot.innerHTML = '';
      if (!deck.length) {
        slot.innerHTML = `<div class="box"><p>אין שאלות שמתאימות לסינון הזה.${f.only === 'wrong' ? ' עוד לא טעיתם באף שאלה (או שכבר תיקנתם את כולן). 🎉' : ''}</p></div>`;
        ctr.textContent = ''; prev.disabled = next.disabled = true; return;
      }
      if (idx >= deck.length) {
        const vals = Object.values(results);
        slot.innerHTML = `<div class="box"><h3>סיימתם את הסבב 🎉</h3><p>${vals.filter(Boolean).length} נכונות מתוך ${vals.length} שעניתם. אפשר לערבב מחדש, או לעבור לסינון "רק שטעיתי בהן".</p></div>`;
        ctr.textContent = `${deck.length} / ${deck.length}`; next.disabled = true; prev.disabled = false; card = null; return;
      }
      const q = deck[idx];
      ctr.textContent = `שאלה ${idx + 1} מתוך ${deck.length}`;
      prev.disabled = idx === 0; next.disabled = false;
      card = questionCard(q, {
        replay: choices[q.id],
        onAnswer: (right, oi) => {
          if (results[q.id] === undefined) window.record(q.id, right);
          results[q.id] = right; choices[q.id] = oi;
          paintScore();
        },
      });
      slot.appendChild(card);
    }
    prev.onclick = () => { if (idx > 0) { idx--; show(); } };
    next.onclick = () => { if (idx < deck.length) { idx++; show(); window.scrollTo({ top: el.querySelector('.drillbar').offsetTop - 70 }); } };
    el.querySelector('#reshuf').onclick = () => { deck.splice(0, deck.length, ...shuffle(deck)); idx = 0; show(); };
    document.onkeydown = e => {
      if (e.target.closest && e.target.closest('input,textarea,select')) return;
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (/^[1-6]$/.test(e.key) && card && card.choose && !card.isAnswered()) { card.choose(Number(e.key) - 1); e.preventDefault(); }
      else if (e.key === 'Enter' || e.key === 'ArrowLeft') { if (!next.disabled) { next.click(); e.preventDefault(); } }
      else if (e.key === 'ArrowRight') { if (!prev.disabled) { prev.click(); e.preventDefault(); } }
    };
    show();
  }

  /* =================================================================== SUBJECTS */
  function viewSubjects(el) {
    const sel = new Set(store.get('subjects', []));
    el.innerHTML = `<div class="eyebrow">🗂️ תרגול לפי נושא</div><h1>בחרו נושאים</h1>
      <p class="lead">בחרו נושא אחד או כמה. שאלות שהופיעו כמה פעמים במבחנים שונים יופיעו פעם אחת.</p>
      <div class="row" style="margin:14px 0"><button type="button" class="btn ghost" id="all">בחר הכל</button><button type="button" class="btn ghost" id="none">נקה</button></div>
      <div class="tgrid" id="tgrid"></div>
      <div class="startbar"><span class="counter" id="selc"></span><button type="button" class="btn big" id="go">התחל תרגול ←</button></div>`;
    const grid = el.querySelector('#tgrid');
    BANK.topics.forEach(([id, label], i) => {
      const qs = topicQs(id), ex = qs.filter(q => q.src !== 'site').length;
      const ok = okCount(qs);
      const b = h('button', { type: 'button', class: 'tsel' + (sel.has(id) ? ' on' : ''), 'aria-pressed': sel.has(id) ? 'true' : 'false' },
        `<span class="tck">✓</span><span class="eyebrow">נושא ${i + 1}</span><span class="tn">${esc(label)}</span>
         <span class="tm">${qs.length} שאלות · ${ex} ממבחנים</span><span class="tm">ידעתי ${ok}/${qs.length}</span>
         <span class="prog"><i style="width:${qs.length ? ok / qs.length * 100 : 0}%"></i></span>`);
      b.onclick = () => { sel.has(id) ? sel.delete(id) : sel.add(id); b.classList.toggle('on'); b.setAttribute('aria-pressed', sel.has(id)); paint(); };
      grid.appendChild(b);
    });
    const paint = () => {
      const n = uniq(BANK.questions).filter(q => sel.has(q.topic)).length;
      el.querySelector('#selc').textContent = sel.size ? `${sel.size} נושאים · ${n} שאלות` : 'לא נבחרו נושאים';
      el.querySelector('#go').disabled = !sel.size;
      store.set('subjects', [...sel]);
    };
    el.querySelector('#all').onclick = () => { BANK.topics.forEach(([id]) => sel.add(id)); grid.querySelectorAll('.tsel').forEach(b => b.classList.add('on')); paint(); };
    el.querySelector('#none').onclick = () => { sel.clear(); grid.querySelectorAll('.tsel').forEach(b => b.classList.remove('on')); paint(); };
    el.querySelector('#go').onclick = () => go({ topic: BANK.topics.map(t => t[0]).filter(t => sel.has(t)).join(',') });
    paint();
  }

  /* =================================================================== STUDY MODE */
  function viewStudyIndex(el) {
    const files = window.EXAM_FILES || [];
    el.innerHTML = `<div class="eyebrow">📖 מצב לימוד</div><h1>פרקי הקורס</h1>
      <p class="lead">כל פרק: הסבר מההתחלה, דוגמאות פתורות, כלי אינטראקטיבי, שאלות תרגול ואז כל שאלות המבחן בנושא. מומלץ ללכת לפי הסדר.</p>
      <div class="topiccards" style="margin-top:18px">${TOPICS.map((t, i) => {
        const qs = topicQs(t.id), ok = okCount(qs);
        return `<a class="tcard" href="?study=${t.id}"><div class="eyebrow">פרק ${i + 1}</div><div class="tn">${esc(t.name)}</div><div class="ts">${fm(t.short)}</div>
          <div class="tm">${t.sections.length} חלקים · ${qs.length} שאלות · ידעתי ${ok}/${qs.length}</div><div class="prog"><i style="width:${qs.length ? ok / qs.length * 100 : 0}%"></i></div></a>`;
      }).join('')}
      <a class="tcard hl" href="?view=tricks"><div class="eyebrow">לבוקר המבחן</div><div class="tn">⚡ שליפות</div><div class="ts">20 העובדות שחזרו שוב ושוב במבחנים, עם קישור להסבר המלא.</div></a></div>
      ${files.length ? `<h2>הורדות: קבצי המבחנים והפתרונות המקוריים</h2>
      <div class="tscroll"><table><tr><th>מבחן</th><th>קובץ</th></tr>${files.map(f => `<tr><td>${esc(window.examName(f.exam))}${f.kind === 'exam' ? ' (שאלון)' : ''}</td><td><a href="${esc(f.href)}" download>⬇ ${esc(f.file)}</a></td></tr>`).join('')}</table></div>` : ''}`;
  }

  function viewStudyChapter(el, p) {
    const i = TOPICS.findIndex(t => t.id === p.study);
    if (i < 0) return viewStudyIndex(el);
    const t = TOPICS[i];
    const all = topicQs(t.id);
    const exam = all.filter(q => q.src !== 'site').sort((a, b) => (b.rep ? 1 : 0) - (a.rep ? 1 : 0));
    const prac = all.filter(q => q.src === 'site');
    const toc = t.sections.map((s, k) => [`sec${k}`, s.t]);
    if (t.tool) toc.push(['sec-tool', 'כלי אינטראקטיבי']);
    if (prac.length) toc.push(['sec-prac', `תרגול (${prac.length})`]);
    toc.push(['sec-exam', `שאלות מבחן (${exam.length})`]);
    const course = COURSES.find(c => c.topic === t.id && c.levels.length);
    el.innerHTML = `<div class="eyebrow"><a href="?view=study">📖 מצב לימוד</a> · פרק ${i + 1} מתוך ${TOPICS.length}</div><h1>${esc(t.name)}</h1>
      <p class="lead">${fm(t.short)}</p>
      <div class="row noprint" style="margin-top:10px">
        <a class="btn ghost" href="?topic=${t.id}">🎯 תרגול בנושא</a>
        ${course ? `<a class="btn ghost" href="?course=${course.id}">🧭 קורס מודרך</a>` : ''}
        <button type="button" class="btn ghost" id="print">⬇ שמירה כ-PDF / הדפסה</button>
        <button type="button" class="btn ghost" id="askch">🤖 שאלה על הפרק</button>
      </div>
      <nav class="toc noprint">${toc.map(([a, l]) => `<button type="button" data-to="${a}">${fm(l)}</button>`).join('')}</nav>
      ${t.sections.map((s, k) => `<h2 id="sec${k}">${fm(s.t)}</h2>${fm(s.h)}`).join('')}
      ${t.tool ? '<h2 id="sec-tool">כלי אינטראקטיבי</h2><p>לשחק עם הכלי עד שהרעיון יושב. זה עוזר יותר מעוד קריאה.</p><div class="tool" id="toolbox"></div>' : ''}
      ${prac.length ? '<h2 id="sec-prac">תרגול: בדקו שהבנתם</h2><p>שאלות שנכתבו כדי לבדוק את ההבנה לפני שאלות המבחן.</p><div class="stack" id="praclist"></div>' : ''}
      <h2 id="sec-exam">שאלות מהמבחנים</h2><p>השאלות שחוזרות מופיעות ראשונות. סדר התשובות מתערבב בכל טעינה.</p>
      <div class="stack" id="qlist"></div>
      <div class="row noprint" style="margin-top:28px;justify-content:space-between">
        ${i > 0 ? `<a class="btn ghost" href="?study=${TOPICS[i - 1].id}">→ ${esc(TOPICS[i - 1].name)}</a>` : '<span></span>'}
        ${i < TOPICS.length - 1 ? `<a class="btn" href="?study=${TOPICS[i + 1].id}">${esc(TOPICS[i + 1].name)} ←</a>` : ''}
      </div>`;
    el.querySelectorAll('[data-to]').forEach(b => b.onclick = () => {
      const x = document.getElementById(b.dataset.to);
      if (x) window.scrollTo({ top: x.getBoundingClientRect().top + window.scrollY - 80, behavior: 'smooth' });
    });
    el.querySelector('#print').onclick = () => window.print();
    el.querySelector('#askch').onclick = () => window.askAbout({ title: 'פרק: ' + t.name, text: `אני לומד/ת את הפרק "${t.name}" (${window.plain(fm(t.short))}).`, topic: t.id });
    if (t.tool && window.TOOLS && window.TOOLS[t.tool]) window.TOOLS[t.tool](el.querySelector('#toolbox'));
    const rec = (q) => (right) => window.record(q.id, right);
    const pl = el.querySelector('#praclist');
    if (pl) prac.forEach(q => pl.appendChild(questionCard(q, { onAnswer: rec(q) })));
    const ql = el.querySelector('#qlist');
    exam.forEach(q => ql.appendChild(questionCard(q, { onAnswer: rec(q) })));
  }

  const TRICKS = [
    ['«L^+=L^*» ⟺ «ε∈L»', '7 שאלות', 'lang'],
    ['משפט קלין: בוחרים את התשובה עם "ביטוי רגולרי"', '5 שאלות', 'regex'],
    ['«#_a mod 2 ≠ #_b mod 2» (או «=») ⟵ 2 מצבים', '3 שאלות', 'nerode'],
    ['הפרש ברישות בטווח «[−x,y]» ⟵ «x+y+1» מצבים, ועוד מלכודת', '3 שאלות', 'nerode'],
    ['אוטומט מכפלה: «∩=F_1×F_2», «−=F_1×!{F_2}», «Δ=(F_1×!{F_2})∪(!{F_1}×F_2)»', '3 שאלות', 'fa'],
    ['היפוך מקבלים באסל״ד ⟵ «L(B)⊇!{L(A)}» (לא שוויון)', '2 שאלות', 'fa'],
    ['«(a+ba^*b)^*ba^*» = מספר אי-זוגי של b-ים', '2 שאלות', 'regex'],
    ['7 מחלקות ∩ אינסוף ⟵ אי אפשר לדעת', '2 שאלות', 'nerode'],
    ['אינסוף שפות לא ח״ה עם איחוד רגולרי: «{a^{n²+k}}», האיחוד «a^*»', '2 שאלות פתוחות, זהות', 'closure'],
    ['ראשוניים: «{a^p}» אינה ח״ה, אבל «{a^p}^*={a^n|n≠1}» רגולרית (3 מצבים)', '3 שאלות', 'closure'],
    ['שתי השוואות בו-זמנית ⟵ L אינה ח״ה ו-«!{L}» ח״ה', '3 שאלות', 'cfl'],
    ['לא-פלינדרום: «S→aSa|bSb|aXb|bXa», «X→aX|bX|ε»', '4 שאלות', 'cfg'],
    ['שפה סופית: המילה הארוכה ביותר קצרה ממספר המצבים', '3 שאלות', 'fa'],
    ['הוכחת נרוד: «w_i=a^i», ו-z מתאים לכל שפה', '5 שאלות פתוחות', 'nerode'],
    ['שפות ח״ה לא סגורות לחיתוך, למשלים ולמיזוג 1-1', '3 שאלות', 'cfl'],
    ['לינארי ימני ≡ לינארי שמאלי. תלוי הקשר חזק יותר מח״ה', '2 שאלות', 'cfl'],
    ['בר-הלל: «n=2^k» (k = מספר המשתנים בצורת חומסקי)', '2 שאלות', 'cfl'],
    ['A רגולרית ו-«AΔB» רגולרית ⟵ B רגולרית (עם «∪», «∩», «−» לא)', 'שאלה אחת', 'closure'],
    ['«S·R=S», «S≠∅» ⟵ «ε∈R»', 'שאלה אחת', 'lang'],
    ['«{a^{3k+5t}}» ⟵ 9 מחלקות. «(m+k) mod 3» ⟵ 7. «#_a>1, #_b<2» ⟵ 7', '3 שאלות', 'nerode'],
  ];
  window.TRICKS = TRICKS;
  function viewTricks(el) {
    el.innerHTML = `<div class="eyebrow"><a href="?view=study">📖 מצב לימוד</a> · לקרוא שוב בבוקר המבחן</div><h1>⚡ שליפות</h1>
      <p class="lead">העובדות שהופיעו שוב ושוב. אם משהו כאן לא ברור, הקישור מוביל להסבר המלא.</p>
      <div class="box" style="margin-top:18px">${TRICKS.map((x, i) => `<div class="trick"><span class="n">${i + 1}</span><div><div>${fm(x[0])}</div><div class="s">${x[1]} · <a href="?study=${x[2]}">${esc(topicLabel(x[2]))}</a> · <a href="?topic=${x[2]}">תרגול</a></div></div></div>`).join('')}</div>`;
  }

  /* =================================================================== SINGLE QUESTION (deep link ?q=ID) */
  function viewQuestion(el, p) {
    const q = QBY[p.q];
    if (!q) { el.innerHTML = '<div class="box"><p>השאלה לא נמצאה.</p><a class="btn" href="?view=practice">לתרגול ←</a></div>'; return; }
    el.innerHTML = `<div class="eyebrow">${q.src === 'site' ? 'שאלת תרגול' : esc(window.examName(q.exam))} · <a href="?study=${q.topic}">${esc(topicLabel(q.topic))}</a></div><h1>${esc(q.label || 'שאלה')}</h1><div id="one" style="margin-top:14px"></div>
      <div class="row" style="margin-top:16px"><a class="btn" href="?topic=${q.topic}">🎯 עוד שאלות בנושא</a><a class="btn ghost" href="?study=${q.topic}">📖 לפרק בנושא</a></div>`;
    const card = questionCard(q, { onAnswer: right => window.record(q.id, right) });
    el.querySelector('#one').appendChild(card);
    document.onkeydown = e => {
      if (e.target.closest && e.target.closest('input,textarea,select')) return;
      if (/^[1-6]$/.test(e.key) && card.choose && !card.isAnswered()) { card.choose(Number(e.key) - 1); e.preventDefault(); }
    };
  }

  /* =================================================================== ROUTES (first match wins; last = home) */
  route(p => p.q, viewQuestion, { title: 'שאלה' });
  route(p => p.view === 'ask', (el, p) => window.AskUI.view(el, p), { nav: 'ask', title: 'שאל את המודל' });
  route(p => p.level, (el, p) => window.CourseUI.viewLevel(el, p), { nav: 'help', title: 'קורס מודרך' });
  route(p => p.course, (el, p) => window.CourseUI.viewCourse(el, p), { nav: 'help', title: 'קורס מודרך' });
  route(p => p.view === 'help', el => window.CourseUI.viewIndex(el), { nav: 'help', title: 'צריך עזרה?' });
  route(p => p.video, (el, p) => window.VideoUI.viewPlayer(el, p), { nav: 'videos', title: 'קורס וידאו' });
  route(p => p.view === 'videos', el => window.VideoUI.viewIndex(el), { nav: 'videos', title: 'קורס וידאו' });
  route(p => p.exam, (el, p) => window.ExamUI.viewRun(el, p), { nav: '', title: 'מבחן מלא' });
  route(p => p.view === 'exam', el => window.ExamUI.viewSetup(el), { nav: '', title: 'מבחן מלא' });
  route(p => p.learn, (el, p) => window.LearnUI.viewTopic(el, p), { nav: 'study', title: p => ((window.TOPICS || []).find(t => t.id === p.learn) || {}).name || 'מסלול לימוד' });
  route(p => p.view === 'learn', el => window.LearnUI.viewResume(el), { nav: 'study', title: 'מסלול לימוד' });
  route(p => p.view === 'types',el => window.TypesUI.viewIndex(el), { nav: 'types', title: 'סוגי שאלות' });
  route(p => p.view === 'typedrill', el => window.TypesUI.viewDrill(el), { nav: 'types', title: 'תרגול זיהוי' });
  route(p => p.view === 'cheatsheet', el => window.TypesUI.viewCheatsheet(el), { nav: 'types', title: 'כל המתכונים' });
  route(p => p.view === 'subjects', viewSubjects, { title: 'תרגול לפי נושא' });
  route(p => p.view === 'practice' || p.topic, viewPractice, { title: 'תרגול' });
  route(p => p.study, viewStudyChapter, { nav: 'study', title: p => (TOPICS.find(t => t.id === p.study) || {}).name || 'מצב לימוד' });
  route(p => p.view === 'tricks', viewTricks, { nav: 'study', title: 'שליפות' });
  route(p => p.view === 'study', viewStudyIndex, { nav: 'study', title: 'מצב לימוד' });
  route(() => true, viewHome, { nav: 'home', title: 'אתר הכנה למבחן' });

  Router.initTheme();
  Router.render();
})();
