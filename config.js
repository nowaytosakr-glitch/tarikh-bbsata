/* إعدادات التطبيق — تعلم التاريخ الوطني ببساطة
 *
 * بوابة كود الطالب: متوقفة دلوقتي (enabled: false).
 * لما تختار كود، بنحسب SHA-256 لكلمة الكود + الملح ونحط الناتج في hash،
 * وبعدين enabled: true. الكود نفسه مش بيتخزن في الملف.
 *
 * حساب الهاش (من أي طرف):
 *   echo -n "الكودtarikh-bbsata-2026" | sha256sum
 */
window.APP_CONFIG = {
  version: '1.5',
  gate: {
    enabled: false,
    salt: 'tarikh-bbsata-2026',
    hash: ''
  },
  /* شاشة المدرس — متقفلة لحد ما قاعدة البيانات (D1) تتحدد ونتفق على شكلها */
  admin: {
    enabled: false
  }
};
