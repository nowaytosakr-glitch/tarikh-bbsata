/* ملخصات الوحدات — كل وحدة ليها مدخل هنا وصفحاتها في مجلدها.
   كل صفحة: { src: نسخة العرض السريعة (jpg)، full: النسخة الكاملة للتكبير }.
   لإضافة وحدة: حط الصور في summaries/<grade>/u<رقم>/ وحط مدخلها هنا.
   لو الوحدة لسه مش جاهزة: سيب pages فاضية وحدد soon:true وهتظهر «جاي قريبًا». */
window.SUMMARIES = {
  g2: [
    { unit: 1, title: 'الوحدة الأولى', subtitle: 'مصر بين الماضي والحاضر',
      video: { src: 'videos/g2/u1/summary.mp4', poster: 'videos/g2/u1/poster.jpg', title: 'تلخيص الوحدة الأولى — فيديو (٣١ ثانية)' },
      pages: [
      { src: 'summaries/g2/u1/p1.jpg', full: 'summaries/g2/u1/p1.png' },
      { src: 'summaries/g2/u1/p2.jpg', full: 'summaries/g2/u1/p2.png' }
    ] }
  ],
  g1: []
};
