#!/usr/bin/env node
/* Validate qtypes.js against the question bank.

   node tools/types_check.js

   Checks: type ids unique, every type has a known family, cues + recipe + learn links, every id exists in
   the bank, every exam question (not site practice) belongs to exactly one type, the learning plan lists
   every type exactly once, and «…» math markers are balanced. Run it after adding an exam: new questions
   show up as "unassigned" until you put them in a type. */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const ctx = { window: {} };
ctx.window.window = ctx.window;
vm.createContext(ctx);
for (const f of ['questions.js', 'qtypes.js']) vm.runInContext(fs.readFileSync(path.join(ROOT, f), 'utf8'), ctx, { filename: f });
const { QBANK, QTYPES, QFAMILIES, QPLAN } = ctx.window;

const errors = [];
const E = m => errors.push(m);
const QBY = Object.fromEntries(QBANK.questions.map(q => [q.id, q]));
const fams = new Set(QFAMILIES.map(f => f.id));
const seenType = new Set();
const owner = {};
const balanced = (s, where) => {
  let d = 0;
  for (const ch of String(s)) { if (ch === '«') d++; if (ch === '»') d--; if (d < 0 || d > 1) return E(`${where}: unbalanced «»`); }
  if (d) E(`${where}: unclosed «`);
};

for (const t of QTYPES) {
  if (seenType.has(t.id)) E(`duplicate type id ${t.id}`);
  seenType.add(t.id);
  if (!fams.has(t.fam)) E(`${t.id}: unknown family ${t.fam}`);
  if (!t.cues || !t.cues.length) E(`${t.id}: no cues`);
  if (!t.recipe || !t.recipe.length) E(`${t.id}: no recipe`);
  if (!t.learn || !t.learn.length) E(`${t.id}: no learn link`);
  [t.name, t.trap, ...(t.cues || []), ...(t.recipe || [])].forEach((s, i) => balanced(s || '', `${t.id}[${i}]`));
  for (const id of t.ids) {
    if (!QBY[id]) { E(`${t.id}: unknown question id ${id}`); continue; }
    if (QBY[id].src === 'site') E(`${t.id}: ${id} is a site practice question (types hold exam questions only)`);
    if (owner[id]) E(`${id} is in two types: ${owner[id]} and ${t.id}`);
    owner[id] = t.id;
  }
}
const unassigned = QBANK.questions.filter(q => q.src !== 'site' && !owner[q.id]).map(q => q.id);
if (unassigned.length) E(`exam questions without a type: ${unassigned.join(' ')}`);

const planned = QPLAN.flatMap(s => s.types);
for (const id of planned) if (!seenType.has(id)) E(`plan lists unknown type ${id}`);
for (const id of seenType) { const n = planned.filter(x => x === id).length; if (n !== 1) E(`type ${id} appears ${n} times in the plan`); }

const nExam = QBANK.questions.filter(q => q.src !== 'site').length;
console.log(`checked ${QTYPES.length} types in ${QFAMILIES.length} families, ${Object.keys(owner).length}/${nExam} exam questions assigned`);
if (errors.length) { errors.forEach(e => console.log('  ✗ ' + e)); console.log(`FAILED: ${errors.length} error(s)`); process.exit(1); }
console.log('OK');
