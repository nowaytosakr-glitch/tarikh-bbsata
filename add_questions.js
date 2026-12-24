#!/usr/bin/env node
/**
 * إدخال أسئلة جديدة لدروس المنصة، سؤال بسؤال، وكل سؤال معاه رقم العنصر (sec).
 *
 * الاستخدام:
 *   node add_questions.js file.json            # فحص بس، مفيش كتابة
 *   node add_questions.js file.json --apply    # يكتب فعلاً
 *   node add_questions.js --report             # توزيع الأسئلة الحالي على العناصر
 *
 * صيغة الملف:
 * {
 *   "unit": 1,            // رقم الوحدة (1 أو 2 أو 3)
 *   "lesson": 2,          // رقم الدرس جوه الوحدة (1..4)
 *   "questions": [
 *     { "type": "mcq", "sec": 2, "text": "...",
 *       "options": ["أ","ب","ج","د"], "correct": 1,
 *       "page": "12", "quote": "نص الكتاب", "src": "كتاب الوزارة ص 12",
 *       "bridge": "ليه الإجابة دي صح", "wrong": {"0":"ليه أ مش صح"} },
 *     { "type": "essay", "sec": 3, "text": "...",
 *       "answer": "الإجابة النموذجية", "pages": [12,13] }
 *   ]
 * }
 *
 * ملاحظة: sec بيبدأ من 1 زي ما بيظهر للطالب في صفحة الدرس.
 */
const fs = require('fs');
const path = require('path');
const DIR = __dirname;

function loadWindowFile(file, varName) {
  const src = fs.readFileSync(path.join(DIR, file), 'utf8');
  const i = src.indexOf('{');
  const json = src.slice(i).replace(/;\s*$/, '');
  return JSON.parse(json);
}
function writeWindowFile(file, varName, obj) {
  fs.writeFileSync(path.join(DIR, file), varName + ' = ' + JSON.stringify(obj) + ';\n', 'utf8');
}

const DATA = loadWindowFile('data.js', 'window.APP_DATA');

function lessonAt(unit, lesson) {
  const u = DATA.g2.units[unit - 1];
  if (!u) throw new Error('مفيش وحدة رقم ' + unit);
  const l = (u.lessons || [])[lesson - 1];
  if (!l) throw new Error('مفيش درس رقم ' + lesson + ' في الوحدة ' + unit);
  return { u, l };
}
function lessonIndex(unit, lesson) {
  let idx = 0;
  for (let i = 0; i < unit - 1; i++) idx += (DATA.g2.units[i].lessons || []).length;
  return idx + lesson - 1;
}
const norm = (s) => String(s || '').replace(/[\u064b-\u0652\u200e\u200f\u202a-\u202e]/g, '')
  .replace(/[أإآ]/g, 'ا').replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/\s+/g, ' ').trim();

function distribution(l) {
  const secs = l.sections || [];
  const rows = secs.map((s, si) => ({
    sec: si + 1,
    t: s.t,
    mcq: (l.mcq || []).filter(q => q.sec === si).length,
    essay: (l.essay || []).filter(q => q.sec === si).length
  }));
  const freeMcq = (l.mcq || []).filter(q => q.sec == null).length;
  const freeEssay = (l.essay || []).filter(q => q.sec == null).length;
  return { rows, freeMcq, freeEssay };
}

if (process.argv.includes('--report')) {
  DATA.g2.units.forEach((u, ui) => {
    (u.lessons || []).forEach((l, li) => {
      if (!l.sections) return;
      const d = distribution(l);
      console.log('== U' + (ui + 1) + 'L' + (li + 1) + ' ' + l.title);
      d.rows.forEach(r => console.log('   ' + r.sec + ') ' + r.t + ' — اختيار ' + r.mcq + ' / مقالي ' + r.essay));
      console.log('   من غير عنصر: اختيار ' + d.freeMcq + ' / مقالي ' + d.freeEssay);
      console.log('   الإجمالي: ' + (l.mcq || []).length + ' اختيار / ' + (l.essay || []).length + ' مقالي');
    });
  });
  process.exit(0);
}

const file = process.argv[2];
if (!file || file.startsWith('--')) {
  console.error('الاستخدام: node add_questions.js file.json [--apply]');
  process.exit(2);
}
const apply = process.argv.includes('--apply');
const input = JSON.parse(fs.readFileSync(file, 'utf8'));
const { l } = lessonAt(input.unit, input.lesson);
const secs = l.sections || [];
if (!secs.length) { console.error('الدرس مالوش عناصر — كمّل sections الأول.'); process.exit(3); }

const errors = [], accepted = [], rejected = [];
const existing = new Set([...(l.mcq || []), ...(l.essay || [])].map(q => norm(q.text)));

