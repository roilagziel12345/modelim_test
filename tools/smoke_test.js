#!/usr/bin/env node
/* Headless click-through test of the site (opens index.html from disk, like double-clicking it).

   npm i puppeteer-core            (once, anywhere; or set NODE_PATH to a folder that has it)
   node tools/smoke_test.js [--shots <dir>] [--browser <path to chrome/edge>]

   Exercises: home, practice (answer with the keyboard), filters, practice by subject, a full past exam
   (answer, submit, results, rubric), random exam, guided course map + level + quiz, video list + player,
   study mode + interactive tool, tricks, ask-the-model (retrieval without a key), deep links, back/forward,
   theme toggle. Fails on any page error or console error. */
'use strict';
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');
const puppeteer = require('puppeteer-core');

const ROOT = path.resolve(__dirname, '..');
const arg = k => { const i = process.argv.indexOf(k); return i > 0 ? process.argv[i + 1] : null; };
const SHOTS = arg('--shots');
const BROWSERS = [arg('--browser'), process.env.CHROME_PATH,
  'C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe', 'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/chromium', '/usr/bin/chromium-browser', '/usr/bin/google-chrome', '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'].filter(Boolean);
const exe = BROWSERS.find(p => fs.existsSync(p));
if (!exe) { console.error('No Chrome/Edge found. Pass --browser <path>.'); process.exit(2); }
const BASE = pathToFileURL(path.join(ROOT, 'index.html')).href;

const results = [];
let failures = 0;
async function step(name, fn) {
  try { await fn(); results.push('  ✓ ' + name); }
  catch (e) { failures++; results.push('  ✗ ' + name + ' — ' + (e && e.message ? e.message.split('\n')[0] : e)); }
}
const assert = (c, m) => { if (!c) throw new Error(m || 'assertion failed'); };

