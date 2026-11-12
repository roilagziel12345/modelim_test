/* video-ui.js — "🎬 קורס וידאו": one short video per guided-course level.
   Reads the generated manifest window.VIDEO_COURSE (tools/build_videos.js). Player: YouTube (nocookie)
   if an id exists, else the local MP4 videos/out/<ID>/<ID>.mp4, else a friendly "not uploaded yet" note. */
(function () {
  'use strict';
  const { esc, h, store } = window;
  const VC = window.VIDEO_COURSE || { courses: [] };
  const watched = () => store.get('videos_watched', {});
  const markWatched = (id, on) => { const w = watched(); if (on) w[id] = Date.now(); else delete w[id]; store.set('videos_watched', w); };
  const all = () => VC.courses.flatMap(c => c.videos.map(v => Object.assign({ course: c }, v)));
  const status = v => (v.youtube ? '<span class="tag src-off">YouTube</span>' : v.local ? '<span class="tag">קובץ מקומי</span>' : '<span class="tag">בקרוב</span>');

  function viewIndex(el) {
    const w = watched();
    const vids = all();
    const nw = vids.filter(v => w[v.id]).length;
    el.innerHTML = `<div class="eyebrow">🎬 קורס וידאו</div><h1>סרטון קצר לכל שלב</h1>
      <p class="lead">3–6 דקות לכל שלב בקורסים המודרכים: הלוח מסביר את השיעור עם כתוביות וקריין, ובסוף נפתרת על המסך שאלה בסגנון מבחן.</p>
      <p class="counter">צפיתם ב-${nw} מתוך ${vids.length} סרטונים.</p>
      ${VC.courses.map(c => `<h2 id="${esc(c.id)}">${c.icon} ${esc(c.title)}</h2>
        <div class="vlist">${c.videos.map(v => `<a class="vrow ${w[v.id] ? 'seen' : ''}" href="?video=${esc(v.id)}"><span class="vw">${w[v.id] ? '✓' : '▶'}</span>
          <span class="vt"><span class="eyebrow">שלב ${v.level}</span>${esc(v.title)}</span><span class="vm">${v.minutes} דק׳</span>${status(v)}</a>`).join('')}</div>`).join('')}
      ${vids.length ? '' : '<div class="box"><p>עוד אין סרטונים.</p></div>'}`;
    if (location.hash) { const t = document.getElementById(location.hash.slice(1)); if (t) setTimeout(() => t.scrollIntoView()); }
  }

  function viewPlayer(el, p) {
    const vids = all();
    const i = vids.findIndex(v => v.id === p.video);
    if (i < 0) return viewIndex(el);
    const v = vids[i], prev = vids[i - 1], next = vids[i + 1];
    el.innerHTML = `<div class="eyebrow"><a href="?view=videos">🎬 קורס וידאו</a> · <a href="?view=videos#${esc(v.course.id)}">${esc(v.course.title)}</a> · שלב ${v.level}</div>
      <h1>${esc(v.title)}</h1>
      <div class="player" id="player"></div>
      <div class="row" style="margin-top:12px">
        <label class="paper"><input type="checkbox" id="seen" ${watched()[v.id] ? 'checked' : ''}> צפיתי בסרטון</label>
        <a class="btn ghost" href="?level=${esc(v.id)}">📖 לשיעור של השלב</a>
        <a class="btn" href="?level=${esc(v.id)}&step=quiz">לשאלות של השלב ←</a>
      </div>
      <div class="row" style="margin-top:22px;justify-content:space-between">
        ${prev ? `<a class="btn ghost" href="?video=${esc(prev.id)}">→ ${esc(prev.title)}</a>` : '<span></span>'}
        ${next ? `<a class="btn ghost" href="?video=${esc(next.id)}">${esc(next.title)} ←</a>` : ''}
      </div>`;
    const box = el.querySelector('#player');
    const seen = el.querySelector('#seen');
    seen.onchange = () => markWatched(v.id, seen.checked);
    const notYet = () => {
      box.innerHTML = `<div class="vnote"><div class="pi">🎬</div><p><b>הסרטון של השלב הזה עוד לא עלה.</b></p><p>בינתיים: השיעור הכתוב של השלב מכסה בדיוק את אותו החומר, ואם משהו לא ברור, אפשר <a href="?view=ask">לשאול את המודל</a>.</p><a class="btn" href="?level=${esc(v.id)}">לשיעור הכתוב ←</a></div>`;
    };
    if (v.youtube) {
      box.innerHTML = `<div class="ratio"><iframe src="https://www.youtube-nocookie.com/embed/${encodeURIComponent(v.youtube)}?rel=0" title="${esc(v.title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>`;
    } else {
      const src = `videos/out/${v.id}/${v.id}.mp4`;
      const vid = h('video', { controls: true, preload: 'metadata', playsinline: true });
      vid.src = src;
      vid.onerror = notYet;
      vid.onended = () => { markWatched(v.id, true); seen.checked = true; };
      const r = h('div', { class: 'ratio' });
      r.appendChild(vid);
      box.appendChild(r);
    }
  }

  window.VideoUI = { viewIndex, viewPlayer };
})();
