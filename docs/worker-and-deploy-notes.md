# ملاحظات النشر والـ worker

## قاعدة أساسية: تعديل الـ worker بيتحط في القالب

`server/worker.js` **ملف متولّد** من `server/build.js` (بيقرا `server/worker.template.js`
ويحط مفتاح الإجابات). أي تعديل في مسارات الـ worker لازم يتحط في
`server/worker.template.js`، وبعده:

```
node server/build.js
bash /workspace/deploy_worker.sh
```

لو عدّلت `server/worker.js` على طول، أول `build` (وأول `safe_publish.sh`) بيمسح التعديل
ويرجع الملف من القالب، والنشر بعدها بيرفع worker ناقص مسارات من غير أي رسالة خطأ.
حصل ده ١ يناير ٢٠٢٧ مع `/g1/join`: الصفحة كانت بتنده المسار والـ worker بيرجّع
`{"ok":false,"error":"notfound"}`.

بعد أي نشر للـ worker، اتأكد من المسارات الحساسة بمكالمة حقيقية:
`/health`، `/g1/join`، `/verify`، `/pay/create`.

## جداول التشغيل (Cron)

نشر السكربت عبر `deploy_worker.sh` مش بيسجّل `triggers`. التسجيل بيتم بمكالمة منفصلة:

```
PUT /accounts/<acc>/workers/scripts/tarikh-auth/schedules
[{"cron":"0 3 * * *"}]
```

وبعدها `GET` على نفس المسار للتأكيد. الجدول الحالي: نسخة يومية من D1 في KV
بمفاتيح `bk:<date>` + `bk:latest` (آخر ٧ أيام)، الساعة ٣ الفجر بتوقيت القاهرة.

## المعاينة

`wrangler pages deploy /tmp/site --project-name=tarikh-bbsata --branch=preview`
→ `https://preview.tarikh-bbsata.pages.dev`. الرفع المباشر بمكالمة API المحتاج
manifest مايشتغلش؛ استخدم wrangler (مثبّت في `/workspace/tools-npm/node_modules/.bin/wrangler`).

## صفحة الدفع (مرحلة ٣)

- مسارات الـ worker: `/pay/create`، `/pay/status` (عامة، محدودة المعدل ٦/١٠ دقايق لكل IP)،
  و`/admin/pay/list`، `/admin/pay/approve`، `/admin/pay/reject`، `/admin/pay/delete`.
- مفاتيح KV: `y:<id>` للتحويل، و`yt:<tracking>` للفهرس.
- الموافقة بتفعّل الباقة على رقم الموبايل: لو الطالب مسجل قبل كده (من `/g1/join`) الباقة
  بتتفتح على نفس الحساب من غير كود جديد؛ لو مش مسجل بيتعمل حساب وكود جديد.
- الأسعار: وحدة ٥٠ جنيه، المقرر كامل ١٥٠ جنيه (زي ما هي في صفحة الاشتراك).
- الأرقام: إنستا باي 01200964098، فودافون كاش 01043601347 (موجودة في `app.js` في
  `PAY_INSTAPAY` و`PAY_VODAFONE`).
