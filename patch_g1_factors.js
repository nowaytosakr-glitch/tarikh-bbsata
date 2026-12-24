const fs = require('fs'), path = require('path');
const DIR = __dirname;
function loadWindowFile(file, varName) {
  const src = fs.readFileSync(path.join(DIR, file), 'utf8');
  const win = {};
  const fn = new Function('window', src + '\nreturn window.' + varName.replace('window.', '') + ';');
  return fn(win);
}
const E = loadWindowFile('explanations.js', 'window.EXPLANATIONS');
const P13 = 'كتاب التاريخ — الصف الأول الثانوي «مصر الحضارة: حضارة مصر والعالم القديم»، الترم الأول 2026-2027، الدرس الثالث: عوامل قيام الحضارات، ص 13';

E['g1|lesson|0|5'] = {
  quote: '١. وجود الأنهار مثل: (نهر النيل في مصر، دجلة والفرات في بلاد العراق القديم) التي تساعد على الزراعة والاستقرار.',
  src: P13,
  bridge: 'ص١٣: الكتاب بيحط وجود الأنهار أول عامل من عوامل قيام حضارات العالم القديم، وبيذكر النيل لمصر ودجلة والفرات للعراق في نفس العامل، ووظيفته زراعية اقتصادية (زراعة واستقرار) — وده معنى «النشاط الاقتصادى» المشترك بين الحضارتين.',
  wrong: {
    1: 'القدرة العسكرية مش من عوامل قيام الحضارات الخمسة اللى عدّها الكتاب (ص١٣)؛ العامل الخامس اسمه «كفاح الإنسان وتكيُّفه مع بيئته».',
    2: 'السيطرة الاستعمارية مش واردة خالص فى عوامل قيام الحضارات (ص١٣).',
    3: 'التفوق العلمى نتيجة للحضارة، والكتاب (ص١٣) مبيذكرهش كعامل من عوامل قيامها.'
  }
};
fs.writeFileSync(path.join(DIR, 'explanations.js'), 'window.EXPLANATIONS = ' + JSON.stringify(E, null, 1) + ';\n');
console.log('ok', Object.keys(E).length);
