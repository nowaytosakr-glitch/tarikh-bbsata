const examTitle = 'بنك الأسئلة — ثورة ٢٣ يوليو ١٩٥٢ (دفعة ١٥)';
const idx = DATA.g2.exams.length;

const mcq = items.map(it => ({
  n: it.n,
  text: it.text,
  options: it.options,
  source: [SRC_Q],
  correct: it.correct,
  page: it.page,
  quote: it.quote
}));

// حماية من التكرار: مفيش نص سؤال موجود قبل كده
const seen = new Set();
DATA.g2.exams.forEach(e => e.mcq.forEach(q => seen.add(q.text.replace(/\s+/g, ' ').trim())));
const dupText = mcq.filter(q => seen.has(q.text.replace(/\s+/g, ' ').trim()));
if (dupText.length) { console.error('DUP TEXT', dupText.map(q => q.n)); process.exit(1); }
const seenN = new Set();
DATA.g2.exams.forEach(e => e.mcq.forEach(q => seenN.add(q.n)));
const dupN = mcq.filter(q => seenN.has(q.n));
if (dupN.length) { console.error('DUP N', dupN.map(q => q.n)); process.exit(1); }

DATA.g2.exams.push({ title: examTitle, mcq, essay: [] });

items.forEach(it => {
  EXP['g2|exam|' + idx + '|' + it.n] = {
    quote: it.quote,
    src: SRC_B + '، ص.' + it.page,
    bridge: it.bridge,
    wrong: it.wrong
  };
});

fs.writeFileSync('./data.js', 'window.APP_DATA = ' + JSON.stringify(DATA, null, 1) + ';\n');
fs.writeFileSync('./explanations.js', 'window.EXPLANATIONS = ' + JSON.stringify(EXP, null, 1) + ';\n');
console.log('exam index', idx, 'questions', mcq.length, 'exp keys', Object.keys(EXP).length);