(input.questions || []).forEach((q, i) => {
  const tag = 'سؤال #' + (i + 1);
  const secNum = Number(q.sec);
  if (!Number.isInteger(secNum) || secNum < 1 || secNum > secs.length) {
    errors.push(tag + ': رقم العنصر لازم يكون من 1 لـ ' + secs.length + ' (اتلقى: ' + q.sec + ')');
    return;
  }
  if (!q.text || norm(q.text).length < 10) { errors.push(tag + ': نص السؤال قصير أو فاضي'); return; }
  if (existing.has(norm(q.text))) { rejected.push(tag + ': مكرر — نفس السؤال موجود في الدرس'); return; }
  if (q.type === 'essay') {
    if (!q.answer || norm(q.answer).length < 20) { errors.push(tag + ': سؤال مقالي من غير إجابة نموذجية'); return; }
  } else {
    if (!Array.isArray(q.options) || q.options.length !== 4) { errors.push(tag + ': لازم 4 اختيارات بالظبط'); return; }
    if (!Number.isInteger(q.correct) || q.correct < 0 || q.correct > 3) { errors.push(tag + ': correct لازم 0..3'); return; }
    if (!q.page) errors.push(tag + ': مفيش رقم صفحة من كتاب الوزارة');
    if (!q.quote || norm(q.quote).length < 15) errors.push(tag + ': مفيش نص من الكتاب (quote) يسند الإجابة');
  }
  accepted.push(q);
});

const addMcq = accepted.filter(q => q.type !== 'essay');
const addEssay = accepted.filter(q => q.type === 'essay');
const afterMcq = (l.mcq || []).length + addMcq.length;
const afterEssay = (l.essay || []).length + addEssay.length;

console.log('الدرس: U' + input.unit + 'L' + input.lesson + ' — ' + l.title);
console.log('هيتضاف: ' + addMcq.length + ' اختيار + ' + addEssay.length + ' مقالي');
console.log('العدد بعد الإضافة: ' + afterMcq + ' اختيار / ' + afterEssay + ' مقالي (الهدف 15/15)');
if (rejected.length) { console.log('\nاترفض (مش هيتضاف):'); rejected.forEach(r => console.log(' - ' + r)); }
if (errors.length) { console.log('\nأخطاء لازم تتصلح:'); errors.forEach(e => console.log(' ! ' + e)); }

if (!apply) { console.log('\nفحص بس — مفيش كتابة. ضيف --apply للتنفيذ.'); process.exit(errors.length ? 1 : 0); }
if (errors.length) { console.log('\nفيه أخطاء — مش هيكتب حاجة.'); process.exit(1); }
if (!accepted.length) { console.log('\nمفيش أسئلة جديدة تتضاف.'); process.exit(0); }

const EXPLAIN = loadWindowFile('explanations.js', 'window.EXPLANATIONS');
const ESSAYS = loadWindowFile('essays.js', 'window.ESSAY_ANSWERS');
const gi = lessonIndex(input.unit, input.lesson);

let nextMcqN = (l.mcq || []).reduce((m, q) => Math.max(m, Number(q.n) || 0), 0) + 1;
addMcq.forEach(q => {
  const n = nextMcqN++;
  const rec = { n: n, text: q.text.trim(), options: q.options.map(o => String(o).trim()), correct: q.correct, sec: Number(q.sec) - 1 };
  if (q.page) rec.page = String(q.page);
  if (q.quote) rec.quote = q.quote;
  if (q.src) rec.src = q.src;
  l.mcq.push(rec);
  if (q.bridge || q.quote) {
    const e = { quote: q.quote || '', src: q.src || ('كتاب الوزارة ص ' + (q.page || '')), bridge: q.bridge || '' };
    if (q.wrong) e.wrong = q.wrong;
    EXPLAIN['g2|lesson|' + gi + '|' + n] = e;
  }
});

let nextEssayN = (l.essay || []).reduce((m, q) => Math.max(m, Number(q.n) || 0), 0) + 1;
addEssay.forEach(q => {
  const n = nextEssayN++;
  l.essay.push({ n: n, text: q.text.trim(), sec: Number(q.sec) - 1 });
  const key = 'g2:' + gi;
  ESSAYS[key] = ESSAYS[key] || {};
  const slot = String((l.essay || []).length - 1);
  ESSAYS[key][slot] = { p: q.pages || [], a: q.answer.trim() };
});

writeWindowFile('data.js', 'window.APP_DATA', DATA);
writeWindowFile('explanations.js', 'window.EXPLANATIONS', EXPLAIN);
writeWindowFile('essays.js', 'window.ESSAY_ANSWERS', ESSAYS);
console.log('\nاتكتب في data.js + explanations.js + essays.js. شغّل node server/build.js بعدها.');
