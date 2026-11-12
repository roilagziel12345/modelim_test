/* course-ui.js — "🧭 צריך עזרה?" guided courses: course list → level map → lesson → questions → summary.
   A level passes at 80%; the next level unlocks. Progress is saved per level, separate from bank stats. */
(function () {
  'use strict';
  const { esc, fm, h, plain, QBY, store, questionCard, Router } = window;
  const { go } = Router;
  const COURSES = window.COURSES || [];
  const PASS = 0.8;

  const prog = () => store.get('courses', {});
  const setProg = p => store.set('courses', p);
  const levelById = id => { for (const c of COURSES) { const i = c.levels.findIndex(l => l.id === id); if (i >= 0) return { c, lv: c.levels[i], i }; } return null; };
  const isUnlocked = (c, i) => i === 0 || !!(prog()[c.levels[i - 1].id] || {}).passed;
  function courseProgress(c) { const p = prog(); return { passed: c.levels.filter(l => (p[l.id] || {}).passed).length, total: c.levels.length }; }
  function progressSummary() { let passed = 0, total = 0; COURSES.forEach(c => { const r = courseProgress(c); passed += r.passed; total += r.total; }); return total ? { passed, total } : null; }
  const videoFor = id => { const vc = window.VIDEO_COURSE; if (!vc) return null; for (const c of vc.courses) { const v = c.videos.find(v => v.id === id); if (v) return window.videoReady(v) ? v : null; } return null; };

  /* bank question or a level's own question → common shape for questionCard */
  function resolve(lv, q, j) {
    if (q.ref) return QBY[q.ref] ? Object.assign({}, QBY[q.ref], { _recap: q.recap }) : null;
    return { id: `${lv.id}_q${j + 1}`, kind: 'mc', q: q.q, options: q.o, correctIndex: 0, explanation: q.e, src: 'site', topic: (COURSES.find(c => c.id === lv.course) || {}).topic, _recap: q.recap, _course: true };
  }

  function viewIndex(el) {
    el.innerHTML = `<div class="eyebrow">🧭 צריך עזרה?</div><h1>קורסים מודרכים</h1>
      <p class="lead">לנושאים הכי קשים והכי נשאלים. כל קורס הוא מפה של שלבים: שיעור קצר (הגדרות, מתכון, דוגמה פתורה) ואז כמה שאלות. עוברים שלב ב-80% והשלב הבא נפתח. בסוף כל קורס: 🏆 מבחן מסכם משאלות מבחן אמיתיות.</p>
      <div class="ccards">${COURSES.map(c => {
        const r = courseProgress(c);
        const next = c.levels.find((l, i) => isUnlocked(c, i) && !(prog()[l.id] || {}).passed);
        return `<div class="ccard"><div class="ci">${c.icon}</div><div class="cb"><a class="ct" href="?course=${c.id}">${esc(c.title)}</a><div class="ps">${fm(c.blurb)}</div>
          <div class="tm">${r.total ? `${r.passed}/${r.total} שלבים` : 'בהכנה'}</div><div class="prog"><i style="width:${r.total ? r.passed / r.total * 100 : 0}%"></i></div>
          <div class="row" style="margin-top:10px">${next ? `<a class="btn" href="?level=${next.id}">${r.passed ? 'להמשיך' : 'להתחיל'}: ${esc(next.title)} ←</a>` : r.total ? '<span class="verdict y">✓ סיימתם את הקורס!</span>' : ''}<a class="btn ghost" href="?course=${c.id}">למפה</a></div></div></div>`;
      }).join('')}</div>
      <p class="counter" style="margin-top:18px">איך נבחרו הנושאים: לפי מספר השאלות בכל נושא ב-15 מבחני העבר (נרוד הופיע בכל 15 המבחנים, דקדוקים ב-14, שפות ח״ה ב-12, סגירות ב-10).</p>`;
  }

  function viewCourse(el, p) {
    const c = COURSES.find(x => x.id === p.course);
    if (!c) return viewIndex(el);
    const pr = prog(), r = courseProgress(c);
    el.innerHTML = `<div class="eyebrow"><a href="?view=help">🧭 צריך עזרה?</a></div><h1>${c.icon} ${esc(c.title)}</h1>
      <p class="lead">${fm(c.blurb)}</p>
      <div class="row" style="margin:10px 0 4px"><span class="counter">${r.passed}/${r.total} שלבים הושלמו</span>${window.VIDEOS_ON ? `<a class="btn ghost" href="?view=videos#${c.id}">🎬 הסרטונים של הקורס</a>` : ''}<a class="btn ghost" href="?study=${c.topic}">📖 הפרק המלא</a></div>
      ${c.levels.length ? '' : '<div class="box"><p>הקורס בהכנה.</p></div>'}
      <ol class="map">${c.levels.map((lv, i) => {
        const s = pr[lv.id] || {}, open = isUnlocked(c, i);
        const st = s.passed ? 'done' : open ? 'open' : 'locked';
        return `<li class="node ${st}${lv.final ? ' final' : ''}"><a href="?level=${lv.id}"><span class="ni">${s.passed ? '✓' : open ? lv.icon : '🔒'}</span>
          <span class="nb"><span class="eyebrow">${lv.final ? 'מבחן מסכם' : 'שלב ' + (i + 1)}</span><span class="nt">${esc(lv.title)}</span><span class="ng">${fm(lv.goal)}</span>
          <span class="tm">${lv.questions.length} שאלות${s.best != null ? ` · הכי טוב: ${s.best}%` : ''}${videoFor(lv.id) ? ' · 🎬' : ''}</span></span></a></li>`;
      }).join('')}</ol>
      <p style="margin-top:22px"><button type="button" class="linkbtn" id="reset">איפוס ההתקדמות בקורס הזה</button></p>`;
    el.querySelector('#reset').onclick = () => {
      if (!confirm('לאפס את ההתקדמות בקורס הזה?')) return;
      const pp = prog(); c.levels.forEach(l => delete pp[l.id]); setProg(pp); viewCourse(el, p);
    };
  }

  function viewLevel(el, p) {
    const f = levelById(p.level);
    if (!f) return viewIndex(el);
    const { c, lv, i } = f;
    if (p.step === 'quiz') return quiz(el, c, lv, i);
    const locked = !isUnlocked(c, i);
    const vid = videoFor(lv.id);
    el.innerHTML = `<div class="eyebrow"><a href="?view=help">🧭 צריך עזרה?</a> · <a href="?course=${c.id}">${esc(c.title)}</a> · ${lv.final ? 'מבחן מסכם' : `שלב ${i + 1} מתוך ${c.levels.length}`}</div>
      <h1>${lv.icon} ${esc(lv.title)}</h1>
      <p class="lead">🎯 ${fm(lv.goal)}</p>
      ${locked ? `<div class="callout warn">השלב הזה עוד נעול: מומלץ לעבור קודם את <a href="?level=${c.levels[i - 1].id}">${esc(c.levels[i - 1].title)}</a>. אפשר לקרוא בכל זאת.</div>` : ''}
      <div class="row noprint" style="margin:10px 0">
        ${vid ? `<a class="btn ghost" href="?video=${vid.id}">🎬 צפו בסרטון (${vid.minutes} דק׳)</a>` : ''}
        <button type="button" class="btn ghost" id="asklv">🤖 לא הבנתי משהו בשלב</button>
      </div>
      <article class="lesson">${fm(lv.lesson ? lv.lesson.html : '')}</article>
      <div class="startbar"><span class="counter">${lv.questions.length} שאלות · עוברים ב-${Math.round(PASS * 100)}%</span><a class="btn big" href="?level=${lv.id}&step=quiz">${lv.final ? 'להתחיל את המבחן המסכם' : 'הבנתי, לשאלות'} ←</a></div>`;
    el.querySelector('#asklv').onclick = () => window.askAbout({ title: `${c.title} › ${lv.title}`, text: `אני בשלב "${lv.title}" בקורס המודרך "${c.title}". מטרת השלב: ${plain(fm(lv.goal))}\nתוכן השיעור:\n${plain(fm(lv.lesson ? lv.lesson.html : '')).slice(0, 2500)}`, topic: c.topic });
  }

  function quiz(el, c, lv, li) {
    const qs = lv.questions.map((q, j) => resolve(lv, q, j)).filter(Boolean);
    const res = [];
    let j = 0, card = null;
    el.innerHTML = `<div class="eyebrow"><a href="?course=${c.id}">${esc(c.title)}</a> · <a href="?level=${lv.id}">${esc(lv.title)}</a></div>
      <div class="qdots" id="dots"></div><div id="slot"></div>
      <div class="drillbar bottom"><a class="btn ghost" href="?level=${lv.id}">→ חזרה לשיעור</a><button type="button" class="btn" id="next" disabled>הבאה ←</button></div>`;
    const slot = el.querySelector('#slot'), next = el.querySelector('#next'), dots = el.querySelector('#dots');
    const paintDots = () => { dots.innerHTML = qs.map((_, k) => `<span class="${k < res.length ? (res[k] ? 'y' : 'n') : k === j ? 'cur' : ''}"></span>`).join(''); };
    function show() {
      paintDots();
      if (j >= qs.length) return summary();
      const q = qs[j];
      slot.innerHTML = `<div class="counter" style="margin-bottom:6px">שאלה ${j + 1} מתוך ${qs.length}</div>`;
      card = questionCard(q, {
        recap: q._recap,
        onAnswer: right => {
          res[j] = right;
          if (!q._course) window.record(q.id, right);
          next.disabled = false; next.textContent = j === qs.length - 1 ? 'לסיכום ←' : 'הבאה ←';
          paintDots();
        },
      });
      if (q._course) card.querySelectorAll('.tag.prac').forEach(t => { t.textContent = 'שאלה של הקורס'; });
      slot.appendChild(card);
      next.disabled = true;
    }
    next.onclick = () => { if (res[j] === undefined) return; j++; show(); window.scrollTo(0, 0); };
    document.onkeydown = e => {
      if (e.target.closest && e.target.closest('input,textarea,select')) return;
      if (/^[1-6]$/.test(e.key) && card && card.choose && !card.isAnswered()) { card.choose(Number(e.key) - 1); e.preventDefault(); }
      else if (e.key === 'Enter' && !next.disabled) { next.click(); e.preventDefault(); }
    };
    function summary() {
      document.onkeydown = null;
      const right = res.filter(Boolean).length, pct = Math.round(right / qs.length * 100), passed = right / qs.length >= PASS;
      const pp = prog(), s = pp[lv.id] || {};
      pp[lv.id] = { best: Math.max(s.best || 0, pct), passed: !!(s.passed || passed), at: Date.now() };
      setProg(pp);
      const nxt = c.levels[li + 1];
      el.querySelector('.drillbar').remove();
      slot.innerHTML = `<div class="scorecard ${passed ? 'pass' : 'fail'}"><div class="big">${pct}<small>%</small></div><div>
          <div><b>${right}</b> מתוך <b>${qs.length}</b> נכונות</div>
          <div>${passed ? (lv.final ? '🏆 עברתם את המבחן המסכם! סיימתם את הקורס.' : '✓ עברתם את השלב! השלב הבא נפתח.') : `צריך ${Math.round(PASS * 100)}% כדי לעבור. כדאי לקרוא שוב את השיעור ולנסות שוב.`}</div></div></div>
        <h2>מה לקחת מכל שאלה</h2>
        <ol class="recaps">${qs.map((q, k) => `<li class="${res[k] ? 'y' : 'n'}"><span>${res[k] ? '✓' : '✗'}</span> ${fm(q._recap || '')}</li>`).join('')}</ol>
        <div class="row" style="margin-top:18px">
          ${passed && nxt ? `<a class="btn big" href="?level=${nxt.id}">לשלב הבא: ${esc(nxt.title)} ←</a>` : ''}
          ${!passed ? `<a class="btn big" href="?level=${lv.id}">חזרה לשיעור</a>` : ''}
          <button type="button" class="btn ghost" id="again">לנסות שוב</button>
          <a class="btn ghost" href="?course=${c.id}">למפת הקורס</a>
        </div>`;
      el.querySelector('#again').onclick = () => quiz(el, c, lv, li);
    }
    show();
  }

  window.CourseUI = { viewIndex, viewCourse, viewLevel, courseProgress, progressSummary };
})();
