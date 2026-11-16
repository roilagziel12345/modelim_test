/* learn-ui.js — "🗺️ מסלול לימוד": a tab per topic, and inside each topic a slow path of small steps:
   what it is → concepts → the explanation, part by part → interactive tool → what the exam asks →
   easy practice → exam questions by type → a short timed test on the topic.
   ?view=learn               → continue where you stopped
   ?learn=<topic>&step=<n>   → a specific step (deep link; back/forward walk the steps)
   Content: learn.js (intro, goals, concepts) + topics.js (explanations) + qtypes.js + the bank. */
(function () {
  'use strict';
  const { esc, fm, BANK, QBY, store, questionCard, Router } = window;
  const L = window.LEARN || { order: [], topics: {} };
  const TOPICS = window.TOPICS || [], COURSES = window.COURSES || [], QTYPES = window.QTYPES || [];
  const TBY = Object.fromEntries(TOPICS.map(t => [t.id, t]));
  const ORDER = L.order.filter(id => TBY[id]);

  const prog = () => store.get('learn', {});
  const setProg = p => store.set('learn', p);

  const examQs = id => BANK.questions.filter(q => q.topic === id && q.src !== 'site' && !q.dupOf);
  const pracQs = id => BANK.questions.filter(q => q.topic === id && q.src === 'site');
  /* question types that occur in this topic, most frequent first, with the topic's own questions */
  function typesIn(id) {
    return QTYPES.map(t => ({ t, qs: t.ids.map(x => QBY[x]).filter(q => q && q.topic === id && !q.dupOf) }))
      .filter(x => x.qs.length).sort((a, b) => b.qs.length - a.qs.length);
  }

  function steps(id) {
    const t = TBY[id], s = [];
    s.push({ key: 'intro', icon: '👋', title: 'מה זה ומה צריך ללמוד' });
    s.push({ key: 'concepts', icon: '🔤', title: 'מושגים' });
    t.sections.forEach((sec, k) => s.push({ key: 'sec' + k, icon: '📘', title: sec.t, sec }));
    if (t.tool && window.TOOLS && window.TOOLS[t.tool]) s.push({ key: 'tool', icon: '🛠️', title: 'משחקים עם זה' });
    s.push({ key: 'types', icon: '📋', title: 'מה שואלים במבחן' });
    if (pracQs(id).length) s.push({ key: 'prac', icon: '✏️', title: 'תרגול קל' });
    s.push({ key: 'exam', icon: '🎯', title: 'שאלות מבחן' });
    s.push({ key: 'test', icon: '⏱️', title: 'מבחן על הנושא' });
    return s;
  }

  function status(id) {
    const p = prog()[id] || {}, n = steps(id).length, seen = Object.keys(p.seen || {}).length;
    return { done: !!p.done, seen: Math.min(seen, n), n, last: p.last || 0 };
  }

  /* ?view=learn: continue with the first topic that is not finished */
  function viewResume(el) {
    const id = ORDER.find(x => !status(x).done) || ORDER[0];
    const p = { learn: id, step: status(id).last };
    try { history.replaceState(null, '', Router.href(p)); } catch (e) { /* file:// in some browsers */ }
    viewTopic(el, p);
  }

  const list = (arr, tag) => `<${tag}>${arr.map(x => `<li>${fm(x)}</li>`).join('')}</${tag}>`;

  function viewTopic(el, p) {
    const id = TBY[p.learn] ? p.learn : ORDER[0];
    const t = TBY[id], info = L.topics[id] || { why: '', goals: [], concepts: [] };
    const S = steps(id);
    const k = Math.max(0, Math.min(S.length - 1, Number(p.step) || 0));
    const st = S[k];
    const ti = ORDER.indexOf(id), nextTopic = ORDER[ti + 1], prevTopic = ORDER[ti - 1];

    const pr = prog(); const me = pr[id] || (pr[id] = { seen: {} });
    me.seen = me.seen || {}; me.seen[st.key] = 1; me.last = k; setProg(pr);
    const href = (tid, s) => Router.href({ learn: tid, step: s });

    el.innerHTML = `<div class="eyebrow">🗺️ מסלול לימוד · נושא ${ti + 1} מתוך ${ORDER.length} · <a href="?view=study">📖 כל הפרקים</a> · <a href="?view=tricks">⚡ שליפות</a></div>
      <nav class="ltabs" aria-label="נושאים">${ORDER.map((x, i) => {
        const s = status(x);
        return `<a href="${href(x, x === id ? k : s.last)}" class="${x === id ? 'on' : ''} ${s.done ? 'done' : ''}"><span class="ln">${s.done ? '✓' : i + 1}</span>${esc(TBY[x].name)}${!s.done && s.seen ? `<small>${s.seen}/${s.n}</small>` : ''}</a>`;
      }).join('')}</nav>
      <h1>${esc(t.name)}</h1>
      <p class="lead">${fm(t.short)}</p>
      <ol class="lsteps" aria-label="שלבים">${S.map((s, i) => `<li class="${i === k ? 'on' : ''} ${me.seen[s.key] ? 'seen' : ''}"><a href="${href(id, i)}" title="${esc(s.title)}"><span class="si">${me.seen[s.key] && i !== k ? '✓' : i + 1}</span><span class="stt">${s.icon} ${fm(s.title)}</span></a></li>`).join('')}</ol>
      <div class="lprog"><span class="prog"><i style="width:${(k + 1) / S.length * 100}%"></i></span><span class="counter">צעד ${k + 1} מתוך ${S.length}: ${st.icon} ${fm(st.title)}</span></div>
      <section class="lstep" id="lstep"></section>
      <div class="lnav">
        ${k > 0 ? `<a class="btn ghost" href="${href(id, k - 1)}">→ ${fm(S[k - 1].title)}</a>` : prevTopic ? `<a class="btn ghost" href="${href(prevTopic, 0)}">→ הנושא הקודם</a>` : '<span></span>'}
        ${k < S.length - 1 ? `<a class="btn big" href="${href(id, k + 1)}">הבא: ${fm(S[k + 1].title)} ←</a>`
          : `<button type="button" class="btn big" id="finish">${me.done ? '✓ סיימתם את הנושא' : '✓ סיימתי את הנושא'}${nextTopic ? ` · לנושא הבא: ${esc(TBY[nextTopic].name)} ←` : ''}</button>`}
      </div>`;

    const box = el.querySelector('#lstep');
    RENDER[st.key.startsWith('sec') ? 'sec' : st.key](box, { id, t, info, st, k, S, href });

    const fin = el.querySelector('#finish');
    if (fin) fin.onclick = () => {
      const pp = prog(); (pp[id] = pp[id] || { seen: {} }).done = true; setProg(pp);
      if (nextTopic) Router.go({ learn: nextTopic, step: status(nextTopic).last });
      else Router.go({ learn: id, step: k }, { replace: true });
    };
    const on = el.querySelector('.ltabs a.on'); if (on && on.scrollIntoView) on.scrollIntoView({ block: 'nearest', inline: 'center' });
  }

  const RENDER = {
    intro(box, { id, info, href, S }) {
      const ex = examQs(id), nEx = new Set(ex.map(q => q.exam)).size, types = typesIn(id);
      const ti = ORDER.indexOf(id), before = ORDER.slice(0, ti).filter(x => !status(x).done);
      box.innerHTML = `${before.length ? `<div class="callout"><b>כדאי קודם:</b> ${before.map(x => `<a href="${href(x, status(x).last)}">${esc(TBY[x].name)}</a>`).join(' · ')}. הנושאים בנויים זה על זה, אבל אפשר גם להתחיל מכאן.</div>` : ''}
        <h2>מה זה?</h2>${fm(info.why)}
        <div class="box"><h3>🎯 בסוף הנושא תדעו</h3><ul class="goals">${info.goals.map(g => `<li>${fm(g)}</li>`).join('')}</ul></div>
        <h2>כמה זה שווה במבחן</h2>
        <p><b>${ex.length}</b> שאלות מבחן ב-<b>${nEx}</b> מתוך 15 המבחנים. הן מתחלקות ל-${types.length} סוגים:</p>
        <div class="famrow">${types.map(x => `<span class="chip">${fm(x.t.name)} · ${x.qs.length}</span>`).join('')}</div>
        <h2>איך עוברים את הנושא</h2>
        <ol class="lplan">${S.map(s => `<li>${s.icon} ${fm(s.title)}</li>`).join('')}</ol>
        <p class="counter">לאט ובסדר: צעד אחד בכל פעם, וכפתור "הבא" בתחתית. ההתקדמות נשמרת.</p>`;
    },
    concepts(box, { info }) {
      box.innerHTML = `<h2>מושגים</h2>
        <p>אלה המילים שחוזרות בכל הנושא. קראו פעם אחת, ואז עברו ל"שינון": ההגדרות מוסתרות, נסו להיזכר ולחצו על כרטיס כדי לבדוק.</p>
        <div class="row" style="margin:8px 0 14px"><button type="button" class="chip on" data-m="read">📖 קריאה</button><button type="button" class="chip" data-m="quiz">🧠 שינון</button><span class="counter" id="qscore"></span></div>
        <div class="cgrid">${info.concepts.map((c, i) => `<div class="ccard2" data-i="${i}" tabindex="0"><div class="ct">${fm(c.t)}</div><div class="cd">${fm(c.d)}</div>${c.ex ? `<div class="cx"><b>דוגמה:</b> ${fm(c.ex)}</div>` : ''}<div class="chide">לחצו כדי לראות את ההגדרה</div></div>`).join('')}</div>`;
      const grid = box.querySelector('.cgrid'), qs = box.querySelector('#qscore');
      const paint = () => { const n = grid.querySelectorAll('.ccard2.revealed').length; qs.textContent = grid.classList.contains('quiz') ? `נחשפו ${n} מתוך ${info.concepts.length}` : ''; };
      box.querySelectorAll('[data-m]').forEach(b => b.onclick = () => {
        box.querySelectorAll('[data-m]').forEach(x => x.classList.toggle('on', x === b));
        grid.classList.toggle('quiz', b.dataset.m === 'quiz');
        grid.querySelectorAll('.ccard2').forEach(c => c.classList.remove('revealed')); paint();
      });
      grid.querySelectorAll('.ccard2').forEach(c => {
        const flip = () => { if (grid.classList.contains('quiz')) { c.classList.toggle('revealed'); paint(); } };
        c.onclick = flip; c.onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); flip(); } };
      });
    },
    sec(box, { st, t, k, S }) {
      const n = S.filter(s => s.key.startsWith('sec')).length, i = S.filter((s, j) => j < k && s.key.startsWith('sec')).length + 1;
      box.innerHTML = `<div class="counter">הסבר ${i} מתוך ${n}</div><h2 style="margin-top:4px">${fm(st.sec.t)}</h2>${fm(st.sec.h)}
        <div class="callout idea noprint">רוצים את כל ההסבר בדף אחד (להדפסה)? <a href="?study=${t.id}">הפרק המלא ←</a></div>`;
    },
    tool(box, { t }) {
      box.innerHTML = `<h2>משחקים עם זה</h2><p>שחקו עם הכלי עד שהרעיון יושב. זה עוזר יותר מעוד קריאה.</p><div class="tool" id="toolbox"></div>`;
      window.TOOLS[t.tool](box.querySelector('#toolbox'));
    },
    types(box, { id }) {
      const types = typesIn(id);
      box.innerHTML = `<h2>מה שואלים במבחן</h2>
        <p>בנושא הזה יש ${types.length} סוגי שאלות. לכל סוג: איך מזהים אותו בשאלה, ומה עושים. בשלב הבא תתרגלו אותם.</p>
        ${types.map(({ t, qs }) => `<div class="box ltype"><h3>${fm(t.name)} <span class="counter">· ${qs.length} שאלות מבחן</span></h3>
          <h4>🔎 איך מזהים</h4>${list(t.cues, 'ul')}
          <h4>🧭 מה עושים</h4>${list(t.recipe, 'ol')}
          ${t.trap ? `<div class="callout warn"><b>המלכודת:</b> ${fm(t.trap)}</div>` : ''}</div>`).join('')}
        <p><a href="?view=typedrill">🎯 תרגול זיהוי סוגים</a> · <a href="?view=types">כל 21 הסוגים</a></p>`;
    },
    prac(box, { id }) {
      const qs = pracQs(id);
      box.innerHTML = `<h2>תרגול קל</h2><p>${qs.length} שאלות שנכתבו כדי לבדוק שהבנתם את המושגים, לפני שאלות המבחן. אם טעיתם, קראו את ההסבר וחזרו לצעד המתאים.</p><div class="stack" id="ql"></div>`;
      const ql = box.querySelector('#ql');
      qs.forEach(q => ql.appendChild(questionCard(q, { onAnswer: right => window.record(q.id, right) })));
    },
    exam(box, { id }) {
      const types = typesIn(id);
      box.innerHTML = `<h2>שאלות מבחן, סוג אחרי סוג</h2>
        <p>כל שאלות המבחן בנושא, מחולקות לפי הסוג. פתחו סוג אחד, קראו את התזכורת, ופתרו את השאלות שלו לפני שעוברים לבא.</p>
        ${types.map(({ t, qs }, i) => `<details class="tcard2 lgroup" data-t="${t.id}" ${i === 0 ? 'open' : ''}><summary><span class="trank">${i + 1}</span><span class="tmain"><span class="tname">${fm(t.name)}</span><span class="tmeta">${qs.length} שאלות</span></span></summary>
          <div class="tbody"><details class="wex"><summary><span class="wl">תזכורת</span><span class="wq">מה עושים בסוג הזה</span></summary><div>${list(t.recipe, 'ol')}</div></details><div class="stack"></div></div></details>`).join('')}`;
      const fill = d => {
        const stack = d.querySelector('.stack'); if (stack.childElementCount) return;
        const g = types.find(x => x.t.id === d.dataset.t);
        g.qs.forEach(q => stack.appendChild(questionCard(q, { onAnswer: right => window.record(q.id, right) })));
      };
      box.querySelectorAll('details.lgroup').forEach(d => { if (d.open) fill(d); d.addEventListener('toggle', () => { if (d.open) fill(d); }); });
    },
    test(box, { id, t }) {
      const ex = examQs(id), nMc = Math.min(6, ex.filter(q => q.kind === 'mc').length), nOpen = Math.min(1, ex.filter(q => q.kind === 'open').length);
      const course = COURSES.find(c => c.topic === id && c.levels.length);
      box.innerHTML = `<h2>מבחן על הנושא</h2>
        <p>עכשיו בלי רמזים ובלי משוב עד הסוף, כמו במבחן אמיתי. בסוף: ציון, הסבר לכל שאלה, ופתרון רשמי + מחוון לשאלה הפתוחה.</p>
        <div class="box"><h3>⏱️ מבחן קצר: ${nMc} אמריקאיות${nOpen ? ' + שאלה פתוחה' : ''}</h3><p>שאלות אקראיות ממבחני העבר בנושא הזה בלבד. ${nOpen ? '40' : '20'} דקות.</p>
          <button type="button" class="btn" id="ttest">התחל ←</button></div>
        ${course ? `<div class="box"><h3>🧭 עוד לא בטוחים?</h3><p>יש לנושא קורס מודרך: ${course.levels.length} שלבים קטנים, כל אחד עם שיעור ושאלות, ומעבר שלב ב-80%.</p><a class="btn ghost" href="?course=${course.id}">לקורס המודרך ←</a></div>` : ''}
        <div class="box"><h3>מבחן מלא</h3><p>כשסיימתם את כל הנושאים, עברו למבחני עבר מלאים.</p><a class="btn ghost" href="?view=exam">למבחנים המלאים ←</a></div>`;
      box.querySelector('#ttest').onclick = () => window.ExamUI.startTopicTest(id, nMc, nOpen, nOpen ? 40 : 20);
    },
  };

  window.LearnUI = { viewTopic, viewResume, steps, status, ORDER };
})();
