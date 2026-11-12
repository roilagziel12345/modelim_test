/* ai.js — "🤖 שאל את המודל": answers questions grounded in the course material.
   Static site, no backend:
   1. Retrieval runs locally (BM25 over lessons, bank questions + solutions, guided-course levels and the
      official solution files), so the relevant material is shown even offline / without a key.
   2. With the user's own API key (Gemini / OpenAI / Anthropic, saved only in this browser) the question +
      retrieved passages are sent straight from the browser to the provider and the answer is streamed.
   3. Without a key: copy a ready prompt (question + passages) and open ChatGPT / Claude / Gemini. */
(function () {
  'use strict';
  const { esc, fm, mx, h, plain, BANK, QBY, topicLabel, examName, store, Router } = window;

  /* ================================================================ providers */
  const PROVIDERS = {
    gemini: { label: 'Google Gemini (יש שכבה חינמית)', model: 'gemini-2.5-flash', keyUrl: 'https://aistudio.google.com/apikey' },
    openai: { label: 'OpenAI (ChatGPT)', model: 'gpt-4.1-mini', keyUrl: 'https://platform.openai.com/api-keys' },
    anthropic: { label: 'Anthropic (Claude)', model: 'claude-sonnet-4-5', keyUrl: 'https://console.anthropic.com/settings/keys' },
  };
  const EXTERNAL = {
    chatgpt: { label: 'ChatGPT', url: p => (encodeURIComponent(p).length < 7000 ? 'https://chatgpt.com/?q=' + encodeURIComponent(p) : 'https://chatgpt.com/') },
    claude: { label: 'Claude', url: p => (encodeURIComponent(p).length < 7000 ? 'https://claude.ai/new?q=' + encodeURIComponent(p) : 'https://claude.ai/new') },
    gemini: { label: 'Gemini', url: () => 'https://gemini.google.com/app' },
  };
  const getCfg = () => Object.assign({ provider: 'gemini', key: '', model: '' }, store.get('ai_cfg', {}));
  const setCfg = c => store.set('ai_cfg', c);
  const hasKey = () => !!getCfg().key;
  const modelOf = c => c.model || PROVIDERS[c.provider].model;

  const SYSTEM = [
    'אתה מתרגל סבלני וחד בקורס האוניברסיטאי "מודלים חישוביים" (שפות פורמליות ואוטומטים: שפות ופעולות, אס״ד/אסל״ד, משפט מייהיל–נרוד ואס״ד מינימלי, ביטויים רגולריים ומשפט קלין, למת הניפוח, סגירות, דקדוקים ושפות חופשיות הקשר, אוטומט מחסנית, למת בר-הלל, היררכיית חומסקי).',
    'ענה בעברית, בהסבר ברור ומדורג, כמו לסטודנט שהלך לאיבוד: קודם הרעיון במשפט אחד, אחר כך השלבים, ובסוף דוגמה קטנה או בדיקה.',
    'הסתמך קודם כול על "חומר הקורס" שמצורף לשאלה (קטעים ממוספרים [1], [2], …). כשאתה נשען על קטע, ציין את המספר שלו בסוגריים מרובעים, למשל [2].',
    'אם החומר לא מכסה את השאלה, אמור זאת במפורש וענה מהידע הכללי שלך בזהירות. אל תמציא שאלות מבחן או פתרונות "רשמיים". אם יש סתירה בין החומר לידע שלך, הצבע עליה.',
    'בשאלה אמריקאית: הסבר למה התשובה הנכונה נכונה ולמה כל מסיח שגוי (אפשר עם דוגמה נגדית). בהוכחה (נרוד, ניפוח, בנייה): כתוב תבנית מלאה כפי שנדרש במבחן.',
    'כתוב כל ביטוי מתמטי בתוך «…», עם ^{…} לחזקה ו-_{…} לאינדקס, למשל «a^{n}b^{n}», «#_{a}(w)», «L_{1}∩L_{2}». השתמש ב-Markdown פשוט: כותרות קצרות (###), רשימות, **הדגשה**. בלי טבלאות גדולות.',
  ].join('\n');

  async function* sse(resp) {
    const reader = resp.body.getReader();
    const dec = new TextDecoder();
    let buf = '';
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).replace(/\r$/, '');
        buf = buf.slice(i + 1);
        if (line.startsWith('data:')) yield line.slice(5).trim();
      }
    }
    if (buf.startsWith('data:')) yield buf.slice(5).trim();
  }

  async function errorText(resp) {
    let t = '';
    try { const j = await resp.json(); t = (j.error && (j.error.message || j.error.type)) || JSON.stringify(j); } catch (e) { t = resp.statusText; }
    if (resp.status === 401 || resp.status === 403) t += ' — בדקו שהמפתח נכון ופעיל.';
    if (resp.status === 404) t += ' — ייתכן ששם המודל לא קיים. לחצו "טען רשימת מודלים" בהגדרות.';
    if (resp.status === 429) t += ' — חרגתם מהמכסה. חכו רגע או החליפו מודל.';
    return `שגיאה ${resp.status}: ${t}`;
  }

  /* messages: [{ role: 'user'|'assistant', content }] ; onDelta(textSoFar) */
  async function chat(messages, opts) {
    opts = opts || {};
    const c = getCfg();
    if (!c.key) throw new Error('אין מפתח API. הוסיפו מפתח בהגדרות.');
    const model = modelOf(c), system = opts.system || SYSTEM;
    let out = '';
    const push = t => { if (t) { out += t; if (opts.onDelta) opts.onDelta(out); } };
    if (c.provider === 'gemini') {
      const resp = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
        method: 'POST', signal: opts.signal,
        headers: { 'content-type': 'application/json', 'x-goog-api-key': c.key },
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: system }] },
          contents: messages.map(m => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] })),
          generationConfig: { temperature: 0.3 },
        }),
      });
      if (!resp.ok) throw new Error(await errorText(resp));
      for await (const d of sse(resp)) {
        try { const j = JSON.parse(d); ((j.candidates && j.candidates[0] && j.candidates[0].content && j.candidates[0].content.parts) || []).forEach(p => push(p.text)); } catch (e) { /* keep-alive */ }
      }
    } else if (c.provider === 'openai') {
      const resp = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST', signal: opts.signal,
        headers: { 'content-type': 'application/json', authorization: 'Bearer ' + c.key },
        body: JSON.stringify({ model, stream: true, messages: [{ role: 'system', content: system }].concat(messages) }),
      });
      if (!resp.ok) throw new Error(await errorText(resp));
      for await (const d of sse(resp)) {
        if (d === '[DONE]') break;
        try { const j = JSON.parse(d); push(j.choices && j.choices[0] && j.choices[0].delta && j.choices[0].delta.content); } catch (e) { /* ignore */ }
      }
    } else {
      const resp = await fetch('https://api.anthropic.com/v1/messages', {
        method: 'POST', signal: opts.signal,
        headers: { 'content-type': 'application/json', 'x-api-key': c.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' },
        body: JSON.stringify({ model, max_tokens: 4096, system, stream: true, messages }),
      });
      if (!resp.ok) throw new Error(await errorText(resp));
      for await (const d of sse(resp)) {
        try { const j = JSON.parse(d); if (j.type === 'content_block_delta' && j.delta) push(j.delta.text); if (j.type === 'error') throw new Error(j.error && j.error.message); } catch (e) { if (e.message && !/JSON/.test(e.message)) throw e; }
      }
    }
    return out;
  }

  async function listModels() {
    const c = getCfg();
    if (!c.key) throw new Error('צריך מפתח כדי לטעון מודלים.');
    if (c.provider === 'gemini') {
      const r = await fetch('https://generativelanguage.googleapis.com/v1beta/models?pageSize=200', { headers: { 'x-goog-api-key': c.key } });
      if (!r.ok) throw new Error(await errorText(r));
      const j = await r.json();
      return (j.models || []).filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace(/^models\//, ''));
    }
    if (c.provider === 'openai') {
      const r = await fetch('https://api.openai.com/v1/models', { headers: { authorization: 'Bearer ' + c.key } });
      if (!r.ok) throw new Error(await errorText(r));
      const j = await r.json();
      return (j.data || []).map(m => m.id).filter(id => /^(gpt|o\d|chatgpt)/.test(id) && !/(audio|realtime|tts|transcribe|image|embedding|search)/.test(id)).sort();
    }
    const r = await fetch('https://api.anthropic.com/v1/models?limit=100', { headers: { 'x-api-key': c.key, 'anthropic-version': '2023-06-01', 'anthropic-dangerous-direct-browser-access': 'true' } });
    if (!r.ok) throw new Error(await errorText(r));
    const j = await r.json();
    return (j.data || []).map(m => m.id);
  }

  /* ================================================================ retrieval (BM25) */
  const STOP = new Set('של את על עם זה זו זאת הוא היא הם הן אם או גם כי אז כל מה יש אין אני אנחנו אתה את לכן אבל רק כמו אחד אחת שלא האם איך למה מתי איזה איזו אלה אלו כן לא עוד מאוד היה היו להיות יותר פחות כאשר בין לפי ואז שם פה כך כבר הזה הזאת לי לך לו לה שלי שלו שלה אותו אותה עבור the a an of to is in and or for'.split(' '));
  const SYN = {
    'נרוד': ['מייהיל', 'מחלקות', 'שקילות'], 'מייהיל': ['נרוד'], 'אסד': ['אוטומט', 'דטרמיניסטי', 'מצבים'], 'אסלד': ['אוטומט', 'דטרמיניסטי'],
    'חה': ['חופשית', 'חופשיי', 'הקשר', 'דקדוק'], 'אמח': ['מחסנית', 'אוטומט'], 'מחסנית': ['אמח'], 'ניפוח': ['למת', 'ניפוח'],
    'ברהלל': ['בר', 'הלל', 'ניפוח'], 'הלל': ['בר', 'ניפוח'], 'קלין': ['ביטוי', 'רגולרי'], 'רגולרית': ['רגולרי', 'רגולריות'], 'רגולרי': ['רגולרית'],
    'דקדוק': ['גזירה', 'משתנה', 'כלל'], 'משלים': ['משלים', 'סגירות'], 'חיתוך': ['סגירות'], 'איחוד': ['סגירות'], 'פלינדרום': ['פלינדרומים', 'wr'],
    'חומסקי': ['היררכיית', 'לינארי'], 'מינימלי': ['מצבים', 'נרוד'],
  };
  function tokens(s) {
    const t = String(s || '').toLowerCase().replace(/[\u0591-\u05C7]/g, '').replace(/[״"׳']/g, '')
      .replace(/[ץ]/g, 'צ').replace(/[ך]/g, 'כ').replace(/[ם]/g, 'מ').replace(/[ן]/g, 'נ').replace(/[ף]/g, 'פ')
      .split(/[^\p{L}\p{N}]+/u).filter(w => w.length > 1 && !STOP.has(w));
    const out = [];
    for (const w of t) {
      out.push(w);
      if (/^[\u05d0-\u05ea]+$/.test(w)) {
        if (w.length >= 4 && /^[והבלמשכ]/.test(w)) out.push(w.slice(1));
        if (w.length >= 5 && /^(וה|שה|וב|ול|ומ|מה|כש|לה|בה|שב|של)/.test(w)) out.push(w.slice(2));
        if (w.length >= 5 && /(ים|ות)$/.test(w)) out.push(w.slice(0, -2));
      }
    }
    return out;
  }
  let INDEX = null;
  function chunkText(text, max) {
    const parts = [];
    let cur = '';
    for (const para of String(text).split(/\n+/)) {
      if (cur && (cur + '\n' + para).length > max) { parts.push(cur); cur = para; } else cur = cur ? cur + '\n' + para : para;
    }
    if (cur) parts.push(cur);
    return parts;
  }
  function buildIndex() {
    const docs = [];
    const add = (d) => { if (d.text && d.text.trim()) docs.push(d); };
    (window.TOPICS || []).forEach(t => t.sections.forEach((s, k) => {
      chunkText(plain(fm(s.h)), 1400).forEach((part, j) => add({ kind: 'שיעור', title: `${t.name} › ${plain(fm(s.t))}${j ? ' (המשך)' : ''}`, topic: t.id, link: `?study=${t.id}`, text: part }));
    }));
    BANK.questions.forEach(q => {
      if (q.dupOf) return;
      const lines = [plain(fm(q.q))];
      if (q.kind === 'mc') { lines.push('תשובות: ' + q.options.map((o, i) => `(${i + 1}) ${plain(fm(o))}`).join(' ; ')); lines.push('התשובה הנכונה: ' + plain(fm(q.options[q.correctIndex]))); lines.push('הסבר: ' + plain(fm(q.explanation))); }
      else { lines.push('פתרון: ' + plain(fm(q.solution))); if (q.rubric) lines.push('מחוון: ' + q.rubric.criteria.map(c => `${plain(fm(c[0]))} (${c[1]})`).join(' ; ')); }
      add({ kind: q.src === 'site' ? 'שאלת תרגול' : 'שאלת מבחן', title: q.src === 'site' ? `תרגול · ${topicLabel(q.topic)}` : `${examName(q.exam)} · ${q.label || ''} · ${topicLabel(q.topic)}`, topic: q.topic, link: `?q=${q.id}`, text: lines.join('\n') });
    });
    (window.COURSES || []).forEach(c => c.levels.forEach(lv => {
      if (lv.lesson && lv.lesson.html && !lv.final) chunkText(plain(fm(lv.lesson.html)), 1400).forEach((part, j) => add({ kind: 'קורס מודרך', title: `${c.title} › ${lv.title}${j ? ' (המשך)' : ''}`, topic: c.topic, link: `?level=${lv.id}`, text: part }));
      (lv.questions || []).forEach(q => { if (!q.ref && q.q) add({ kind: 'קורס מודרך', title: `${c.title} › ${lv.title} › שאלה`, topic: c.topic, link: `?level=${lv.id}`, text: [plain(fm(q.q)), 'התשובה הנכונה: ' + plain(fm(q.o[0])), 'הסבר: ' + plain(fm(q.e))].join('\n') }); });
    }));
    ((window.KNOWLEDGE && window.KNOWLEDGE.official) || []).forEach(d => add({ kind: 'פתרון רשמי', title: d.title, topic: null, link: d.href || '', text: d.text }));
    (window.TRICKS || []).forEach(t => add({ kind: 'שליפות', title: 'שליפה: ' + plain(fm(t[0])).slice(0, 60), topic: t[2], link: '?view=tricks', text: plain(fm(t[0])) }));

    const df = new Map();
    let total = 0;
    docs.forEach(d => {
      const tk = tokens(d.title + ' ' + d.text);
      d.len = tk.length; total += tk.length;
      d.tf = new Map();
      tk.forEach(w => d.tf.set(w, (d.tf.get(w) || 0) + 1));
      d.tf.forEach((_, w) => df.set(w, (df.get(w) || 0) + 1));
    });
    INDEX = { docs, df, avg: total / Math.max(1, docs.length), N: docs.length };
    return INDEX;
  }
  function retrieve(query, opts) {
    opts = opts || {};
    const ix = INDEX || buildIndex();
    let qt = tokens(query);
    qt.slice().forEach(w => (SYN[w] || []).forEach(s => qt.push(...tokens(s))));
    qt = [...new Set(qt)];
    const k1 = 1.2, b = 0.75;
    const scored = ix.docs.map(d => {
      let s = 0;
      for (const w of qt) {
        const f = d.tf.get(w);
        if (!f) continue;
        const n = ix.df.get(w);
        const idf = Math.log(1 + (ix.N - n + 0.5) / (n + 0.5));
        s += idf * (f * (k1 + 1)) / (f + k1 * (1 - b + b * d.len / ix.avg));
      }
      if (s && opts.topic && d.topic === opts.topic) s *= 1.35;
      if (s && opts.qid && d.link === '?q=' + opts.qid) s *= 2;
      return { d, s };
    }).filter(x => x.s > 0).sort((a, b) => b.s - a.s);
    const out = [];
    let budget = opts.budget || 9000;
    for (const x of scored) {
      if (out.length >= (opts.k || 8) || budget <= 0) break;
      const text = x.d.text.length > 1600 ? x.d.text.slice(0, 1600) + '…' : x.d.text;
      budget -= text.length;
      out.push(Object.assign({}, x.d, { text, score: x.s }));
    }
    return out;
  }
  const contextBlock = chunks => chunks.length
    ? 'חומר הקורס (קטעים שנמצאו באתר):\n' + chunks.map((c, i) => `[${i + 1}] (${c.kind}) ${c.title}\n${c.text}`).join('\n\n')
    : 'חומר הקורס: לא נמצאו קטעים רלוונטיים באתר לשאלה הזו.';

  /* ================================================================ rendering (light markdown + «math») */
  function inline(s) {
    return s.split(/(«[^»]*»)/g).map(part => {
      if (/^«[^»]*»$/.test(part)) return '<span class="m" dir="ltr">' + mx(part.slice(1, -1)) + '</span>';
      return esc(part)
        .replace(/`([^`]+)`/g, '<code dir="ltr">$1</code>')
        .replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>')
        .replace(/\[(\d{1,2})\]/g, '<sup class="cite" data-c="$1">[$1]</sup>');
    }).join('');
  }
  function md(text) {
    const lines = String(text || '').replace(/\r/g, '').split('\n');
    let html = '', list = null, code = null;
    const close = () => { if (list) { html += `</${list}>`; list = null; } };
    for (const ln of lines) {
      if (code !== null) { if (/^```/.test(ln)) { html += `<div class="pre">${esc(code)}</div>`; code = null; } else code += (code ? '\n' : '') + ln; continue; }
      if (/^```/.test(ln)) { close(); code = ''; continue; }
      let m;
      if ((m = ln.match(/^\s*#{1,4}\s+(.*)/))) { close(); html += `<h4>${inline(m[1])}</h4>`; }
      else if ((m = ln.match(/^\s*[-*•]\s+(.*)/))) { if (list !== 'ul') { close(); html += '<ul>'; list = 'ul'; } html += `<li>${inline(m[1])}</li>`; }
      else if ((m = ln.match(/^\s*\d+[.)]\s+(.*)/))) { if (list !== 'ol') { close(); html += '<ol>'; list = 'ol'; } html += `<li>${inline(m[1])}</li>`; }
      else if (!ln.trim()) close();
      else { close(); html += `<p>${inline(ln)}</p>`; }
    }
    if (code !== null) html += `<div class="pre">${esc(code)}</div>`;
    close();
    return html;
  }

  /* ================================================================ external (no key) */
  async function copy(text) {
    try { await navigator.clipboard.writeText(text); return true; } catch (e) {
      const ta = h('textarea', { style: 'position:fixed;opacity:0' }); ta.value = text; document.body.appendChild(ta); ta.select();
      let ok = false; try { ok = document.execCommand('copy'); } catch (e2) { /* ignore */ } ta.remove(); return ok;
    }
  }
  function externalPrompt(question, chunks, extra) {
    return [SYSTEM, '', extra ? 'הקשר:\n' + extra + '\n' : '', contextBlock(chunks), '', 'השאלה שלי:', question].join('\n');
  }
  async function openExternal(service, prompt, note) {
    const ok = await copy(prompt);
    window.open(EXTERNAL[service].url(prompt), '_blank', 'noopener');
    if (note) note.textContent = ok ? `✓ הפרומפט הועתק. אם הוא לא הודבק אוטומטית ב-${EXTERNAL[service].label}, הדביקו אותו (Ctrl+V).` : 'לא הצלחתי להעתיק אוטומטית. סמנו את הטקסט והעתיקו ידנית.';
  }
  function externalButtons(getPrompt, note) {
    const row = h('div', { class: 'row ext' });
    Object.entries(EXTERNAL).forEach(([id, s]) => row.appendChild(h('button', { type: 'button', class: 'btn ghost', onclick: () => openExternal(id, getPrompt(), note) }, `העתק ופתח ב-${s.label} ↗`)));
    row.appendChild(h('button', { type: 'button', class: 'btn ghost', onclick: async () => { const ok = await copy(getPrompt()); if (note) note.textContent = ok ? '✓ הועתק ללוח.' : 'ההעתקה נכשלה.'; } }, '📋 העתק בלבד'));
    return row;
  }

  /* ================================================================ settings panel */
  function settingsPanel(onSave) {
    const c = getCfg();
    const box = h('details', { class: 'aiset' + (c.key ? '' : ' need') });
    if (!c.key) box.open = true;
    box.innerHTML = `<summary>⚙️ הגדרות מודל ${c.key ? `<span class="tag src-off">מחובר: ${esc(PROVIDERS[c.provider].label.split(' (')[0])} · ${esc(modelOf(c))}</span>` : '<span class="tag">לא מחובר – אפשר לשאול גם בלי, דרך ChatGPT/Claude/Gemini</span>'}</summary>
      <div class="fields">
        <div><label for="aip">ספק</label><select id="aip">${Object.entries(PROVIDERS).map(([id, p]) => `<option value="${id}" ${id === c.provider ? 'selected' : ''}>${esc(p.label)}</option>`).join('')}</select></div>
        <div><label for="aik">מפתח API</label><input type="password" id="aik" autocomplete="off" spellcheck="false" placeholder="הדביקו כאן את המפתח" value="${esc(c.key)}"></div>
        <div><label for="aim">מודל</label><input type="text" id="aim" list="aiml" spellcheck="false" placeholder="${esc(PROVIDERS[c.provider].model)}" value="${esc(c.model)}"><datalist id="aiml"></datalist></div>
      </div>
      <div class="row"><button type="button" class="btn" id="ais">שמירה</button><button type="button" class="btn ghost" id="ail">טען רשימת מודלים</button><button type="button" class="btn badb" id="aid">מחיקת המפתח</button><a id="aiu" href="${PROVIDERS[c.provider].keyUrl}" target="_blank" rel="noopener">איך משיגים מפתח? ↗</a></div>
      <p class="counter" id="ain"></p>
      <p class="small">🔒 המפתח נשמר רק בדפדפן הזה (localStorage) ונשלח ישירות לספק שבחרתם, לא לשום שרת אחר. אל תשמרו מפתח במחשב משותף. ל-Gemini יש שכבה חינמית: נכנסים ל-Google AI Studio, לוחצים "Create API key" ומדביקים כאן.</p>`;
    const $ = s => box.querySelector(s);
    $('#aip').onchange = () => { $('#aim').placeholder = PROVIDERS[$('#aip').value].model; $('#aiu').href = PROVIDERS[$('#aip').value].keyUrl; $('#aim').value = ''; };
    const read = () => ({ provider: $('#aip').value, key: $('#aik').value.trim(), model: $('#aim').value.trim() });
    $('#ais').onclick = () => { setCfg(read()); $('#ain').textContent = '✓ נשמר.'; if (onSave) onSave(); };
    $('#aid').onclick = () => { const n = read(); n.key = ''; setCfg(n); $('#aik').value = ''; $('#ain').textContent = 'המפתח נמחק.'; if (onSave) onSave(); };
    $('#ail').onclick = async () => {
      setCfg(read()); $('#ain').textContent = 'טוען…';
      try { const ms = await listModels(); $('#aiml').innerHTML = ms.map(m => `<option value="${esc(m)}">`).join(''); $('#ain').textContent = `נמצאו ${ms.length} מודלים. התחילו להקליד בשדה "מודל" כדי לבחור.`; } catch (e) { $('#ain').textContent = e.message; }
    };
    return box;
  }

  /* ================================================================ ask view */
  function view(el) {
    let hist = store.get('ask_hist', []);
    let pending = null;
    try { pending = JSON.parse(sessionStorage.getItem('modelim_askctx') || 'null'); sessionStorage.removeItem('modelim_askctx'); } catch (e) { pending = null; }
    el.innerHTML = `<div class="eyebrow">🤖 שאל את המודל</div><h1>לא הבנתי? שואלים כאן.</h1>
      <p class="lead">כתבו כל שאלה על החומר. האתר מוצא את הקטעים הרלוונטיים מהשיעורים, משאלות המבחן ומהפתרונות הרשמיים, והמודל עונה על סמכם, עם מספרי מקורות.</p>
      <div id="aiset"></div>
      <div class="chat" id="chat" aria-live="polite"></div>
      <form class="askbox" id="askf">
        <div id="pctx"></div>
        <textarea id="askq" rows="3" placeholder="למשל: למה ל-a*b* יש 3 מחלקות שקילות? / איך בוחרים z בהוכחת נרוד? / מה ההבדל בין ח״ה לרגולרית?"></textarea>
        <div class="row" style="justify-content:space-between"><span class="counter" id="askn">Enter לשליחה · Shift+Enter לשורה חדשה</span>
          <span class="row"><button type="button" class="btn ghost" id="clr">ניקוי שיחה</button><button type="submit" class="btn" id="send">שלח ←</button></span></div>
      </form>
      <div class="sugg" id="sugg"></div>`;
    const chatEl = el.querySelector('#chat'), form = el.querySelector('#askf'), ta = el.querySelector('#askq');
    const paintSettings = () => { const s = el.querySelector('#aiset'); s.innerHTML = ''; s.appendChild(settingsPanel(paintSettings)); };
    paintSettings();
    const pctx = el.querySelector('#pctx');
    const paintPending = () => {
      pctx.innerHTML = '';
      if (!pending) return;
      const chip = h('div', { class: 'ctxchip' }, `📌 <b>${esc(pending.title || 'הקשר')}</b> <span class="counter">יצורף לשאלה</span>`);
      const x = h('button', { type: 'button', class: 'linkbtn', 'aria-label': 'הסרת ההקשר' }, '✕');
      x.onclick = () => { pending = null; paintPending(); };
      chip.appendChild(x);
      const d = h('details', {}, `<summary>הצג</summary><pre>${esc(pending.text)}</pre>`);
      chip.appendChild(d);
      pctx.appendChild(chip);
    };
    paintPending();
    if (pending && !ta.value) ta.value = pending.qid ? 'לא הבנתי את השאלה הזו. תסביר לי צעד אחר צעד איך מגיעים לתשובה הנכונה, ולמה האחרות לא נכונות.' : '';

    const SUGG = ['איך מוכיחים בנרוד ש-«a^nb^n» לא רגולרית?', 'איך סופרים מצבים באס״ד מינימלי?', 'מה ההבדל בין למת הניפוח לבר-הלל?', 'איך כותבים דקדוק ללא-פלינדרומים?', 'למה שפות ח״ה לא סגורות לחיתוך?', 'מתי «L^+=L^*»?'];
    el.querySelector('#sugg').innerHTML = '<span class="counter">רעיונות:</span>' + SUGG.map(s => `<button type="button" class="chip">${fm(s)}</button>`).join('');
    el.querySelectorAll('#sugg .chip').forEach((b, i) => b.onclick = () => { ta.value = SUGG[i].replace(/[«»]/g, ''); ta.focus(); });

    const save = () => store.set('ask_hist', hist.slice(-40));
    function bubble(m) {
      const b = h('div', { class: 'msg ' + m.role });
      if (m.role === 'user') {
        b.innerHTML = (m.ctxTitle ? `<div class="counter">📌 ${esc(m.ctxTitle)}</div>` : '') + `<div>${esc(m.content).replace(/\n/g, '<br>')}</div>`;
      } else {
        b.innerHTML = `<div class="ans">${m.content ? md(m.content) : ''}</div>`;
        if (m.sources && m.sources.length) b.appendChild(sourcesEl(m.sources, !m.content));
        if (m.error) b.appendChild(h('div', { class: 'callout warn' }, esc(m.error)));
      }
      return b;
    }
    function sourcesEl(srcs, open) {
      const d = h('details', { class: 'srcs' });
      if (open) d.open = true;
      d.innerHTML = `<summary>📚 ${srcs.length} קטעים רלוונטיים מהאתר</summary><ol>${srcs.map((s, i) => `<li id="src${i + 1}"><span class="tag">${esc(s.kind)}</span> ${s.link ? `<a href="${esc(s.link)}"${s.link.startsWith('?') ? '' : ' target="_blank" rel="noopener"'}>${esc(s.title)}</a>` : esc(s.title)}<div class="snip">${esc(s.text.slice(0, 260))}${s.text.length > 260 ? '…' : ''}</div></li>`).join('')}</ol>`;
      return d;
    }
    function paintAll() {
      chatEl.innerHTML = hist.length ? '' : '<div class="empty">עוד לא נשאלו שאלות. אפשר להתחיל מרעיון למטה, או מהכפתור "🤖 לא הבנתי?" שמופיע אחרי כל שאלת תרגול.</div>';
      hist.forEach(m => chatEl.appendChild(bubble(m)));
    }
    paintAll();

    let busy = null;
    async function send() {
      const q = ta.value.trim();
      if (!q || busy) return;
      const ctx = pending;
      const chunks = retrieve(q + ' ' + (ctx ? ctx.text : ''), { topic: ctx && ctx.topic, qid: ctx && ctx.qid });
      const sources = chunks.map(c => ({ kind: c.kind, title: c.title, link: c.link, text: c.text }));
      const userMsg = { role: 'user', content: q, ctxTitle: ctx ? ctx.title : '' };
      hist.push(userMsg);
      if (chatEl.querySelector('.empty')) chatEl.innerHTML = '';
      chatEl.appendChild(bubble(userMsg));
      ta.value = '';
      pending = null; paintPending();
      const am = { role: 'assistant', content: '', sources };
      hist.push(am);
      const ab = bubble(am);
      chatEl.appendChild(ab);
      if (!hasKey()) {
        am.content = '';
        const prompt = externalPrompt(q, chunks, ctx ? ctx.text : '');
        const note = h('p', { class: 'counter' });
        const box = h('div', { class: 'callout idea' }, '<b>אין מפתח API מחובר.</b> הנה הקטעים הרלוונטיים מהאתר (למעלה). כדי לקבל תשובה מלאה: העתיקו את השאלה + החומר לצ׳אט חיצוני, או הוסיפו מפתח בהגדרות.');
        box.appendChild(externalButtons(() => prompt, note));
        box.appendChild(note);
        ab.appendChild(box);
        am.error = '';
        save();
        ab.scrollIntoView({ behavior: 'smooth', block: 'start' });
        return;
      }
      const ansEl = ab.querySelector('.ans');
      ansEl.innerHTML = '<span class="typing">המודל חושב…</span>';
      const prev = hist.slice(0, -2).slice(-6).map(m => ({ role: m.role, content: m.content || '(ללא תשובה)' })).filter(m => m.content);
      while (prev.length && prev[0].role !== 'user') prev.shift();
      const content = (ctx ? 'הקשר (מהאתר):\n' + ctx.text + '\n\n' : '') + contextBlock(chunks) + '\n\nהשאלה שלי:\n' + q;
      const ctrl = new AbortController();
      busy = ctrl;
      const sendBtn = el.querySelector('#send');
      sendBtn.textContent = '■ עצור'; sendBtn.type = 'button'; sendBtn.onclick = () => ctrl.abort();
      try {
        await chat(prev.concat([{ role: 'user', content }]), { signal: ctrl.signal, onDelta: t => { am.content = t; ansEl.innerHTML = md(t); } });
        if (!am.content) am.error = 'המודל החזיר תשובה ריקה.';
      } catch (e) {
        am.error = e.name === 'AbortError' ? 'נעצר.' : (e.message || String(e));
        if (/Failed to fetch|NetworkError/i.test(am.error)) am.error += ' — אין חיבור לאינטרנט, או שהספק חוסם את הבקשה.';
      }
      busy = null;
      sendBtn.textContent = 'שלח ←'; sendBtn.type = 'submit'; sendBtn.onclick = null;
      save();
      const nb = bubble(am);
      ab.replaceWith(nb);
      wireCites(nb);
    }
    function wireCites(root) {
      root.querySelectorAll('.cite').forEach(c => c.onclick = () => { const d = root.querySelector('details.srcs'); if (d) { d.open = true; const li = d.querySelector('#src' + c.dataset.c); if (li) { li.classList.add('flash'); li.scrollIntoView({ behavior: 'smooth', block: 'center' }); setTimeout(() => li.classList.remove('flash'), 1500); } } });
    }
    chatEl.querySelectorAll('.msg.assistant').forEach(wireCites);
    form.onsubmit = e => { e.preventDefault(); send(); };
    ta.onkeydown = e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); send(); } };
    el.querySelector('#clr').onclick = () => { if (!hist.length || confirm('לנקות את כל השיחה?')) { hist = []; save(); paintAll(); } };
    if (hist.length) setTimeout(() => chatEl.lastElementChild && chatEl.lastElementChild.scrollIntoView({ block: 'end' }));
    ta.focus();
    return { leave: () => { if (busy) busy.abort(); } };
  }

  /* ================================================================ grading widget (exam results) */
  function gradePrompt(q, answer, rubric) {
    return [
      'אתה בודק מבחנים בקורס "מודלים חישוביים". בדוק את תשובת הסטודנט לשאלה הפתוחה הבאה לפי המחוון.',
      'לכל קריטריון: כמה נקודות מגיע (מתוך המקסימום) ונימוק קצר. היה הוגן אבל קפדן כמו בודק אמיתי: פתרון נכון בדרך אחרת מהפתרון הרשמי מקבל ניקוד מלא.',
      'בסוף: ציון כולל מתוך ' + rubric.points + ', ושלושה דברים קונקרטיים לשיפור. ענה בעברית.',
      '', 'השאלה:', plain(fm(q.q)),
      '', 'הפתרון הרשמי:', plain(fm(q.solution)),
      '', 'המחוון:', rubric.criteria.map((c, i) => `${i + 1}. ${plain(fm(c[0]))} (${c[1]} נק׳)`).join('\n'),
      '', 'תשובת הסטודנט:', answer && String(answer).trim() ? String(answer) : '(הסטודנט לא כתב תשובה)',
    ].join('\n');
  }
  function gradeWidget(q, getAnswer, rubric) {
    const box = h('div', { class: 'gradebox' });
    box.innerHTML = '<div class="rb-h"><b>🤖 בדיקה עם AI</b><span class="counter">המודל מקבל: שאלה + מחוון + פתרון + התשובה שלך</span></div>';
    const out = h('div', { class: 'ans' });
    const note = h('p', { class: 'counter' });
    if (hasKey()) {
      const b = h('button', { type: 'button', class: 'btn' }, '🤖 בדוק אותי עכשיו');
      b.onclick = async () => {
        b.disabled = true; out.innerHTML = '<span class="typing">בודק…</span>';
        try { await chat([{ role: 'user', content: gradePrompt(q, getAnswer(), rubric) }], { system: 'אתה בודק מבחנים מקצועי בקורס מודלים חישוביים. כתוב ביטויים מתמטיים בתוך «…».', onDelta: t => { out.innerHTML = md(t); } }); }
        catch (e) { out.innerHTML = `<div class="callout warn">${esc(e.message)}</div>`; }
        b.disabled = false;
      };
      box.appendChild(h('div', { class: 'row' })).appendChild(b);
    }
    box.appendChild(externalButtons(() => gradePrompt(q, getAnswer(), rubric), note));
    box.append(note, out);
    return box;
  }

  window.AI = { chat, retrieve, hasKey, getCfg, gradePrompt, gradeWidget, md, buildIndex, tokens, contextBlock, PROVIDERS };
  window.AskUI = { view };
})();
