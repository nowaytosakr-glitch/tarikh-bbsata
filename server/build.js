/* يبني server/worker.js من القالب + مفتاح إجابات data.js */
const fs = require('fs');
const path = require('path');

global.window = {};
require(path.join(__dirname, '..', 'data.js'));
const D = window.APP_DATA;

function g2Lessons() {
  const out = [];
  (D.g2.units || []).forEach(u => (u.lessons || []).forEach(l => out.push(l)));
  return out;
}
const keys = {};
function add(k, obj) {
  const s = (obj.mcq || []).filter(q => q.correct != null).map(q => String(q.correct)).join('');
  if (s) keys[k] = s;
}
(D.g1.lessons || []).forEach((l, i) => add('g1|lesson|' + i, l));
(D.g1.exams || []).forEach((e, i) => add('g1|exam|' + i, e));
g2Lessons().forEach((l, i) => add('g2|lesson|' + i, l));
(D.g2.exams || []).forEach((e, i) => add('g2|exam|' + i, e));

const tpl = fs.readFileSync(path.join(__dirname, 'worker.template.js'), 'utf8');
/* خريطة الدرس → الوحدة (٠-based) — بتستخدم في تفريق أكواد الوحدة عن المقرر الكامل */
const units = {};
let off = 0;
(D.g2.units || []).forEach((u, ui) => {
  (u.lessons || []).forEach(() => { units['g2|lesson|' + off] = ui; off++; });
});
const out = tpl.replace('__KEYS__', JSON.stringify(keys)).replace('__UNITS__', JSON.stringify(units));
fs.writeFileSync(path.join(__dirname, 'worker.js'), out);
fs.writeFileSync(path.join(__dirname, 'answerkeys.json'), JSON.stringify(keys, null, 1));
console.log('worker.js written:', out.length, 'bytes; quizzes:', Object.keys(keys).length);
