#!/usr/bin/env node
/* Validate the guided-course level files.

   node tools/course_check.js

   Checks: level ids unique and prefixed by the course, orders unique, every ref exists in the
   question bank (and is multiple-choice), every new question has exactly one correct answer
   (unique options, o[0] = correct), an explanation and a recap, the final level uses only real
   exam questions, «…» math markers are balanced, and index.html loads every level file. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const ctx = { window: {}, console };
ctx.window.window = ctx.window;
vm.createContext(ctx);
const load = f => vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });

load('questions.js');
load('courses.js');
ctx.LEVEL = ctx.window.LEVEL;

const files = [];
for (const c of ctx.window.COURSES) {
  const dir = path.join(ROOT, 'courses', c.id);
  if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir).filter(f => f.endsWith('.js')).sort()) files.push(`courses/${c.id}/${f}`);
}

const errors = [];
const warnings = [];
const E = (w, m) => errors.push(`${w}: ${m}`);
const W = (w, m) => warnings.push(`${w}: ${m}`);

for (const f of files) {
  try {
    vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
  } catch (e) { E(f, 'does not load: ' + e.message); }
}

const bank = Object.fromEntries(ctx.window.QBANK.questions.map(q => [q.id, q]));
const norm = s => String(s || '').replace(/<[^>]+>/g, '').replace(/[«»\s]/g, '').toLowerCase();
const balanced = (s, where) => {
  const str = String(s || '');
  let depth = 0;
  for (const ch of str) {
    if (ch === '«') { depth++; if (depth > 1) return E(where, 'nested «'); }
    if (ch === '»') { depth--; if (depth < 0) return E(where, 'unbalanced »'); }
  }
  if (depth) E(where, 'unclosed «');
};

const index = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const allIds = new Set();
let nLevels = 0, nQuestions = 0;

for (const c of ctx.window.COURSES) {
  const orders = new Set();
  const refsInCourse = {};
  if (!c.levels.length) W(c.id, 'course has no levels yet');
  c.levels.forEach((lv, i) => {
    const where = `${c.id}/${lv.id || '?'}`;
    nLevels++;
    if (!lv.id) E(where, 'missing id');
    if (allIds.has(lv.id)) E(where, 'duplicate level id');
    allIds.add(lv.id);
    if (lv.id && !lv.id.startsWith(c.prefix + '_')) E(where, `id should start with ${c.prefix}_`);
    if (typeof lv.order !== 'number') E(where, 'order must be a number');
    if (orders.has(lv.order)) E(where, 'duplicate order');
    orders.add(lv.order);
    for (const k of ['icon', 'title', 'goal']) if (!lv[k]) E(where, `missing ${k}`);
    const file = `courses/${c.id}/${lv.id}.js`;
    if (!fs.existsSync(path.join(ROOT, file))) E(where, `level must live in ${file}`);
    if (!index.includes(`src="${file}"`)) E(where, `index.html does not load ${file}`);
    const isLast = i === c.levels.length - 1;
    if (isLast && !lv.final) W(where, 'last level should be the 🏆 final test (final: true)');
    if (lv.final && !isLast) E(where, 'final test must be the last level');
    if (!lv.final) {
      if (!lv.lesson || !lv.lesson.html || lv.lesson.html.length < 200) E(where, 'lesson.html missing or too short');
      else balanced(lv.lesson.html, where + ' lesson');
    }
    const qs = lv.questions || [];
    if (lv.final ? qs.length < 5 : (qs.length < 4 || qs.length > 6)) E(where, `has ${qs.length} questions (lesson levels: 4–6, final: 5+)`);
    qs.forEach((q, j) => {
      const qw = `${where} q${j + 1}`;
      nQuestions++;
      if (!q.recap) E(qw, 'missing recap');
      else balanced(q.recap, qw + ' recap');
      if (q.ref) {
        const b = bank[q.ref];
        if (!b) return E(qw, `ref "${q.ref}" not in the question bank`);
        if (b.kind !== 'mc') E(qw, `ref "${q.ref}" is not multiple-choice`);
        if (lv.final && b.src === 'site') E(qw, `final test may use only real exam questions ("${q.ref}" is site practice)`);
        (refsInCourse[q.ref] = refsInCourse[q.ref] || []).push(lv.id);
      } else {
        if (lv.final) E(qw, 'final test may use only bank refs');
        if (!q.q) E(qw, 'missing q');
        balanced(q.q, qw);
        if (!Array.isArray(q.o) || q.o.length < 3) E(qw, 'needs at least 3 options (o[0] = correct)');
        else {
          if (new Set(q.o.map(norm)).size !== q.o.length) E(qw, 'options are not unique: exactly one must be correct');
          q.o.forEach((o, k) => balanced(o, `${qw} option ${k + 1}`));
        }
        if (!q.e) E(qw, 'missing explanation (e)');
        else balanced(q.e, qw + ' explanation');
      }
    });
  });
  for (const [ref, lvls] of Object.entries(refsInCourse)) if (lvls.length > 1) W(c.id, `ref ${ref} used in several levels: ${lvls.join(', ')}`);
}

for (const m of index.matchAll(/src="(courses\/[^"]+\.js)"/g)) if (!files.includes(m[1])) E('index.html', `loads missing file ${m[1]}`);

console.log(`checked ${ctx.window.COURSES.length} courses, ${nLevels} levels, ${nQuestions} questions`);
warnings.forEach(w => console.log('  ⚠ ' + w));
if (errors.length) {
  errors.forEach(e => console.error('  ✗ ' + e));
  console.error(`FAILED: ${errors.length} error(s)`);
  process.exit(1);
}
console.log('OK');
