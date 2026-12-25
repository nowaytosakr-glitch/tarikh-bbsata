#!/bin/bash
# فحص ما قبل النشر — يمنع النشر لو أي شرط اختل.
# الاستخدام: bash /workspace/app/prepublish_check.sh 166
set -u
V="${1:-}"
fail() { echo "FAIL: $*"; exit 1; }
[ -n "$V" ] || fail "لازم رقم إصدار: prepublish_check.sh 166"

# 1) كل بارامترات ?v= في index.html لازم تكون نفس رقم الإصدار
params=$(grep -o '?v=[0-9]*' index.html | sed 's/?v=//' | sort -u)
[ "$(echo "$params" | wc -l)" = "1" ] || fail "index.html فيه أرقام نسخ متفرقة: $(echo $params)"
[ "$params" = "$V" ] || fail "index.html على v=$params والمتوقع v=$V"
n=$(grep -o '?v=' index.html | wc -l)
[ "$n" -ge 10 ] || fail "عدد بارامترات النسخة قليل بشكل مريب: $n"

# 2) sw.js على نفس رقم الإصدار
grep -q "ta3lom-v$V" sw.js || fail "sw.js مش على ta3lom-v$V"

# 3) data.js مش فاضي وأوله سليم
sz=$(wc -c < data.js)
[ "$sz" -gt 1000000 ] || fail "data.js حجمه مش منطقي: $sz"
head -c 18 data.js | grep -q 'window.APP_DATA = ' || fail "أول سطر data.js مش window.APP_DATA"

# 4) explanations.js مش فاضي
esz=$(wc -c < explanations.js)
[ "$esz" -gt 1000000 ] || fail "explanations.js حجمه مش منطقي: $esz"

# 5) كل بلوب في الكوميت الحالي مطابق للملف على القرص (يمنع بلوبات الأصفار)
for f in data.js explanations.js index.html sw.js style.css app.js summaries/index.js lessons/index.js videos/index.js; do
  [ -f "$f" ] || continue
  a=$(git hash-object "$f")
  b=$(git rev-parse "HEAD:$f" 2>/dev/null || echo "none")
  [ "$a" = "$b" ] || fail "بلوب $f في الكوميت مختلف عن الملف (ممكن يكون أصفار) — أعد كتابته"
done

# 6) ملفات المانيفست مش فاضية ولا أصفار
for f in summaries/index.js lessons/index.js videos/index.js; do
  [ -f "$f" ] || continue
  nz=$(tr -d '\0' < "$f" | wc -c)
  [ "$nz" -gt 100 ] || fail "$f فاضي أو أصفار ($nz بايت بعد شيل الأصفار)"
  grep -q "window\." "$f" || fail "$f مش فيه تعريف window.*"
done

echo "OK: v=$V | params=$n | data.js=$sz | explanations.js=$esz"
