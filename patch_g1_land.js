const fs = require('fs'), path = require('path');
const DIR = __dirname;
function loadWindowFile(file, varName) {
  const src = fs.readFileSync(path.join(DIR, file), 'utf8');
  const win = {};
  const fn = new Function('window', src + '\nreturn window.' + varName.replace('window.', '') + ';');
  return fn(win);
}
const E = loadWindowFile('explanations.js', 'window.EXPLANATIONS');

const Q = 'وكان الفرعون يهدي الجنود المخلصين وكبار الموظفين أراضي زراعية تكون ملكًا لهم ولورثتهم.';
const SRC = 'كتاب التاريخ — الصف الأول الثانوي «مصر الحضارة: حضارة مصر والعالم القديم»، الترم الأول 2026-2027، الدرس الثاني: الحياة الاقتصادية، ص 27';

const P = {
  'g1|lesson|6|3': {
    quote: Q,
    src: SRC,
    bridge: 'ص٢٧: الأرض كانت ملكًا للملك، والفرعون كان «يهدي الجنود المخلصين وكبار الموظفين أراضي زراعية تكون ملكًا لهم ولورثتهم» — فالفئة اللي كانت محتمل تحصل على ملكية خاصة هي قادة الجيش.',
    wrong: {
      0: 'الفلاحون كانوا «مطالبين بتسليم الجزء الأكبر من محصولهم الزراعي للدولة كضرائب»، يعني مش ملاك (ص٢٧).',
      1: 'الصناع مرتبطين بالحرف والصناعات، ومش بمنح الأرض في النص (ص٣٠).',
      3: 'التجار اشتغلوا بالتبادل التجاري، ومش بمنح الملكية الزراعية في النص (ص٣٢).'
    }
  },
  'g1|exam|12|6': {
    quote: Q,
    src: SRC,
    bridge: 'ص٢٧: الملكية الخاصة كانت بمنح الفرعون «للجنود المخلصين وكبار الموظفين» — وأبرز الفئات العسكرية اللي كانت بتحصل على الأرض هي قادة الجيش.',
    wrong: {
      0: 'الفلاحون كانوا بيسلموا الجزء الأكبر من المحصول كضرائب، يعني مش ملاك (ص٢٧).',
      1: 'الصناع فئتهم مرتبطة بالحرف، ومش بمنح الأرض (ص٣٠).',
      3: 'التجار مرتبطين بالتجارة والتبادل، ومش بالملكية الزراعية في النص (ص٣٢).'
    }
  }
};

let n = 0;
Object.keys(P).forEach(k => {
  const e = E[k];
  if (!e) { console.log('مش موجود: ' + k); return; }
  e.quote = P[k].quote; e.src = P[k].src; e.bridge = P[k].bridge; e.wrong = P[k].wrong;
  n++;
});
fs.writeFileSync(path.join(DIR, 'explanations.js'), 'window.EXPLANATIONS = ' + JSON.stringify(E) + ';\n', 'utf8');
console.log('اتصلح: ' + n + ' سؤال');