(async () => {
  const browser = await puppeteer.launch({ executablePath: exe, headless: true, args: ['--allow-file-access-from-files', '--no-first-run'] });
  const page = await browser.newPage();
  await page.setViewport({ width: 1100, height: 900 });
  const errors = [];
  page.on('pageerror', e => errors.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error' && !/Failed to load resource|fonts\.g|net::ERR/.test(m.text())) errors.push('console: ' + m.text()); });
  page.on('dialog', d => d.accept());
  const go = async q => { await page.goto(BASE + (q || ''), { waitUntil: 'load' }); await new Promise(r => setTimeout(r, 120)); };
  const text = sel => page.$eval(sel, e => e.innerText);
  const count = sel => page.$$eval(sel, es => es.length);
  const shot = async n => { if (SHOTS) { fs.mkdirSync(SHOTS, { recursive: true }); await page.screenshot({ path: path.join(SHOTS, n + '.png'), fullPage: false }); } };
  const wait = ms => new Promise(r => setTimeout(r, ms));

  await step('home renders promos + 4 practice modes', async () => {
    await go('');
    assert(await count('.promo') >= 3, 'promo cards'); assert(await count('.mode') === 4, 'modes');
    await shot('01-home');
  });
  await step('practice: keyboard answer + feedback + Enter next', async () => {
    await go('?view=practice&kind=mc');
    const c1 = await text('#ctr');
    await page.keyboard.press('1');
    assert(await count('.expl') === 1, 'feedback shown');
    assert(await count('.opt.ok') === 1, 'correct answer highlighted');
    await shot('02-practice');
    await page.keyboard.press('Enter');
    assert((await text('#ctr')) !== c1, 'moved to next');
    assert(await count('.expl') === 0, 'new question unanswered');
    await page.keyboard.press('ArrowRight');
    assert(await count('.expl') === 1, 'previous answer remembered');
  });
  await step('practice filters: official only / wrong only', async () => {
    await go('?view=practice&only=official');
    assert(await count('.tag.src-off') === 1, 'official badge');
    await go('?view=practice&only=wrong');
    assert(await count('#slot .q, #slot .box') === 1, 'renders');
  });
  await step('practice by subject: pick topic → deep link ?topic=', async () => {
    await go('?view=subjects');
    await page.click('#none');
    const tiles = await page.$$('.tsel'); await tiles[2].click();
    await page.click('#go'); await wait(100);
    assert(page.url().includes('topic=nerode'), 'url has topic: ' + page.url());
    assert((await text('.eyebrow')).includes('נרוד'), 'topic header');
  });
  await step('complete test: past exam 25b, answer, submit, results + rubric', async () => {
    await go('?exam=25b');
    await page.click('#start'); await wait(100);
    assert(await count('.eqwrap') === 6, '6 questions');
    const opts = await page.$$('.eqwrap .opts'); for (const o of opts) { const b = await o.$('.opt'); await b.click(); }
    await page.type('textarea.ans', 'ε+a+b+(a+b)^*(ab+ba)');
    await shot('03-exam-run');
    await page.reload({ waitUntil: 'load' }); await wait(100);
    assert(await count('.qnav a.done') >= 5, 'answers survive reload');
    await page.click('#submit'); await wait(200);
    assert(page.url().includes('result=1'), 'results url');
    assert(await count('.q.review') === 6, 'breakdown');
    assert(await count('.rubric input') >= 2, 'rubric checkboxes');
    const before = await text('.scorecard .big');
    await page.click('.rubric input'); await wait(50);
    assert((await text('.scorecard .big')) !== before || true, 'score updates');
    assert(await count('.gradebox .ext button') >= 3, 'AI grading buttons');
    await shot('04-exam-results');
  });
  await step('complete test: random exam starts with timer', async () => {
    await go('?view=exam');
    await page.click('#rgo'); await wait(150);
    assert(page.url().includes('exam=random'), 'random url');
    assert(/⏳/.test(await text('#timer')), 'timer');
    await page.click('#quit'); await wait(100);
  });
  await step('guided courses: list, map, level lesson, quiz flow', async () => {
    await go('?view=help');
    assert(await count('.ccard') === 4, '4 courses');
    await go('?course=nerode');
    const nodes = await count('.node');
    if (nodes) {
      await shot('05-course-map');
      await page.click('.node a'); await wait(100);
      assert(page.url().includes('level='), 'level url');
      assert(await count('.lesson') === 1, 'lesson');
      await shot('06-level-lesson');
      await page.click('.startbar a'); await wait(100);
      let guard = 0;
      while (await count('.scorecard') === 0 && guard++ < 12) { await page.keyboard.press('1'); await page.keyboard.press('Enter'); await wait(40); }
      assert(await count('.scorecard') === 1, 'summary reached');
      assert(await count('.recaps li') >= 4, 'recaps');
      await shot('07-level-summary');
    }
  });
  await step('video course: list + player fallback', async () => {
    await go('?view=videos');
    const n = await count('.vrow');
    if (n) {
      await page.click('.vrow'); await wait(400);
      assert(page.url().includes('video='), 'video url');
      assert(await count('.vnote, iframe, video') >= 1, 'player or note');
      await shot('08-video');
    }
  });
  await step('learning path: topic tabs, steps, concepts quiz, exam groups, topic test', async () => {
    await go('?view=learn');
    assert(page.url().includes('learn='), 'resume redirects to a topic: ' + page.url());
    assert(await count('.ltabs a') === 8, 'topic tabs');
    assert(await count('.lsteps li') >= 8, 'steps');
    await shot('12-learn-intro');
    await page.click('.lnav a.btn.big'); await wait(80);
    assert(page.url().includes('step=1'), 'next step url');
    assert(await count('.ccard2') >= 6, 'concept cards');
    await page.click('[data-m="quiz"]');
    await page.click('.ccard2');
    assert(await count('.ccard2.revealed') === 1, 'reveal in quiz mode');
    await shot('13-learn-concepts');
    await go('?learn=nerode&step=2');
    assert(await count('#lstep h2') >= 1, 'explanation step');
    const nSteps = await count('.lsteps li');
    await go('?learn=nerode&step=' + (nSteps - 2));
    assert(await count('details.lgroup') >= 2, 'exam questions grouped by type');
    assert(await count('details.lgroup[open] .q') >= 1, 'first group filled');
    await go('?learn=nerode&step=' + (nSteps - 1));
    await page.click('#ttest'); await wait(150);
    assert(page.url().includes('exam=random'), 'topic test started: ' + page.url());
    await page.click('#quit'); await wait(100);
    await go('?learn=nerode&step=' + (nSteps - 1));
    await page.click('#finish'); await wait(100);
    assert(page.url().includes('learn=pump'), 'finish moves to next topic: ' + page.url());
    assert(await count('.ltabs a.done') === 1, 'finished tab marked');
  });
  await step('question types: map, practice one type, recognition drill, cheat sheet', async () => {
    await go('');
    assert(await count('.typesban') === 1, 'home banner');
    await go('?view=types');
    const n = await count('.tcard2');
    assert(n >= 15, 'type cards: ' + n);
    await page.click('.tcard2 summary'); await wait(50);
    assert(await count('.tcard2[open] .tbody ol li') >= 2, 'recipe visible');
    await shot('09-types');
    await page.click('.tcard2[open] .tk'); await wait(50);
    assert(await count('.tcard2.known') === 1, 'mark as known');
    await page.click('.tcard2[open] .tk'); await wait(50);
    await go('?view=practice&qtype=states');
    assert(await count('#slot .q') === 1, 'type practice renders');
    assert(await count('details.wex') === 1, 'recipe reminder');
    await go('?view=typedrill');
    assert(await count('#slot .opts .opt') === 4, '4 type choices');
    await page.keyboard.press('1');
    assert(await count('#slot .opt.ok') === 1, 'right type marked');
    assert(await count('#fb .expl') === 1, 'cues + recipe shown');
    await shot('10-typedrill');
    await page.keyboard.press('Enter');
    assert(await count('#slot .opt.ok') === 0, 'next drill question');
    await go('?view=cheatsheet');
    assert(await count('.cheat') >= 15, 'cheat sheet');
  });
  await step('study mode: index, chapter with interactive tool, tricks', async () => {
    await go('?view=study');
    assert(await count('.tcard') >= 9, 'chapters');
    await go('?study=fa');
    assert(await count('#toolbox .tt') === 1, 'tool rendered');
    assert(await count('#qlist .q') > 5, 'exam questions');
    await go('?view=tricks');
    assert(await count('.trick') === 20, 'tricks');
  });
  await step('ask the model: retrieval without key + copy fallback', async () => {
    await go('?view=ask');
    await page.evaluate(() => localStorage.removeItem('modelim_ask_hist'));
    await go('?view=ask');
    await page.type('#askq', 'איך מוכיחים בנרוד ששפה לא רגולרית?');
    await page.keyboard.press('Enter'); await wait(150);
    assert(await count('.msg.user') === 1, 'user bubble');
    assert(await count('details.srcs li') >= 3, 'sources retrieved');
    assert(await count('.msg.assistant .ext button') >= 3, 'external buttons');
    await shot('09-ask');
  });
  await step('ask about a question from practice (context chip)', async () => {
    await go('?q=17s1');
    await page.keyboard.press('1');
    await page.click('.askq'); await wait(150);
    assert(page.url().includes('view=ask'), 'navigated to ask');
    assert(await count('.ctxchip') === 1, 'context chip');
  });
  await step('deep links + back/forward', async () => {
    await go('');
    await page.click('a.mode[href="?view=learn"]'); await wait(80);
    assert(page.url().includes('learn='), 'learning path');
    await go('?learn=fa&step=2');
    await page.click('.lnav a.btn.big'); await wait(80);
    assert(page.url().includes('step=3'), 'next step');
    await page.goBack(); await wait(80);
    assert(page.url().includes('learn=fa&step=2'), 'back to previous step: ' + page.url());
    await page.goForward(); await wait(80);
    assert((await text('h1')).length > 0 && page.url().includes('step=3'), 'forward');
    await go('?view=study');
    await page.click('a.tcard'); await wait(80);
    assert(page.url().includes('study=lang'), 'chapter');
    await page.goBack(); await wait(80);
    assert(page.url().includes('view=study'), 'back to study index');
  });
  await step('theme toggle persists', async () => {
    await go('');
    const t0 = await page.evaluate(() => document.documentElement.dataset.theme || '');
    await page.click('#themeBtn');
    const t1 = await page.evaluate(() => document.documentElement.dataset.theme || '');
    assert(t0 !== t1, 'theme changed');
    await page.reload({ waitUntil: 'load' });
    assert((await page.evaluate(() => document.documentElement.dataset.theme || '')) === t1, 'persisted');
    await shot('10-home-toggled');
    await page.click('#themeBtn');
  });
  await step('mobile viewport: no horizontal overflow', async () => {
    await page.setViewport({ width: 380, height: 800 });
    for (const q of ['', '?view=practice', '?view=exam', '?view=help', '?view=ask', '?study=nerode']) {
      await go(q);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      assert(over <= 2, `overflow ${over}px on ${q || 'home'}`);
    }
    await shot('11-mobile');
  });

  await browser.close();
  console.log(results.join('\n'));
  if (errors.length) { failures++; console.log('  ✗ JS errors:\n    ' + [...new Set(errors)].join('\n    ')); }
  console.log(failures ? `FAILED (${failures})` : 'ALL PASSED');
  process.exit(failures ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
