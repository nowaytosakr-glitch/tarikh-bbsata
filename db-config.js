/* إعدادات قاعدة البيانات (Supabase) — متوقفة دلوقتي.
 *
 * المنصة شغالة من غيرها عادي: لو enabled: false أو url/anonKey فاضيين،
 * كل حاجة بترجع لطريقة الشغل القديمة (السيرفر الحالي + التخزين على الجهاز).
 *
 * لما نفتح مشروع Supabase:
 *   1) حط url بتاع المشروع (https://xxxx.supabase.co)
 *   2) حط anon key (المفتاح العام، مش service_role)
 *   3) خلي enabled: true
 *   4) شغّل db/schema.sql في SQL Editor
 * بعد كده المنصة بتحفظ المحاولات في Supabase، ولو حصل أي خطأ بترجع للسيرفر القديم.
 *
 * تحذير: مفتاح service_role مينفعش يتحط هنا أبدًا — الملف ده بيوصل للمتصفح.
 */
window.DB_CONFIG = {
  enabled: false,
  url: '',
  anonKey: '',
  timeoutMs: 8000
};
