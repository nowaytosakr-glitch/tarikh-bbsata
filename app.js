/* تعلم التاريخ الوطني ببساطة — تطبيق أ/ عمرو أحمد صقر */
(function () {
  'use strict';

  var D = window.APP_DATA || { g1: { lessons: [], exams: [] }, g2: { units: [], exams: [] } };
  var GRADES = {
    g1: { key: 'g1', name: 'الصف الأول الثانوي', short: 'أولى ثانوي' },
    g2: { key: 'g2', name: 'الصف الثاني الثانوي بكالوريا', short: 'تانية ثانوي بكالوريا' }
  };
  var PHONE = '01200964098';
  var WA = 'https://wa.me/201200964098';

  var app = document.getElementById('app');
  var gradeBtn = document.getElementById('gradeToggle');
  var gradeLabel = document.getElementById('gradeToggleLabel');

  var state = { grade: 'g2' }; /* الافتراضي تانية ثانوي — هو الصف اللي محتواه جاهز */
  try {
    var g = load('ta3lom:grade');
    if (g === 'g1' || g === 'g2') state.grade = g;
  } catch (e) {}
  try {
    var qg = new URLSearchParams(location.search).get('g');
    if (qg === 'g1' || qg === 'g2') state.grade = qg;
  } catch (e) {}

  var quiz = null;
  var lastView = "";
  var CFG = window.APP_CONFIG || {};
  var GATE = CFG.gate || { enabled: false, salt: '', hash: '' };
  var FREE = (function () { try { return JSON.parse(localStorage.getItem('ta3lom:free:v1') || 'null'); } catch (e) { return null; } })();
  function freeOn() { return !!(FREE && FREE.until && FREE.until > Date.now()); }
  function freeHas(list, k) { return !!(list && list.indexOf(k) >= 0); }
  /* نوع اشتراك الطالب: 'all' = المقرر كامل (افتراضي لكل كود قديم)، 'unit' = وحدة واحدة */
  var PLAN = (function () { try { return JSON.parse(localStorage.getItem('ta3lom:plan:v1') || 'null'); } catch (e) { return null; } })();
  function planUnit() { return !!(studentToken() && PLAN && PLAN.plan === 'unit'); }
  function planUnitIdx() {
    var m = { u1: 0, u2: 1, u3: 2 };
    var k = (PLAN && PLAN.unit) || 'u1';
    return Object.prototype.hasOwnProperty.call(m, k) ? m[k] : 0;
  }
  function lockedUnit(i) {
    if (planUnit()) return i !== planUnitIdx();
    if (!studentToken() && (FREE_UNITS.g2 || []).indexOf(i) >= 0) return !trialActive();
    return freeOn() && !freeHas(FREE.units, 'u' + (i + 1));
  }
  /* الفتح الحر: 7 أيام من أول دخول للجهاز — البداية بتيجي من السيرفر (موقّعة) */
  var TRIAL = (function () { try { return JSON.parse(localStorage.getItem('ta3lom:trial:v1') || 'null'); } catch (e) { return null; } })();
  function trialActive() { return !!(TRIAL && TRIAL.until && TRIAL.until > Date.now()); }
  function trialLeftMs() { return (TRIAL && TRIAL.until) ? Math.max(0, TRIAL.until - Date.now()) : 0; }
  function trialLeftText() {
    var ms = trialLeftMs();
    if (!ms) return 'خلصت';
    var d = Math.floor(ms / 86400000), h = Math.floor((ms % 86400000) / 3600000), m = Math.floor((ms % 3600000) / 60000);
    if (d > 0) return d + ' يوم و' + h + ' ساعة';
    if (h > 0) return h + ' ساعة و' + m + ' دقيقة';
    return m + ' دقيقة';
  }
  /* مفاتيح الميزات: بتتقرأ من السيرفر، فتتفتح من غير إعادة بناء ولا نشر */
  var FLAGS = (function () { try { return JSON.parse(localStorage.getItem('ta3lom:flags:v1') || 'null'); } catch (e) { return null; } })();
  function flagOn(k) { return !!(FLAGS && FLAGS[k]); }
  function flagsSync() {
    apiFetch('/flags').then(function (r) { return r.json(); }).then(function (d) {
      if (d && d.ok) {
        FLAGS = d;
        try { localStorage.setItem('ta3lom:flags:v1', JSON.stringify(d)); } catch (e) {}
        try { render(); } catch (e) {}
      }
    }).catch(function () {});
  }
  function lockedExam(i) { if (planUnit()) return true; return freeOn() && !freeHas(FREE.exams, i); }
  function unitOfLesson(idx) {
    var off = 0, us = g2Units();
    for (var i = 0; i < us.length; i++) { var n = (us[i].lessons || []).length; if (idx < off + n) return i; off += n; }
    return -1;
  }
  function lockCard() {
    return '<div class="card"><div class="row"><div class="row-num" style="background:#8a7a5a">\uD83D\uDD12</div>' +
      '<div class="row-main"><div class="row-title">مقفول — اطلب الكود</div>' +
      '<div class="row-sub">الجزء ده لسه مقفول. اطلب كودك من أ/ عمرو وتفتح كل الدروس والامتحانات.</div></div></div>' +
      '<button class="btn btn-purple" style="width:100%;margin-top:10px" data-act="ask-code">اطلب الكود</button></div>';
  }
  function freeBadge() {
    var t = '';
    try { t = new Date(FREE.until).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' }); } catch (e) {}
    return '<span class="link">مفتوح مجانًا' + (t ? ' لحد ' + t : '') + '</span>';
  }
  try {
    window.addEventListener('ta3lom:auth', function () {
      FREE = (function () { try { return JSON.parse(localStorage.getItem('ta3lom:free:v1') || 'null'); } catch (e) { return null; } })();
      PLAN = (function () { try { return JSON.parse(localStorage.getItem('ta3lom:plan:v1') || 'null'); } catch (e) { return null; } })();
      try { render(); } catch (e) {}
    });
  } catch (e) {}
  /* ---------------- الأسبوع المجاني + دعوة الاشتراك ---------------- */
  var FW = load('ta3lom:fw');
  var FW_SESSION = (function () { try { return sessionStorage.getItem('ta3lom:fw:s'); } catch (e) { return null; } })();
  var WA_SUB = 'https://wa.me/201200964098?text=' + encodeURIComponent('عايز أشترك في منصة التاريخ الوطني');

  /* ---------------- المجاني: وحدة كاملة ----------------
   * المكان الوحيد اللي بيتحكم في المجاني: FREE_UNITS.
   * دلوقتي: الوحدة الأولى من تانية ثانوي (دروسها + فيديوهاتها + تلخيصها + امتحانات دروسها).
   */
  var FREE_UNITS = { g2: [0] };
  /* الخرايط الذهنية وشرح العناصر — بيتفعّلوا بعد موافقة عمرو */
  var G1_EXTRA = false;
  /* أولى ثانوي مفتوحة مجانًا لحد ٨ يناير ٢٠٢٧ آخر اليوم بتوقيت القاهرة */
  var G1_FREE_UNTIL = Date.parse('2027-01-09T00:00:00+02:00');
  function g1Open() { return Date.now() < G1_FREE_UNTIL; }
  function g1FreeText() { return 'سنة أولى مفتوحة مجانًا لحد ٨ يناير'; }
  /* فيديو صفحة الاشتراك — سيبها فاضية لحد ما عمرو يبعت الفيديو */
  var SUB_VIDEO = '';
  function unitOfLessonIdx(grade, idx) {
    if (grade !== 'g2') return -1;
    var off = 0, us = g2Units();
    for (var i = 0; i < us.length; i++) {
      var n = (us[i].lessons || []).length;
      if (parseInt(idx, 10) < off + n) return i;
      off += n;
    }
    return -1;
  }
  function isFreeLesson(grade, idx) {
    if (grade === 'g1' && g1Open()) return true;
    if (!trialActive()) return false; /* بعد الـ7 أيام أول وحدة بتتقفل */
    return (FREE_UNITS[grade] || []).indexOf(unitOfLessonIdx(grade, idx)) >= 0;
  }
  function isFreeSummary(grade, unitIdx) {
    if (grade === 'g1' && g1Open()) return true;
    if (!trialActive()) return false;
    /* رقم الوحدة في الرابط ١-based: /summary/g2/1 = الوحدة الأولى */
    return grade === 'g2' && (FREE_UNITS.g2 || []).indexOf(parseInt(unitIdx, 10) - 1) >= 0;
  }
  function paywall(what) {
    var slot = SUB_VIDEO
      ? '<div class="sub-video"><video src="' + SUB_VIDEO + '" controls playsinline preload="metadata"></video></div>'
      : '<div class="sub-video" id="subVideoSlot"></div>';
    var expired = (!studentToken() && TRIAL && TRIAL.until && !trialActive())
      ? '<div class="notice">الـ7 أيام المجانية خلصت. اشترك وافتح المنصة كلها، أو ادخل بكودك لو معاك.</div>'
      : '';
    return '<div class="page-head"><p class="eyebrow">للمشتركين</p><h1>اشترك الآن</h1>' +
      '<p class="meta">' + what + ' متاح للمشتركين. اشترك وافتح كل الدروس والامتحانات والتلخيصات.</p></div>' +
      expired +
      slot +
      '<a class="btn btn-purple" style="width:100%" href="#/subscribe">اشترك الآن</a>' +
      '<a class="btn btn-line" style="width:100%;margin-top:8px" href="' + WA_SUB + '" target="_blank" rel="noopener">كلمني على واتساب</a>' +
      '<button class="btn btn-line" style="width:100%;margin-top:8px" data-act="request-code">اطلب كود</button>' +
      '<button class="btn btn-line" style="width:100%;margin-top:8px" data-act="open-gate">عندك كود؟ ادخل</button>' + footer();
  }
  function examLock(what) {
    return '<div class="page-head"><p class="eyebrow">بالاشتراك</p><h1>' + esc(what || 'الامتحان ده') + ' بالاشتراك</h1>' +
      '<p class="meta">وحدة كاملة مجانية: الدروس والفيديوهات والتلخيص وامتحانات الدروس — من غير كود. الامتحانات الشاملة بالاشتراك.</p></div>' +
      '<a class="btn btn-purple" style="width:100%" href="#/subscribe">اشترك الآن</a>' +
      '<button class="btn btn-line" style="width:100%;margin-top:8px" data-act="request-code">اطلب كود</button>' +
      '<button class="btn btn-line" style="width:100%;margin-top:8px" data-act="open-gate">عندك كود؟ ادخل</button>' + footer();
  }

  function fwLoad() {
    apiFetch('/free/config')
      .then(function (r) { return r.json(); })
      .then(function (d) {
        if (!d || !d.ok) return;
        FW = { active: !!d.active, start: d.start || 0, end: d.end || 0, at: Date.now() };
        save('ta3lom:fw', FW);
        if (FW_SESSION === null) {
          FW_SESSION = FW.active ? '1' : '0';
          try { sessionStorage.setItem('ta3lom:fw:s', FW_SESSION); } catch (e) {}
        }
        render();
      })
      .catch(function () {});
  }
  /* الجلسة اللي بدأت والأسبوع مفتوح تكمّل لحد ما الصفحة تتقفل — مفيش قطع فجائي */
  function fwOn() {
    if (FW_SESSION === '1') return true;
    return !!(FW && FW.active && (!FW.end || Date.now() < FW.end));
  }
  function fwUntilText() {
    if (!FW || !FW.end) return '';
    try { return new Date(FW.end).toLocaleDateString('ar-EG', { day: 'numeric', month: 'long' }); } catch (e) { return ''; }
  }

  function invSeen(k) { try { return sessionStorage.getItem('ta3lom:inv:' + k) === '1'; } catch (e) { return true; } }
  function invMark(k) { try { sessionStorage.setItem('ta3lom:inv:' + k, '1'); } catch (e) {} }

  function showInvite(kind) {
    if (!fwOn() || invSeen(kind)) return;
    invMark(kind);
    var old = document.getElementById('inviteWrap');
    if (old) old.parentNode.removeChild(old);
    var w = document.createElement('div');
    w.id = 'inviteWrap';
    w.className = 'invite-wrap';
    w.innerHTML =
      '<div class="invite-card">' +
        '<div class="invite-kicker">تعلم التاريخ الوطني ببساطة</div>' +
        '<h3>اشترك، ما تضيعش وقتك — منصتنا طريقك للتفوق</h3>' +
        '<a class="btn btn-purple" style="width:100%" href="' + WA_SUB + '" target="_blank" rel="noopener">اشترك</a>' +
        '<button class="btn btn-line" type="button" data-act="invite-close" style="width:100%;margin-top:8px;color:#3B1350">بعدين</button>' +
      '</div>';
    /* الكارت بيظهر بعد أول فريم كامل — عشان النص ما يتقريش فاضي لو الشاشة لسه بترسم */
    w.style.opacity = '0';
    document.body.appendChild(w);
    requestAnimationFrame(function () {
      requestAnimationFrame(function () { w.style.opacity = '1'; });
    });
  }

  function routeLock(view, p) {
    /* المجاني = وحدة كاملة (FREE_UNITS). أي حاجة برّاها بتفتح شاشة الاشتراك. */
    if (!studentToken()) {
      /* أولى ثانوي مفتوحة بالكامل لحد ٨ يناير */
      if (g1Open() && (p[1] === 'g1' || (view === 'bank' && state.grade === 'g1'))) return '';
      if (view === 'lesson' && (p[1] === 'g1' || p[1] === 'g2') && !isFreeLesson(p[1], p[2])) return paywall('الدرس ده');
      if (view === 'quiz' || view === 'essayexam') {
        var g = p[1];
        if (g === 'g1' || g === 'g2') {
          var isLessonQuiz = (view === 'quiz' && p[2] === 'lesson') || (view === 'essayexam' && p[2] !== 'exam');
          var li = (view === 'quiz') ? p[3] : p[2];
          if (isLessonQuiz && isFreeLesson(g, li)) return '';
          return examLock(isLessonQuiz ? 'امتحان الدرس ده' : 'الامتحان الشامل ده');
        }
      }
      if (view === 'summary' && !isFreeSummary(p[1], p[2])) return paywall('التلخيص ده');
      if (view === 'bank') return paywall('بنك الأسئلة');
    }
    /* كود الوحدة: يفتح وحدته بس (دروسها وامتحانات دروسها وتلخيصها)، والباقي شاشة الاشتراك */
    if (planUnit()) {
      if (view === 'lesson') {
        if (p[1] !== 'g2' || unitOfLessonIdx('g2', p[2]) !== planUnitIdx()) return paywall('الدرس ده');
      } else if (view === 'quiz' || view === 'essayexam') {
        var plq = (view === 'quiz' && p[2] === 'lesson') || (view === 'essayexam' && p[2] !== 'exam');
        var pli = (view === 'quiz') ? p[3] : p[2];
        if (!plq) return examLock('الامتحان الشامل ده');
        if (p[1] !== 'g2' || unitOfLessonIdx('g2', pli) !== planUnitIdx()) return examLock('امتحان الدرس ده');
      } else if (view === 'summary') {
        if (p[1] !== 'g2' || (parseInt(p[2], 10) - 1) !== planUnitIdx()) return paywall('التلخيص ده');
      } else if (view === 'bank') {
        return paywall('بنك الأسئلة');
      }
    }
    if (!freeOn()) return '';
    function page() {
      return '<div class="page-head"><p class="eyebrow">مقفول</p><h1>الجزء ده لسه مقفول</h1>' +
        '<p class="meta">اطلب كودك من أ/ عمرو وافتح كل الدروس والامتحانات.</p></div>' + lockCard() + footer();
    }
    if (view === 'lesson' || view === 'quiz' || view === 'essayexam') {
      if (p[1] === 'g1') return page();
      if (p[2] === 'exam') { if (lockedExam(Number(p[3]))) return page(); }
      else if (p[2] === 'lesson') { var ui = unitOfLesson(Number(p[3])); if (ui < 0 || lockedUnit(ui)) return page(); }
      else { var ui2 = unitOfLesson(Number(p[2])); if (ui2 < 0 || lockedUnit(ui2)) return page(); }
    }
    return '';
  }

  /* ---------- التواصل مع الخادم (نفس worker الأكواد) ---------- */
  var API = 'https://tarikh-auth.nowaytosakr.workers.dev';
  var API2 = 'https://tarikh-auth.pages.dev';
  function apiFetch(path, opts) { return fetch(API + path, opts).catch(function () { return fetch(API2 + path, opts); }); }
  function apiPost(path, body) {
    return apiFetch(path, { method: 'POST', headers: { 'Content-Type': 'text/plain' }, body: JSON.stringify(body || {}) })
      .then(function (r) { return r.json(); });
  }
  function studentToken() {
    try { var s = JSON.parse(localStorage.getItem('ta3lom:student:v1') || 'null'); return s && s.token ? s.token : null; } catch (e) { return null; }
  }
  var essayCtx = null;
  function essayExamKey() { return essayCtx ? (essayCtx.grade + ':' + essayCtx.type + ':' + essayCtx.idx) : ''; }
  var gateMsg = '';

  function gateOn() { return !!(GATE && GATE.enabled && GATE.hash); }
  function isUnlocked() {
    try { return localStorage.getItem('ta3lom:unlocked') === GATE.hash; } catch (e) { return false; }
  }
  function sha256hex(text) {
    if (!window.crypto || !window.crypto.subtle) return Promise.reject(new Error('no crypto'));
    var data = new TextEncoder().encode(text);
    return window.crypto.subtle.digest('SHA-256', data).then(function (buf) {
      return Array.prototype.map.call(new Uint8Array(buf), function (b) {
        return ('0' + b.toString(16)).slice(-2);
      }).join('');
    });
  }

  /* ---------------- helpers ---------------- */
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function ar(n) { return String(n); }
  /* صيغة عدد الدروس بالعربي: 1 درس / 2 درسان / 3-10 دروس / 11+ درس */
  function lessonsLabel(n) {
    n = parseInt(n, 10) || 0;
    if (n === 1) return ar(n) + ' درس';
    if (n === 2) return 'درسان';
    if (n >= 3 && n <= 10) return ar(n) + ' دروس';
    return ar(n) + ' درس';
  }
  function save(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  function load(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } }

  var LETTERS = ['أ', 'ب', 'ج', 'د'];

  function g1Lessons() { return D.g1.lessons || []; }
  function g1Exams() { return D.g1.exams || []; }
  function g2Units() { return D.g2.units || []; }
  function g2Exams() { return D.g2.exams || []; }
  function g2Lessons() {
    var out = [];
    g2Units().forEach(function (u) {
      (u.lessons || []).forEach(function (l) { out.push(l); });
    });
    return out;
  }
  /* بنوك أسئلة الوحدات مش دروس — بتتعرض في قسم منفصل ومش بتتحسب مع الدروس */
  function isBankLesson(l) { return /^\s*بنك\s+أسئلة/.test(String((l && (l.title || l.label)) || '')); }
  function unitBanks(ui) {
    var u = g2Units()[ui] || {};
    return (u.lessons || []).filter(isBankLesson);
  }
  function countMcq(list) {
    return list.reduce(function (s, x) { return s + (x.mcq ? x.mcq.length : 0); }, 0);
  }
  function cleanLessonTitle(t) { return String(t || '').replace(/^درس\s+/, '').trim(); }

  /* الدروس اللي ليها صفحات شرح فعلية — أي درس مفيهوش شرح مش بيتعرض للطالب */
  function readyLessons(grade) {
    var all = (window.LESSON_PAGES || {})[grade] || {};
    var out = [];
    for (var k in all) {
      if (all[k] && all[k].pages && all[k].pages.length) out.push(parseInt(k, 10));
    }
    /* درس ليه ملخص سريع = جاهز للطالب حتى لو مفيش صفحات شرح مصوّرة */
    var sm = window.G1_SUMMARY || {};
    if (grade === 'g1') {
      for (var k2 in sm) {
        var n2 = parseInt(k2, 10);
        if (!isNaN(n2) && out.indexOf(n2) < 0) out.push(n2);
      }
    }
    return out.sort(function (a, b) { return a - b; });
  }
  function visibleLessons(grade) {
    var list = grade === 'g1' ? g1Lessons() : g2Lessons();
    var ready = readyLessons(grade);
    if (!ready.length) return [];
    return list.filter(function (l, i) { return ready.indexOf(i) >= 0; });
  }
  function stats(gradeKey) {
    if (gradeKey === 'g1') {
      var ls = visibleLessons('g1'), es = g1Exams();
      return { mcq: countMcq(ls) + countMcq(es), lessons: ls.length, exams: es.length };
    }
    var g2l = visibleLessons('g2').filter(function (l) { return !isBankLesson(l); }), g2e = g2Exams();
    return { mcq: countMcq(g2l) + countMcq(g2e), lessons: g2l.length, exams: g2e.length };
  }

  function setActiveTab(tab) {
    Array.prototype.forEach.call(document.querySelectorAll('.tabbar a'), function (a) {
      a.classList.toggle('active', a.dataset.tab === tab);
    });
  }

  /* ---------------- views ---------------- */
  /* ---------- العمود الفقري: كل درس = مذكرة + أسئلة + امتحان + فيديو ---------- */
  var WA_LESSON = 'https://wa.me/201200964098?text=%D8%A3%D8%B3%D8%AA%D8%A7%D8%B0+%D8%B9%D9%85%D8%B1%D9%88%D8%8C+%D8%B9%D8%A7%D9%8A%D8%B2+%D8%A3%D8%A8%D8%B9%D8%AA%D9%84%D9%83+%D9%85%D9%84%D9%81%D8%A7%D8%AA+%D8%AF%D8%B1%D8%B3+%28%D9%85%D8%B0%D9%83%D8%B1%D8%A9+%D8%A3%D9%88+%D8%B4%D8%B1%D8%AD+%D8%A3%D9%88+%D9%81%D9%8A%D8%AF%D9%8A%D9%88%29+%D8%B9%D8%B4%D8%A7%D9%86+%D8%AA%D8%AA%D8%AD%D8%B7+%D9%81%D9%8A+%D8%A7%D9%84%D8%AA%D8%B7%D8%A8%D9%8A%D9%82.';

  function lessonParts(grade, idx) {
    var l = grade === 'g1' ? g1Lessons()[idx] : g2Lessons()[idx];
    if (!l) return null;
    var mcq = (l.mcq || []).length, essay = (l.essay || []).length;
    return {
      mcq: mcq, essay: essay,
      hasQ: (mcq + essay) > 0,
      exam: (l.mcq || []).some(function (q) { return q.correct != null; }),
      memo: !!((((window.LESSON_PAGES || {})[grade] || {})[String(idx)] || {}).pages || []).length,
      video: !!(((window.LESSON_VIDEOS || {})[grade] || {})[String(idx)])
    };
  }

  function partChips(p) {
    return '<div class="pchips">' +
      (p.memo ? '<span class="pchip ok">مذكرة ✓</span>' : '') +
      '<span class="pchip ' + (p.hasQ ? 'ok' : 'wait') + '">أسئلة ' + (p.hasQ ? '✓' : '⏳') + '</span>' +
      '<span class="pchip ' + (p.exam ? 'ok' : 'wait') + '">امتحان ' + (p.exam ? '✓' : '⏳') + '</span>' +
      (p.video ? '<span class="pchip ok">فيديو ✓</span>' : '') +
      '</div>';
  }

  function lessonCardHtml(grade, idx, no) {
    var l = grade === 'g1' ? g1Lessons()[idx] : g2Lessons()[idx];
    if (!l) return '';
    var p = lessonParts(grade, idx);
    var title = grade === 'g1' ? cleanLessonTitle(l.title) : (l.title || l.label);
    var sub = (grade === 'g2' && l.label ? esc(l.label) + ' · ' : '') + p.mcq + ' اختيار · ' + p.essay + ' مقالي';
    return '<a class="lcard" href="#/lesson/' + grade + '/' + idx + '">' +
      '<div class="lcard-top">' +
        '<div class="row-num">' + (no || (idx + 1)) + '</div>' +
        '<div class="row-main"><div class="row-title">' + esc(title) + '</div>' +
        '<div class="row-sub">' + sub + '</div></div>' + goIcon() +
      '</div>' + partChips(p) + '</a>';
  }

  function lessonList(grade) {
    var list = grade === 'g1' ? g1Lessons() : g2Lessons();
    var ready = readyLessons(grade);
    var out = '', shown = 0;
    for (var i = 0; i < list.length; i++) {
      /* أي درس بدون صفحات شرح مش بيتعرض للطالب (أولى ثانوي والوحدة التالتة) */
      if (ready.indexOf(i) < 0) continue;
      if (isBankLesson(list[i])) continue;
      shown++;
      out += lessonCardHtml(grade, i, shown);
    }
    return out;
  }
  function soonCard(what) {
    return '<div class="card soon-card"><b>قريبًا</b><div class="row-sub">' + esc(what) + '</div></div>';
  }

  function examsBlock() {
    var list = state.grade === 'g1' ? g1Exams() : g2Exams();
    if (!list.length) return '';
    var rows = list.map(function (e, i) {
      return '<a class="row" href="#/quiz/' + state.grade + '/exam/' + i + '">' +
        '<div class="row-num">' + (i + 1) + '</div>' +
        '<div class="row-main"><div class="row-title">' + esc(e.title) + '</div>' +
        '<div class="row-sub">' + e.mcq.length + ' اختيار · ' + e.essay.length + ' مقالي</div></div>' + goIcon() + '</a>';
    }).join('');
    return '<div class="section-head"><h2>الامتحانات الشاملة</h2><span class="link">' + list.length + '</span></div>' +
      '<div class="card card-tight">' + rows + '</div>';
  }

  /* ---------------- عدّاد الفتح الحر ---------------- */
  function renderTrialBar() {
    var el = document.getElementById('trialBar');
    if (!el) return;
    if (!studentToken() && state.grade === 'g1' && g1Open()) {
      el.hidden = false;
      el.className = 'trial-bar';
      el.innerHTML = '<span>' + g1FreeText() + '</span><b>كل الدروس والملخصات والأسئلة والامتحانات مفتوحة</b>';
      return;
    }
    if (studentToken() || !TRIAL || !TRIAL.until) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    if (trialActive()) {
      el.className = 'trial-bar';
      el.innerHTML = '<span>المنصة معاك 7 أيام</span><b>فاضل ' + trialLeftText() + '</b>';
    } else {
      el.className = 'trial-bar exp';
      el.innerHTML = '<span>الـ7 أيام خلصت</span><b>الوحدة الأولى بقت بالاشتراك — <a href="#/subscribe">اشترك</a></b>';
    }
  }
  function trialStore(d) {
    TRIAL = { id: d.id, start: d.start, until: d.until, token: d.token || (TRIAL && TRIAL.token) || '' };
    try { localStorage.setItem('ta3lom:trial:v1', JSON.stringify(TRIAL)); } catch (e) {}
  }
  function trialSync() {
    if (studentToken()) return; /* الطالب المدفوع مش داخل في العدّاد */
    var was = trialActive();
    apiPost('/trial/start', (TRIAL && TRIAL.id) ? { id: TRIAL.id } : {}).then(function (d) {
      if (!d || !d.ok || !d.until) return;
      trialStore(d);
      renderTrialBar();
      if (was !== trialActive()) { try { render(); } catch (e) {} }
      if (d.token) {
        apiPost('/trial/status', { token: d.token }).then(function (s) {
          if (!s || !s.ok) return;
          trialStore({ id: s.id, start: s.start, until: s.until, token: d.token });
          renderTrialBar();
          if (was !== trialActive()) { try { render(); } catch (e) {} }
        }).catch(function () {});
      }
    }).catch(function () {});
  }

  /* ---------------- رحلة الطالب: خطة شخصية خطوة خطوة ---------------- */
  var STEPS = [
    { k: 'video', t: 'فيديو الدرس' },
    { k: 'essay', t: 'اقرا المقالي بشكل بسيط' },
    { k: 'summary', t: 'التلخيص' },
    { k: 'quiz', t: 'الحل' }
  ];
  var GUIDE = 'خليك مذاكرة منظمة، ابعد عن العشوائية.';
  var WELCOME_VIDEO = ''; /* مسار فيديو الترحيب — أول ما يوصل من عمرو */
  var JOURNEY = (function () { try { return JSON.parse(localStorage.getItem('ta3lom:journey:v1') || '{}'); } catch (e) { return {}; } })();
  function jSave() { try { localStorage.setItem('ta3lom:journey:v1', JSON.stringify(JOURNEY)); } catch (e) {} }
  function jDone(grade, li, k) { var r = JOURNEY[grade + ':' + li]; return !!(r && r[k]); }
  function jMark(grade, li, k) {
    var key = grade + ':' + li;
    JOURNEY[key] = JOURNEY[key] || {};
    if (!JOURNEY[key][k]) { JOURNEY[key][k] = Date.now(); jSave(); }
  }
  function allLessonsOf(grade) { return grade === 'g2' ? g2Lessons() : g1Lessons(); }
  function planLessons() {
    /* بنمشي على الدروس الجاهزة بس — عشان الخطة ما توجّهش الطالب لحاجة لسه ما نزلتش */
    var ready = readyLessons(state.grade);
    return allLessonsOf(state.grade).filter(function (l, i) {
      return !isBankLesson(l) && ready.indexOf(i) >= 0;
    });
  }
  function lessonHasVideo(grade, li) {
    return !!(((window.LESSON_VIDEOS || {})[grade] || {})[String(li)]);
  }
  /* خطوات الدرس للطالب: من غير خطوة الفيديو لو الدرس مالوش فيديو */
  function stepsFor(grade, li) {
    if (lessonHasVideo(grade, li)) return STEPS;
    /* درس من غير فيديو: يبدأ بالملخص (المحتوى الأساسي) وبعده المقالي والحل */
    return [STEPS[2], STEPS[1], STEPS[3]];
  }
  function stepHref(grade, li, k) {
    if (k === 'video') return '#/lesson/' + grade + '/' + li;
    if (k === 'essay') return '#/essayexam/' + grade + '/' + li;
    if (k === 'summary') {
      /* أولى ثانوي: الملخص جوه صفحة الدرس نفسها */
      if (grade === 'g1') return '#/lesson/g1/' + li;
      return '#/summary/' + grade + '/' + (unitOfLessonIdx(grade, li) + 1);
    }
    return '#/quiz/' + grade + '/lesson/' + li;
  }
  function nextStep() {
    var all = allLessonsOf(state.grade);
    var ls = planLessons();
    for (var i = 0; i < ls.length; i++) {
      var gi = all.indexOf(ls[i]);
      var sts = stepsFor(state.grade, gi);
      for (var s = 0; s < sts.length; s++) {
        var hrefS = stepHref(state.grade, gi, sts[s].k);
        if (sts[s].k === 'summary' && !(summariesData() || []).length) continue;
        if (!jDone(state.grade, gi, sts[s].k)) {
          return { li: gi, step: sts[s], title: ls[i].title || ls[i].label, href: hrefS };
        }
      }
    }
    return null;
  }
  function jPct() {
    var ls = planLessons();
    if (!ls.length) return 0;
    var all = allLessonsOf(state.grade);
    var done = 0;
    ls.forEach(function (l) {
      var gi = all.indexOf(l);
      stepsFor(state.grade, gi).forEach(function (st) { if (jDone(state.grade, gi, st.k)) done++; });
    });
    return Math.round(done * 100 / (ls.length * STEPS.length));
  }
  function journeyBar() {
    var el = document.getElementById('nextBar');
    if (!el) return;
    var n = planLessons().length ? nextStep() : null;
    if (!n) { el.hidden = true; el.innerHTML = ''; return; }
    el.hidden = false;
    el.innerHTML = '<span>الخطوة اللي بعدها</span><a href="' + n.href + '">' + esc(n.step.t) + ' — ' + esc(n.title) + '</a>';
  }
  /* ---------- تسجيل خفيف لأولى ثانوي (اختياري): اسم + رقم ---------- */
  var joinOpen = false;
  function g1JoinCard() {
    if (state.grade !== 'g1' || studentToken()) return '';
    if (!joinOpen) {
      return '<div class="card join-card"><b>احفظ نتايجك وتقدمك</b>' +
        '<p class="meta">سجّل عشان نتحفظ نتايجك عند أ/ عمرو، وتقدر ترجع تكمّل من حيث ما وقفت.</p>' +
        '<button class="btn" style="width:100%" type="button" data-act="g1-join-open">سجّل اسمك ورقمك</button>' +
        '<p class="join-note">التسجيل اختياري — تقدر تذاكر من غير ما تسجل. بياناتك (الاسم والرقم) بتستخدم للمتابعة وحفظ النتايج بس، ومش بتظهر لحد تاني.</p></div>';
    }
    return '<div class="card join-card"><b>سجّل اسمك ورقمك</b>' +
      '<label class="gate-label" for="g1Name">اسمك</label>' +
      '<input id="g1Name" class="gate-input" type="text" autocomplete="name" placeholder="الاسم بالكامل">' +
      '<label class="gate-label" for="g1Phone" style="margin-top:10px">رقم الموبايل</label>' +
      '<input id="g1Phone" class="gate-input" type="tel" inputmode="numeric" autocomplete="tel" placeholder="01xxxxxxxxx">' +
      '<button class="btn" style="width:100%;margin-top:10px" type="button" data-act="g1-join-submit">حفظ ومتابعة</button>' +
      '<button class="btn btn-line" style="width:100%;margin-top:8px" type="button" data-act="g1-join-cancel">مش دلوقتي</button>' +
      '<div class="gate-msg" id="g1JoinMsg"></div>' +
      '<p class="join-note">بنسأل اسمك ورقمك بس. البيانات بتستخدم لمتابعة تقدمك وحفظ نتايجك عند أ/ عمرو، ومش بتظهر لأي طالب تاني.</p></div>';
  }
  function g1JoinSubmit() {
    var n = (document.getElementById('g1Name') || {}).value || '';
    var ph = (document.getElementById('g1Phone') || {}).value || '';
    var msg = document.getElementById('g1JoinMsg');
    n = n.trim(); ph = ph.replace(/[^0-9]/g, '');
    if (n.length < 3) { if (msg) msg.textContent = 'اكتب اسمك بالكامل.'; return; }
    if (ph.length < 10) { if (msg) msg.textContent = 'اكتب رقم موبايل صح.'; return; }
    if (msg) msg.textContent = 'بنحفظ...';
    apiPost('/g1/join', { name: n, phone: ph }).then(function (d) {
      if (!d || !d.ok) { if (msg) msg.textContent = 'مش عارفين نسجل دلوقتي — جرب تاني.'; return; }
      try { localStorage.setItem('ta3lom:student:v1', JSON.stringify({ token: d.token, name: d.name, plan: 'all' })); } catch (e) {}
      joinOpen = false;
      render();
    }).catch(function () { if (msg) msg.textContent = 'النت فصل — جرب تاني.'; });
  }
  /* «كمّل درسك» — آخر حاجة الطالب كان فيها */
  function resumeCard() {
    var last = null;
    try { last = JSON.parse(localStorage.getItem('ta3lom:last') || 'null'); } catch (e) { last = null; }
    if (!last || last.grade !== state.grade) return '';
    var href = '#/quiz/' + last.grade + '/' + last.type + '/' + last.idx;
    return '<a class="row resume-row" href="' + esc(href) + '"><div class="row-main">' +
      '<div class="row-title">كمّل درسك</div>' +
      '<div class="row-sub">' + esc(last.title || '') + (last.when ? ' · ' + esc(last.when) : '') + '</div></div>' +
      '<span class="badge">افتح</span></a>';
  }

  function planCard() {
    var ls = planLessons();
    if (!ls.length) {
      return '<div class="card"><b>خطتك</b>' +
        '<p class="meta">محتوى ' + (state.grade === 'g1' ? 'أولى ثانوي' : 'تانية ثانوي') + ' لسه بينزل. الامتحانات جاهزة تقدر تبدأ بيها، أو غيّر الصف من فوق.</p>' +
        '<a class="btn" href="#/exams" style="width:100%">افتح الامتحانات</a></div>';
    }
    var n = nextStep();
    if (!n) return '<div class="card"><b>خطتك</b><p class="meta">خلصت كل خطوات الصف ده.</p></div>';
    var chips = stepsFor(state.grade, n.li).filter(function (st) {
      if (st.k === 'summary' && !(summariesData() || []).length) return false;
      return true;
    }).map(function (st) {
      var on = jDone(state.grade, n.li, st.k);
      return '<span class="jstep' + (on ? ' on' : '') + '">' + (on ? '\u2713 ' : '') + esc(st.t) + '</span>';
    }).join('');
    return '<div class="card">' +
      '<div class="jhead"><b>خطتك</b><span class="jpc">' + jPct() + '%</span></div>' +
      '<div class="jlesson">' + esc(n.title) + '</div>' +
      '<div class="jsteps">' + chips + '</div>' +
      '<div class="jguide">' + esc(GUIDE) + '</div>' +
      '<a class="btn" href="' + n.href + '" style="width:100%">الخطوة اللي بعدها: ' + esc(n.step.t) + '</a>' +
      '</div>';
  }
  /* سؤال المتابعة اليومي + رسالة الغياب */
  var CHECK = load('ta3lom:checkin:v1') || { day: '', last: 0, log: {} };
  if (!CHECK.log) CHECK.log = {};
  function todayKey() { var t = new Date(); return t.getFullYear() + '-' + (t.getMonth() + 1) + '-' + t.getDate(); }
  function checkinCard() {
    if (!planLessons().length) return '';
    var t = todayKey();
    if (CHECK.day === t) {
      return '<div class="notice"><b>سجلت النهاردة: ' + esc(CHECK.log[t] || '') + '</b><br>' + esc(GUIDE) + '</div>';
    }
    return '<div class="card"><b>عملت إيه النهاردة يا بطل؟</b>' +
      '<div class="jsteps">' +
        '<button class="jstep" data-act="checkin" data-v="خلصت خطوة">خلصت خطوة</button>' +
        '<button class="jstep" data-act="checkin" data-v="لسه بذاكر">لسه بذاكر</button>' +
        '<button class="jstep" data-act="checkin" data-v="محتاج مساعدة">محتاج مساعدة</button>' +
      '</div></div>';
  }
  function absenceCard() {
    if (!CHECK.last) return '';
    var gap = Math.floor((Date.now() - CHECK.last) / 86400000);
    if (gap < 2) return '';
    var n = planLessons().length ? nextStep() : null;
    return '<div class="notice"><b>وحشتنا يا بطل — فاتك ' + gap + ' يوم.</b><br>' +
      (n ? 'وقفت عند: ' + esc(n.step.t) + ' — ' + esc(n.title) + '. يلا نكمل من نفس المكان.' : 'يلا نكمل من مكانا.') +
      '<br>' + esc(GUIDE) + '</div>';
  }
  function markSeen() { CHECK.last = Date.now(); save('ta3lom:checkin:v1', CHECK); }
  /* تسجيل التقدّم من المسارات */
  function markRouteProgress(view, p) {
    if (view === 'essayexam' && p[1] && p[2] !== 'exam') {
      var li = parseInt(p[2], 10);
      if (!isNaN(li)) jMark(p[1], li, 'essay');
    }
    if (view === 'summary' && p[1]) {
      var u = parseInt(p[2], 10) - 1;
      allLessonsOf(p[1]).forEach(function (l, i) {
        if (p[1] === 'g1' || unitOfLessonIdx(p[1], i) === u) jMark(p[1], i, 'summary');
      });
    }
  }
  /* فيديو الترحيب + أول شاشة «خطتك» */
  function maybeWelcome() {
    if (load('ta3lom:welcomed:v1')) return;
    /* داخل من لينك درس أو امتحان (واتساب)؟ ما نغطّيش المحتوى */
    var deep = (location.hash || '').replace(/^#\/?/, '').split('/')[0];
    if (deep && deep !== 'home') return;
    save('ta3lom:welcomed:v1', Date.now());
    var w = document.createElement('div');
    w.className = 'welcome-wrap';
    w.innerHTML = '<div class="welcome-card">' +
      (WELCOME_VIDEO
        ? '<video class="welcome-vid" src="' + esc(WELCOME_VIDEO) + '" autoplay muted playsinline id="welcomeVid"></video>' +
          '<button class="btn btn-line" type="button" id="welcomeSound" style="width:100%;margin-top:8px">شغّل الصوت</button>'
        : '') +
      '<h2>أهلاً بيك يا بطل</h2>' +
      '<p class="meta">' + esc(GUIDE) + '</p>' +
      '<button class="btn" type="button" id="welcomeGo" style="width:100%">شوف خطتك</button>' +
      '</div>';
    document.body.appendChild(w);
    var sb = w.querySelector('#welcomeSound');
    if (sb) sb.addEventListener('click', function () { var v = w.querySelector('#welcomeVid'); if (v) { v.muted = false; v.play(); } });
    var go = w.querySelector('#welcomeGo');
    if (go) go.addEventListener('click', function () { if (w.parentNode) w.parentNode.removeChild(w); });
  }

  /* ---------------- واتساب: قوالب الرسائل + طبقة إرسال ---------------- */
  var WA_MODE = 'manual';               /* manual = رسالة جاهزة تفتح واتساب | api = مزوّد بيزنس */
  var WA_API = { endpoint: '', token: '', from: '' };
  var MSG = {
    daily: function (d) {
      return 'أهلاً ' + (d.name || '') + ' 👋\nعملت إيه النهاردة؟\nخطوتك اللي بعدها: ' + (d.step || '') + '\n' + GUIDE;
    },
    absence: function (d) {
      return 'وحشتنا يا ' + (d.name || '') + ' 👋\nفاتك ' + (d.days || 0) + ' يوم.\nوقفت عند: ' + (d.step || '') + '\nيلا نكمل من نفس المكان — ' + GUIDE;
    },
    guardian: function (d) {
      return 'أهلاً ' + (d.guardian || '') + '،\nتقرير سريع عن ' + (d.name || '') + ' في منصة التاريخ:\n' +
        '• الاشتراك: ' + (d.plan || '') + '\n' +
        '• آخر محاولة: ' + (d.last || 'لسه ما بدأش') + '\n' +
        '• عدد المحاولات: ' + (d.attempts || 0) + '\n' +
        'أ/ عمرو أحمد صقر';
    },
    teacher: function (d) {
      return 'أ/ عمرو، أنا ' + (d.name || '') + '.\nآخر خطوة: ' + (d.step || '') + '\nمحتاج أسأل حضرتك على اللي بعدها.';
    }
  };
  function waNumber(p) {
    var n = String(p || PHONE).replace(/[^0-9]/g, '');
    if (n.indexOf('0') === 0) n = '20' + n.slice(1);
    return n;
  }
  function waSend(kind, data, phone) {
    var text = (MSG[kind] || function () { return ''; })(data || {});
    if (WA_MODE === 'api' && WA_API.endpoint) {
      return apiPost(WA_API.endpoint, { to: phone || '', text: text, from: WA_API.from, token: WA_API.token }).catch(function () {});
    }
    window.open('https://wa.me/' + waNumber(phone) + '?text=' + encodeURIComponent(text), '_blank');
  }
  function waTeacher() {
    var nm = '';
    try { var st = JSON.parse(localStorage.getItem('ta3lom:student:v1') || 'null'); nm = (st && st.name) || ''; } catch (e) {}
    var n = planLessons().length ? nextStep() : null;
    var lastDone = 'لسه في أول خطوة';
    if (n) {
      var idx = n.step.k === 'video' ? 0 : n.step.k === 'essay' ? 1 : n.step.k === 'summary' ? 2 : 3;
      lastDone = idx > 0 ? (STEPS[idx - 1].t + ' — ' + n.title) : ('بدأت في ' + n.title);
    }
    waSend('teacher', { name: nm || 'طالب', step: lastDone }, PHONE);
  }

  function viewHome() {
    setActiveTab('home');
    var G = GRADES[state.grade];
    var st = stats(state.grade);
    var last = load('ta3lom:last');
    var lastHtml = '';
    if (last && last.grade === state.grade) {
      lastHtml =
        '<div class="section-head"><h2>آخر نتيجة</h2><a class="link" href="#/exams">كل الامتحانات</a></div>' +
        '<div class="card" style="display:flex;align-items:center;gap:12px">' +
        '<div class="row-num" style="background:var(--gold-pale);color:var(--gold);width:44px;height:44px;font-size:13px;border-radius:13px">' +
        esc(last.score) + '/' + esc(last.total) + '</div>' +
        '<div class="row-main"><div class="row-title">' + esc(last.title) + '</div>' +
        '<div class="row-sub">' + esc(last.when) + '</div></div>' +
        '<a class="btn btn-sm btn-line" href="#/quiz/' + esc(last.grade) + '/' + esc(last.type) + '/' + esc(last.idx) + '">أعدها</a>' +
        '</div>';
    }

    return '' +
      summariesBanner() +
      '<section class="hero">' +
        '<h1>أقوى منصة في التاريخ في الأسئلة المقالية</h1>' +
        (state.grade === 'g1'
          ? '<p class="hero-sub">ملخص سريع لكل درس، وأسئلة من كتاب الوزارة بتصحيح فوري.</p>' +
            '<p class="hero-sub">امتحانات على كل درس وامتحانات شاملة.</p>'
          : '<p class="hero-sub">أسئلة مقالية بنماذج إجابة من كتاب الوزارة.</p>' +
            '<p class="hero-sub">فيديوهات حفظ وتصحيح فوري بعد كل سؤال.</p>') +
        '<div class="hero-actions">' +
          '<a class="btn" href="#/lesson/' + state.grade + '/0">ابدأ من أول درس</a>' +
          '<a class="btn btn-ghost" href="#/exams">الامتحانات</a>' +
          (studentToken() ? '' : '<button class="btn btn-ghost" type="button" data-act="open-gate">عندك كود؟ ادخل</button>') +
        '</div>' +
        (studentToken() ? '' : (state.grade === 'g1' && g1Open()
          ? '<div class="notice" style="margin-top:10px"><b>' + g1FreeText() + '.</b> كل الدروس والملخصات والأسئلة والامتحانات مفتوحة من غير كود.</div>'
          : (fwOn()
          ? '<div class="notice" style="margin-top:10px">الأسبوع المجاني شغال — كل الدروس والامتحانات مفتوحة من غير كود' + (fwUntilText() ? ' لحد ' + esc(fwUntilText()) : '') + '.</div>'
          : (trialActive()
            ? '<div class="notice" style="margin-top:10px"><b>المنصة معاك 7 أيام.</b> الوحدة الأولى مفتوحة بالكامل — فاضل ' + trialLeftText() + '.</div>'
            : '<div class="notice" style="margin-top:10px"><b>الـ7 أيام المجانية خلصت.</b> اشترك وافتح المنصة كلها — <a href="#/subscribe" style="text-decoration:underline">اشترك الآن</a> أو <b data-act="open-gate" style="cursor:pointer;text-decoration:underline">ادخل بكودك</b>.</div>')))) +
      '</section>' +
      resumeCard() +
      planCard() +
      summariesBanner() +
      g1JoinCard() +
      absenceCard() +
      checkinCard() +
      lastHtml +
      (flagOn('finalReview')
        ? '<div class="section-head"><h2>المراجعة النهائية</h2></div>' +
          '<a class="row" href="#/final-review"><div class="row-main"><div class="row-title">المراجعة النهائية</div>' +
          '<div class="row-sub">مراجعة شاملة على المنهج كله</div></div><span class="badge">افتح</span></a>'
        : '') +
      '<div class="section-head"><h2>نتايجي</h2></div>' +
      '<a class="row" href="#/myresults"><div class="row-main"><div class="row-title">محاولاتي ودرجاتي</div>' +
      '<div class="row-sub">' + (studentToken() ? 'كل امتحان حليته محفوظ عند أ/ عمرو' : 'سجّل عشان نتحفظ نتايجك عند أ/ عمرو') + '</div></div><span class="badge">افتح</span></a>' +
      '<div class="section-head"><h2>الدروس</h2><span class="link">' + lessonsLabel(st.lessons) + '</span></div>' +
      (state.grade === 'g1' ? '<p class="meta" style="margin:-4px 0 10px">متاح دلوقتي الوحدتين الأولى والثانية — الباقي بينزل</p>' : '') +
      (st.lessons
        ? lessonList(state.grade)
        : soonCard('دروس ' + (state.grade === 'g1' ? 'أولى ثانوي' : 'تانية ثانوي') + ' هتظهر هنا أول ما صفحات الشرح تجهز.')) +
      examsBlock() +
      footer();
  }

  /* المراجعة النهائية — مقفولة خلف مفتاح finalReview، وشكلها هيتحدد بعدين */
  function viewFinalReview() {
    setActiveTab('');
    if (!flagOn('finalReview')) return viewHome();
    return '<button class="back" data-act="back">' + backIcon() + ' رجوع</button>' +
      '<div class="page-head"><p class="eyebrow">المراجعة النهائية</p><h1>المراجعة النهائية</h1>' +
      '<p class="meta">القسم ده لسه بيتجهز. شكله ومحتواه هيتحددوا بعدين.</p></div>' + footer();
  }

  function footer() {
    return '<div class="foot">تعلم التاريخ الوطني ببساطة · أ/ عمرو أحمد صقر<br>واتساب ' + PHONE + '</div>';
  }

  /* ---------- ملخصات الوحدات ---------- */
  function summariesData() {
    var all = window.SUMMARIES || {};
    return all[state.grade] || [];
  }

  function sumPagesEls() {
    var box = document.getElementById('sumPages');
    return box ? Array.prototype.slice.call(box.querySelectorAll('.sum-page')) : [];
  }
  function sumIndex() {
    var els = sumPagesEls();
    if (!els.length) return 0;
    var mid = window.scrollY + window.innerHeight * 0.35;
    var best = 0;
    els.forEach(function (el, i) { if (el.getBoundingClientRect().top + window.scrollY <= mid) best = i; });
    return best;
  }
  function sumSyncInd() {
    var ind = document.getElementById('sumInd');
    var els = sumPagesEls();
    if (!ind || !els.length) return;
    ind.textContent = (sumIndex() + 1) + ' من ' + els.length;
  }
  function sumGo(delta) {
    var els = sumPagesEls();
    if (!els.length) return;
    var i = Math.min(els.length - 1, Math.max(0, sumIndex() + delta));
    els[i].scrollIntoView({ block: 'start', behavior: 'smooth' });
    setTimeout(sumSyncInd, 350);
  }

  /* تاب «تلخيص» بيظهر بس للصف اللي ليه ملخصات فعلية.
     ملخصات أولى ثانوي لسه مش مكتوبة، فالتاب بيتخفي في أولى ويظهر في تانية. */
  function syncSummariesTab() {
    var tab = document.querySelector('#tabbar a[data-tab="summaries"]');
    if (!tab) return;
    var has = (summariesData() || []).length > 0;
    tab.style.display = has ? '' : 'none';
  }

  function viewSummaries() {
    setActiveTab('summaries');
    var G = GRADES[state.grade];
    var list = summariesData();
    /* أولى ثانوي: مفيش ملخصات وحدات — الملخص السريع جوه صفحة كل درس، فالصفحة بتعرض الدروس نفسها */
    if (!list.length) {
      var ls = visibleLessons('g1'), rows = '';
      for (var i = 0; i < ls.length; i++) {
        var idx = g1Lessons().indexOf(ls[i]);
        rows += '<a class="row" href="#/lesson/g1/' + idx + '">' +
          '<div class="row-num">' + (i + 1) + '</div>' +
          '<div class="row-main"><div class="row-title">' + esc(cleanLessonTitle(ls[i].title)) + '</div>' +
          '<div class="row-sub">ملخص سريع' + (ls[i].bookPages ? ' · ص ' + esc(ls[i].bookPages) : '') + '</div></div>' +
          goIcon() + '</a>';
      }
      return '<div class="page-head"><p class="eyebrow">' + esc(G.name) + '</p><h1>الملخصات</h1>' +
        '<p class="meta">ملخص سريع جوه صفحة كل درس</p></div>' +
        (rows ? '<div class="card card-tight">' + rows + '</div>' : '');
    }
    var head = '<div class="page-head"><p class="eyebrow">' + esc(G.name) + '</p><h1>ملخصات الوحدات</h1>' +
      '<p class="meta">ملخص سريع لكل وحدة: الأركان والتواريخ والمفاهيم في صفحات مختصرة</p></div>';
    var rows = list.map(function (u) {
      var n = (u.pages || []).length;
      if (!n || u.soon) {
        return '<div class="sum-card soon">' +
          '<div class="sum-card-ic">' +
            '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h8.5L19 8v12.5H6z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M14 3.5V8h4.5M8.8 12.5h7M8.8 16h5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>' +
          '</div>' +
          '<div class="sum-card-tx"><b>' + esc(u.title) + '</b><span>' + esc(u.subtitle || '') + '</span></div>' +
          '<div class="sum-card-n">جاي قريبًا</div>' +
        '</div>';
      }
      if (planUnit() && Number(u.unit) - 1 !== planUnitIdx()) {
        return '<div class="sum-card soon">' +
          '<div class="sum-card-ic">\uD83D\uDD12</div>' +
          '<div class="sum-card-tx"><b>' + esc(u.title) + '</b><span>ملخص الوحدة دي برّا نطاق اشتراكك</span></div>' +
          '<div class="sum-card-n">مقفول</div>' +
        '</div>';
      }
      return '<a class="sum-card" href="#/summary/' + esc(state.grade) + '/' + u.unit + '">' +
        '<div class="sum-card-ic">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h8.5L19 8v12.5H6z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M14 3.5V8h4.5M8.8 12.5h7M8.8 16h5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>' +
        '</div>' +
        '<div class="sum-card-tx"><b>' + esc(u.title) + '</b><span>' + esc(u.subtitle || '') + '</span></div>' +
        '<div class="sum-card-n">' + n + ' صفحة</div>' +
      '</a>';
    }).join('');
    return head + rows;
  }

  function viewSummary(grade, unit) {
    setActiveTab('summaries');
    var g = (grade === 'g1' || grade === 'g2') ? grade : state.grade;
    var all = (window.SUMMARIES || {})[g] || [];
    var u = null;
    for (var i = 0; i < all.length; i++) { if (String(all[i].unit) === String(unit)) u = all[i]; }
    if (!u) {
      return '<div class="page-head"><h1>الملخص مش موجود</h1></div>' +
        '<button class="btn ghost" data-act="back">رجوع</button>';
    }
    var pages = u.pages || [];
    var slides = pages.map(function (pg, i) {
      var src = (typeof pg === 'string') ? pg : pg.src;
      var full = (typeof pg === 'string') ? pg : (pg.full || pg.src);
      return '<figure class="sum-page">' +
        '<div class="sum-page-n">صفحة ' + (i + 1) + ' من ' + pages.length + '</div>' +
        '<a href="' + esc(full) + '" target="_blank" rel="noopener">' +
          '<img src="' + esc(src) + '" alt="ملخص ' + esc(u.title) + ' — صفحة ' + (i + 1) + '">' +
        '</a>' +
        '<figcaption>دوس على الصفحة تفتحها بحجم كامل وتكبّرها</figcaption>' +
      '</figure>';
    }).join('');
    var pager = pages.length > 1
      ? '<div class="sum-pager">' +
          '<button class="sum-nav" data-act="sum-prev" aria-label="الصفحة السابقة">‹ السابق</button>' +
          '<span class="sum-ind" id="sumInd">1 من ' + pages.length + '</span>' +
          '<button class="sum-nav" data-act="sum-next" aria-label="الصفحة التالية">التالي ›</button>' +
        '</div>'
      : '';
    return '<div class="page-head"><p class="eyebrow">' + esc(GRADES[g].name) + '</p>' +
      '<h1>' + esc(u.title) + '</h1><p class="meta">' + esc(u.subtitle || '') + ' · ' + pages.length + ' صفحة</p></div>' +
      pager +
      '<div class="sum-pages" id="sumPages">' + slides + '</div>' +
      '<button class="btn ghost" data-act="back">رجوع للملخصات</button>';
  }

  /* بانر التلخيص لأولى ثانوي — بدل تاب «تلخيص» اللي اتقفل لحد ما الملخصات تتكتب */
  function summariesBanner() {
    if (state.grade !== 'g1') return '';
    if ((summariesData() || []).length) return '';
    return '<div class="card" style="border:2px solid var(--gold);background:linear-gradient(135deg,rgba(201,162,39,.22),rgba(201,162,39,.06));text-align:center;margin-top:12px">' +
      '<div style="font-size:22px;font-weight:900;line-height:1.5">انتظروا أقوى مراجعة تاريخ يوم الجمعة والسبت القادم</div></div>';
  }

  function viewLessons() {
    setActiveTab('notes');
    var G = GRADES[state.grade];
    var head = '<div class="page-head"><p class="eyebrow">' + esc(G.name) + '</p><h1>الدروس</h1>' +
      '<p class="meta">كل درس صفحة واحدة فيها ' + (state.grade === 'g1' ? 'ملخصه وأسئلته وامتحانه' : 'مذكرته وأسئلته وامتحانه وفيديوهاته') + '</p></div>' +
      '<p class="legend">✓ جاهز · ⏳ مستني منك</p>' +
      summariesBanner();
    var body = '';
    if (state.grade === 'g2') {
      body = g2Units().map(function (u, ui) {
        if (lockedUnit(ui)) {
          return '<div class="section-head"><h2>' + esc(u.name) + '</h2></div>' + lockCard();
        }
        var ready2 = readyLessons('g2');
        var inUnit = 0;
        var rows = (u.lessons || []).map(function (l) {
          var gi = g2Lessons().indexOf(l);
          if (isBankLesson(l) || ready2.indexOf(gi) < 0) return '';
          inUnit++;
          return lessonCardHtml('g2', gi, inUnit);
        }).join('');
        if (!rows) return '<div class="section-head"><h2>' + esc(u.name) + '</h2></div>' + soonCard('دروس الوحدة دي هتظهر هنا أول ما صفحات الشرح تجهز.');
        return '<div class="section-head"><h2>' + esc(u.name) + '</h2>' + (freeOn() ? freeBadge() : '') + '</div>' + rows;
      }).join('');
    } else {
      if (freeOn() || planUnit()) body = lockCard();
      else if (!visibleLessons('g1').length) body = soonCard('دروس أولى ثانوي هتظهر هنا أول ما صفحات الشرح تجهز.');
      else body = lessonList('g1');
    }
    if (state.grade === 'g2') {
      var banks = [];
      g2Units().forEach(function (u, ui) {
        (u.lessons || []).forEach(function (l) {
          if (isBankLesson(l)) banks.push({ l: l, gi: g2Lessons().indexOf(l), unit: ui + 1 });
        });
      });
      if (banks.length) {
        body += '<div class="section-head"><h2>بنوك أسئلة الوحدات</h2><span class="link">' + banks.length + '</span></div>' +
          banks.map(function (b) {
            var mcq = (b.l.mcq || []).length, es = (b.l.essay || []).length;
            return '<a class="row" href="#/quiz/g2/lesson/' + b.gi + '">' +
              '<div class="row-num" style="background:var(--gold);color:#2a1140">' + b.unit + '</div>' +
              '<div class="row-main"><div class="row-title">' + esc(cleanLessonTitle(b.l.title)) + ' — الوحدة ' + (b.unit === 1 ? 'الأولى' : b.unit === 2 ? 'الثانية' : 'الثالثة') + '</div>' +
              '<div class="row-sub">' + mcq + ' اختيار · ' + es + ' مقالي</div></div>' + goIcon() + '</a>';
          }).join('');
      }
    }
    return head + body +
      '<div class="notice">الأسئلة من ملفاتك المعتمدة. المذكرة المصممة والشرح والخرائط والفيديوهات هتتحوّل لصفحات جوه الدرس لما تبعت ملفاتها.</div>' +
      footer();
  }

  function goIcon() {
    return '<span class="row-go"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m14 6-6 6 6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
  }

  function partIcon(kind) {
    var paths = {
      memo: '<path d="M6 4.5h8.5L19 9v10.5a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1v-14a1 1 0 0 1 1-1z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M8.5 12h7M8.5 15.5h4.5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>',
      q: '<circle cx="12" cy="12" r="8.2" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="M9.7 9.4a2.5 2.5 0 1 1 3.4 2.3c-.6.3-1 .8-1 1.5v.3" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/><circle cx="12" cy="16.7" r="1.05" fill="currentColor"/>',
      exam: '<path d="M6 3.5h9l3.5 3.5V20a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V4.5a1 1 0 0 1 1-1z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="m8.5 13.5 2.2 2.2 4.3-4.4" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"/>',
      video: '<rect x="3" y="6" width="13" height="12" rx="2.5" fill="none" stroke="currentColor" stroke-width="1.8"/><path d="m16 10 5-2.5v9L16 14z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/>'
    };
    return '<span class="part-ic"><svg viewBox="0 0 24 24" aria-hidden="true">' + (paths[kind] || '') + '</svg></span>';
  }

  /* ملخص سريع لدرس أولى ثانوي — كله من نص الكتاب (أقسام الدرس + استدلالات الأسئلة بأرقام الصفحات) */
  function g1SummaryHtml(grade, idx) {
    if (grade !== 'g1') return '';
    var S = (window.G1_SUMMARY || {})[String(idx)];
    if (!S) return '';
    var secs = (S.sections || []).map(function (sec) {
      return '<div class="gsum-sec">' +
        '<div class="gsum-h">' + esc(sec.t) + '</div>' +
        '<ul class="gsum-ul">' + (sec.items || []).map(function (it) {
          var t = (typeof it === 'string') ? it : (it.t || '');
          var note = (G1_EXTRA && typeof it === 'object' && it.note) ? it.note : '';
          var pg = (typeof it === 'object' && it.p) ? it.p : '';
          return '<li>' + (note
            ? '<b class="gsum-it">' + esc(t) + '</b><span class="gsum-note">' + esc(note) + (pg ? ' <span class="gsum-pg">ص ' + esc(pg) + '</span>' : '') + '</span>'
            : esc(t)) + '</li>';
        }).join('') + '</ul>' +
        '</div>';
    }).join('');
    var top = (S.top || []).map(function (t) {
      return '<li>' + esc(t.t) + (t.p ? ' <span class="gsum-pg">ص ' + esc(t.p) + '</span>' : '') + '</li>';
    }).join('');
    return '<div class="gsum">' +
      '<div class="gsum-top"><b>ملخص سريع</b><span>' + esc(S.title || '') + (S.pages ? ' · ص ' + esc(S.pages) : '') + '</span></div>' +
      secs +
      (top ? '<div class="gsum-sec gsum-key"><div class="gsum-h">أهم ٥ نقاط تحفظها</div><ol class="gsum-ol">' + top + '</ol></div>' : '') +
      '<div class="gsum-foot">كل النقاط فوق من نص الكتاب — أرقام الصفحات جنب كل نقطة.</div>' +
      '</div>';
  }

  /* خريطة ذهنية لدرس أولى ثانوي — بتترسم من نفس بيانات الملخص (نص الكتاب) */
  function mmWrap(text, max) {
    var words = String(text).split(/\s+/), lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var t = cur ? cur + ' ' + words[i] : words[i];
      if (t.length > max && cur) { lines.push(cur); cur = words[i]; }
      else cur = t;
    }
    if (cur) lines.push(cur);
    return lines.slice(0, 3);
  }
  function g1MindmapHtml(grade, idx) {
    if (grade !== 'g1') return '';
    var S = (window.G1_SUMMARY || {})[String(idx)];
    if (!S || !(S.sections || []).length) return '';
    var W = 360, secH = 34, itH = 30, itGap = 6;
    var y = 74, blocks = [];
    (S.sections || []).forEach(function (sec) {
      var items = sec.items || [];
      var h = secH + items.length * (itH + itGap) + 10;
      blocks.push({ sec: sec, y: y, h: h });
      y += h;
    });
    var H = y + 12;
    var SPINE = 348, SECL = 44, SECR = 340, ITL = 68, ITR = 316;
    var out = '<svg class="mm" viewBox="0 0 ' + W + ' ' + H + '" width="100%" role="img" aria-label="خريطة ذهنية: ' + esc(S.title || '') + '">';
    out += '<defs><linearGradient id="mmg' + idx + '" x1="0" y1="0" x2="1" y2="1">' +
      '<stop offset="0" stop-color="#E2BE6E"/><stop offset="1" stop-color="#B98B2E"/></linearGradient></defs>';
    /* خط السلسلة */
    var lastY = blocks.length ? blocks[blocks.length - 1].y + 16 : 56;
    out += '<path d="M' + SPINE + ' 56 L' + SPINE + ' ' + lastY + '" stroke="#7B5CD6" stroke-width="2" fill="none" opacity=".5"/>';
    /* الجذر */
    out += '<rect x="16" y="10" width="' + (W - 32) + '" height="46" rx="12" fill="url(#mmg' + idx + ')"/>' +
      '<text x="' + (W / 2) + '" y="38" text-anchor="middle" font-size="14" font-weight="700" fill="#2A1A05">' +
      esc(mmWrap(S.title || '', 34)[0] || '') + '</text>';
    blocks.forEach(function (b) {
      var sy = b.y + 16;
      out += '<path d="M' + SPINE + ' ' + sy + ' L' + SECR + ' ' + sy + '" stroke="#7B5CD6" stroke-width="2" fill="none" opacity=".6"/>';
      out += '<rect x="' + SECL + '" y="' + b.y + '" width="' + (SECR - SECL) + '" height="' + secH + '" rx="10" fill="rgba(123,92,214,.2)" stroke="#7B5CD6" stroke-width="1.2"/>' +
        '<text x="' + ((SECL + SECR) / 2) + '" y="' + (b.y + 22) + '" text-anchor="middle" font-size="13.5" font-weight="700" fill="#EFE7FF">' +
        esc((b.sec.t || '').slice(0, 38)) + '</text>';
      var iy = b.y + secH + 6, prevY = b.y + secH;
      (b.sec.items || []).forEach(function (itRaw) {
        var it = (typeof itRaw === 'string') ? itRaw : (itRaw.t || '');
        var cy = iy + itH / 2;
        out += '<path d="M' + (SECL + 14) + ' ' + prevY + ' V' + cy + ' H' + (ITR + 2) + '" stroke="#E2BE6E" stroke-width="1.3" fill="none" opacity=".55"/>';
        out += '<rect x="' + ITL + '" y="' + iy + '" width="' + (ITR - ITL) + '" height="' + itH + '" rx="8" fill="rgba(255,255,255,.05)" stroke="rgba(226,190,110,.4)" stroke-width="1"/>';
        var lines = mmWrap(it, 27);
        var ty = iy + (lines.length > 1 ? 13 : 19);
        lines.forEach(function (ln, li) {
          out += '<text x="' + ((ITL + ITR) / 2) + '" y="' + (ty + li * 12) + '" text-anchor="middle" font-size="11" fill="#DED8EA">' + esc(ln) + '</text>';
        });
        prevY = cy; iy += itH + itGap;
      });
    });
    out += '</svg>';
    return '<div class="mm-wrap">' + out + '<div class="mm-foot">الخريطة مبنية على أقسام الدرس ونقاطه من الكتاب.</div></div>';
  }

  /* ---------- تدريب الدرس: السؤال لوحده، وبعد الاختيار يظهر التعليل ---------- */
  function practiceMap() {
    try { return JSON.parse(localStorage.getItem('ta3lom:practice:v1') || '{}'); } catch (e) { return {}; }
  }
  function practiceGet(grade, idx, qi) {
    var m = practiceMap();
    var g = m[grade + ':' + idx];
    return (g && g[qi] != null) ? g[qi] : null;
  }
  function practiceSet(grade, idx, qi, oi) {
    var m = practiceMap();
    var k = grade + ':' + idx;
    if (!m[k]) m[k] = {};
    m[k][qi] = oi;
    try { localStorage.setItem('ta3lom:practice:v1', JSON.stringify(m)); } catch (e) {}
  }
  function practiceFeedback(grade, idx, qi, q, chosen) {
    var ok = chosen === q.correct;
    var ex = explainForQ(grade, 'lesson', idx, q);
    return '<div class="practice-fb ' + (ok ? 'ok' : 'bad') + '">' +
        (ok ? 'إجابة صح' : 'إجابة غلط — الصح: ' + LETTERS[q.correct] + ') ' + esc(q.options[q.correct])) + '</div>' +
      (ex ? explainHtml(ex, q) : '<div class="explain"><div class="ex-head">التعليل</div><div class="ex-line ex-muted">التعليل مش جاهز للسؤال ده لسه.</div></div>');
  }

  /* ---------- كارت فيديو الترحيب وسط الأسئلة (مرة واحدة للطالب) ---------- */
  function welcomeSeen() {
    try { return localStorage.getItem('ta3lom:intro:v3') === '1'; } catch (e) { return false; }
  }
  function welcomeSeenSet() {
    try { localStorage.setItem('ta3lom:intro:v3', '1'); } catch (e) {}
  }
  /* إعلان الترحيب: يطلع فجأة بين سؤالين، مرة واحدة للطالب، زي إعلان يوتيوب */
  function adCountGet() {
    try { return parseInt(localStorage.getItem('ta3lom:qcount') || '0', 10) || 0; } catch (e) { return 0; }
  }
  function adCountBump() {
    try { localStorage.setItem('ta3lom:qcount', String(adCountGet() + 1)); } catch (e) {}
  }
  function welcomeAdMaybe() {
    if (welcomeSeen()) return;
    if (adCountGet() < 5) return;
    if (document.getElementById('welcomeAd')) return;
    welcomeSeenSet();
    var wrap = document.createElement('div');
    wrap.id = 'welcomeAd';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:9800;background:#03060A;display:flex;align-items:center;justify-content:center';
    wrap.innerHTML = '<div style="position:relative;width:100%;max-width:430px;max-height:100%;padding:0 8px">' +
        '<video id="welcomeAdVideo" src="assets/intro-720.mp4" playsinline preload="none" ' +
          'style="width:100%;max-height:82vh;border-radius:14px;background:#000;display:block"></video>' +
        '<button id="welcomeAdSkip" type="button" disabled ' +
          'style="position:absolute;top:10px;left:10px;padding:9px 16px;border-radius:999px;border:1px solid rgba(255,255,255,.35);' +
          'background:rgba(0,0,0,.65);color:#fff;font-family:inherit;font-weight:800;font-size:14px;cursor:default">تخطي خلال ٥</button>' +
        '<div style="text-align:center;color:#8FA0B0;font-size:12px;margin-top:8px">إعلان — فيديو الترحيب</div>' +
      '</div>';
    document.body.appendChild(wrap);
    var vid = document.getElementById('welcomeAdVideo');
    var skip = document.getElementById('welcomeAdSkip');
    var left = 5;
    var tick = setInterval(function () {
      left--;
      if (left > 0) { skip.textContent = 'تخطي خلال ' + left; }
      else {
        clearInterval(tick);
        skip.disabled = false;
        skip.textContent = 'تخطي ›';
        skip.style.cursor = 'pointer';
        skip.style.background = 'rgba(255,255,255,.92)';
        skip.style.color = '#111';
      }
    }, 1000);
    function close() {
      clearInterval(tick);
      try { vid.pause(); } catch (e) {}
      if (wrap.parentNode) wrap.parentNode.removeChild(wrap);
    }
    skip.addEventListener('click', function () { if (!skip.disabled) close(); });
    vid.addEventListener('ended', close);
    vid.addEventListener('error', close);
    var pr = vid.play();
    if (pr && pr.catch) pr.catch(function () { vid.muted = true; vid.play().catch(function () {}); });
  }

  function viewLesson(grade, idx) {
    setActiveTab('notes');
    idx = parseInt(idx, 10);
    var G = GRADES[grade] || GRADES.g1;
    var lesson = grade === 'g1' ? g1Lessons()[idx] : g2Lessons()[idx];
    if (!lesson) return viewHome();
    var p = lessonParts(grade, idx);

    var title = grade === 'g1' ? cleanLessonTitle(lesson.title) : (lesson.title || lesson.label);
    var eyebrow = grade === 'g1' ? G.name : (lesson.label || G.name);

    /* صفحة الدرس = أسئلة بس. مفيش إجابة صح معلّمة ولا شرح جنب السؤال.
       التصحيح والإجابة بيظهروا في الامتحان التفاعلي بعد التسليم بس. */
    /* السؤال لوحده: الطالب يختار، وبعدها يظهر التعليل — صح أو غلط. */
    var qBlock = function (q, i, num) {
      var chosen = practiceGet(grade, idx, i);
      var opts = q.options.map(function (o, oi) {
        var cls = 'practice-opt';
        if (chosen != null) {
          if (oi === q.correct) cls += ' ok';
          else if (oi === chosen) cls += ' bad';
          else cls += ' dim';
        }
        return '<li><button type="button" class="' + cls + '" data-act="practice-answer" data-qi="' + i + '" data-oi="' + oi + '"' +
          (chosen != null ? ' disabled' : '') + '>' + LETTERS[oi] + ') ' + esc(o) + '</button></li>';
      }).join('');
      return '<div class="q practice-q" data-qi="' + i + '">' +
        '<div class="q-head"><span class="qn">' + (num || (i + 1)) + '</span><span>' + esc(q.text) + '</span></div>' +
        (q.img ? '<img class="qimg" src="' + esc(q.img) + '" alt="صورة السؤال" loading="lazy">' : '') +
        '<ul class="opts opts-btn">' + opts + '</ul>' +
        '<div class="q-fb">' + (chosen != null ? practiceFeedback(grade, idx, i, q, chosen) : '') + '</div>' +
        '</div>';
    };

    var SECS = lesson.sections || [];
    var hasSec = lesson.mcq.some(function (q) { return q.sec != null; });
    var secCount = function (si) {
      var n = 0;
      lesson.mcq.forEach(function (q) { if (q.sec === si) n++; });
      (lesson.essay || []).forEach(function (q) { if (q.sec === si) n++; });
      return n;
    };
    var secsHtml = SECS.length ? '<div class="secs"><div class="secs-h">عناصر الدرس — زي ما هي في كتاب الوزارة</div>' +
      SECS.map(function (s, si) {
        var c = secCount(si);
        return '<div class="sec-row"><span class="sec-i">' + (si + 1) + '</span><span class="sec-t">' + esc(s.t) + '</span>' +
          (c ? '<span class="sec-n">' + c + ' سؤال</span>' : '') + '</div>' +
          ((s.items || []).length ? '<div class="sec-items">' + s.items.map(function (it) { return '<span class="sec-chip">' + esc(it) + '</span>'; }).join('') + '</div>' : '');
      }).join('') + '</div>' : '';

    /* ترقيم متصل على مستوى الصف كله: الدرس الأول 1..15، التاني 16..30، وهكذا */
    var allLessons = grade === 'g1' ? g1Lessons() : g2Lessons();
    var qBase = 0;
    for (var bi = 0; bi < idx && bi < allLessons.length; bi++) qBase += (allLessons[bi].mcq || []).length;
    var qHtml;
    if (hasSec && SECS.length) {
      var bySecHtml = SECS.map(function (s, si) {
        var idxs = [];
        lesson.mcq.forEach(function (q, i) { if (q.sec === si) idxs.push(i); });
        if (!idxs.length) return '';
        return '<div class="sec-head">' + esc(s.t) + '</div>' + idxs.map(function (i) { return qBlock(lesson.mcq[i], i, qBase + i + 1); }).join('');
      }).join('');
      var restIdx = [];
      lesson.mcq.forEach(function (q, i) { if (q.sec == null) restIdx.push(i); });
      qHtml = bySecHtml + (restIdx.length ? '<div class="sec-head">أسئلة عامة على الدرس</div>' + restIdx.map(function (i) { return qBlock(lesson.mcq[i], i, qBase + i + 1); }).join('') : '');
    } else {
      qHtml = lesson.mcq.map(function (q, i) { return qBlock(q, i, qBase + i + 1); }).join('');
    }

    var ansSet = (window.ESSAY_ANSWERS && window.ESSAY_ANSWERS[grade + ':' + idx]) || null;
    var essays = lesson.essay.map(function (q, qi) {
      var a = ansSet ? ansSet[String(qi)] : null;
      if (!a) return '<li><b>' + q.n + '.</b> ' + esc(q.text) + '</li>';
      var head = '<div class="essay-q"><b>' + q.n + '.</b> ' + esc(q.text) + '</div>';
      return '<li class="essay">' + head +
        '<textarea class="essay-box" rows="4" placeholder="اكتب إجابتك هنا (اختياري — مش بيتصحح)"></textarea>' +
        '<button class="btn btn-line essay-reveal" type="button" data-act="essay-reveal">اعرض الإجابة النموذجية</button>' +
        '<div class="essay-answer" hidden>' +
          '<div class="ea-head">الإجابة النموذجية</div>' +
          '<p class="ea-body">' + esc(a.a) + '</p>' +
          '<div class="ea-src">من كتاب الوزارة — ص. ' + a.p.join(' / ') + '</div>' +
        '</div>' +
      '</li>';
    }).join('');

    var topics = (lesson.topics || []).map(function (t) { return '<span class="chip">' + esc(t) + '</span>'; }).join('');

    var unitNo = null;
    if (grade === 'g2') {
      var acc = 0;
      g2Units().forEach(function (u, ui) { (u.lessons || []).forEach(function () { if (acc === idx) unitNo = ui + 1; acc++; }); });
    }
    var sumEntry = null;
    ((window.SUMMARIES || {})[grade] || []).forEach(function (su) {
      if (unitNo != null && String(su.unit) === String(unitNo) && (su.pages || []).length && !su.soon) sumEntry = su;
    });
    var sumCorner = sumEntry
      ? '<a class="sum-corner" href="#/summary/' + esc(grade) + '/' + esc(String(sumEntry.unit)) + '" aria-label="تلخيص ' + esc(sumEntry.title) + '">' +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 3.5h8.5L19 8v12.5H6z" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round"/><path d="M14 3.5V8h4.5M8.8 12.5h7M8.8 16h5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"/></svg>' +
          '<span>تلخيص</span></a>'
      : '';

    var unitVideo = (sumEntry && sumEntry.video) ? sumEntry.video : null;
    var lessonVideo = ((window.LESSON_VIDEOS || {})[grade] || {})[String(idx)] || null;
    var lpAll = (window.LESSON_PAGES || {})[grade] || {};
    var lessonPages = lpAll[String(idx)] || null;
    var lpPages = (lessonPages && lessonPages.pages) ? lessonPages.pages : [];

    var examPart = p.exam
      ? '<a class="part cta" href="#/quiz/' + grade + '/lesson/' + idx + '">' + partIcon('exam') +
          '<b>الامتحان الإلكتروني</b><small>' + p.mcq + ' سؤال اختيار بتصحيح فوري ونتيجة في الآخر</small>' +
          '<span class="pchip ok">ابدأ الامتحان ✓</span></a>'
      : '<div class="part wait">' + partIcon('exam') +
          '<b>الامتحان الإلكتروني</b><small>مستني إجابات الأسئلة عشان الطالب يمتحن ويتصحح لوحده</small>' +
          '<span class="pchip wait">⏳</span></div>';

    var parts = '<div class="parts">' +
      (lpPages.length
        ? '<div class="part ok">' + partIcon('memo') +
            '<b>المذكرة والشرح</b><small>' + lpPages.length + ' صفحة شرح — تحت في قسم «الشرح»</small>' +
            '<span class="pchip ok">جاهزة ✓</span></div>'
        : (grade === 'g1'
        ? ''
        : '<div class="part wait">' + partIcon('memo') +
            '<b>المذكرة والشرح</b><small>مستنية ملف مذكرة الدرس (Word أو PDF) يتحوّل لصفحات جوه التطبيق</small>' +
            '<span class="pchip wait">⏳</span></div>')) +
      '<div class="part ok">' + partIcon('q') +
        '<b>الأسئلة</b><small>' + p.mcq + ' اختيار من متعدد · ' + p.essay + ' مقالي — تحت في نفس الصفحة</small>' +
        '<span class="pchip ok">جاهزة ✓</span></div>' +
      examPart +
      (lessonVideo
        ? '<div class="part ok">' + partIcon('video') +
            '<b>فيديوهات الشرح</b><small>' + esc(lessonVideo.title) + ' — ' + esc(lessonVideo.dur || '') + '</small>' +
            '<span class="pchip ok">جاهز ✓</span></div>'
        : (unitVideo
        ? '<div class="part ok">' + partIcon('video') +
            '<b>فيديوهات الشرح</b><small>' + esc(unitVideo.title || 'فيديو تلخيص الوحدة') + '</small>' +
            '<span class="pchip ok">جاهز ✓</span></div>'
        : '')) +
      (sumEntry
        ? '<a class="part cta" href="#/summary/' + esc(grade) + '/' + esc(String(sumEntry.unit)) + '">' + partIcon('q') +
            '<b>تلخيص الوحدة</b><small>' + esc(sumEntry.title) + ' — الخرايط الذهنية والتواريخ والمفاهيم</small>' +
            '<span class="pchip ok">افتح التلخيص ✓</span></a>'
        : '') +
      '</div>';

    return '<button class="back" data-act="back">' + backIcon() + ' رجوع</button>' +
      '<div class="page-head">' +
        '<p class="eyebrow">' + esc(eyebrow) + '</p>' +
        '<h1>' + esc(title) + '</h1>' +
        '<p class="meta">' + p.mcq + ' سؤال اختيار من متعدد · ' + p.essay + ' سؤال مقالي</p>' +
        (topics ? '<div class="chips">' + topics + '</div>' : '') +
      '</div>' +
      '<div class="section-head"><h2>محتويات الدرس</h2><span class="link">' + (function () {
        var c = 2; /* الأسئلة + الامتحان */
        if (lpPages.length || (grade !== 'g1')) c++;
        if (lessonVideo || unitVideo) c++;
        if (sumEntry) c++;
        return c + ' حاجات';
      })() + '</span></div>' +
      parts +
      '<div class="section-head" id="sec-sharh"><h2>الشرح</h2><span class="link">' + (lpPages.length ? lpPages.length + ' صفحة' : (g1SummaryHtml(grade, idx) ? 'ملخص سريع' : 'لسه')) + '</span></div>' +
      (lpPages.length
        ? '<div class="sum-pages">' + lpPages.map(function (pg, i) {
            var src = (typeof pg === 'string') ? pg : pg.src;
            var full = (typeof pg === 'string') ? pg : (pg.full || pg.src);
            return '<figure class="sum-page">' +
              '<div class="sum-page-n">صفحة ' + (i + 1) + ' من ' + lpPages.length + '</div>' +
              '<a href="' + esc(full) + '" target="_blank" rel="noopener"><img src="' + esc(src) + '" alt="شرح الدرس — صفحة ' + (i + 1) + '" loading="lazy" decoding="async"></a>' +
              '<figcaption>دوس على الصفحة تفتحها بحجم كامل وتكبّرها</figcaption>' +
            '</figure>';
          }).join('') + '</div>'
        : (g1SummaryHtml(grade, idx) || '<div class="card soon-card">صفحات شرح الدرس هتتنزل هنا أول ما تيجي — كل درس في مكانه.</div>')) +
      (G1_EXTRA && g1SummaryHtml(grade, idx)
        ? '<div class="section-head"><h2>الخريطة الذهنية</h2><span class="link">من الكتاب</span></div>' + g1MindmapHtml(grade, idx)
        : '') +
      (lessonVideo || unitVideo
        ? '<div class="section-head"><h2>فيديوهات الشرح</h2><span class="link">' + ((lessonVideo && unitVideo) ? 'فيديوهين' : 'فيديو') + '</span></div>' +
          (lessonVideo
            ? '<div class="vid-card">' +
                '<div class="vid-t">' + esc(lessonVideo.title) + (lessonVideo.dur ? ' — ' + esc(lessonVideo.dur) : '') + '</div>' +
                '<video class="vid" controls preload="none" playsinline poster="' + esc(lessonVideo.poster || '') + '">' +
                  '<source src="' + esc(lessonVideo.src) + '" type="video/mp4">' +
                  'متصفحك مش بيدعم الفيديو.' +
                '</video>' +
                '<div class="vid-n">دوس على زر التشغيل — الفيديو مش بيتحمّل غير لما تدوس.</div>' +
              '</div>'
            : '') +
          (unitVideo
            ? '<div class="vid-card">' +
                '<div class="vid-t">' + esc(unitVideo.title || 'فيديو تلخيص الوحدة') + '</div>' +
                '<video class="vid" controls preload="none" playsinline poster="' + esc(unitVideo.poster || '') + '">' +
                  '<source src="' + esc(unitVideo.src) + '" type="video/mp4">' +
                  'متصفحك مش بيدعم الفيديو.' +
                '</video>' +
                '<div class="vid-n">دوس على زر التشغيل — الفيديو مش بيتحمّل غير لما تدوس.</div>' +
              '</div>'
            : '')
        : '') +
      (sumEntry
        ? '<div class="section-head"><h2>تلخيص الوحدة</h2><span class="link">' + (sumEntry.pages || []).length + ' صفحة</span></div>' +
          '<div class="sum-strip">' +
            (sumEntry.pages || []).map(function (pg) {
              var src = (typeof pg === 'string') ? pg : pg.src;
              return '<a class="sum-thumb" href="#/summary/' + esc(grade) + '/' + esc(String(sumEntry.unit)) + '"><img src="' + esc(src) + '" alt="تلخيص" loading="lazy"></a>';
            }).join('') +
          '</div>'
        : '') +
      secsHtml +
      '<div class="section-head"><h2>أسئلة الاختيار من متعدد</h2><span class="link">' + p.mcq + '</span></div>' +
      qHtml +
      (essays ? '<div class="section-head"><h2>الأسئلة المقالية</h2><span class="link">' + p.essay + '</span></div><ul class="essays">' + essays + '</ul>' : '') +
      '<a class="btn btn-line" style="width:100%;margin-top:14px" href="' + WA_LESSON + '" target="_blank" rel="noopener">ابعت ملفات الدرس على واتساب</a>' +
      footer();
  }

  function backIcon() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M10 6l6 6-6 6" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }

  function viewExamEssays(grade, idx, type) {
    setActiveTab('exams');
    var isExam = type === 'exam';
    var src = isExam
      ? (grade === 'g1' ? g1Exams()[idx] : g2Exams()[idx])
      : (grade === 'g1' ? g1Exams()[idx] : g2Lessons()[idx]);
    if (!src) return viewExams();
    essayCtx = { grade: grade, idx: parseInt(idx, 10), type: type, title: src.title || 'الأسئلة المقالية' };
    var E = window.ESSAY_EVAL;
    var keyed = !!(E && E.hasKeypoints && E.hasKeypoints(essayExamKey()));
    var ansSet = isExam
      ? ((window.ESSAY_EXAM_ANSWERS && window.ESSAY_EXAM_ANSWERS[grade + ':' + idx]) || null)
      : ((window.ESSAY_ANSWERS && window.ESSAY_ANSWERS[grade + ':' + idx]) || null);
    var items = (src.essay || []).map(function (q, qi) {
      var a = ansSet ? ansSet[String(qi)] : null;
      var hasKp = keyed && !!E.keypointsFor(essayExamKey(), qi);
      if (!a) return '<li><b>' + q.n + '.</b> ' + esc(q.text) + '</li>';
      return '<li class="essay" data-qi="' + qi + '">' +
        '<div class="essay-q"><b>' + q.n + '.</b> ' + esc(q.text) + '</div>' +
        '<textarea class="essay-box" rows="5" placeholder="' + (hasKp ? 'اكتب إجابتك هنا، وبعدها اضغط «قيّم إجابتي»' : 'اكتب إجابتك هنا (اختياري — مش بيتصحح)') + '"></textarea>' +
        '<div class="essay-acts">' +
          (hasKp ? '<button class="btn btn-purple essay-eval" type="button" data-act="essay-eval" data-qi="' + qi + '">قيّم إجابتي</button>' : '') +
          '<button class="btn btn-line essay-reveal" type="button" data-act="essay-reveal">اعرض الإجابة النموذجية</button>' +
        '</div>' +
        (hasKp ? '<div class="essay-evalbox" hidden></div>' : '') +
        '<div class="essay-answer" hidden>' +
          '<div class="ea-head">الإجابة النموذجية</div>' +
          '<p class="ea-body">' + esc(a.a) + '</p>' +
          '<div class="ea-src">من كتاب الوزارة — ص. ' + a.p.join(' / ') + '</div>' +
        '</div></li>';
    }).join('');
    var saveBlock = keyed ? '<div class="card essay-save">' +
        '<b>خلصت الإجابات؟</b>' +
        '<p class="meta">التقييم ده تقديري وبيساعدك تراجع، ومش درجة رسمية — أ/ عمرو بيقدر يعدّلها من لوحة الإدارة.</p>' +
        '<button class="btn" style="width:100%" data-act="essay-save">احفظ إجاباتي عند أ/ عمرو</button>' +
        '<div class="essay-save-msg" id="essaySaveMsg"></div>' +
      '</div>' : '';
    return '<button class="back" data-act="back">' + backIcon() + ' رجوع</button>' +
      '<div class="page-head"><p class="eyebrow">' + esc(src.title || '') + '</p><h1>الأسئلة المقالية</h1>' +
      '<p class="meta">' + (src.essay || []).length + ' سؤال مقالي — الإجابة النموذجية من كتاب الوزارة بأرقام الصفحات</p></div>' +
      '<ul class="essays">' + items + '</ul>' + saveBlock + footer();
  }

  function viewExams() {
    setActiveTab('exams');
    var G = GRADES[state.grade];
    var head = '<div class="page-head"><p class="eyebrow">' + esc(G.name) + '</p><h1>الامتحانات الإلكترونية</h1>' +
      '<p class="meta">تصحيح فوري بعد كل سؤال، ونتيجة في الآخر</p></div>';

    if (state.grade !== 'g1') {
      var g2l = g2Lessons();
      var ready2e = readyLessons('g2');
      var rows2 = g2l.map(function (l, i) {
        if (ready2e.indexOf(i) < 0) return '';
        if (lockedUnit(unitOfLessonIdx('g2', i))) {
          return '<div class="row"><div class="row-num" style="background:#8a7a5a">\uD83D\uDD12</div>' +
            '<div class="row-main"><div class="row-title">' + esc(l.title || l.label) + '</div>' +
            '<div class="row-sub">امتحان الدرس ده برّا نطاق اشتراكك</div></div></div>';
        }
        var ready = (l.mcq || []).some(function (q) { return q.correct != null; });
        return '<a class="row" href="' + (ready ? '#/quiz/g2/lesson/' + i : '#/lesson/g2/' + i) + '">' +
          '<div class="row-num">' + (i + 1) + '</div>' +
          '<div class="row-main"><div class="row-title">' + esc(l.title || l.label) + '</div>' +
          '<div class="row-sub">' + (l.mcq || []).length + ' سؤال اختيار' + (ready ? ' · بتصحيح فوري' : '') + '</div></div>' + goIcon() + '</a>';
      }).join('');
      var g2e = g2Exams();
      var g2ExamRows = g2e.map(function (e, i) {
        if (lockedExam(i)) {
          return '<div class="row"><div class="row-num" style="background:#8a7a5a">\uD83D\uDD12</div>' +
            '<div class="row-main"><div class="row-title">' + esc(e.title) + '</div>' +
            '<div class="row-sub">مقفول — اطلب الكود</div></div></div>';
        }
        return '<a class="row" href="#/quiz/g2/exam/' + i + '">' +
          '<div class="row-num" style="background:var(--gold);color:#2a1140">' + (i + 1) + '</div>' +
          '<div class="row-main"><div class="row-title">' + esc(e.title) + '</div>' +
          '<div class="row-sub">' + e.mcq.length + ' اختيار · ' + e.essay.length + ' مقالي</div></div>' + goIcon() + '</a>' +
          ((e.essay || []).length
            ? '<a class="row" href="#/essayexam/g2/exam/' + i + '" style="margin-top:-6px">' +
                '<div class="row-num" style="background:#B8862B">✎</div>' +
                '<div class="row-main"><div class="row-title">الأسئلة المقالية — ' + esc(e.title) + '</div>' +
                '<div class="row-sub">' + e.essay.length + ' سؤال بالإجابة النموذجية</div></div>' + goIcon() + '</a>'
            : '');
      }).join('');
      return head +
        '<div class="notice"><b>إجابات «' + esc(G.short) + '» من كتاب الوزارة نفسه.</b><br>كل إجابة معاها نص الصفحة ورقمها، والسؤال اللي الكتاب مش بيغطيه بيتقال عليه صريح بدل التخمين.</div>' +
        (g2e.length
          ? '<div class="section-head"><h2>الامتحانات الشاملة</h2><span class="link">' + g2e.length + '</span></div>' +
            '<div class="card card-tight">' + g2ExamRows + '</div>'
          : '') +
        '<div class="section-head"><h2>امتحانات الدروس</h2><span class="link">' + g2l.length + '</span></div>' +
        '<div class="card card-tight">' + rows2 + '</div>' +
        '<a class="btn btn-line" style="width:100%;margin-top:14px" href="#/bank">افتح بنك الأسئلة كامل</a>' + footer();
    }

    if (freeOn() || planUnit()) return head + lockCard() + footer();
    var g1Ready = readyLessons('g1');
    var lessonRows = g1Lessons().map(function (l, i) {
      if (g1Ready.indexOf(i) < 0) return '';
      return '<a class="row" href="#/quiz/g1/lesson/' + i + '">' +
        '<div class="row-num">' + (i + 1) + '</div>' +
        '<div class="row-main"><div class="row-title">' + esc(cleanLessonTitle(l.title)) + '</div>' +
        '<div class="row-sub">' + l.mcq.length + ' سؤال اختيار · بتصحيح فوري</div></div>' + goIcon() + '</a>';
    }).join('');

    var examRows = g1Exams().map(function (e, i) {
      return '<a class="row" href="#/quiz/g1/exam/' + i + '">' +
        '<div class="row-num">' + (i + 1) + '</div>' +
        '<div class="row-main"><div class="row-title">' + esc(e.title) + '</div>' +
        '<div class="row-sub">' + e.mcq.length + ' اختيار · ' + e.essay.length + ' مقالي</div></div>' + goIcon() + '</a>' +
        ((e.essay || []).length
          ? '<a class="row" href="#/essayexam/g1/' + i + '" style="margin-top:-6px">' +
              '<div class="row-num" style="background:#B8862B">✎</div>' +
              '<div class="row-main"><div class="row-title">الأسئلة المقالية — ' + esc(e.title) + '</div>' +
              '<div class="row-sub">' + e.essay.length + ' سؤال بالإجابة النموذجية</div></div>' + goIcon() + '</a>'
          : '');
    }).join('');

    return head +
      '<div class="notice">الأسئلة والإجابات من مذكرتك «الدروس والامتحانات الشاملة — الصف الأول الثانوي». الدرجة بتظهر بعد آخر سؤال، ومعاها مراجعة للأسئلة اللي غلطت فيها.</div>' +
      (lessonRows.trim()
        ? '<div class="section-head"><h2>امتحانات الدروس</h2><span class="link">' + visibleLessons('g1').length + '</span></div>' +
          '<div class="card card-tight">' + lessonRows + '</div>'
        : '') +
      '<div class="section-head"><h2>الامتحانات الشاملة</h2><span class="link">' + g1Exams().length + '</span></div>' +
      '<div class="card card-tight">' + examRows + '</div>' + footer();
  }

  function viewBank() {
    setActiveTab('bank');
    var G = GRADES[state.grade];
    var head = '<div class="page-head"><p class="eyebrow">' + esc(G.name) + '</p><h1>بنك الأسئلة</h1>' +
      '<p class="meta">اضغط على أي درس تشوف أسئلته</p></div>';

    if (state.grade === 'g1') {
      if (freeOn() || planUnit()) return head + lockCard() + footer();
      var g1ReadyB = readyLessons('g1');
      var g1Base = 0;
      var rows = g1Lessons().map(function (l, i) {
        var from = g1Base + 1, to = g1Base + (l.mcq || []).length;
        g1Base = to;
        if (g1ReadyB.indexOf(i) < 0) return '';
        return '<a class="row" href="#/lesson/g1/' + i + '">' +
          '<div class="row-num">' + (i + 1) + '</div>' +
          '<div class="row-main"><div class="row-title">' + esc(cleanLessonTitle(l.title)) + '</div>' +
          '<div class="row-sub">أسئلة ' + from + '–' + to + ' · ' + l.essay.length + ' مقالي</div></div>' + goIcon() + '</a>';
      }).join('');
      var examRows = g1Exams().map(function (e, i) {
        return '<a class="row" href="#/quiz/g1/exam/' + i + '">' +
          '<div class="row-num">' + (i + 1) + '</div>' +
          '<div class="row-main"><div class="row-title">' + esc(e.title) + '</div>' +
          '<div class="row-sub">' + e.mcq.length + ' اختيار · ' + e.essay.length + ' مقالي</div></div>' + goIcon() + '</a>';
      }).join('');
      return head + '<div class="card card-tight">' + rows + '</div>' +
        '<div class="section-head"><h2>أسئلة الامتحانات الشاملة</h2><span class="link">' + g1Exams().length + '</span></div>' +
        '<div class="card card-tight">' + examRows + '</div>' + footer();
    }

    var unitsHtml = g2Units().map(function (u, ui) {
      if (lockedUnit(ui)) {
        return '<div class="section-head"><h2>' + esc(u.name) + '</h2></div>' + lockCard();
      }
      var rows = (u.lessons || []).map(function (l) {
        var idx = g2Lessons().indexOf(l);
        var g2All = g2Lessons(), g2From = 1;
        for (var gi = 0; gi < idx; gi++) g2From += (g2All[gi].mcq || []).length;
        return '<a class="row" href="#/lesson/g2/' + idx + '">' +
          '<div class="row-num">' + (idx + 1) + '</div>' +
          '<div class="row-main"><div class="row-title">' + esc(l.title || l.label) + '</div>' +
          '<div class="row-sub">أسئلة ' + g2From + '–' + (g2From + l.mcq.length - 1) + ' · ' + l.essay.length + ' مقالي</div></div>' + goIcon() + '</a>';
      }).join('');
      return '<div class="section-head"><h2>' + esc(u.name) + '</h2>' + (freeOn() ? freeBadge() : '') + '</div><div class="card card-tight">' + rows + '</div>';
    }).join('');

    return head + unitsHtml + footer();
  }

  function viewSoon(key) {
    setActiveTab('home');
    var map = {
      explain: {
        title: 'الشرح والتفصيل',
        lead: 'هنا هيبقى شرح كل درس بالتفصيل، مقسّم عناصر زي ما اتعمل في مذكراتك.',
        will: ['شرح كل درس مقسّم لعناصر رئيسية وفرعية', 'جداول مقارنة وأسباب ونتائج', 'بطاقات حفظ للمعلومات الكبيرة', 'صور تاريخية مع كل درس'],
        need: ['ملفات الشرح لكل درس (Word أو PDF)، أو المذكرة كاملة', 'ترتيب الدروس اللي تحب يظهر بيه', 'أي صور أو وثائق عايزها جوه الدرس'],
        wa: 'https://wa.me/201200964098?text=%D8%A3%D8%B3%D8%AA%D8%A7%D8%B0+%D8%B9%D9%85%D8%B1%D9%88%D8%8C+%D8%B9%D8%A7%D9%8A%D8%B2+%D8%A3%D8%A8%D8%B9%D8%AA%D9%84%D9%83+%D9%85%D9%84%D9%81%D8%A7%D8%AA+%D8%A7%D9%84%D8%B4%D8%B1%D8%AD+%D8%B9%D8%B4%D8%A7%D9%86+%D8%AA%D8%AA%D8%AD%D8%B7+%D9%81%D9%8A+%D8%A7%D9%84%D8%AA%D8%B7%D8%A8%D9%8A%D9%82.'
      },
      maps: {
        title: 'الصور والخرائط الذهنية',
        lead: 'الخرائط الذهنية والصور اللي بتساعد الطالب يحفظ بسرعة.',
        will: ['خريطة ذهنية لكل درس', 'خطوط زمنية للأحداث', 'خرائط تاريخية (مصر والعالم)', 'بطاقات مراجعة قبل الامتحان'],
        need: ['صور الخرائط الذهنية اللي عملتها، أو ملفاتها', 'أو قوللي الدروس اللي عايز لها خرائط وأنا أعملها', 'الخرائط الجغرافية اللي تحب تظهر في الدرس'],
        wa: 'https://wa.me/201200964098?text=%D8%A3%D8%B3%D8%AA%D8%A7%D8%B0+%D8%B9%D9%85%D8%B1%D9%88%D8%8C+%D8%B9%D8%A7%D9%8A%D8%B2+%D8%A3%D8%A8%D8%B9%D8%AA%D9%84%D9%83+%D8%B5%D9%88%D8%B1+%D8%A7%D9%84%D8%AE%D8%B1%D8%A7%D8%A6%D8%B7+%D8%A7%D9%84%D8%B0%D9%87%D9%86%D9%8A%D8%A9+%D8%B9%D8%B4%D8%A7%D9%86+%D8%AA%D8%AA%D8%AD%D8%B7+%D9%81%D9%8A+%D8%A7%D9%84%D8%AA%D8%B7%D8%A8%D9%8A%D9%82.'
      },
      videos: {
        title: 'فيديوهات الشرح',
        lead: 'فيديوهات شرح لكل درس تفتح من جوه التطبيق.',
        will: ['فيديو لكل درس', 'مراجعات نهائية قصيرة', 'حل نماذج امتحانات على الفيديو'],
        need: ['لينكات الفيديوهات (يوتيوب / تليجرام / فيسبوك)', 'أو ملفات الفيديو نفسها', 'لو الفيديوهات لسه، قوللي نبدأ بأنهي درس'],
        wa: 'https://wa.me/201200964098?text=%D8%A3%D8%B3%D8%AA%D8%A7%D8%B0+%D8%B9%D9%85%D8%B1%D9%88%D8%8C+%D8%AF%D9%8A+%D9%84%D9%8A%D9%86%D9%83%D8%A7%D8%AA+%D9%81%D9%8A%D8%AF%D9%8A%D9%88%D9%87%D8%A7%D8%AA+%D8%A7%D9%84%D8%B4%D8%B1%D8%AD+%D8%B9%D8%B4%D8%A7%D9%86+%D8%AA%D8%AA%D8%AD%D8%B7+%D9%81%D9%8A+%D8%A7%D9%84%D8%AA%D8%B7%D8%A8%D9%8A%D9%82.'
      }
    };
    var m = map[key] || map.explain;
    function list(arr) {
      return arr.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('');
    }
    return '<button class="back" data-act="back">' + backIcon() + ' رجوع</button>' +
      '<div class="page-head"><p class="eyebrow">قيد التجهيز</p><h1>' + esc(m.title) + '</h1>' +
      '<p class="meta">' + esc(m.lead) + '</p></div>' +
      '<div class="section-head"><h2>هيتحط هنا</h2></div>' +
      '<div class="card"><ul class="essays" style="margin-top:0">' + list(m.will) + '</ul></div>' +
      '<div class="section-head"><h2>اللي محتاجه منك</h2></div>' +
      '<div class="card"><ul class="essays" style="margin-top:0">' + list(m.need) + '</ul></div>' +
      '<a class="btn btn-purple" style="width:100%" href="' + m.wa + '" target="_blank" rel="noopener">ابعت الملفات على واتساب</a>' +
      '<div class="notice">لما الملفات توصل، القسم بيتحوّل من «قيد التجهيز» لـ«جاهز» بنفس شكل التطبيق. مفيش حاجة هتتحط من غير ما تشوفها وتعتمدها الأول.</div>' +
      footer();
  }

  /* ---------------- لوحة الإدارة (شاشة المدرس) — المرحلة الأولى: واجهة ---------------- */
  var adminState = { key: '', rows: null, attempts: null, loading: false, error: '', demo: false, q: '', addOpen: false };
  function planLabel(plan, unit) {
    if (plan !== 'unit') return 'المقرر كامل';
    return unit === 'u2' ? 'وحدة تانية' : unit === 'u3' ? 'وحدة تالتة' : 'وحدة أولى';
  }
  function planSelect(id, plan, unit) {
    function opt(v, t) {
      var on = (v === 'all') ? (plan !== 'unit') : (plan === 'unit' && (unit || 'u1') === v);
      return '<option value="' + v + '"' + (on ? ' selected' : '') + '>' + t + '</option>';
    }
    return '<select class="adm-input" data-act="adm-plan" data-id="' + esc(id) + '" style="max-width:180px;margin:0">' +
      opt('all', 'المقرر كامل') + opt('u1', 'وحدة أولى') + opt('u2', 'وحدة تانية') + opt('u3', 'وحدة تالتة') +
      '</select>';
  }

  function adminOn() {
    var a = (window.APP_CONFIG || {}).admin || {};
    return !!a.enabled;
  }
  function adminKeyGet() {
    if (adminState.key) return adminState.key;
    try { return sessionStorage.getItem('ta3lom:adminkey') || ''; } catch (e) { return ''; }
  }
  function adminKeySet(k) {
    adminState.key = k || '';
    try { sessionStorage.setItem('ta3lom:adminkey', adminState.key); } catch (e) {}
  }

  var ADMIN_DEMO = {
    students: [
      { full_name: 'أحمد محمود سيد', phone: '01000000001', grade: 'g2', attempts: 7, best_score: 18, last_at: '2026-12-25T21:14:00Z', active_codes: 1 },
      { full_name: 'مريم إبراهيم حسن', phone: '01000000002', grade: 'g2', attempts: 3, best_score: 15, last_at: '2026-12-25T19:02:00Z', active_codes: 1 },
      { full_name: 'يوسف علي عبد الله', phone: '01000000003', grade: 'g2', attempts: 1, best_score: 9, last_at: '2026-12-24T17:41:00Z', active_codes: 0 }
    ],
    attempts: [
      { full_name: 'أحمد محمود سيد', title: 'الوحدة الأولى — الدرس الأول', kind: 'lesson', mcq_score: 18, mcq_total: 20, essay_score: 0, essay_max: 0, final_score: 18, final_total: 20, duration_sec: 412, created_at: '2026-12-25T21:14:00Z' },
      { full_name: 'مريم إبراهيم حسن', title: 'الوحدة الأولى — الدرس الثاني', kind: 'lesson', mcq_score: 15, mcq_total: 20, essay_score: 0, essay_max: 0, final_score: 15, final_total: 20, duration_sec: 505, created_at: '2026-12-25T19:02:00Z' },
      { full_name: 'يوسف علي عبد الله', title: 'امتحان الوحدة الأولى', kind: 'exam', mcq_score: 9, mcq_total: 20, essay_score: 4, essay_max: 10, final_score: 13, final_total: 30, duration_sec: 688, created_at: '2026-12-24T17:41:00Z' }
    ]
  };

  /* شاشة المدرس — بتكلم سيرفر Cloudflare مباشرة بمفتاح الإدارة */
  function admFetch(path, body) {
    var k = adminKeyGet();
    var opt = body
      ? { method: 'POST', headers: { 'Content-Type': 'text/plain', 'X-Admin-Key': k }, body: JSON.stringify(body) }
      : { headers: { 'X-Admin-Key': k } };
    return fetch(API + path, opt).then(function (r) { return r.json(); });
  }

  function adminLoad() {
    if (adminState.demo) {
      adminState.rows = ADMIN_DEMO.students;
      adminState.attempts = ADMIN_DEMO.attempts;
      adminState.loading = false;
      adminState.error = '';
      render();
      return;
    }
    if (!adminKeyGet()) { adminState.loading = false; adminState.error = ''; render(); return; }
    adminState.loading = true;
    adminState.error = '';
    render();
    Promise.all([admFetch('/admin/list'), admFetch('/admin/results')]).then(function (res) {
      var L = res[0], R = res[1];
      adminState.loading = false;
      if (!L || !L.ok) {
        adminState.error = (L && L.error === 'forbidden') ? 'forbidden' : 'load_failed';
        if (L && L.error === 'forbidden') adminKeySet('');
        render();
        return;
      }
      var results = (R && R.results) || [];
      var bySid = {};
      results.forEach(function (r) { (bySid[r.sid] = bySid[r.sid] || []).push(r); });
      adminState.rows = (L.students || []).map(function (s) {
        var rs = bySid[s.id] || [];
        var best = null, last = 0;
        rs.forEach(function (r) {
          var sc = (r.mcq && r.mcq.score) || 0;
          if (best === null || sc > best) best = sc;
          if ((r.ts || 0) > last) last = r.ts;
        });
        return {
          id: s.id, full_name: s.name, code: s.code, active: !!s.active,
          plan: s.plan || 'all', unit: s.unit || '',
          guardian_name: s.guardianName || '', guardian_phone: s.guardianPhone || '',
          grade: '', attempts: rs.length, best_score: best,
          last_at: last ? new Date(last).toISOString() : null,
          active_codes: s.active ? 1 : 0, logins: s.logins || 0
        };
      });
      adminState.attempts = results.slice().sort(function (a, b) { return (b.ts || 0) - (a.ts || 0); }).map(function (r) {
        var m = r.mcq || {}, e = r.essay || null, f = r.final || m;
        return {
          id: r.id, full_name: r.name, title: r.title || '',
          kind: (r.type === 'exam' ? 'exam' : 'lesson'), grade: r.grade,
          mcq_score: m.score, mcq_total: m.total,
          essay_max: e ? e.max : 0, essay_score: e ? e.score : 0,
          final_score: f.score, final_total: f.total,
          created_at: r.ts ? new Date(r.ts).toISOString() : ''
        };
      });
      render();
    }).catch(function () {
      adminState.loading = false;
      adminState.error = 'load_failed';
      render();
    });
  }

  function adminCsv() {
    var rows = adminState.rows || [];
    var head = ['الاسم', 'الكود', 'الحالة', 'نوع الاشتراك', 'عدد المحاولات', 'أفضل درجة', 'آخر محاولة'];
    function q(v) { return '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"'; }
    function when(iso) {
      if (!iso) return '';
      var d = new Date(iso);
      return d.toLocaleDateString('ar-EG') + ' ' + d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
    }
    var lines = [head.map(q).join(',')];
    rows.forEach(function (s) {
      lines.push([
        s.full_name || '', s.code || '', s.active ? 'شغال' : 'مقفول', planLabel(s.plan, s.unit),
        s.attempts || 0, (s.best_score == null ? '' : s.best_score), when(s.last_at)
      ].map(q).join(','));
    });
    var csv = '\ufeff' + lines.join('\r\n');
    try {
      var blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      var a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = 'طلبة-المنصة-' + new Date().toISOString().slice(0, 10) + '.csv';
      document.body.appendChild(a);
      a.click();
      setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 1500);
    } catch (e) {}
  }

  function adminCard(s) {
    var best = (s.best_score == null) ? '—' : s.best_score;
    return '<div class="adm-row">' +
      '<div class="adm-main"><b>' + esc(s.full_name || '—') + '</b>' +
        '<span class="adm-sub">' + (s.code ? 'الكود: ' + esc(s.code) : 'بدون كود') + (s.logins ? ' · دخل ' + esc(s.logins) + ' مرة' : '') + '</span></div>' +
      '<div class="adm-stats">' +
        '<span>أفضل درجة: <b>' + esc(best) + '</b></span>' +
        '<span>الاشتراك: <b>' + esc(planLabel(s.plan, s.unit)) + '</b></span>' +
        (s.guardian_phone ? '<span>ولي الأمر: <b>' + esc(s.guardian_name || '—') + ' · ' + esc(s.guardian_phone) + '</b></span>' : '<span>ولي الأمر: <b>مش مسجل</b></span>') +
        '<span>محاولات: <b>' + esc(s.attempts || 0) + '</b></span>' +
        '<span>آخر محاولة: <b>' + (s.last_at ? esc(fmtWhen(s.last_at)) : '—') + '</b></span>' +
        (s.active ? '<span class="adm-ok">الكود شغال</span>' : '<span class="adm-off">الكود مقفول</span>') +
      '</div>' +
      '<div class="adm-actions">' +
        '<button class="btn btn-line btn-sm" data-act="adm-toggle" data-id="' + esc(s.id) + '" data-on="' + (s.active ? '1' : '0') + '">' + (s.active ? 'أوقف الكود' : 'شغّل الكود') + '</button>' +
        planSelect(s.id, s.plan, s.unit) +
        '<button class="btn btn-line btn-sm" data-act="adm-wa-guardian" data-id="' + esc(s.id) + '">ابعت لولي الأمر</button>' +
        '<button class="btn btn-line btn-sm" data-act="adm-del" data-id="' + esc(s.id) + '">حذف</button>' +
      '</div></div>';
  }

  function viewAdmin(p) {
    setActiveTab('');
    if (!adminOn()) {
      return '<div class="page-head"><h1>مش متاح</h1><p class="meta">الشاشة دي متقفلة.</p></div>' +
        '<button class="btn ghost" data-act="back">رجوع</button>';
    }
    var demo = (p && p[1] === 'demo');
    if (demo !== adminState.demo) { adminState.demo = demo; adminState.rows = null; adminState.attempts = null; adminState.error = ''; }
    var key = adminKeyGet();

    var head = '<div class="page-head"><p class="eyebrow">شاشة المدرس</p><h1>الطلبة والنتايج</h1>' +
      '<p class="meta">قايمة الطلبة، درجة كل واحد، آخر محاولة، عدد المحاولات، وتصدير Excel</p></div>' +
      (demo ? '<div class="adm-demo">بيانات تجريبية للتصميم — مش نتايج حقيقية</div>' : '');

    if (!demo && !key) {
      return head +
        '<div class="card">' +
          '<div class="adm-lock">ادخل مفتاح الإدارة عشان تشوف النتايج</div>' +
          '<input id="admKey" class="adm-input" type="password" placeholder="مفتاح الإدارة" autocomplete="off">' +
          '<button class="btn btn-purple" style="width:100%;margin-top:10px" data-act="adm-login">دخول</button>' +
          (adminState.error === 'forbidden' ? '<div class="saved-note bad">المفتاح غلط — جرّب تاني.</div>' : '') +
        '</div>' +
        '<button class="btn ghost" data-act="back">رجوع</button>';
    }

    var body;
    if (adminState.loading) {
      body = '<div class="notice">بيحمّل النتايج…</div>';
    } else if (adminState.error) {
      body = '<div class="card"><b>مش قادر أجيب النتايج دلوقتي</b><div class="adm-sub">جرّب تحديث الصفحة، أو ادخل المفتاح تاني.</div></div>' +
        '<button class="btn btn-line" style="width:100%" data-act="adm-refresh">حاول تاني</button>';
    } else if (adminState.rows === null) {
      body = '<div class="notice">جاهز…</div>';
      setTimeout(adminLoad, 0);
    } else {
      var q = adminState.q.trim();
      var rows = adminState.rows.filter(function (s) {
        return !q || String(s.full_name || '').indexOf(q) >= 0 || String(s.phone || '').indexOf(q) >= 0;
      });
      var attempts = (adminState.attempts || []).slice(0, 15);
      var addPanel = !adminState.addOpen ? '' :
        '<div class="card">' +
          '<b>كود جديد</b>' +
          '<div class="adm-sub">اكتب اسم الطالب واختار نوع الاشتراك</div>' +
          '<input id="admNewName" class="adm-input" type="text" placeholder="اسم الطالب" style="margin-top:10px">' +
          '<select id="admNewPlan" class="adm-input" style="margin-top:10px">' +
            '<option value="all">المقرر كامل — 150 جنيه</option>' +
            '<option value="u1">وحدة أولى — 50 جنيه</option>' +
            '<option value="u2">وحدة تانية — 50 جنيه</option>' +
            '<option value="u3">وحدة تالتة — 50 جنيه</option>' +
          '</select>' +
          '<input id="admNewGName" class="adm-input" type="text" placeholder="اسم ولي الأمر (اختياري)" style="margin-top:10px">' +
          '<input id="admNewGPhone" class="adm-input" type="tel" inputmode="numeric" placeholder="رقم ولي الأمر (اختياري)" style="margin-top:10px">' +
          '<div class="adm-actions" style="margin-top:10px">' +
            '<button class="btn btn-purple" data-act="adm-add-go">اعمل الكود</button>' +
            '<button class="btn btn-line" data-act="adm-add-cancel">إلغاء</button>' +
          '</div>' +
          '<div class="adm-sub" id="admAddMsg" style="margin-top:8px"></div>' +
        '</div>';
      body =
        '<div class="adm-tools">' +
          '<input id="admQ" class="adm-input" type="search" placeholder="دوّر باسم الطالب أو رقمه" value="' + esc(adminState.q) + '">' +
          '<div class="adm-actions">' +
            '<button class="btn btn-line" data-act="adm-refresh">تحديث</button>' +
            '<button class="btn btn-line" data-act="adm-issue">كود جديد</button>' +
            '<button class="btn btn-purple" data-act="adm-export">تصدير Excel</button>' +
          '</div>' +
        '</div>' +
        '<div class="adm-count">' + rows.length + ' طالب · ' + (adminState.attempts || []).length + ' محاولة</div>' +
        addPanel +
        (rows.length ? rows.map(adminCard).join('') : '<div class="notice">مفيش طالب مطابق.</div>') +
        '<div class="section-head"><h2>آخر المحاولات</h2><span class="link">' + attempts.length + '</span></div>' +
        (attempts.length
          ? attempts.map(function (r) {
              return '<div class="card adm-att"><b>' + esc(r.full_name || '—') + '</b>' +
                '<div class="adm-sub">' + esc(r.title || '') + ' · ' + (r.kind === 'exam' ? 'امتحان' : 'درس') + '</div>' +
                '<div class="adm-stats"><span>اختيار: <b>' + esc(r.mcq_score) + '/' + esc(r.mcq_total) + '</b></span>' +
                  (Number(r.essay_max) ? '<span>مقالي: <b>' + esc(r.essay_score) + '/' + esc(r.essay_max) + '</b></span>' : '') +
                  '<span>الكل: <b>' + esc(r.final_score) + '/' + esc(r.final_total) + '</b></span>' +
                  (r.duration_sec ? '<span>الوقت: <b>' + Math.round(r.duration_sec / 60) + ' د</b></span>' : '') +
                  '<span>' + esc(fmtWhen(r.created_at)) + '</span></div></div>';
            }).join('')
          : '<div class="notice">مفيش محاولات لسه.</div>') +
        '<button class="btn ghost" data-act="adm-logout">خروج من الشاشة</button>';
    }

    return head + body + footer();
  }

  function viewSubscribe() {
    setActiveTab('');
    var items = [
      'كل وحدات المنصة — الدروس بصفحات الشرح كاملة',
      'امتحانات الدروس والامتحانات الشاملة بتصحيح فوري بعد كل سؤال',
      'تلخيصات الوحدات وفيديوهات الشرح',
      'سجّل عشان نتحفظ نتايجك عند أ/ عمرو وتظهر له في شاشة المتابعة',
      'الأسئلة المقالية بإجاباتها النموذجية من كتاب الوزارة'
    ].map(function (t) {
      return '<div class="row"><div class="row-num" style="background:var(--gold-pale);color:var(--gold)">✓</div>' +
        '<div class="row-main"><div class="row-sub" style="font-size:13px">' + esc(t) + '</div></div></div>';
    }).join('');
    return '<div class="page-head"><p class="eyebrow">الاشتراك</p><h1>اشترك الآن</h1>' +
      '<p class="meta">الوحدة الأولى مفتوحة مجانًا لأي حد. الباقات بتفتح اللي بعدها.</p></div>' +
      '<div class="card">' + items + '</div>' +
      /* الكارت القديم «السعر يحدده أ/ عمرو» اتشال خلاص بعد ما عمرو حدد الأسعار ٢٩ ديسمبر. */
      '<div class="card">' +
        '<div class="adm-sub" style="margin-bottom:8px">باقة وحدة كاملة</div>' +
        '<div class="kv"><span>السعر</span><b>50 جنيه</b></div>' +
        '<div class="kv"><span>بتشمل</span><b>دروس الوحدة + امتحانات دروسها + تلخيصها وفيديوهاتها</b></div>' +
        '<div class="adm-sub" style="margin:14px 0 8px">باقة المقرر كامل — الترم الأول والتاني</div>' +
        '<div class="kv"><span>السعر</span><b>150 جنيه</b></div>' +
        '<div class="kv"><span>بتشمل</span><b>كل الوحدات وكل الامتحانات والتلخيصات</b></div>' +
        '<div class="notice" style="margin-top:12px;text-align:center"><b>الوحدة الأولى مفتوحة مجانًا لأي حد.</b></div>' +
        '<div class="kv" style="margin-top:10px"><span>إنستا باي</span><b>01200964098</b>' +
          '<button class="btn btn-line btn-sm" data-act="copy" data-v="01200964098">انسخ</button></div>' +
        '<div class="kv"><span>فودافون كاش</span><b>01043601347</b>' +
          '<button class="btn btn-line btn-sm" data-act="copy" data-v="01043601347">انسخ</button></div>' +
      '</div>' +
      '<div class="notice" style="text-align:center;font-size:14px"><b>بعد التحويل سجّل رقم العملية في صفحة الدفع. الكود بيظهرلك في صفحة حالة الطلب برقم الطلب ورقم الموبايل، وممكن أ/ عمرو يبعتهولك على واتساب.</b></div>' +
      '<a class="btn btn-purple" style="width:100%" href="#/pay">حوّلت بالفعل — سجّل التحويل</a>' +
      '<a class="btn btn-line" style="width:100%;margin-top:8px" href="' + WA_SUB + '" target="_blank" rel="noopener">محتاج مساعدة؟ كلمني على واتساب</a>' +
      '<div class="notice">لو معاك كود طالب جاهز، <b data-act="open-gate" style="cursor:pointer;text-decoration:underline">ادخل بكودك من هنا</b>.</div>' +
      footer();
  }

  /* ---------------- صفحة الدفع: تحويل + تسجيل رقم العملية ----------------
     الأرقام اللي كانت متحطة في صفحة الاشتراك من ٢٩ ديسمبر. لو اتغيرت،
     بتتغير من مكان واحد هنا. */
  var PAY_INSTAPAY = '01200964098';
  var PAY_VODAFONE = '01043601347';
  var payState = { pkg: 'all', method: 'instapay', unit: 'u1', out: '' };

  function viewPay() {
    setActiveTab('subscribe');
    var g = state.grade;
    var units = (g === 'g2') ? g2Units().map(function (u, i) { return { id: 'u' + (i + 1), name: u.name }; }) : [];
    if (g !== 'g2') { payState.pkg = 'all'; }
    var me = null;
    try { me = JSON.parse(localStorage.getItem('ta3lom:student:v1') || 'null'); } catch (e) {}
    var preName = me && me.name ? me.name : '';
    var prePhone = me && me.phone ? me.phone : '';

    var pkgHtml = '<div class="adm-sub" style="margin-bottom:8px">اختار الباقة</div>' +
      '<div class="row" data-act="pay-pkg" data-pkg="all" style="cursor:pointer;border:2px solid ' + (payState.pkg === 'all' ? 'var(--purple)' : 'transparent') + '">' +
        '<div class="row-main"><div class="row-title">المقرر كامل — الترم الأول والتاني</div>' +
        '<div class="row-sub">كل الوحدات وكل الامتحانات والتلخيصات</div></div>' +
        '<b style="color:var(--purple)">150 جنيه</b></div>';
    if (units.length) {
      pkgHtml += '<div class="row" data-act="pay-pkg" data-pkg="unit" style="cursor:pointer;border:2px solid ' + (payState.pkg === 'unit' ? 'var(--purple)' : 'transparent') + '">' +
        '<div class="row-main"><div class="row-title">وحدة كاملة</div>' +
        '<div class="row-sub">دروس وحدة واحدة + امتحاناتها + تلخيصها</div></div>' +
        '<b style="color:var(--purple)">50 جنيه</b></div>';
      if (payState.pkg === 'unit') {
        pkgHtml += '<select class="adm-input" id="payUnit" style="margin-top:8px">' +
          units.map(function (u) {
            return '<option value="' + u.id + '"' + (payState.unit === u.id ? ' selected' : '') + '>' + esc(u.name) + '</option>';
          }).join('') + '</select>';
      }
    }

    var numHtml = '<div class="kv"><span>إنستا باي</span><b>' + PAY_INSTAPAY + '</b>' +
        '<button class="btn btn-line btn-sm" data-act="copy" data-v="' + PAY_INSTAPAY + '">انسخ</button></div>' +
      '<div class="kv"><span>فودافون كاش</span><b>' + PAY_VODAFONE + '</b>' +
        '<button class="btn btn-line btn-sm" data-act="copy" data-v="' + PAY_VODAFONE + '">انسخ</button></div>';

    return '<div class="page-head"><p class="eyebrow">الدفع</p><h1>حوّل وسجّل التحويل</h1>' +
        '<p class="meta">حوّل المبلغ على إنستا باي أو فودافون كاش، وبعدها سجّل رقم العملية هنا. أول ما التحويل يتأكد، الكود بيظهرلك في صفحة حالة الطلب برقم الطلب ورقم الموبايل، وممكن أ/ عمرو يبعتهولك على واتساب كمان.</p></div>' +
      '<div class="card">' + numHtml + '</div>' +
      '<div class="card">' + pkgHtml + '</div>' +
      '<div class="card">' +
        '<div class="adm-sub" style="margin-bottom:8px">حوّلت إزاي؟</div>' +
        '<div style="display:flex;gap:8px;margin-bottom:12px">' +
          '<button class="btn ' + (payState.method === 'instapay' ? 'btn-purple' : 'btn-line') + '" style="flex:1" data-act="pay-method" data-m="instapay">إنستا باي</button>' +
          '<button class="btn ' + (payState.method === 'vodafone' ? 'btn-purple' : 'btn-line') + '" style="flex:1" data-act="pay-method" data-m="vodafone">فودافون كاش</button>' +
        '</div>' +
        '<input class="adm-input" id="payName" placeholder="اسمك زي ما كتبته في التحويل" value="' + esc(preName) + '">' +
        '<input class="adm-input" id="payPhone" placeholder="رقم الموبايل اللي هنسجل عليه الطلب" inputmode="numeric" value="' + esc(prePhone) + '" style="margin-top:8px">' +
        '<input class="adm-input" id="payOp" placeholder="رقم العملية أو رقم التحويل" inputmode="numeric" style="margin-top:8px">' +
        '<div class="tiny" style="margin-top:6px">رقم العملية هو الرقم اللي بيظهرلك في رسالة التحويل. لو مش لاقيه، اكتب آخر ٤ أرقام من رقم المحفظة اللي حوّلت منها في خانة الملاحظات.</div>' +
        '<input class="adm-input" id="payNote" placeholder="ملاحظة (اختياري): الرقم اللي حوّلت منه" style="margin-top:8px">' +
        '<button class="btn btn-purple" style="width:100%;margin-top:12px" data-act="pay-submit">سجّل التحويل</button>' +
        '<div id="payOut" style="margin-top:10px"></div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="adm-sub" style="margin-bottom:8px">عندك تحويل مسجل؟ شوف حالته</div>' +
        '<input class="adm-input" id="payTrk" placeholder="رقم الطلب (٦ أرقام)" inputmode="numeric">' +
        '<button class="btn btn-line" style="width:100%;margin-top:8px" data-act="pay-status">شوف حالة الطلب</button>' +
        '<div id="payStatusBox" style="margin-top:10px"></div>' +
      '</div>' +
      footer();
  }

  function paySubmit() {
    var nm = (document.getElementById('payName') || {}).value || '';
    var ph = (document.getElementById('payPhone') || {}).value || '';
    var op = (document.getElementById('payOp') || {}).value || '';
    var nt = (document.getElementById('payNote') || {}).value || '';
    var un = document.getElementById('payUnit');
    var out = document.getElementById('payOut');
    if (!out) return;
    nm = nm.trim(); ph = ph.replace(/[^0-9]/g, ''); op = op.replace(/[^0-9]/g, '');
    if (nm.length < 3) { out.innerHTML = '<div class="notice off">اكتب اسمك.</div>'; return; }
    if (ph.length < 10) { out.innerHTML = '<div class="notice off">اكتب رقم موبايل صح.</div>'; return; }
    if (op.length < 4) { out.innerHTML = '<div class="notice off">اكتب رقم العملية.</div>'; return; }
    out.innerHTML = '<div class="tiny">بيتبعت…</div>';
    apiPost('/pay/create', {
      name: nm, phone: ph, operation: op, note: nt,
      method: payState.method, grade: state.grade,
      package: payState.pkg, unit: un ? un.value : payState.unit
    }).then(function (d) {
      if (!d || !d.ok) {
        out.innerHTML = '<div class="notice off">' +
          (d && d.error === 'too_many' ? 'في محاولات كتير من الشبكة دي — استنى ١٠ دقايق وجرب تاني.'
            : (d && d.error === 'operation' ? 'رقم العملية ناقص.' : 'مش قادر أسجّل التحويل — راجع البيانات وجرب تاني.')) +
          '</div>';
        return;
      }
      out.innerHTML = '<div class="notice" style="text-align:center"><b>التحويل اتسجل.</b><br>' +
        'رقم طلبك: <b style="font-size:18px">' + esc(d.tracking) + '</b><br>' +
        'المبلغ: <b>' + d.price + ' جنيه</b><br>' +
        'احفظ الرقم ده. أول ما التحويل يتأكد، الكود بيظهر في «شوف حالة الطلب» تحت برقم الطلب ورقم الموبايل، وممكن أ/ عمرو يبعتهولك على واتساب.</div>';
    }).catch(function () { out.innerHTML = '<div class="notice off">مش قادر أوصل للسيرفر — جرب تاني.</div>'; });
  }

  function payCheck() {
    var tr = (document.getElementById('payTrk') || {}).value || '';
    var ph = (document.getElementById('payPhone') || {}).value || '';
    var box = document.getElementById('payStatusBox');
    if (!box) return;
    tr = tr.replace(/[^0-9]/g, ''); ph = ph.replace(/[^0-9]/g, '');
    if (tr.length < 4) { box.innerHTML = '<div class="notice off">اكتب رقم الطلب.</div>'; return; }
    if (ph.length < 10) { box.innerHTML = '<div class="notice off">اكتب رقم الموبايل اللي سجلت بيه.</div>'; return; }
    box.innerHTML = '<div class="tiny">بيدور…</div>';
    apiPost('/pay/status', { tracking: tr, phone: ph }).then(function (d) {
      if (!d || !d.ok) { box.innerHTML = '<div class="notice off">مفيش طلب بالرقم ده — راجع رقم الطلب والموبايل.</div>'; return; }
      if (d.status === 'approved') {
        box.innerHTML = '<div class="notice" style="text-align:center"><b>التحويل اتأكد.</b><br>' +
          (d.upgraded ? 'حسابك اتفعّل على الباقة الجديدة — افتح التطبيق تاني من غير ما تعمل حاجة.'
            : 'كودك: <b style="font-size:20px;letter-spacing:2px">' + esc(d.code || '') + '</b><br>ادخل بيه من «عندك كود؟» في الصفحة الرئيسية.') + '</div>';
      } else if (d.status === 'rejected') {
        box.innerHTML = '<div class="notice off">التحويل اترفض. كلم أ/ عمرو على واتساب ' + PHONE + '.</div>';
      } else {
        box.innerHTML = '<div class="notice">الطلب لسه عند أ/ عمرو ومحدش أكده لسه. جرب تاني بعد شوية.</div>';
      }
    }).catch(function () { box.innerHTML = '<div class="notice off">مش قادر أوصل للسيرفر — جرب تاني.</div>'; });
  }

  function viewAbout() {
    setActiveTab('about');
    var st = stats(state.grade);
    return '<div class="card about-hero">' +
        '<img src="assets/logo.png" alt="شعار أ/ عمرو أحمد صقر">' +
        '<h1>أ/ عمرو أحمد صقر</h1>' +
        '<p>مدرس التاريخ الوطني · تعلم التاريخ الوطني ببساطة</p>' +
      '</div>' +
      '<div class="card">' +
        '<div class="kv"><span>التطبيق</span><b>تعلم التاريخ الوطني ببساطة</b></div>' +
        '<div class="kv"><span>الصفوف</span><b>أولى ثانوي · تانية ثانوي بكالوريا</b></div>' +
        '<div class="kv"><span>واتساب</span><b>' + PHONE + '</b></div>' +
        '<div class="kv"><span>الأسئلة الجاهزة</span><b>' + st.mcq + ' سؤال اختيار</b></div>' +
        '<div class="kv"><span>الإصدار</span><b>نسخة تجريبية ' + esc(CFG.version || '0.2') + '</b></div>' +
      '</div>' +
      '<a class="btn btn-purple" style="width:100%" href="' + WA + '" target="_blank" rel="noopener">كلمني على واتساب</a>' +
      (gateOn() ? '<button class="btn btn-line" style="width:100%" data-act="gate-lock">اقفل التطبيق (لو الموبايل مش بتاعك)</button>' : '') +
      (adminOn() ? '<a class="btn btn-line" style="width:100%;margin-top:8px" href="#/admin">شاشة المدرس</a>' : '') +
      '<div class="notice">التطبيق ده خاص بأ/ عمرو أحمد صقر وطلابه. المحتوى اللي فيه من ملفاته المعتمدة، والأقسام الفاضية مكتوب فيها هيتحط إيه.</div>' +
      footer();
  }

  /* ---------------- quiz ---------------- */
  var QKEY = 'ta3lom:quiz:v1';
  function quizSave() {
    try {
      if (!quiz || quiz.done) { localStorage.removeItem(QKEY); return; }
      localStorage.setItem(QKEY, JSON.stringify({ g: quiz.grade, t: quiz.type, x: quiz.idx, i: quiz.i, a: quiz.answers, s: quiz.startedAt || 0 }));
    } catch (e) {}
  }
  function quizRestore(grade, type, idx, qs) {
    try {
      var s = JSON.parse(localStorage.getItem(QKEY) || 'null');
      if (!s || s.g !== grade || s.t !== type || String(s.x) !== String(idx)) return null;
      if (!s.a || !s.a.length || s.a.length > qs.length) return null;
      if (typeof s.i !== 'number' || s.i < 0 || s.i >= qs.length) return null;
      return s;
    } catch (e) { return null; }
  }
  /* ---------- اسم الطالب قبل أي امتحان (مفيش حساب ومفيش كود) ---------- */
  function player() {
    try { return JSON.parse(localStorage.getItem('ta3lom:player:v1') || 'null'); } catch (e) { return null; }
  }
  function playerSave(nm, ph) {
    try { localStorage.setItem('ta3lom:player:v1', JSON.stringify({ name: nm, phone: ph || '', at: Date.now() })); } catch (e) {}
  }
  function playerName() {
    var p = player();
    if (p && p.name) return p.name;
    var s = null;
    try { s = JSON.parse(localStorage.getItem('ta3lom:student:v1') || 'null'); } catch (e) {}
    if (s && s.name) { playerSave(s.name, s.phone || ''); return s.name; }
    return '';
  }
  function viewNameGate(p) {
    var nm = (player() && player().name) || '';
    var back = p[1] && p[2] ? '#/quiz/' + p[1] + '/' + p[2] + (p[3] ? '/' + p[3] : '') : '#/exams';
    return '<button class="back" data-act="back">' + backIcon() + ' رجوع</button>' +
      '<div class="page-head"><p class="eyebrow">قبل ما تبدأ</p><h1>اكتب اسمك</h1>' +
      '<p class="meta">اسمك بيتحفظ مع نتيجتك عند أ/ عمرو صقر. مفيش حساب ومفيش كود.</p></div>' +
      '<div class="card">' +
        '<label class="gate-label" for="plName">اسمك</label>' +
        '<input id="plName" class="gate-input" type="text" autocomplete="name" placeholder="الاسم بالكامل" value="' + esc(nm) + '">' +
        '<label class="gate-label" for="plPhone" style="margin-top:10px">رقم موبايلك (اختياري)</label>' +
        '<input id="plPhone" class="gate-input" type="tel" inputmode="numeric" autocomplete="tel" placeholder="01xxxxxxxxx">' +
        '<button class="btn" style="width:100%;margin-top:12px" data-act="player-save" data-go="' + esc(back) + '">ابدأ الامتحان</button>' +
        '<div class="gate-msg" id="plMsg"></div>' +
      '</div>' + footer();
  }
  function playerSaveSubmit(btn) {
    var n = (document.getElementById('plName') || {}).value || '';
    var ph = (document.getElementById('plPhone') || {}).value || '';
    var msg = document.getElementById('plMsg');
    n = n.trim(); ph = ph.replace(/[^0-9]/g, '');
    if (n.length < 3) { if (msg) msg.textContent = 'اكتب اسمك بالكامل.'; return; }
    playerSave(n, ph);
    var go = (btn && btn.getAttribute('data-go')) || '#/exams';
    location.hash = go;
    render();
  }

  /* ---------- تتبع زيارات خفيف: مفيش IP ومفيش اسم، معرّف عشوائي بس ---------- */
  function visitId() {
    try {
      var v = localStorage.getItem('ta3lom:vid');
      if (!v) { v = 'v' + Math.random().toString(36).slice(2, 10) + Date.now().toString(36); localStorage.setItem('ta3lom:vid', v); }
      return v;
    } catch (e) { return ''; }
  }
  function visitKeyGet() { try { return sessionStorage.getItem('ta3lom:visitkey') || ''; } catch (e) { return ''; } }
  function visitKeySet(k) { try { sessionStorage.setItem('ta3lom:visitkey', k); } catch (e) {} }
  function deviceLabel() {
    var ua = navigator.userAgent || '';
    if (/iPhone|iPad|iPod/i.test(ua)) return 'آيفون';
    if (/Android/i.test(ua)) return 'أندرويد';
    return 'كمبيوتر';
  }

  /* شاشة صغيرة بعد الافتتاحية: اسم الطالب + رقم اختياري. مرة واحدة، وبتتحفظ في المتصفح. */
  function nameGateShow() {
    if (document.getElementById('nameGate')) return;
    var wrap = document.createElement('div');
    wrap.id = 'nameGate';
    wrap.style.cssText = 'position:fixed;inset:0;z-index:9500;background:rgba(5,9,15,.92);display:flex;align-items:center;justify-content:center;padding:18px';
    wrap.innerHTML = '<div style="background:#0D141D;border:1px solid rgba(255,255,255,.12);border-radius:18px;padding:20px;max-width:360px;width:100%">' +
      '<div style="font-weight:900;font-size:19px;margin-bottom:6px">اسمك إيه؟</div>' +
      '<div style="color:#9FB0C0;font-size:13px;line-height:1.7;margin-bottom:12px">اكتب اسمك عشان أ/ عمرو يعرف مين دخل، وتتحفظ نتايجك باسمك.</div>' +
      '<input id="ngName" type="text" autocomplete="name" placeholder="الاسم بالكامل" style="width:100%;padding:13px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:#0A1119;color:#fff;font-family:inherit;font-size:15px">' +
      '<input id="ngPhone" type="tel" inputmode="numeric" placeholder="رقم الموبايل (اختياري)" style="width:100%;padding:13px;border-radius:12px;border:1px solid rgba(255,255,255,.18);background:#0A1119;color:#fff;font-family:inherit;font-size:15px;margin-top:8px">' +
      '<button id="ngGo" type="button" style="width:100%;margin-top:12px;padding:14px;border:0;border-radius:12px;background:linear-gradient(135deg,#22D3A6,#12B48A);color:#04140F;font-family:inherit;font-weight:900;font-size:16px">يلا بينا</button>' +
      '<button id="ngSkip" type="button" style="width:100%;margin-top:8px;padding:10px;border:0;background:transparent;color:#8FA0B0;font-family:inherit;font-size:13px">مش دلوقتي</button>' +
      '<div id="ngMsg" style="color:#FF8080;font-size:13px;margin-top:6px"></div>' +
      '</div>';
    document.body.appendChild(wrap);
    var nm = document.getElementById('ngName');
    var ph = document.getElementById('ngPhone');
    var msg = document.getElementById('ngMsg');
    function close() { if (wrap.parentNode) wrap.parentNode.removeChild(wrap); }
    document.getElementById('ngGo').addEventListener('click', function () {
      var n = (nm.value || '').trim();
      var p = (ph.value || '').replace(/[^0-9]/g, '');
      if (n.length < 3) { msg.textContent = 'اكتب اسمك بالكامل.'; return; }
      playerSave(n, p);
      visitLog('name');
      close();
    });
    document.getElementById('ngSkip').addEventListener('click', function () {
      try { sessionStorage.setItem('ta3lom:nameskip', '1'); } catch (e) {}
      close();
    });
  }

  function nameGateMaybe() {
    if (playerName()) return;
    try { if (sessionStorage.getItem('ta3lom:nameskip') === '1') return; } catch (e) {}
    nameGateShow();
  }

  function visitLog(stage) {
    var vid = visitId();
    if (!vid) return;
    apiPost('/visit/log', { vid: vid, grade: state.grade, stage: stage, key: visitKeyGet(), name: playerName() || '', page: (location.hash || '#/home'), dev: deviceLabel() })
      .then(function (d) { if (d && d.ok && d.key) visitKeySet(d.key); })
      .catch(function () {});
  }

  function startQuiz(grade, type, idx) {
    idx = parseInt(idx, 10);
    var src = grade === 'g1' ? (type === 'exam' ? g1Exams()[idx] : g1Lessons()[idx]) : (type === 'exam' ? g2Exams()[idx] : g2Lessons()[idx]);
    if (!src) return null;
    var qs = (src.mcq || []).map(function (q, i) {
      var c = {};
      for (var k in q) { if (Object.prototype.hasOwnProperty.call(q, k)) c[k] = q[k]; }
      c.on = q.n; // رقم السؤال الأصلي في الملف (مفتاح التعليل)
      c.n = i + 1;
      return c;
    }).filter(function (q) { return q.correct != null; });
    if (!qs.length) return null;
    var title = (type === 'exam') ? src.title : (grade === 'g1' ? cleanLessonTitle(src.title) : (src.title || src.label));
    var q0 = { grade: grade, type: type, idx: idx, title: title, questions: qs, i: 0, answers: [], done: false, startedAt: Date.now() };
    visitLog('exam');
    var st = quizRestore(grade, type, idx, qs);
    if (st) { q0.i = st.i; q0.answers = st.a; if (st.s) q0.startedAt = st.s; }
    return q0;
  }

  function explainForQ(grade, type, idx, q) {
    var E = window.APP_EXPLAIN || window.EXPLANATIONS || {};
    var k = (q.on != null ? q.on : q.n);
    return E[grade + '|' + type + '|' + idx + '|' + (k || 0)] || E[grade + '|' + type + '|' + idx + '|' + (q.n || 0)] || null;
  }
  function explainFor(q) {
    if (!quiz) return null;
    return explainForQ(quiz.grade, quiz.type, quiz.idx, q);
  }

  function explainHtml(ex, q) {
    var wrong = '';
    if (ex.wrong) {
      Object.keys(ex.wrong).forEach(function (k) {
        var oi = parseInt(k, 10);
        wrong += '<div class="ex-line"><b>وليه «' + LETTERS[oi] + ') ' + esc(q.options[oi]) + '» مش صح:</b> ' + esc(ex.wrong[k]) + '</div>';
      });
    }
    if (ex.nocover) {
      return '<div class="explain"><div class="ex-head">التعليل</div>' +
        '<div class="ex-line ex-muted">' + esc(ex.msg) + '</div></div>';
    }
    return '<div class="explain">' +
      '<div class="ex-head">التعليل</div>' +
      '<blockquote class="ex-quote">«' + esc(String(ex.quote||'').replace(/^\s*«\s*/,'').replace(/\s*»\s*$/,'')) + '»</blockquote>' +
      '<div class="ex-src">منقول من: ' + esc(ex.src) + '</div>' +
      (ex.bridge ? '<div class="ex-line"><b>ليه الإجابة دي صح:</b> ' + esc(ex.bridge) + '</div>' : '') +
      wrong +
      (ex.absent ? '<div class="ex-line ex-muted">' + esc(ex.absent) + '</div>' : '') +
      '</div>';
  }

  /* ---------------- النتايج على السيرفر ---------------- */
  function fmtWhen(ts) {
    if (!ts) return '—';
    var d = new Date(ts);
    return d.toLocaleDateString('ar-EG') + ' ' + d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' });
  }

  function saveQuizResult() {
    if (!quiz || quiz.saved === 'saving' || quiz.saved === 'ok') return;
    var chosen = quiz.questions.map(function (q, i) { var a = quiz.answers[i]; return a == null ? -1 : a; });
    var correct = quiz.answers.filter(function (a, i) { return a === quiz.questions[i].correct; }).length;
    quiz.saved = 'saving';

    /* المحاولة بتتحفظ على السيرفر باسم الطالب، من غير حساب ولا كود.
       لو الطالب مسجل أو معاه توكن، بنكمل بالطريقة القديمة كمان. */
    if (!quiz.attemptSaved) {
      quiz.attemptSaved = true;
      var pl = player() || {};
      apiPost('/attempt/save', {
        name: playerName() || (pl.name || ''),
        phone: pl.phone || '',
        grade: quiz.grade, kind: quiz.type, idx: quiz.idx, title: quiz.title,
        score: correct, total: quiz.questions.length,
        startedAt: quiz.startedAt || 0, endedAt: Date.now()
      }).then(function (d) {
        if (quiz.saved !== 'ok') quiz.saved = (d && d.ok) ? 'anon' : 'fail';
        if (d && d.ok) { quiz.attemptId = d.id; visitLog('submit'); }
        if (quiz.done) render();
      }).catch(function () {
        if (quiz.saved !== 'ok') quiz.saved = 'fail';
        if (quiz.done) render();
      });
    }

    var tok = studentToken();
    if (!tok) return;

    // ١) الطريقة القديمة (السيرفر الحالي) — زي ما هي بالحرف
    function legacy() {
      return apiPost('/result/save', {
        token: tok, grade: quiz.grade, type: quiz.type, idx: quiz.idx,
        title: quiz.title, chosen: chosen
      }).then(function (d) {
        quiz.saved = (d && d.ok) ? 'ok' : 'fail';
        if (d && d.ok) quiz.savedResult = d.result;
        if (quiz.done) render();
      }).catch(function () {
        quiz.saved = 'fail';
        if (quiz.done) render();
      });
    }

    // ٢) لو قاعدة البيانات مربوطة: احفظ فيها، ولو فشلت ارجع للطريقة القديمة
    var DB = window.TA3LOM_DB;
    if (DB && DB.enabled()) {
      DB.saveAttempt(tok, {
        grade: quiz.grade,
        kind: quiz.type,
        lesson_idx: quiz.type === 'lesson' ? quiz.idx : null,
        exam_idx: quiz.type === 'exam' ? quiz.idx : null,
        title: quiz.title,
        mcq_score: correct, mcq_total: quiz.questions.length,
        final_score: correct, final_total: quiz.questions.length,
        answers: chosen.map(function (c, i) { return { i: i, chosen: c }; })
      }).then(function (d) {
        if (d && d.ok) {
          quiz.saved = 'ok';
          quiz.savedResult = { score: correct, total: quiz.questions.length };
          if (quiz.done) render();
          return;
        }
        legacy();
      });
      return;
    }

    legacy();
  }

  function savedNote() {
    if (!quiz) return '';
    if (quiz.saved === 'ok') return '<div class="saved-note ok">النتيجة اتسجلت عند أ/ عمرو — <a href="#/myresults">شوف نتايجي</a></div>';
    if (quiz.saved === 'fail') return '<div class="saved-note bad">النتيجة متسجلتش على السيرفر (مشكلة شبكة). جرّب تحل تاني أو كلم أ/ عمرو.</div>';
    if (quiz.saved === 'anon') {
      var joinable2 = state.grade === 'g1';
      return '<div class="saved-note ok"><b>نتيجتك اتحفظت عند أ/ عمرو</b>' +
        (joinable2 && !studentToken()
          ? '<div class="tiny" style="margin-top:6px">عايز تتابع تقدمك وتجيب نتايجك في أي وقت؟ سجّل رقمك وده اختياري.</div>' +
            '<button class="btn btn-line" style="width:100%;margin-top:8px" data-act="g1-join-open">سجّل رقمك (اختياري)</button>'
          : '') +
        '</div>';
    }
    if (quiz.saved === 'noauth') {
      var joinable = state.grade === 'g1';
      return '<div class="saved-note bad" style="text-align:start">' +
        '<b>سجّل اسمك ورقمك عشان نتيجتك تتحفظ عند أ/ عمرو صقر</b>' +
        '<div class="tiny" style="margin-top:4px">الامتحان ده اتحل قبل التسجيل — بعد ما تسجل، حلّه تاني ويتحفظ.</div>' +
        (joinable
          ? '<button class="btn" style="width:100%;margin-top:8px" data-act="g1-join-open">سجّل اسمك ورقمك</button>'
          : '<button class="btn" style="width:100%;margin-top:8px" data-act="request-code">اطلب كود</button>') +
        '</div>';
    }
    if (quiz.saved === 'saving') return '<div class="saved-note">بيسجل نتيجتك…</div>';
    return '';
  }

  function essayItems() {
    var out = [];
    var lis = app.querySelectorAll('.essay[data-qi]');
    Array.prototype.forEach.call(lis, function (li) {
      var qi = parseInt(li.getAttribute('data-qi'), 10);
      var ta = li.querySelector('.essay-box');
      var text = ta ? ta.value.trim() : '';
      if (!text) return;
      var kps = (window.ESSAY_EVAL && window.ESSAY_EVAL.keypointsFor) ? window.ESSAY_EVAL.keypointsFor(essayExamKey(), qi) : null;
      var res = kps ? window.ESSAY_EVAL.score(text, kps) : { score: 0, max: 0, covered: [], total: 0 };
      out.push({ qi: qi, text: text, score: res.score, max: res.max, covered: res.covered.length, kp: res.total });
    });
    return out;
  }

  function evalEssay(btn) {
    var li = btn.closest('.essay');
    if (!li) return;
    var qi = parseInt(btn.getAttribute('data-qi'), 10);
    var ta = li.querySelector('.essay-box');
    var box = li.querySelector('.essay-evalbox');
    var kps = (window.ESSAY_EVAL && window.ESSAY_EVAL.keypointsFor) ? window.ESSAY_EVAL.keypointsFor(essayExamKey(), qi) : null;
    if (!kps || !box) return;
    var text = ta ? ta.value.trim() : '';
    if (text.length < 5) {
      box.hidden = false;
      box.innerHTML = '<div class="eval-empty">اكتب إجابتك الأول، وبعدها اضغط «قيّم إجابتي».</div>';
      return;
    }
    var r = window.ESSAY_EVAL.score(text, kps);
    var pct = Math.round(r.pct * 100);
    var band = pct >= 80 ? 'إجابة قوية' : pct >= 50 ? 'إجابة متوسطة — ناقصة عناصر' : 'إجابة ضعيفة — راجع السؤال تاني';
    var coveredHtml = r.covered.length
      ? '<div class="eval-head">العناصر اللي غطيتها (' + r.covered.length + ' من ' + r.total + ')</div>' +
        '<ul class="kp-list ok">' + r.covered.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>'
      : '';
    var missingHtml = r.missing.length
      ? '<div class="eval-head">عناصر ناقصة في إجابتك (' + r.missing.length + ')</div>' +
        '<ul class="kp-list miss">' + r.missing.map(function (t) { return '<li>' + esc(t) + '</li>'; }).join('') + '</ul>'
      : '<div class="eval-head ok">غطيت كل عناصر الإجابة النموذجية</div>';
    box.hidden = false;
    box.innerHTML =
      '<div class="eval-top"><div class="eval-score">' + r.score + '<small>/' + r.max + '</small></div>' +
      '<div class="eval-band">' + esc(band) + ' · ' + pct + '% من العناصر</div></div>' +
      (r.short ? '<div class="eval-empty">إجابتك قصيرة جدًا — اكتب شرحًا أوضح.</div>' : '') +
      coveredHtml + missingHtml +
      '<div class="eval-foot">تقييم تقديري بالكلمات المفتاحية — مش درجة رسمية، وأ/ عمرو يقدر يعدّله.</div>';
  }

  function saveEssayResult(btn) {
    var msg = document.getElementById('essaySaveMsg');
    var tok = studentToken();
    if (!tok) { if (msg) msg.textContent = 'لازم تدخل بكود الطالب الأول.'; return; }
    var items = essayItems();
    if (!items.length) { if (msg) msg.textContent = 'اكتب إجابة سؤال واحد على الأقل.'; return; }
    btn.disabled = true;
    if (msg) msg.textContent = 'بيتحفظ…';

    function legacyEssaySave() {
      return apiPost('/result/save', {
        token: tok, grade: essayCtx.grade, type: essayCtx.type, idx: essayCtx.idx,
        title: essayCtx.title, essays: items
      }).then(function (d) {
        btn.disabled = false;
        if (d && d.ok) {
          if (msg) msg.innerHTML = 'اتحفظت عند أ/ عمرو. تقييمك التقديري في المقالي: <b>' + d.result.essay.score + ' من ' + d.result.essay.max + '</b> — <a href="#/myresults">شوف نتايجي</a>';
        } else if (msg) msg.textContent = 'مش قادر أحفظ دلوقتي. جرّب تاني.';
      }).catch(function () {
        btn.disabled = false;
        if (msg) msg.textContent = 'مشكلة في الشبكة — جرّب تاني.';
      });
    }

    var DB = window.TA3LOM_DB;
    if (DB && DB.enabled()) {
      var tot = items.reduce(function (s, i) { return s + (i.score || 0); }, 0);
      var mx = items.reduce(function (s, i) { return s + (i.max || 0); }, 0);
      DB.saveAttempt(tok, {
        grade: essayCtx.grade,
        kind: essayCtx.type,
        lesson_idx: essayCtx.type === 'lesson' ? essayCtx.idx : null,
        exam_idx: essayCtx.type === 'exam' ? essayCtx.idx : null,
        title: essayCtx.title,
        essay_score: tot, essay_max: mx,
        final_score: tot, final_total: mx,
        essays: items.map(function (i) {
          return { qi: i.qi, answer: i.text, score: i.score, max: i.max, covered: i.covered };
        })
      }).then(function (d) {
        if (d && d.ok) {
          btn.disabled = false;
          if (msg) msg.innerHTML = 'اتحفظت. تقييمك التقديري في المقالي: <b>' + tot + ' من ' + mx + '</b> — <a href="#/myresults">شوف نتايجي</a>';
          return;
        }
        legacyEssaySave();
      });
      return;
    }

    legacyEssaySave();
  }

  function resultsHtml(list) {
    if (!list.length) return '<div class="notice">مفيش محاولات مسجلة لسه. ابدأ من تبويب الامتحانات.</div>';
    return list.map(function (r) {
      var mcq = (r.mcq && r.mcq.total) ? (r.mcq.score + '/' + r.mcq.total) : null;
      var ess = (r.essay && r.essay.max) ? (r.essay.score + '/' + r.essay.max) : null;
      var fin = (r.final && r.final.total != null) ? (r.final.score + '/' + r.final.total) : null;
      return '<div class="card result-row"><b>' + esc(r.title || 'محاولة') + '</b>' +
        '<div class="row-sub">' + esc(fmtWhen(r.ts)) + '</div>' +
        '<div class="rrow">' +
          (mcq ? '<span>اختيار: <b>' + mcq + '</b></span>' : '') +
          (ess ? '<span>مقالي (تقديري): <b>' + ess + '</b></span>' : '') +
          (fin ? '<span>الكل: <b>' + fin + '</b></span>' : '') +
        '</div></div>';
    }).join('');
  }

  /* توحيد شكل المحاولة اللي جاية من قاعدة البيانات مع الشكل القديم */
  function normalizeDbResult(r) {
    return {
      title: r.title,
      ts: r.created_at,
      mcq: (r.mcq_total ? { score: r.mcq_score, total: r.mcq_total } : null),
      essay: (Number(r.essay_max) ? { score: r.essay_score, max: r.essay_max } : null),
      final: { score: r.final_score, total: r.final_total }
    };
  }

  function viewMyResults() {
    setActiveTab('');
    var tok = studentToken();
    var inner = '<div class="notice">بيحمّل…</div>';
    if (tok) {
      var DB = window.TA3LOM_DB;
      var done = false;

      function legacyLoad() {
        apiFetch('/results/mine?t=' + encodeURIComponent(tok))
          .then(function (r) { return r.json(); })
          .then(function (d) {
            var box = document.getElementById('myResults');
            if (!box) return;
            if (!d || !d.ok) { box.innerHTML = '<div class="notice">مش قادر أجيب نتايجك دلوقتي — جرّب تحديث الصفحة.</div>'; return; }
            box.innerHTML = resultsHtml(d.results || []);
          })
          .catch(function () {
            var box = document.getElementById('myResults');
            if (box) box.innerHTML = '<div class="notice">مشكلة في الشبكة — جرّب تحديث الصفحة.</div>';
          });
      }

      if (DB && DB.enabled()) {
        DB.myResults(tok, 100).then(function (d) {
          done = true;
          var box = document.getElementById('myResults');
          if (!box) return;
          if (!d || !d.ok || !d.data || !d.data.ok) { legacyLoad(); return; }
          box.innerHTML = resultsHtml((d.data.results || []).map(normalizeDbResult));
        });
      } else {
        legacyLoad();
      }
    } else {
      inner = '<div class="notice">ادخل بكود الطالب عشان تشوف نتايجك.</div>';
    }
    return '<button class="back" data-act="back">' + backIcon() + ' رجوع</button>' +
      '<div class="page-head"><p class="eyebrow">نتايجي</p><h1>محاولاتي</h1>' +
      '<p class="meta">كل محاولة بتتحفظ عند أ/ عمرو، وبتفضل على جهازك كمان.</p></div>' +
      '<div id="myResults">' + inner + '</div>' + footer();
  }

  function viewQuiz() {
    setActiveTab('exams');
    if (!quiz) return viewHome();
    var total = quiz.questions.length;

    if (quiz.done) {
      var correct = quiz.answers.filter(function (a, i) { return a === quiz.questions[i].correct; }).length;
      var pct = Math.round((correct / total) * 100);
      var msg = pct >= 85 ? 'ممتاز يا بطل. كده انت جاهز.' : pct >= 60 ? 'كويس، بس محتاج مراجعة للأسئلة اللي غلطت فيها.' : 'راجع الدرس تاني وجرب تاني. الفرق بيبان في المراجعة.';
      var wrong = quiz.answers.map(function (a, i) {
        var q = quiz.questions[i];
        if (a === q.correct) return '';
        return '<div class="item">' + esc(q.text) + '<br><b>الصح: ' + LETTERS[q.correct] + ') ' + esc(q.options[q.correct]) + '</b>' +
          '<br><span style="color:var(--red)">اخترت: ' + LETTERS[a] + ') ' + esc(q.options[a]) + '</span></div>';
      }).join('');

      return '<div class="card result">' +
        '<div class="score">' + correct + '<small>/' + total + '</small></div>' +
        '<div class="pct">' + pct + '%</div>' +
        '<div class="msg">' + esc(msg) + '</div>' +
        '</div>' +
        savedNote() +
        (wrong ? '<div class="review"><h3>راجع الأسئلة دي</h3>' + wrong + '</div>' : '') +
        '<div style="display:flex;gap:9px;margin-top:14px">' +
          '<button class="btn" style="flex:1" data-act="quiz-restart">أعد الامتحان</button>' +
          '<a class="btn btn-line" style="flex:1" href="#/exams">رجوع</a>' +
        '</div>' + footer();
    }

    var q = quiz.questions[quiz.i];
    var answered = quiz.answers.length > quiz.i;
    var chosen = answered ? quiz.answers[quiz.i] : -1;
    var answersHtml = q.options.map(function (o, oi) {
      var cls = 'answer';
      if (answered) {
        if (oi === q.correct) cls += ' correct';
        else if (oi === chosen) cls += ' wrong';
      }
      return '<button class="' + cls + '" ' + (answered ? 'disabled' : '') + ' data-act="quiz-answer" data-i="' + oi + '">' +
        '<span class="letter">' + LETTERS[oi] + '</span><span>' + esc(o) + '</span></button>';
    }).join('');

    var fb = '';
    if (answered) {
      fb = chosen === q.correct
        ? '<div class="feedback good">إجابة صح</div>'
        : '<div class="feedback bad">إجابة غلط — الإجابة الصح: ' + LETTERS[q.correct] + ') ' + esc(q.options[q.correct]) + '</div>';
    }

    var last = quiz.i === total - 1;
    return '<button class="back" data-act="back">' + backIcon() + ' رجوع</button>' +
      '<div class="quiz-top"><span>' + esc(quiz.title) + '</span><span>سؤال ' + (quiz.i + 1) + ' من ' + total + '</span></div>' +
      '<div class="progress"><i style="width:' + Math.round(((quiz.i + (answered ? 1 : 0)) / total) * 100) + '%"></i></div>' +
      '<div class="qcard">' +
        '<p class="qtext">' + esc(q.text) + '</p>' + (q.img ? '<img class="qimg" src="' + esc(q.img) + '" alt="صورة السؤال" loading="lazy">' : '') +
        (q.page ? '<div class="qsrc">كتاب الوزارة ص.' + esc(q.page) + '</div>' : (q.source ? '<div class="qsrc">المصدر: ' + esc(q.source) + '</div>' : '')) +
        '<div class="answers">' + answersHtml + '</div>' +
        fb +
        (answered && explainFor(q) ? explainHtml(explainFor(q), q) : '') +
      '</div>' +
      (answered ? '<button class="btn" style="width:100%" data-act="quiz-next">' + (last ? 'شوف النتيجة' : 'السؤال التالي') + '</button>' : '') +
      footer();
  }

  /* ---------------- student code gate ---------------- */
  function viewGate(msg) {
    return '<div class="card about-hero" style="margin-top:28px">' +
        '<img src="assets/logo.png" alt="شعار أ/ عمرو أحمد صقر">' +
        '<h1>تعلم التاريخ الوطني ببساطة</h1>' +
        '<p>اكتب كود الطالب اللي واخده من أ/ عمرو أحمد صقر</p>' +
      '</div>' +
      '<div class="card">' +
        '<label class="gate-label" for="gateInput">كود الطالب</label>' +
        '<input id="gateInput" class="gate-input" type="text" inputmode="text" autocomplete="off" autocapitalize="characters" placeholder="مثال: HIST-2026">' +
        '<button class="btn btn-purple" style="width:100%;margin-top:10px" data-act="gate-submit">دخول</button>' +
        '<div class="gate-msg">' + esc(msg || '') + '</div>' +
      '</div>' +
      '<div class="notice">التطبيق ده لطلاب أ/ عمرو أحمد صقر. لو الكود مش معاك، كلمه على واتساب ' + PHONE + '.</div>' +
      footer();
  }

  function submitGate() {
    var input = document.getElementById('gateInput');
    if (!input) return;
    var code = input.value.trim();
    if (!code) { gateMsg = 'اكتب الكود الأول.'; render(); return; }
    sha256hex(code + (GATE.salt || '')).then(function (h) {
      if (h === GATE.hash) {
        try { localStorage.setItem('ta3lom:unlocked', h); } catch (e) {}
        gateMsg = '';
        render();
      } else {
        gateMsg = 'الكود مش صح. راجعه أو كلم أ/ عمرو.';
        render();
      }
    }).catch(function () {
      gateMsg = 'المتصفح مش بيدعم التحقق. افتح التطبيق من رابط https أو كلم أ/ عمرو.';
      render();
    });
  }

  /* ---------------- router ---------------- */
  function render() {
    if (gateOn() && !isUnlocked()) {
      app.innerHTML = viewGate(gateMsg);
      setActiveTab('');
      var tb = document.getElementById('tabbar');
      if (tb) tb.style.display = 'none';
      return;
    }
    var tb2 = document.getElementById('tabbar');
    if (tb2) tb2.style.display = 'flex';
    var raw = location.hash.replace(/^#\/?/, '');
    var p = raw.split('/').filter(Boolean);
    var html;
    var view = p[0] || 'home';
    /* لو الرابط نفسه بيقول الصف (درس أو امتحان)، لازم الشريحة فوق تتطابق مع المحتوى */
    if ((view === 'lesson' || view === 'quiz') && (p[1] === 'g1' || p[1] === 'g2') && p[1] !== state.grade) {
      setGrade(p[1]);
    }

    if (view === 'lesson' && p[1]) {
      html = viewLesson(p[1], p[2]);
    } else if (view === 'quiz' && p[1]) {
      if (!playerName()) {
        html = viewNameGate(p);
      } else {
        if (!quiz || quiz.grade !== p[1] || quiz.type !== p[2] || String(quiz.idx) !== String(p[3])) {
          quiz = startQuiz(p[1], p[2], p[3]);
        }
        html = viewQuiz();
      }
    } else if (view === 'notes') {
      html = viewLessons();
    } else if (view === 'essayexam' && p[1]) {
      if ((p[1] === 'g1' || p[1] === 'g2') && p[1] !== state.grade) setGrade(p[1]);
      html = (p[2] === 'exam')
        ? viewExamEssays(p[1], p[3], 'exam')
        : viewExamEssays(p[1], p[2]);
    } else if (view === 'myresults') {
      html = viewMyResults();
    } else if (view === 'exams') {
      html = viewExams();
    } else if (view === 'summaries') {
      html = viewSummaries();
    } else if (view === 'summary' && p[1] && p[2]) {
      html = viewSummary(p[1], p[2]);
    } else if (view === 'bank') {
      html = viewBank();
    } else if (view === 'admin') {
      html = viewAdmin(p);
    } else if (view === 'subscribe') {
      html = viewSubscribe();
    } else if (view === 'pay') {
      html = viewPay();
    } else if (view === 'about') {
      html = viewAbout();
    } else if (view === 'soon') {
      html = viewSoon(p[1]);
    } else if (view === 'final-review') {
      html = viewFinalReview();
    } else {
      html = viewHome();
    }
    var lkHtml = routeLock(view, p);
    if (lkHtml) html = lkHtml;
    app.innerHTML = html;
    /* دعوة الاشتراك — ٣ مواضع بس، ومفيش مقاطعة وهو بيحل */
    if (lastView === 'lesson' && view !== 'lesson') setTimeout(function () { showInvite('lesson'); }, 400);
    if (view === 'home') setTimeout(function () { showInvite('entry'); }, 700);
    if (view === 'quiz' && quiz && quiz.done) setTimeout(function () { showInvite('exam'); }, 900);
    lastView = view;
    renderTrialBar();
    journeyBar();
    markRouteProgress(view, p);
    markSeen();
    if (!p.length) setActiveTab('home');
    window.scrollTo({ top: 0, behavior: 'auto' });
    if (view === 'summary') {
      if (window.__sumScroll) window.removeEventListener('scroll', window.__sumScroll);
      window.__sumScroll = function () { sumSyncInd(); };
      window.addEventListener('scroll', window.__sumScroll, { passive: true });
      setTimeout(sumSyncInd, 60);
    }
  }

  function setGrade(g) {
    state.grade = g;
    save('ta3lom:grade', g);
    gradeLabel.textContent = GRADES[g].short;
    syncSummariesTab();
  }

  gradeBtn.addEventListener('click', function () {
    setGrade(state.grade === 'g1' ? 'g2' : 'g1');
    quiz = null;
    location.hash = '#/home';
    render();
  });

  app.addEventListener('change', function (e) {
    var sel = e.target && e.target.closest ? e.target.closest('[data-act="adm-plan"]') : null;
    if (!sel) return;
    var sid = sel.dataset.id, v = sel.value;
    var body = { id: sid, plan: v === 'all' ? 'all' : 'unit' };
    if (v !== 'all') body.unit = v;
    admFetch('/admin/student/plan', body).then(function (d) {
      if (!d || !d.ok) { window.alert('مقدرتش أغيّر نوع الاشتراك — جرّب تاني.'); }
      adminState.rows = null;
      adminLoad();
    });
  });

  app.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-act]');
    if (!btn) return;
    var act = btn.dataset.act;
    if (act === 'back') { history.length > 1 ? history.back() : (location.hash = '#/home'); return; }
    if (act === 'invite-close') {
      var iw = document.getElementById('inviteWrap');
      if (iw) iw.parentNode.removeChild(iw);
      return;
    }
    if (act === 'practice-answer') {
      var qi = parseInt(btn.getAttribute('data-qi'), 10);
      var oi = parseInt(btn.getAttribute('data-oi'), 10);
      var box = btn.closest('.practice-q');
      var lessonIdx = parseInt((location.hash.split('/')[3] || '0'), 10);
      var lg = (location.hash.split('/')[2] || state.grade);
      var lesson = lg === 'g1' ? g1Lessons()[lessonIdx] : g2Lessons()[lessonIdx];
      var qq = lesson && lesson.mcq ? lesson.mcq[qi] : null;
      if (!qq || box == null) return;
      practiceSet(lg, lessonIdx, qi, oi);
      Array.prototype.forEach.call(box.querySelectorAll('.practice-opt'), function (b) {
        var bo = parseInt(b.getAttribute('data-oi'), 10);
        b.disabled = true;
        b.classList.remove('ok', 'bad', 'dim');
        if (bo === qq.correct) b.classList.add('ok');
        else if (bo === oi) b.classList.add('bad');
        else b.classList.add('dim');
      });
      var fb = box.querySelector('.q-fb');
      if (fb) fb.innerHTML = practiceFeedback(lg, lessonIdx, qi, qq, oi);
      adCountBump();
      setTimeout(welcomeAdMaybe, 700);
      return;
    }
    if (act === 'player-save') { playerSaveSubmit(btn); return; }
    if (act === 'g1-join-open') { joinOpen = true; if (location.hash !== '#/home') { location.hash = '#/home'; } render(); return; }
    if (act === 'g1-join-cancel') { joinOpen = false; render(); return; }
    if (act === 'g1-join-submit') { g1JoinSubmit(); return; }
    if (act === 'open-gate') {
      if (window.TA3LOM_AUTH && window.TA3LOM_AUTH.open) window.TA3LOM_AUTH.open();
      return;
    }
    if (act === 'gate-submit') { submitGate(); return; }
    if (act === 'pay-pkg') { payState.pkg = btn.dataset.pkg; render(); return; }
    if (act === 'pay-method') { payState.method = btn.dataset.m; render(); return; }
    if (act === 'pay-submit') { paySubmit(); return; }
    if (act === 'pay-status') { payCheck(); return; }
    if (act === 'request-code') { if (window.TA3LOM_AUTH && window.TA3LOM_AUTH.open) window.TA3LOM_AUTH.open('', 'request'); return; }
    if (act === 'ask-code') { try { localStorage.removeItem('ta3lom:free:v1'); localStorage.removeItem('ta3lom:student:v1'); } catch (e) {} location.reload(); return; }
    if (act === 'gate-lock') { try { localStorage.removeItem('ta3lom:unlocked'); } catch (e) {} render(); return; }
    if (act === 'sum-prev' || act === 'sum-next') { sumGo(act === 'sum-next' ? 1 : -1); return; }
    if (act === 'essay-reveal') {
      var li = btn.closest('.essay');
      if (!li) return;
      var box = li.querySelector('.essay-answer');
      if (!box) return;
      var show = box.hasAttribute('hidden');
      if (show) { box.removeAttribute('hidden'); btn.textContent = 'اخفِ الإجابة النموذجية'; }
      else { box.setAttribute('hidden', ''); btn.textContent = 'اعرض الإجابة النموذجية'; }
      return;
    }
    if (act === 'essay-eval') { evalEssay(btn); return; }
    if (act === 'essay-save') { saveEssayResult(btn); return; }
    if (act === 'adm-login') {
      var ki = document.getElementById('admKey');
      var kv = ki ? ki.value.trim() : '';
      if (!kv) return;
      adminKeySet(kv);
      adminState.error = '';
      adminLoad();
      return;
    }
    if (act === 'adm-refresh') { adminState.rows = null; adminState.attempts = null; adminLoad(); return; }
    if (act === 'adm-export') { adminCsv(); return; }
    if (act === 'checkin') {
      var v = act === 'checkin' ? (btn.dataset.v || '') : '';
      var t = todayKey();
      CHECK.day = t; CHECK.log[t] = v; save('ta3lom:checkin:v1', CHECK);
      render();
      return;
    }
    if (act === 'wa-teacher') { waTeacher(); return; }
    if (act === 'copy') {
      var val = btn.dataset.v || '';
      var done = function () { btn.textContent = 'اتنسخ ✓'; setTimeout(function () { btn.textContent = 'انسخ'; }, 1600); };
      var manual = function () {
        btn.textContent = val;
        btn.style.direction = 'ltr';
        setTimeout(function () { btn.textContent = 'انسخ'; btn.style.direction = ''; }, 7000);
      };
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(val).then(done).catch(manual);
      } else { manual(); }
      return;
    }
    if (act === 'adm-issue') { adminState.addOpen = true; render(); return; }
    if (act === 'adm-wa-guardian') {
      var gid = btn.dataset.id;
      var row = (adminState.rows || []).filter(function (r) { return r.id === gid; })[0];
      if (!row) return;
      if (!row.guardian_phone) { window.alert('مفيش رقم ولي أمر مسجل للطالب ده.'); return; }
      var lastAtt = null;
      (adminState.attempts || []).forEach(function (a) { if (!lastAtt && a.full_name === row.full_name) lastAtt = a; });
      waSend('guardian', {
        guardian: row.guardian_name || 'ولي الأمر',
        name: row.full_name,
        plan: planLabel(row.plan, row.unit),
        last: lastAtt ? (lastAtt.title + ' — ' + lastAtt.mcq_score + '/' + lastAtt.mcq_total) : 'لسه ما بدأش',
        attempts: row.attempts || 0
      }, row.guardian_phone);
      return;
    }
    if (act === 'adm-add-cancel') { adminState.addOpen = false; render(); return; }
    if (act === 'adm-add-go') {
      var nmIn = document.getElementById('admNewName');
      var plIn = document.getElementById('admNewPlan');
      var msgEl = document.getElementById('admAddMsg');
      var nm = nmIn ? nmIn.value.trim() : '';
      var pv = plIn ? plIn.value : 'all';
      if (nm.length < 3) { if (msgEl) msgEl.textContent = 'اكتب اسم الطالب بالكامل'; return; }
      var payload = { name: nm, plan: pv === 'all' ? 'all' : 'unit' };
      var gN = document.getElementById('admNewGName'), gP = document.getElementById('admNewGPhone');
      if (gN && gN.value.trim()) payload.guardianName = gN.value.trim();
      if (gP && gP.value.trim()) payload.guardianPhone = gP.value.trim();
      if (pv !== 'all') payload.unit = pv;
      if (msgEl) msgEl.textContent = 'بيعمل الكود…';
      admFetch('/admin/add', payload).then(function (d) {
        if (d && d.ok && d.student) {
          if (msgEl) msgEl.innerHTML = 'اتعمل الكود: <b>' + esc(d.student.code) + '</b> — ' + esc(planLabel(d.student.plan, d.student.unit));
          adminState.addOpen = false;
          adminState.rows = null;
          adminLoad();
        } else if (msgEl) { msgEl.textContent = 'مقدرتش أعمل الكود — جرّب تاني.'; }
      });
      return;
    }
    if (act === 'adm-toggle') {
      var tid = btn.dataset.id, wasOn = btn.dataset.on === '1';
      admFetch(wasOn ? '/admin/revoke' : '/admin/restore', { id: tid }).then(function () { adminState.rows = null; adminLoad(); });
      return;
    }
    if (act === 'adm-del') {
      var did = btn.dataset.id;
      if (!window.confirm('حذف الطالب ده وكل نتايجه؟')) return;
      admFetch('/admin/delete', { id: did }).then(function () { adminState.rows = null; adminLoad(); });
      return;
    }
    if (act === 'adm-logout') { adminKeySet(''); adminState.rows = null; adminState.attempts = null; adminState.error = ''; render(); return; }
    if (!quiz) return;
    if (act === 'quiz-answer') {
      if (quiz.answers.length > quiz.i) return;
      var pick = parseInt(btn.dataset.i, 10);
      quiz.answers[quiz.i] = pick;
      quizSave();
      render();
      return;
    }
    if (act === 'quiz-next') {
      if (quiz.i < quiz.questions.length - 1) { quiz.i++; quizSave(); render(); return; }
      quiz.done = true;
      try { localStorage.removeItem(QKEY); } catch (e) {}
      jMark(quiz.grade, quiz.idx, 'quiz');
      journeyBar();
      var correct = quiz.answers.filter(function (a, i) { return a === quiz.questions[i].correct; }).length;
      var d = new Date();
      save('ta3lom:last', {
        grade: quiz.grade, type: quiz.type, idx: quiz.idx, title: quiz.title,
        score: correct, total: quiz.questions.length,
        when: 'آخر محاولة: ' + d.toLocaleDateString('ar-EG') + ' ' + d.toLocaleTimeString('ar-EG', { hour: '2-digit', minute: '2-digit' })
      });
      saveQuizResult();
      render();
      return;
    }
    if (act === 'quiz-restart') {
      quiz = startQuiz(quiz.grade, quiz.type, quiz.idx);
      render();
    }
  });

  window.addEventListener('hashchange', render);
  document.addEventListener('input', function (e) {
    if (e.target && e.target.id === 'admQ') { adminState.q = e.target.value || ''; render(); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter') return;
    if (document.activeElement && document.activeElement.id === 'gateInput') {
      e.preventDefault();
      submitGate();
      return;
    }
    if (document.activeElement && document.activeElement.id === 'admKey') {
      e.preventDefault();
      var btn = document.querySelector('[data-act="adm-login"]');
      if (btn) btn.click();
    }
  });

  document.addEventListener('play', function (e) {
    var v = e.target;
    if (!v || v.tagName !== 'VIDEO') return;
    var cur = location.hash.replace(/^#\/?/, '').split('/');
    if (cur[0] === 'lesson' && (cur[1] === 'g1' || cur[1] === 'g2')) jMark(cur[1], parseInt(cur[2], 10), 'video');
    journeyBar();
  }, true);

  var waTopBtn = document.getElementById('waTop');
  if (waTopBtn) waTopBtn.addEventListener('click', function () { waTeacher(); });

  /* لينك مباشر لصف معيّن: ?g=g1 أو ?g=g2 */
  (function () {
    var m = (location.search || '').match(/[?&]g=(g1|g2)/);
    if (m && m[1] !== state.grade) setGrade(m[1]);
  })();
  setGrade(state.grade);
  try {
    visitLog('open');
    window.addEventListener('ta3lom:opened', function () { visitLog('intro'); nameGateMaybe(); });
    setTimeout(function () { if (!document.getElementById('introGate') && !document.getElementById('openGate')) nameGateMaybe(); }, 1200);
    if (localStorage.getItem('ta3lom:intro:v3') === '1') visitLog('intro');
  } catch (e) {}
  render();
  fwLoad();
  flagsSync();
  trialSync();
  journeyBar();
  setInterval(function () { renderTrialBar(); journeyBar(); }, 60000);
  setTimeout(maybeWelcome, 900);

  if ('serviceWorker' in navigator) {
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () {});
    });
  }
})();
