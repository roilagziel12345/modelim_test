#!/usr/bin/env node
/* Build the question bank used by the site.

   node tools/build_bank.js

   in : data/bank.src.js        curated questions (mc: option 0 is correct)
        data/rubrics.js         grading rubrics for open questions   (optional)
        data/answer-audit.js    answer check vs. official solutions  (optional)
   out: questions.js            window.QBANK = {...}  (loaded by index.html)
        questions.json          same data
        tools/build-report.md   counts per topic / exam, warnings

   Fails (exit 1) on any validation error, so a broken bank never ships. */
'use strict';
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const rel = p => path.join(ROOT, p);
const optional = p => (fs.existsSync(rel(p)) ? require(rel(p)) : null);

const { TOPIC_LIST, EXAMS, Q, REP } = require(rel('data/bank.src.js'));
const RUBRICS = optional('data/rubrics.js') || {};
const AUDIT = optional('data/answer-audit.js') || {};

const errors = [];
const warnings = [];
const err = (id, m) => errors.push(`${id}: ${m}`);
const warn = (id, m) => warnings.push(`${id}: ${m}`);

/* deterministic per-question shuffle, so rebuilding does not move answers around */
function hash(s) { let h = 2166136261; for (const c of s) { h ^= c.codePointAt(0); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function permutation(n, id) { const r = rng(hash(id)); const a = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; }

const norm = s => String(s || '').replace(/<[^>]+>/g, '').replace(/[«»\s.,:;״"'׳()]/g, '').toLowerCase();
const dupKey = q => norm(q.q) + '|' + (q.o || []).map(norm).sort().join('|');

const topicIds = new Set(TOPIC_LIST.map(t => t[0]));
const examById = Object.fromEntries(EXAMS.map(e => [e.id, e]));
const seen = new Set();
const firstByKey = {};
const out = [];

for (const q of Q) {
  if (!q.id) { err('?', 'question without id'); continue; }
  if (seen.has(q.id)) err(q.id, 'duplicate id');
  seen.add(q.id);
  if (!examById[q.x]) err(q.id, `unknown exam "${q.x}"`);
  if (!topicIds.has(q.t)) err(q.id, `unknown topic "${q.t}"`);
  if (q.rep && !REP[q.rep]) err(q.id, `unknown repeat group "${q.rep}"`);
  if (!q.q || !String(q.q).trim()) err(q.id, 'empty question text');
  if (q.k !== 'mc' && q.k !== 'open') err(q.id, `bad kind "${q.k}"`);

  const isExam = !(examById[q.x] || {}).practice;
  const rec = {
    id: q.id, exam: q.x, num: isExam ? Number(q.id.slice(q.x.length)) || null : null,
    topic: q.t, kind: q.k, q: q.q,
  };
  if (isExam && rec.num) {
    /* original numbering: bank numbers mc 1..N and open N+1.. ; the printed exam numbers each part from 1 */
    const e = examById[q.x];
    const mcN = Number((String(e.fmt).match(/(\d+) אמריקאיות/) || [])[1]) || 0;
    const openFirst = e.first === 'open';
    const part = (q.k === 'open') === openFirst ? 'א׳' : 'ב׳';
    rec.label = `חלק ${part}, שאלה ${q.k === 'open' ? rec.num - mcN : rec.num}`;
    if (q.k === 'open' && rec.num - mcN < 1) err(q.id, `cannot derive original number (mc count ${mcN})`);
  }

  if (q.k === 'mc') {
    if (!Array.isArray(q.o) || q.o.length < 2) err(q.id, 'mc needs at least 2 options');
    else {
      if (new Set(q.o.map(norm)).size !== q.o.length) err(q.id, 'mc has duplicate options (more than one could be "correct")');
      const perm = permutation(q.o.length, q.id);
      rec.options = perm.map(i => q.o[i]);
      rec.correctIndex = perm.indexOf(0);
    }
    if (!q.e) err(q.id, 'mc without explanation');
    rec.explanation = q.e || '';
  } else {
    if (!q.s) err(q.id, 'open question without solution');
    rec.solution = q.s || '';
    const rb = RUBRICS[q.id];
    if (rb) {
      const sum = rb.criteria.reduce((a, c) => a + c[1], 0);
      if (sum !== rb.points) err(q.id, `rubric criteria sum to ${sum}, expected ${rb.points}`);
      rec.rubric = rb;
    } else warn(q.id, 'open question has no rubric yet');
  }

  const audit = AUDIT[q.id];
  if (!isExam) rec.src = 'site';
  else if (!audit || audit.status === 'match') rec.src = 'official';
  else rec.src = 'derived';
  if (audit && audit.status !== 'match') rec.srcNote = audit.note || '';
  if (q.rep) rec.rep = q.rep;

  if (isExam) {
    const k = dupKey(q);
    if (firstByKey[k]) rec.dupOf = firstByKey[k];
    else firstByKey[k] = q.id;
  }
  out.push(rec);
}

/* exams in their original order (part order as printed in the exam) */
const exams = EXAMS.map(e => {
  const qs = out.filter(q => q.exam === e.id).sort((a, b) => (a.num || 0) - (b.num || 0));
  const mc = qs.filter(q => q.kind === 'mc').map(q => q.id);
  const open = qs.filter(q => q.kind === 'open').map(q => q.id);
  const order = e.practice ? qs.map(q => q.id) : (e.first === 'open' ? open.concat(mc) : mc.concat(open));
  const ex = { ...e, order };
  if (!e.practice) {
    if (open.length > (e.open || []).length) err(e.id, `has ${open.length} open questions but only ${(e.open || []).length} point values`);
    ex.total = mc.length * e.mc + (e.open || []).slice(0, open.length).reduce((a, b) => a + b, 0);
  }
  return ex;
});

if (errors.length) {
  console.error(`BUILD FAILED: ${errors.length} error(s)`);
  errors.forEach(e => console.error('  ✗ ' + e));
  process.exit(1);
}

const bank = {
  topics: TOPIC_LIST,
  exams,
  rep: REP,
  questions: out,
};
const json = JSON.stringify(bank, null, 1);
fs.writeFileSync(rel('questions.json'), json + '\n');
fs.writeFileSync(rel('questions.js'),
  '/* GENERATED by tools/build_bank.js from data/bank.src.js. Do not edit by hand. */\nwindow.QBANK = ' + json + ';\n');

/* report */
const real = out.filter(q => q.src !== 'site');
const count = (arr, f) => arr.reduce((m, x) => ((m[f(x)] = (m[f(x)] || 0) + 1), m), {});
const lines = [];
lines.push('# Question bank build report', '');
lines.push(`Total: **${out.length}** questions (${real.length} from exams, ${out.length - real.length} written for the site).`);
const kinds = count(out, q => q.kind);
lines.push(`Kinds: ${kinds.mc || 0} multiple-choice, ${kinds.open || 0} open.`);
const srcs = count(out, q => q.src);
lines.push(`Answer source: ${srcs.official || 0} official, ${srcs.derived || 0} derived (unofficial), ${srcs.site || 0} site practice.`);
lines.push(`Exact duplicates across exams (shown once in topic practice): ${out.filter(q => q.dupOf).map(q => `${q.id}=${q.dupOf}`).join(', ') || 'none'}.`);
const ci = count(out.filter(q => q.kind === 'mc'), q => q.correctIndex);
lines.push(`Correct-answer position spread (mc): ${Object.keys(ci).sort().map(k => `#${+k + 1}: ${ci[k]}`).join(', ')}.`, '');
lines.push('## Per topic', '', '| topic | exam questions | exams | open | site practice |', '|---|---|---|---|---|');
for (const [id, label] of TOPIC_LIST) {
  const r = real.filter(q => q.topic === id);
  lines.push(`| ${label} (${id}) | ${r.length} | ${new Set(r.map(q => q.exam)).size} | ${r.filter(q => q.kind === 'open').length} | ${out.filter(q => q.topic === id && q.src === 'site').length} |`);
}
lines.push('', '## Per exam', '', '| exam | questions | mc | open | total points (of included) |', '|---|---|---|---|---|');
for (const e of exams.filter(e => !e.practice)) {
  const qs = out.filter(q => q.exam === e.id);
  lines.push(`| ${e.name} (${e.id}) | ${qs.length} | ${qs.filter(q => q.kind === 'mc').length} | ${qs.filter(q => q.kind === 'open').length} | ${e.total} |`);
}
const flagged = out.filter(q => q.src === 'derived');
lines.push('', '## Answers to double-check (not confirmed by the official solution)', '');
lines.push(flagged.length ? flagged.map(q => `- ${q.id}: ${q.srcNote || ''}`).join('\n') : '- none');
lines.push('', '## Warnings', '', warnings.length ? warnings.map(w => '- ' + w).join('\n') : '- none', '');
fs.writeFileSync(rel('tools/build-report.md'), lines.join('\n'));

console.log(`OK: ${out.length} questions, ${exams.length - 1} exams -> questions.js, questions.json, tools/build-report.md`);
if (warnings.length) console.log(`${warnings.length} warning(s), see tools/build-report.md`);
